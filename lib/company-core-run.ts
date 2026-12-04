import "server-only";

import { withAgentLedger } from "@/lib/agent-ledger";
import { coreCandidate, coreNeedsRead, coreRequestBody, coreSection, companyCoreSchema, CORE_MODEL, CORE_VERSION, failedCore, parseCoreResponse, type CompanyCore } from "@/lib/company-core";
import { operatorEmails } from "@/lib/deployment";
import { annualReport, lookupCompany, operatorContact } from "@/lib/edgar";
import { providerFor } from "@/lib/hosted-model";
import { loadMarketDay } from "@/lib/markets-feed";
import { callModel } from "@/lib/methodology-draft";
import { modelFor, type ModelProvider, type ModelRequest } from "@/lib/model-provider";
import type { EdgarContact } from "@/lib/preferences";
import { keepSharedFigures, registryAvailable, sharedFigures } from "@/lib/registry";
import { universeOf } from "@/lib/screener";
import { SyncError } from "@/lib/sync-error";
import type { Vault } from "@/lib/vault";
import { firstInWindow } from "@/lib/wake-run";

export type CoreRun = { read: number; failed: number; checked: number; sentence: string };

/** A company page asks for its own read at most this often, across every instance. */
const PAGE_READ_WINDOW_MS = 10 * 60_000;

/** The core businesses kept for everyone, by symbol (all, or those named); one that fails its schema is left out. Empty with no registry. */
export async function keptCores(symbols?: readonly string[]): Promise<Record<string, CompanyCore>> {
  if (!registryAvailable()) return {};
  const rows = await sharedFigures("core", symbols?.map((s) => s.toUpperCase()));
  const out: Record<string, CompanyCore> = {};
  for (const r of rows) {
    const e = companyCoreSchema.safeParse(r.entry);
    if (e.success) out[r.symbol] = e.data;
  }
  return out;
}

/** The core business kept for one company, or null; a registry that cannot be read is null too, so the page never fails on it. */
export async function coreFor(symbol: string): Promise<CompanyCore | null> {
  try {
    return (await keptCores([symbol]))[symbol.toUpperCase()] ?? null;
  } catch {
    return null;
  }
}

type Outcome = "read" | "failed" | "checked" | "none";

const modelOf = (provider: ModelProvider) => modelFor(provider, process.env.ANTHROPIC_CORE_MODEL || CORE_MODEL);

/**
 * One company: its latest annual report from the SEC, read again only when
 * it is newer than the one kept; its business section to the model, every
 * answer checked against the text (lib/company-core.ts); kept for everyone.
 * A failed read keeps the last good one, marked to be tried again.
 */
async function readOne(symbol: string, name: string, kept: CompanyCore | null, provider: ModelProvider, contact: EdgarContact): Promise<Outcome> {
  const at = new Date().toISOString();
  const keep = (entry: CompanyCore) => keepSharedFigures("core", [{ symbol, entry, readAt: at }]);
  let filing: Awaited<ReturnType<typeof annualReport>> = null;
  try {
    const row = await lookupCompany(symbol, contact);
    if (!row) {
      await keep(failedCore(kept, symbol, null, at, "The SEC's list carries no company under this ticker, so there is no annual report to describe it from."));
      return "failed";
    }
    filing = await annualReport(row.cik, contact, kept && !kept.error && (kept.version ?? 0) >= CORE_VERSION ? kept.accession : null);
    if (!filing) {
      await keep(failedCore(kept, symbol, null, at, "The SEC lists no annual report (10-K, 20-F or 40-F) for this company, so its business is not described here."));
      return "failed";
    }
    if (kept && !coreNeedsRead(kept, filing.filing)) {
      await keep({ ...kept, checkedAt: at });
      return "checked";
    }
    if (!filing.text) return "none";
    const part = coreSection(filing.text, filing.filing.form);
    const model = modelOf(provider);
    const answer = await callModel(provider, coreRequestBody({ symbol, name: row.title || name }, filing.filing, part.text, model) as ModelRequest, { agent: "core_business", step: "read", subject: symbol });
    const parsed = parseCoreResponse(answer, part.text);
    if (!parsed.ok) {
      await keep(failedCore(kept, symbol, filing.filing, at, `Not read: ${parsed.reason}; tried again in two weeks.`));
      return "failed";
    }
    const notes = [parsed.note, part.cut ? "The business section is long, so it was read to a limit." : null, part.found ? null : "The report's business section could not be found, so its start was read."].filter(Boolean).join(" ");
    await keep(
      companyCoreSchema.parse({
        symbol,
        form: filing.filing.form,
        accession: filing.filing.accession,
        filed: filing.filing.filed,
        url: filing.url,
        readAt: at,
        checkedAt: at,
        model,
        summary: parsed.summary,
        customers: parsed.customers,
        market: parsed.market,
        segments: parsed.segments,
        different: parsed.different,
        dropped: parsed.dropped,
        note: notes ? notes.slice(0, 400) : null,
        error: null,
        failedAt: null,
        version: CORE_VERSION,
      }),
    );
    return "read";
  } catch (e) {
    if (!(e instanceof SyncError)) throw e;
    console.error(`[core] a company: ${e.logDetail ?? "failed"}`);
    await keep(failedCore(kept, symbol, filing?.filing ?? null, at, `${e.message} Tried again in two weeks.`));
    return "failed";
  }
}

