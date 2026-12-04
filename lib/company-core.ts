/**
 * The core business, from the company's own annual report (Hamza, 4 Dec
 * 2026: the company page opens with what the company does, in the order of
 * his stock template's first section, before the figures). The template asks:
 * the business summary, who its customer is, its market and segments, and
 * what makes it different; the investment thesis is the person's own, kept on
 * Theses, never the model's.
 *
 * Read once per annual report for everyone, on the deployment's key, from the
 * business section of the latest 10-K, 20-F or 40-F, and kept in the
 * registry's shared company_figures (kind `core`), so every person's page
 * draws the same reading. Each answer comes with the report's own sentence
 * behind it; the app keeps an answer only when that sentence is printed word
 * for word in the report and every figure the answer states is printed in it.
 * No web search, no forecast, no verdict.
 *
 * Pure: the shape, the part of the report read, the request, the parser and
 * what is due.
 */
import { z } from "zod";

import { latestAnnualOf, plainText, type AnnualFiling } from "@/lib/ecosystem";
import { MODELS } from "@/lib/models";
import { figuresIn, printedIn } from "@/lib/printed-figures";

export { latestAnnualOf };

/** The reading's shape: one kept under an earlier one is read again. */
export const CORE_VERSION = 1;
/** Characters of the business section given to the model; the risk factors are left out. */
export const CORE_MAX_CHARS = 60_000;
/** An answer's length in the app's words, and its quote's. */
export const CORE_WORDS_MAX = 700;
export const CORE_QUOTE_MIN = 20;
export const CORE_QUOTE_MAX = 400;
/** Segments or main lines of business kept. */
export const CORE_MAX_SEGMENTS = 6;
/** A failed read is tried again after this many days. */
export const CORE_RETRY_DAYS = 14;
/** From this many days after the report read, the SEC is asked for the next one, at most weekly. */
export const CORE_RECHECK_DAYS = 330;
export const CORE_CHECK_EVERY_DAYS = 7;
/** Companies read for everyone at the 05:00 UTC run. */
export const CORE_PER_RUN = 12;
/** Room for the model to think before it records: a reading cut at its length is no reading. */
export const CORE_MAX_TOKENS = 8000;
/** Summarising a business section, every sentence checked by the app: the fast tier. */
export const CORE_MODEL = MODELS.fast;

/** The template's questions, in its order (The Standardized Stock Template, The Core Business). */
export const CORE_QUESTIONS = {
  summary: "Business summary",
  customers: "Who's their customer?",
  market: "TAM and business segments",
  different: "What makes them different?",
  thesis: "What is the investment thesis?",
} as const;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const coreAnswerSchema = z.object({
  /** The answer in plain words. */
  words: z.string().min(1).max(CORE_WORDS_MAX),
  /** The report's own sentence behind it, copied exactly. */
  quote: z.string().max(CORE_QUOTE_MAX),
});
export type CoreAnswer = z.infer<typeof coreAnswerSchema>;

export const coreSegmentSchema = coreAnswerSchema.extend({ name: z.string().min(1).max(80) });
export type CoreSegment = z.infer<typeof coreSegmentSchema>;

export const companyCoreSchema = z.object({
  symbol: z.string(),
  form: z.string(),
  accession: z.string(),
  filed: z.string().nullable(),
  /** The report's page at the SEC. */
  url: z.string().nullable(),
  readAt: z.string(),
  /** When the SEC was last asked whether a newer report is filed. */
  checkedAt: z.string().nullable().optional(),
  model: z.string().nullable(),
  summary: coreAnswerSchema.nullable(),
  customers: coreAnswerSchema.nullable(),
  /** The size of a market it serves, only as the report states it. */
  market: coreAnswerSchema.nullable(),
  segments: z.array(coreSegmentSchema),
  different: coreAnswerSchema.nullable(),
  /** Answers the app dropped: a quote not printed in the report, or a figure the quote does not print. */
  dropped: z.number().int().min(0).default(0),
  note: z.string().max(400).nullable(),
  error: z.string().max(300).nullable().optional(),
  failedAt: z.string().nullable().optional(),
  version: z.number().int().optional(),
});
export type CompanyCore = z.infer<typeof companyCoreSchema>;

