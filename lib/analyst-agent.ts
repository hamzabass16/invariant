import "server-only";

import { ANALYST_MODEL } from "@/lib/analyst";
import { AnalystLimitError, runAnalyst, type AnalystInput, type AnalystOutput } from "@/lib/analyst-graph";
import { factsText } from "@/lib/edgar-facts";
import { callModel } from "@/lib/methodology-draft";
import { modelFor, providerLooksValid, type ModelProvider, type ModelRequest } from "@/lib/model-provider";
import type { EdgarContact } from "@/lib/preferences";
import { SyncError } from "@/lib/sync-error";

/**
 * Where the analyst's loop (lib/analyst-graph.ts) meets the model: each turn
 * is one callModel, the call every other agent makes (Hamza, 4 Dec 2026: one
 * runtime for the whole hierarchy, no LangChain). So each turn is held to the
 * person's monthly cap and metered, gated by the Analyst's switch and ceiling
 * and counted on the agents' ledger, sent with its prompt cached, to the
 * tier's newest model and back to the one written when that refuses, and
 * read back in one shape whatever the provider. The key never reaches this
 * file. Filings are read through lib/edgar.ts, the only EDGAR path, and only
 * with the SEC contact the person confirmed; without one the tool says so and
 * the SEC is never called. The demo never reaches this file.
 */
export async function askAnalyst(provider: ModelProvider, input: Omit<AnalystInput, "edgar">, edgarContact: EdgarContact | null): Promise<AnalystOutput> {
  if (!providerLooksValid(provider)) throw new SyncError("The AI is not set up on this deployment yet.", "no usable provider");
  const tag = { agent: "analyst", step: "plan", subject: "question" };
  const model = provider.kind === "anthropic" ? modelFor(provider, process.env.ANTHROPIC_ANALYST_MODEL || ANALYST_MODEL) : modelFor(provider, "");
  const send = (body: ModelRequest) => callModel(provider, body, tag);
  const edgar = async (ticker: string) => {
    const { lookupCompany, companyFacts, NO_CONTACT } = await import("@/lib/edgar");
    if (!edgarContact) return NO_CONTACT;
    const found = await lookupCompany(ticker, edgarContact);
    if (!found) return `SEC EDGAR lists no company under ${ticker}, by ticker or by name; a foreign listing or a fund has no filings there.`;
    return `${found.title} (${found.ticker})\n${factsText(await companyFacts(found.cik, edgarContact))}`;
  };
  try {
    return await runAnalyst(send, model, { ...input, edgar });
  } catch (e) {
    if (e instanceof AnalystLimitError) throw new SyncError(e.message, "analyst step cap");
    // callModel words every failure of the model service as a sentence, without the key.
    if (e instanceof SyncError) throw e;
    const detail = `analyst failed: ${e instanceof Error ? `${e.name}: ${e.message.slice(0, 160)}` : "unknown"}`;
    throw new SyncError("The analyst could not finish this question. Nothing was kept; try again or ask more narrowly.", detail);
  }
}
