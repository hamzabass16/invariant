/**
 * The analyst's agent: a tool-use loop over the Messages API shape, with
 * tools that only ever run the app's own pure functions on the person's own
 * data.
 *
 *   search_vault        BM25 over the methodology, studies, reports, records, approved lessons
 *   compute_figures     recipes over the ontology, validated and computed by the app (the plan is the analysis)
 *   methodology_checks  the person's rules on their book, each cited by section
 *   holding_fields      holdings as ontology fields
 *   edgar_facts         a company's filings, through the capability the caller passes (lib/edgar.ts on the server)
 *   propose_lesson      a standing instruction for the owner to approve; never applied on its own
 *
 * The loop is the one Anthropic documents for a harness the app hosts
 * itself (Hamza, 4 Dec 2026: what the Claude Agent SDK does that fits the
 * app, without LangChain): ask, run every tool the answer calls with its
 * input checked against the tool's schema, send all the results back in one
 * turn, a failed tool as an error result rather than a dropped one, and stop
 * at the answer or at MAX_STEPS rounds of tools. The answer's own blocks go
 * back as they came, so the model's thinking carries from turn to turn.
 *
 * This file knows no key and makes no network call of its own: each turn is
 * sent through `send`, which the server (lib/analyst-agent.ts) points at
 * callModel, so every turn is gated, metered, cached and counted like every
 * other agent's call; the check runs it with a scripted fake.
 */
import { z } from "zod";

import {
  checksText,
  corpusOf,
  hitsText,
  holdingsText,
  MAX_FIGURES_PER_ANSWER,
  MAX_STEPS,
  runTasks,
  searchCorpus,
  systemPrompt,
  tasksText,
  traceStep,
  type Corpus,
  type Lesson,
  type PromptInput,
  type TraceStep,
} from "@/lib/analyst";
import type { Book } from "@/lib/holdings";
import type { Methodology } from "@/lib/methodology";
import type { ModelRequest, ModelResponse } from "@/lib/model-provider";
import type { Figure } from "@/lib/recipes";
import type { InputId, Setup } from "@/lib/setup";

export type Turn = { role: "person" | "analyst"; text: string };

export type AnalystInput = {
  methodology: Methodology;
  setup: Setup;
  book: Book | null;
  corpus: Omit<Corpus, "methodology" | "book" | "ccy" | "lessons">;
  lessons: Lesson[];
  today: string;
  inputs: readonly InputId[];
  history: Turn[];
  question: string;
  /** Reads a company's filings into text; null when the caller offers none (the check, or no network). */
  edgar: ((ticker: string) => Promise<string>) | null;
};

export type AnalystOutput = {
  text: string;
  trace: TraceStep[];
  /** Valid recipes computed during the answer, for the owner to keep. */
  figures: Figure[];
  lessons: { text: string; reason: string }[];
  /** Model calls made. */
  rounds: number;
};

/** Sends one turn of the loop and returns the answer in the Messages shape. */
export type SendTurn = (body: ModelRequest) => Promise<ModelResponse>;

export class AnalystLimitError extends Error {
  constructor() {
    super(`The analyst took more than ${MAX_STEPS} steps without an answer. Ask a narrower question.`);
    this.name = "AnalystLimitError";
  }
}

/** Room for one turn's answer, as before. */
export const ANALYST_MAX_TOKENS = 4000;

const EMPTY_BOOK: Book = { asOf: "1970-01-01", holdings: [], lookThrough: [], transactions: [], fx: { base: "USD", rates: {}, asOf: "1970-01-01", source: "none" } };

type Block = ModelResponse["content"][number];
type Tool = { name: string; description: string; schema: z.ZodType; run: (input: never) => Promise<string> };

/** One tool: its schema is what the model is shown and what its input is checked against before it runs. */
const tool = <S extends z.ZodType>(name: string, description: string, schema: S, run: (input: z.output<S>) => Promise<string>): Tool => ({ name, description, schema, run: run as (input: never) => Promise<string> });

/** A tool as the request carries it: the schema as JSON Schema, what the model may send. */
function toolDefinition(t: Tool): NonNullable<ModelRequest["tools"]>[number] {
  const schema = z.toJSONSchema(t.schema, { target: "draft-7", unrepresentable: "any", io: "input" }) as Record<string, unknown>;
  delete schema.$schema;
  return { name: t.name, description: t.description, input_schema: schema };
}

const textOf = (content: Block[]): string =>
  content
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => String(b.text))
    .join("")
    .trim();