const SEP = String.raw`\s*[.:\-–—]?\s*\|?\s*`;
/** A heading's words as a pattern that bears a stray space inside a word ("IN FORMATION"), as a report's text can carry. */
const loose = (words: string) => words.split(" ").map((w) => w.split("").join(String.raw`\s?`)).join(String.raw`\s+`);
const LINE = String.raw`(?:^|\n)[ \t|]*`;
/** Where the business section starts, by form, as a heading at the start of a line; a heading may be split by a table cell's bar ("Item 1. | Business"). */
const STARTS: Record<string, RegExp> = {
  "10-K": new RegExp(`${LINE}item\\s*1${SEP}${loose("business")}\\b`, "gi"),
  "20-F": new RegExp(`${LINE}item\\s*4${SEP}${loose("information on the company")}`, "gi"),
  "40-F": /description\s+of\s+(?:the\s+)?business|general\s+development\s+of\s+the\s+business/gi,
};
/** Where it ends: a 10-K's risk factors or properties as a heading at the start of a line (a cross-reference inside a sentence is not one). */
const ENDS: Record<string, RegExp> = {
  "10-K": new RegExp(`${LINE}item\\s*(?:1a${SEP}${loose("risk factors")}|1b\\b|2${SEP}${loose("properties")})`, "gi"),
  "20-F": new RegExp(`${LINE}item\\s*(?:4a\\b|5${SEP}${loose("operating")})`, "gi"),
  "40-F": /risk\s+factors|dividends\s+and\s+distributions/gi,
};

/**
 * Drops the short lines a report repeats on every page (its running header,
 * a page's navigation), so an integrated annual report reads as its
 * paragraphs and a sentence is not broken by its page's header.
 */
export function withoutRunningHeads(text: string): string {
  const lines = text.split("\n");
  const count = new Map<string, number>();
  for (const l of lines) if (l.length <= 80) count.set(l, (count.get(l) ?? 0) + 1);
  return lines.filter((l) => l.length > 80 || (count.get(l) ?? 0) < 8).join("\n");
}

/**
 * The part of the report the model reads: the business section (Item 1 of a
 * 10-K to its risk factors, Item 4 of a 20-F), the longest span found so the
 * table of contents is skipped, its running heads dropped, capped at
 * `CORE_MAX_CHARS`, said so. With no section found (an annual report filed
 * whole as the 20-F, as ASML's), the report from its start.
 */
export function coreSection(text: string, form: string): { text: string; cut: boolean; found: boolean } {
  const start = STARTS[form] ?? STARTS["10-K"];
  const end = ENDS[form] ?? ENDS["10-K"];
  const ends = [...text.matchAll(new RegExp(end.source, "gi"))].map((m) => m.index ?? 0);
  let span: [number, number] | null = null;
  for (const m of text.matchAll(new RegExp(start.source, "gi"))) {
    const s = m.index ?? 0;
    const e = ends.find((x) => x > s) ?? text.length;
    if (!span || e - s > span[1] - span[0]) span = [s, e];
  }
  const found = !!span && span[1] - span[0] > 2000;
  const main = withoutRunningHeads(found ? text.slice(span![0], span![1]) : text).replace(/^[\s|]+/, "");
  const cut = main.length > CORE_MAX_CHARS;
  return { text: cut ? main.slice(0, CORE_MAX_CHARS) : main, cut, found };
}

const answer = z.object({
  words: z.string().describe("The answer in plain words a newcomer understands, one to four sentences."),
  quote: z.string().describe("The report's own sentence that says it, copied character for character, at most 400 characters."),
});
const segmentAnswer = answer.extend({ name: z.string().describe("The segment or line of business as the report names it.") });
const answerSchema = z.object({
  summary: answer.optional().describe("Business summary: what the company does and how it makes its money."),
  customers: answer.optional().describe("Who's their customer: who pays it, by type (consumers, businesses, governments, other companies) and, where the report says, which industries."),
  market: answer.optional().describe("The size of a market it serves, only when the report itself states one; left out otherwise."),
  segments: z.array(segmentAnswer).optional().describe(`Its reporting segments, else its main lines of business, a sentence each, at most ${CORE_MAX_SEGMENTS}.`),
  different: answer.optional().describe("What makes them different: what the report says sets it apart from its competitors, said as the company's own claim."),
  note: z.string().optional().describe("One sentence when the report leaves a question unanswered, saying which."),
});