const tally = (outs: Outcome[]) => ({ read: outs.filter((o) => o === "read").length, failed: outs.filter((o) => o === "failed").length, checked: outs.filter((o) => o === "checked").length });

/**
 * The core businesses read for everyone at the 05:00 UTC run (Hamza, 4 Dec
 * 2026): the S&P 500's and the Nasdaq-100's companies due, the largest
 * first, `max` at most and none started past `budgetMs`, each one call on
 * the deployment's key metered to the operator (the first of
 * OPERATOR_EMAILS), with the deployment's own SEC contact. Public filings
 * alone; nothing of anyone's book goes in the call.
 */
export async function readCores(now: Date, max: number, budgetMs: number): Promise<CoreRun> {
  const started = Date.now();
  const none = (sentence: string): CoreRun => ({ read: 0, failed: 0, checked: 0, sentence });
  if (!registryAvailable()) return none("The registry is not set up, so the companies' businesses are not read.");
  const contact = operatorContact();
  if (!contact) return none("This deployment names no contact for the SEC (SEC_CONTACT), so the companies' businesses are not read.");
  const owner = operatorEmails()[0] ?? null;
  const provider = owner ? await providerFor({ owner }) : null;
  if (!provider) return none(owner ? "The AI is not set up on this deployment yet, so the companies' businesses are not read." : "This deployment names no operator (OPERATOR_EMAILS), so the companies' businesses are not read.");
  const { day } = await loadMarketDay(now, "full");
  if (!day?.moves.length) return none("The S&P 500's list could not be read, so the businesses wait for the next run.");
  const kept = await keptCores();
  const due = universeOf(day).filter((u) => coreCandidate(kept[u.symbol], now)).slice(0, max);
  const outs: Outcome[] = [];
  for (const u of due) {
    if (Date.now() - started > budgetMs) break;
    outs.push(await readOne(u.symbol, u.name ?? u.symbol, kept[u.symbol] ?? null, provider, contact));
  }
  const t = tally(outs);
  return { ...t, sentence: due.length ? `Businesses: ${t.read} read${t.failed ? `, ${t.failed} not` : ""}${t.checked ? `, ${t.checked} unchanged` : ""}.` : "Businesses: none due." };
}

/**
 * On opening the app, the first company the person holds or watches whose
 * core business is due, one at most, on the deployment's key metered to
 * them, with their own SEC contact; kept for everyone. The ticker alone
 * leaves the vault.
 */
export async function coreOnOpen(vault: Vault, symbols: readonly string[], contact: EdgarContact, now: Date): Promise<CoreRun | null> {
  if (!registryAvailable() || !symbols.length) return null;
  const list = [...new Set(symbols.map((s) => s.toUpperCase()))];
  const kept = await keptCores(list);
  const symbol = list.find((s) => coreCandidate(kept[s], now));
  if (!symbol) return null;
  const provider = await providerFor(vault);
  if (!provider) return null;
  const t = tally([await readOne(symbol, symbol, kept[symbol] ?? null, provider, contact)]);
  return { ...t, sentence: t.read ? "Business: one read." : "Business: none read." };
}

/**
 * Whether opening a company's page should read its core business now: due,
 * and no page asked for it in the last ten minutes on any instance. The
 * read itself runs after the page is sent (`coreOnPage`).
 */
export async function coreDueOnPage(symbol: string, kept: CompanyCore | null, now: Date): Promise<boolean> {
  if (!registryAvailable() || !coreCandidate(kept, now)) return false;
  return firstInWindow(`core-read:${symbol.toUpperCase()}`, PAGE_READ_WINDOW_MS, now).catch(() => false);
}

/**
 * The company whose page was opened, read when its core business is due
 * (Hamza, 4 Dec 2026: no button as the only path), on the deployment's key
 * metered to the person who opened it, under their agents' switches and
 * ceilings, with their SEC contact; kept for everyone, so the next person
 * reads it at once. Run after the page is sent; never throws.
 */
export async function coreOnPage(symbol: string, kept: CompanyCore | null, contact: EdgarContact): Promise<void> {
  try {
    const { openVault } = await import("@/lib/vault");
    const vault = openVault();
    await withAgentLedger(
      () => vault,
      async () => {
        const provider = await providerFor(await vault);
        if (provider) await readOne(symbol.toUpperCase(), symbol.toUpperCase(), kept, provider, contact);
      },
    );
  } catch (e) {
    console.error(`[core] page read: ${e instanceof SyncError ? (e.logDetail ?? "failed") : "unexpected error"}`);
  }
}