/** Runs one question through the agent and returns the answer with its trace. Throws AnalystLimitError past MAX_STEPS rounds of tools; anything else from `send` is rethrown for the caller to word. */
export async function runAnalyst(send: SendTurn, model: string, input: AnalystInput): Promise<AnalystOutput> {
  const ccy = input.setup.baseCurrency;
  const book = input.book ?? EMPTY_BOOK;
  const docs = corpusOf({ ...input.corpus, methodology: input.methodology, book: input.book, lessons: input.lessons, ccy });
  const figures: Figure[] = [];
  const lessons: { text: string; reason: string }[] = [];
  const taskCtx = { methodology: input.methodology, book, today: input.today, inputs: input.inputs, ccy };

  const tools: Tool[] = [
    tool(
      "search_vault",
      "Search what the owner's vault already knows: the methodology's rules, figures and classes, research studies by section, past reports, records about holdings, approved lessons. Returns the best matches with their text.",
      z.object({ query: z.string().min(1).max(300), k: z.number().int().min(1).max(12).default(6) }),
      async ({ query, k }) => hitsText(searchCorpus(docs, query, k)),
    ),
    tool(
      "compute_figures",
      "Compute up to six figures from recipes over the ontology (shape in the system prompt). The app validates each recipe and computes it the way the Overview does; an invalid recipe comes back with its issues to fix; a figure reading data no input supplies comes back as 'needs data'. Every number in your answer must come from here or from methodology_checks.",
      z.object({ figures: z.array(z.record(z.string(), z.unknown())).min(1).max(6) }),
      async ({ figures: raw }) => {
        const rows = runTasks(raw, taskCtx);
        for (const r of rows) if (r.figure && figures.length < MAX_FIGURES_PER_ANSWER && !figures.some((f) => f.id === r.figure!.id)) figures.push(r.figure);
        return tasksText(rows);
      },
    ),
    tool(
      "methodology_checks",
      "Run the methodology's rules on the owner's book with their own recipes. Each line gives the status (pass, near, fail, yours to check, not testable yet), the section, the rule's words, the figure tested, the current value and the limit. Pass ruleIds to run some rules only.",
      z.object({ ruleIds: z.array(z.string().max(40)).max(40).optional() }),
      async ({ ruleIds }) => (input.book ? checksText(input.methodology, book, input.today, input.inputs, ruleIds) : "No figures have arrived yet, so no rule can be tested. Say so."),
    ),
    tool(
      "holding_fields",
      "Read holdings as ontology fields (symbol, name, asset_class, value, price, quantity and the methodology class by default; name other holdings fields to read them, e.g. revenue_growth_pct, price_to_own_valuation_pct, option_days_to_expiry). Pass symbols to read some holdings only.",
      z.object({ symbols: z.array(z.string().max(40)).max(40).optional(), fields: z.array(z.string().max(40)).max(12).optional() }),
      async ({ symbols, fields }) => (input.book ? holdingsText(book, { methodology: input.methodology, today: input.today, ccy }, symbols, fields) : "No figures have arrived yet; the book is empty."),
    ),
    tool(
      "edgar_facts",
      "Read a company's SEC filings (XBRL company facts: five calendar years and the trailing twelve months of revenue, income, cash flow, shares, dividends, balances) as a table. US-listed companies only; a foreign listing or a fund has none.",
      z.object({ ticker: z.string().regex(/^[A-Za-z][A-Za-z0-9.-]{0,9}$/) }),
      async ({ ticker }) => (input.edgar ? input.edgar(ticker.toUpperCase()) : "Filings cannot be read here."),
    ),
    tool(
      "propose_lesson",
      "Propose a standing instruction for the owner to approve, when their methodology does not say how to judge what they asked. One sentence, in their vocabulary, testable where possible. Never treat it as approved.",
      z.object({ lesson: z.string().min(10).max(600), reason: z.string().min(1).max(600) }),
      async ({ lesson, reason }) => {
        if (lessons.length >= 3) return "Three lessons per answer at most; this one was not recorded.";
        lessons.push({ text: lesson, reason });
        return "Recorded as a proposal. The owner will see it and may approve it; until then it is not in force.";
      },
    ),
  ];
  const byName = new Map(tools.map((t) => [t.name, t]));
  const definitions = tools.map(toolDefinition);

  const prompt: PromptInput = { methodology: input.methodology, setup: input.setup, book: input.book, lessons: input.lessons, today: input.today, studies: input.corpus.research?.studies.length ?? 0, reports: input.corpus.reports?.reports.length ?? 0 };
  const system = systemPrompt(prompt);
  // The thread's earlier turns as plain text, then the question; the API takes consecutive turns of one role as one.
  const messages: ModelRequest["messages"] = [...input.history.map((t) => ({ role: t.role === "person" ? ("user" as const) : ("assistant" as const), content: t.text })), { role: "user", content: input.question }];
  while (messages[0]?.role === "assistant") messages.shift();

  const trace: TraceStep[] = [];
  let rounds = 0;
  for (let step = 0; ; step += 1) {
    const answer = await send({ model, max_tokens: ANALYST_MAX_TOKENS, system, tools: definitions, tool_choice: { type: "auto" }, messages: [...messages] });
    rounds += 1;
    const calls = answer.content.filter((b) => b.type === "tool_use");
    if (answer.stop_reason !== "tool_use" || !calls.length) {
      const text = textOf(answer.content);
      return { text: text || "The analyst returned no text. Ask again, or more narrowly.", trace: trace.slice(0, 16), figures, lessons, rounds };
    }
    if (step >= MAX_STEPS) throw new AnalystLimitError();
    // Every call the turn made is answered in the next turn, in order, a failed one as an error result, never dropped.
    const results: Block[] = [];
    for (const call of calls) {
      const name = String(call.name ?? "");
      const id = String(call.id ?? "");
      const found = byName.get(name);
      const parsed = found?.schema.safeParse(call.input ?? {});
      let content: string;
      let failed = false;
      if (!found) {
        content = `There is no tool named ${name}.`;
        failed = true;
      } else if (!parsed?.success) {
        content = `The input did not fit ${name}: ${parsed!.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ").slice(0, 600)}`;
        failed = true;
      } else {
        try {
          content = await found.run(parsed.data as never);
        } catch (e) {
          content = `${name} could not run: ${e instanceof Error ? e.message.slice(0, 300) : "unknown error"}`;
          failed = true;
        }
      }
      trace.push(traceStep(name, call.input, content));
      results.push({ type: "tool_result", tool_use_id: id, content, ...(failed ? { is_error: true } : {}) });
    }
    messages.push({ role: "assistant", content: answer.content });
    messages.push({ role: "user", content: results });
  }
}