/** One call, no web search: the business section and one tool to record the answers. */
export function coreRequestBody(company: { symbol: string; name: string }, filing: Pick<AnnualFiling, "form" | "filed">, text: string, model = CORE_MODEL): Record<string, unknown> {
  const schema = z.toJSONSchema(answerSchema, { target: "draft-7", unrepresentable: "any" }) as Record<string, unknown>;
  delete schema.$schema;
  return {
    model,
    max_tokens: CORE_MAX_TOKENS,
    system: `You read the business section of a company's annual report and answer the first questions of a stock research template, for the top of a page about the company: what it does, who its customer is, the size of the market it serves and its segments, and what sets it apart.

Rules:
- Answer only from the text given. Never from what you know of the company, never a figure the text does not print, never a forecast, an opinion of the shares or advice.
- words: plain sentences a newcomer understands, in the present tense, naming the company by its name. No marketing adjectives the report uses about itself unless said as its claim ("the company says ...").
- quote: the report's sentence that supports the answer, copied character for character, at most 400 characters; cut to the part that says it rather than rewording. Every number in words must be printed in its quote.
- market: only when the report states the size of a market it serves; leave it out otherwise.
- segments: the segments it reports, else its main lines of business; at most ${CORE_MAX_SEGMENTS}.
- different: what the report itself says sets it apart from its competitors (its strengths, its scale, its technology), said as the company's own claim.
- Leave out an answer the text does not give, and say which in note.
Your whole answer is one call to record_core_business; write nothing outside it.`,
    tools: [{ name: "record_core_business", description: "Record the answers, each with the report's own sentence behind it.", input_schema: schema }],
    tool_choice: { type: "auto" },
    messages: [{ role: "user", content: [{ type: "text", text: `${company.name} (${company.symbol}), ${filing.form}${filing.filed ? ` filed ${filing.filed}` : ""}, business section:\n\n${text}` }] }],
  };
}

export type CoreParse = { ok: true; summary: CoreAnswer | null; customers: CoreAnswer | null; market: CoreAnswer | null; segments: CoreSegment[]; different: CoreAnswer | null; dropped: number; note: string | null } | { ok: false; reason: string };

const clean = (s: string, max: number) => s.trim().replace(/\s+/g, " ").slice(0, max);

/** Text as a quote is looked for in it: plain, with no spaces at all, since a report's text can carry a stray space inside a word ("ASM L"). */
export const squeezed = (s: string) => plainText(s).replace(/ /g, "");

/** An answer kept only when its quote is printed in the report and every figure its words state is printed in the quote. */
function checked(raw: unknown, plain: string): CoreAnswer | null {
  const m = answer.safeParse(raw);
  if (!m.success) return null;
  const words = clean(m.data.words, CORE_WORDS_MAX);
  const quote = clean(m.data.quote, CORE_QUOTE_MAX + 1);
  if (!words || quote.length < CORE_QUOTE_MIN || quote.length > CORE_QUOTE_MAX || !plain.includes(squeezed(quote))) return null;
  if (figuresIn(words).some((f) => !printedIn(f, [quote]))) return null;
  return { words, quote };
}

/**
 * Reads the answer item by item: an answer whose quote is not printed in the
 * text it was given, or whose words state a figure the quote does not print,
 * is dropped and counted; one bad answer never costs the rest. An answer with
 * no call is no reading; a call with no business summary is none either.
 */
