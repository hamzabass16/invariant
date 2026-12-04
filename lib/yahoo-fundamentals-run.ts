import "server-only";

import { factsTable, fundamentalsOf, studyTable, ttmEpsHistory, ttmPerShareHistory } from "@/lib/edgar-facts";
import { quartersOf } from "@/lib/earnings";
import type { FilingEntry } from "@/lib/filings";
import { flowFromFacts } from "@/lib/income-flow";
import { listingRate, loadYahooFundamentals } from "@/lib/markets-feed";
import { YAHOO_SECTOR_BASIS, YAHOO_SOURCE_NOTE, yahooNotes } from "@/lib/yahoo-fundamentals";

/**
 * A filings entry for a company the SEC does not list, from Yahoo Finance's
 * fundamentals (lib/yahoo-fundamentals.ts), read the same way as the SEC's
 * facts and marked `source: "yahoo"`. The price is the book's when it holds
 * the company, else Yahoo's last close, carried into the figures' currency
 * at the day's rate. What only the SEC gives (insiders, segments, revenue by
 * geography, FINRA's short interest) is said to be missing. An entry with an
 * error when Yahoo has nothing either, so the page says plainly that neither
 * source has it.
 */
export async function yahooFilingEntry(symbol: string, held: { price: number | null; currency: string | null } | null, today: string, readAt: string): Promise<FilingEntry> {
  const got = await loadYahooFundamentals(symbol);
  if ("problem" in got) return { symbol, ticker: null, cik: null, name: null, readAt, latestQuarter: null, values: {}, notes: [], error: `neither source has it: the SEC lists no company under this symbol; ${got.problem.replace(/\.$/, "")}`.slice(0, 400), source: "yahoo" };
  const full = factsTable(got.facts.facts);
  const table = got.facts.quarters ? full : factsTable(got.facts.annualOnly);
  const price = held?.price ?? got.price;
  const priceCurrency = held?.price ? held.currency : got.priceCurrency;
  const rate = await listingRate(priceCurrency, table.currency, today);
  const f = fundamentalsOf(table, price, priceCurrency, rate.fx);
  if (rate.fx === null && rate.note) f.notes.push(`pe_ratio, dividend_yield_pct: ${rate.note}`);
  const notes = [YAHOO_SOURCE_NOTE, ...got.facts.notes, ...yahooNotes(f.notes), "insiders, short interest, segments and geography: the SEC's and FINRA's alone, so none for a company that does not file with the SEC"];
  return {
    symbol,
    ticker: symbol,
    cik: null,
    name: got.name,
    readAt,
    latestQuarter: table.latestQuarter,
    period: table.period,
    industry: got.industry,
    sector: got.sector,
    sectorBasis: got.sector ? YAHOO_SECTOR_BASIS : null,
    epsTtm: ttmEpsHistory(table),
    perShareTtm: ttmPerShareHistory(table),
    perShareCurrency: table.currency,
    years: studyTable(full),
    quarters: quartersOf(full, [])?.table ?? null,
    flows: { quarter: flowFromFacts(full, "quarter"), ttm: flowFromFacts(table, "ttm") },
    values: Object.fromEntries(Object.entries(f.values).map(([k, v]) => [k, v ?? null])),
    notes: notes.slice(0, 30),
    error: null,
    source: "yahoo",
    priceCurrency: got.priceCurrency,
  };
}
