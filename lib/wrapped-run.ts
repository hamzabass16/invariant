import "server-only";

import { lastBreachEnd } from "@/lib/community-run";
import { fillsOf } from "@/lib/trades";
import { LISTED_FOR_DAY } from "@/lib/ontology";
import { loadCloses } from "@/lib/markets-feed";
import { resonanceOf } from "@/lib/resonance";
import { deriveScreens } from "@/lib/screen-data";
import { SyncError } from "@/lib/sync-error";
import { daysBetween } from "@/lib/time";
import type { Workspace } from "@/lib/workspace";
import { defaultYear, EMPTY_WRAPPED, needsMaking, withYear, wrappedFileSchema, wrappedOf, WRAPPED_VERSION, type WrappedFile, type WrappedYear } from "@/lib/wrapped";

export type WrappedRead = {
  /** The year shown, or null when the book cannot tell one. */
  wrapped: WrappedYear | null;
  /** The years kept, newest first, for the switch. */
  years: number[];
  /** True when this read made the year again after its last close, so the page can say it changed. */
  revised: boolean;
  /** A sentence when the vault could not be read or written; the year is still shown. */
  error: string | null;
};

/**
 * The person's Wrapped for a year (lib/wrapped.ts): the kept one from the
 * vault's `wrapped` file, else made now from the whole book, every portfolio
 * together, and kept, so the story stays the same each time it is opened.
 * Once the book holds the year's last close, a year kept before it is made
 * once more as final, and the page says it changed. The demo makes it from
 * the showcase each time and keeps nothing.
 */
export async function wrappedFor(ws: Workspace, asked: number | null, today: string, now: Date): Promise<WrappedRead> {
  const book = ws.fullBook ?? ws.book;
  const year = asked ?? defaultYear(today);
  if (!book) return { wrapped: null, years: [], revised: false, error: null };

  let file: WrappedFile = EMPTY_WRAPPED;
  let error: string | null = null;
  const vault = ws.mode === "demo" ? null : await import("@/lib/vault").then((v) => v.openVault()).catch((e: unknown) => {
    if (!(e instanceof SyncError)) throw e;
    error = e.message;
    return null;
  });
  if (vault) {
    try {
      file = (await vault.readJson("wrapped", wrappedFileSchema)) ?? EMPTY_WRAPPED;
    } catch (e) {
      if (!(e instanceof SyncError)) throw e;
      error = e.message;
    }
  }
  const kept = file.years.find((y) => y.year === year && y.version === WRAPPED_VERSION) ?? null;
  const due = needsMaking(kept, year, book.asOf);
  if (!due) return { wrapped: kept, years: yearsOf(file), revised: false, error };

  const made = await makeYear(ws, book, year, today, now);
  if (!made) return { wrapped: kept, years: yearsOf(file), revised: false, error };
  const wrapped: WrappedYear = due === "final" && kept ? { ...made, revisedAt: now.toISOString() } : made;
  if (vault && !error) {
    try {
      file = withYear(file, wrapped);
      await vault.writeJson("wrapped", file);
    } catch (e) {
      if (!(e instanceof SyncError)) throw e;
      error = e.message;
    }
  }
  return { wrapped: file.years.find((y) => y.year === year) ?? wrapped, years: yearsOf(file).length ? yearsOf(file) : [year], revised: due === "final" && !!kept, error };
}

/**
 * The years kept in the vault's `wrapped` file, newest first, for Account
 * settings' Your recaps (Hamza, 19 Dec 2026: "saved somewhere ... for
 * someone to always be able to have access"). Reads, never makes. The demo
 * keeps none, so it lists the year it would tell.
 */
export async function keptRecapYears(ws: Workspace, today: string): Promise<{ years: number[]; error: string | null }> {
  if (ws.mode === "demo") return { years: ws.fullBook ?? ws.book ? [defaultYear(today)] : [], error: null };
  try {
    const vault = await import("@/lib/vault").then((v) => v.openVault());
    const file = (await vault.readJson("wrapped", wrappedFileSchema)) ?? EMPTY_WRAPPED;
    return { years: yearsOf(file), error: null };
  } catch (e) {
    if (!(e instanceof SyncError)) throw e;
    return { years: [], error: e.message };
  }
}

const yearsOf = (file: WrappedFile) => file.years.map((y) => y.year).sort((a, b) => b - a);

/** Works the year out: the closes of every listed symbol held or traded in it, SPY and QQQ, the sectors, the rules kept today and the clean streak. */
async function makeYear(ws: Workspace, book: NonNullable<Workspace["fullBook"]>, year: number, today: string, now: Date): Promise<WrappedYear | null> {
  const from = `${year - 1}-12-20`;
  const symbols = new Set<string>(["SPY", "QQQ"]);
  for (const h of book.holdings) if (LISTED_FOR_DAY.has(h.assetClass)) symbols.add(h.symbol.toUpperCase());
  for (const f of fillsOf(book)) if (f.date >= from && !/\s/.test(f.symbol)) symbols.add(f.symbol.toUpperCase());
  // The morning run's wait: a Wrapped is kept once made, so it is made from every close, not the ones that came back in time.
  const closes = await loadCloses([...symbols].join(","), today, "full", Math.max(daysBetween(from, today) + 7, 30));

  const sectors: Record<string, string | null> = {};
  for (const [k, e] of Object.entries(ws.filings?.bySymbol ?? {})) sectors[k.toUpperCase()] = e.sector ?? null;
  for (const h of book.holdings) if (h.sector) sectors[h.symbol.toUpperCase()] = h.sector;

  const setup = ws.baseSetup;
  const m = setup?.methodology ?? null;
  const data = m && setup ? deriveScreens({ book, methodology: m, inputs: setup.inputs, shown: ws.shown, filings: ws.filings, decisions: ws.decisions, preferences: ws.preferences }, today) : null;
  const r = data ? resonanceOf(data.findings, data.todo, data.notices) : null;
  return wrappedOf({
    book,
    year,
    closes: closes.series,
    sectors,
    decisions: ws.decisions,
    rules: r && r.measured > 0 ? { kept: r.kept, measured: r.measured } : null,
    clean: r && m ? { since: lastBreachEnd(ws.alerts, m, now.toISOString()), breachesNow: r.breaches } : null,
    methodology: m?.name ?? null,
    currency: setup?.baseCurrency ?? book.fx.base,
    now: now.toISOString(),
  });
}