export function parseCoreResponse(body: unknown, text: string): CoreParse {
  const content = (body as { content?: { type: string; name?: string; input?: unknown }[]; stop_reason?: string } | null)?.content;
  const call = content?.find((c) => c.type === "tool_use" && c.name === "record_core_business");
  if (!call) return { ok: false, reason: (body as { stop_reason?: string } | null)?.stop_reason === "max_tokens" ? "the answer ran past its length before it recorded the reading" : "the model answered in words instead of recording the reading" };
  const raw = (call.input ?? {}) as Record<string, unknown>;
  const plain = squeezed(text);
  let dropped = 0;
  const one = (key: "summary" | "customers" | "market" | "different") => {
    if (raw[key] === undefined || raw[key] === null) return null;
    const a = checked(raw[key], plain);
    if (!a) dropped++;
    return a;
  };
  const summary = one("summary");
  const customers = one("customers");
  const market = one("market");
  const different = one("different");
  const segments: CoreSegment[] = [];
  for (const item of Array.isArray(raw.segments) ? raw.segments : []) {
    const name = typeof (item as { name?: unknown })?.name === "string" ? clean((item as { name: string }).name, 80) : "";
    const a = checked(item, plain);
    if (!a || !name || segments.length >= CORE_MAX_SEGMENTS || segments.some((s) => plainText(s.name) === plainText(name))) {
      dropped++;
      continue;
    }
    segments.push({ name, ...a });
  }
  if (!summary) return { ok: false, reason: dropped ? "its business summary did not match the report's own words" : "it gave no business summary" };
  const said = typeof raw.note === "string" ? clean(raw.note, 400) : "";
  // The note is the model's own sentence: kept only when every figure it states is printed in the report.
  const note = said && figuresIn(said).every((f) => printedIn(f, [text])) ? said : null;
  return { ok: true, summary, customers, market, segments, different, dropped, note };
}

const days = (now: Date, at: string | null | undefined, n: number) => !at || now.getTime() - Date.parse(at) >= n * 86_400_000;

/** Whether the SEC should be asked about a company: never read, a failed read past its wait, an earlier shape, or a year on from the report read (asked weekly from then). */
export function coreCandidate(kept: CompanyCore | null | undefined, now: Date): boolean {
  if (!kept) return true;
  if (kept.error) return days(now, kept.failedAt ?? kept.readAt, CORE_RETRY_DAYS);
  if ((kept.version ?? 0) < CORE_VERSION) return days(now, kept.failedAt, CORE_RETRY_DAYS);
  if (!days(now, kept.filed ?? kept.readAt, CORE_RECHECK_DAYS)) return false;
  return days(now, kept.checkedAt ?? kept.readAt, CORE_CHECK_EVERY_DAYS) && days(now, kept.failedAt, CORE_RETRY_DAYS);
}

/** Whether the report the SEC lists now must be read: none kept, a failed one, an earlier shape or a newer report. */
export function coreNeedsRead(kept: CompanyCore | null | undefined, latest: AnnualFiling): boolean {
  return !kept || !!kept.error || (kept.version ?? 0) < CORE_VERSION || kept.accession !== latest.accession;
}

/** A read that failed: over a good one, the good one marked to be tried again; else the failure, said in a sentence. */
export function failedCore(kept: CompanyCore | null | undefined, symbol: string, filing: AnnualFiling | null, at: string, reason: string): CompanyCore {
  if (kept && !kept.error) return { ...kept, failedAt: at };
  return companyCoreSchema.parse({ symbol, form: filing?.form ?? "", accession: filing?.accession ?? "", filed: filing?.filed && DAY.test(filing.filed) ? filing.filed : null, url: null, readAt: at, model: null, summary: null, customers: null, market: null, segments: [], different: null, dropped: 0, note: null, error: reason.slice(0, 300), failedAt: at, version: CORE_VERSION });
}

/** What the brief's first part says without a reading: why, in a sentence. */
export function coreWaiting(core: CompanyCore | null, opts: { demo: boolean; registry: boolean; contact: boolean; reading: boolean }): string {
  if (opts.demo) return "The demo reads no annual report, so it describes no business.";
  if (!opts.registry) return "This deployment keeps no shared readings, so the business is not read.";
  if (core?.error && !opts.reading) return core.error;
  if (opts.reading) return "Being read from the company's latest annual report now; it appears here in a minute.";
  if (!opts.contact) return "Confirm the contact the SEC will see, on Setup under Company filings, and the business is read from the company's annual report when its page is opened.";
  return "Read from the company's latest annual report: the S&P 500 and the Nasdaq-100 at the morning run, and any other company when its page is opened.";
}
