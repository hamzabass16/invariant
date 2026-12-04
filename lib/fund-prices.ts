import type { Book } from "@/lib/holdings";

/**
 * The day's move of a fund named only by its ISIN (a Luxembourg SICAV bought
 * from its manager, say). Such a fund has no exchange listing, so the price
 * feed has no close for it and its Today column stayed blank. Its daily price
 * is published by ISIN (Hamza, 4 Dec 2026, from the family office copy):
 * Yahoo Finance lists most under a fund id it finds by ISIN, and the FT's fund
 * pages carry them by ISIN and currency. Both are read and the later price is
 * taken, as either can lag a day; a price more than two working days old is
 * no move at all. Only the ISIN and the holding's currency are sent, never an
 * amount or a name (`loadFundDay` in lib/markets-feed.ts reads them).
 *
 * The last published move becomes the holding's dayChange, which the Today
 * column reads as a broker's own change (lib/positions.ts). Pure: the
 * answers in, the move out.
 */

/** A fund's last move: percent, the day of the price, and where it was read. */
export type FundDay = { pct: number; date: string; source: "Yahoo Finance" | "FT" };

/** Working days a published price may be behind and still stand as today's move (a NAV comes out the day after). */
export const FUND_STALE_WORKING_DAYS = 2;

export const isIsin = (s: string): boolean => /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(s.trim().toUpperCase());

/** Working days (Monday to Friday) after a price's day up to now: 0 on its day, 1 the next working day. */
function workingDaysSince(date: string, now: number): number {
  const day = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(day)) return Infinity;
  let n = 0;
  for (let t = day + 86_400_000; t <= now; t += 86_400_000) if (![0, 6].includes(new Date(t).getUTCDay())) n += 1;
  return n;
}

/** Whether a fund's last move is recent enough to stand as today's. */
export function isCurrent(day: FundDay, now: number): boolean {
  return workingDaysSince(day.date, now) <= FUND_STALE_WORKING_DAYS;
}

/** The holding's change since the price before, in its own currency, from the fund's move in percent. */
export function dayChangeOf(value: number, pct: number): number {
  return Math.round((value - value / (1 + pct / 100)) * 100) / 100;
}

/** The later of two reads (one site can lag a day behind the fund's last price); Yahoo's on the same day, as it gives more digits. */
export function fresher(yahoo: FundDay | null, ft: FundDay | null): FundDay | null {
  if (!yahoo || !ft) return yahoo ?? ft;
  return ft.date > yahoo.date ? ft : yahoo;
}

/** The funds in a book the published prices can give a day to: shares or funds named by an ISIN whose statement carries no change of its own. */
export function fundsToPrice(book: Book): { isin: string; currency: string }[] {
  const out = new Map<string, { isin: string; currency: string }>();
  for (const h of book.holdings) {
    const isin = h.symbol.trim().toUpperCase();
    if (!["equity", "etf", "other"].includes(h.assetClass) || !isIsin(isin) || typeof h.dayChange === "number") continue;
    out.set(fundKey(isin, h.currency), { isin, currency: h.currency });
  }
  return [...out.values()];
}

export const fundKey = (isin: string, currency: string) => `${isin}:${currency}`;

/** The book with each fund given its last move where one is known and current; every other holding as it was. */
export function withFundDays(book: Book, days: ReadonlyMap<string, FundDay | null>, now: number): Book {
  const holdings = book.holdings.map((h) => {
    const isin = h.symbol.trim().toUpperCase();
    if (!["equity", "etf", "other"].includes(h.assetClass) || !isIsin(isin) || typeof h.dayChange === "number") return h;
    const day = days.get(fundKey(isin, h.currency));
    return day && isCurrent(day, now) ? { ...h, dayChange: dayChangeOf(h.value, day.pct) } : h;
  });
  return { ...book, holdings };
}

/** Yahoo's fund id among its search answers for an ISIN: the first fund or ETF; null for anything else. */
export function yahooFundIdOf(json: unknown): string | null {
  const quotes = (json as { quotes?: unknown } | null)?.quotes;
  if (!Array.isArray(quotes)) return null;
  for (const q of quotes as { symbol?: unknown; quoteType?: unknown }[]) {
    if (typeof q?.symbol === "string" && (q.quoteType === "MUTUALFUND" || q.quoteType === "ETF")) return q.symbol;
  }
  return null;
}

/** A fund's last two daily prices off Yahoo's chart; null unless it is priced in the holding's currency. */
export function yahooFundDayOf(json: unknown, currency: string): FundDay | null {
  const r = (json as { chart?: { result?: { meta?: { currency?: string }; timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } } | null)?.chart?.result?.[0];
  if (!r || r.meta?.currency !== currency) return null;
  const closes = r.indicators?.quote?.[0]?.close ?? [];
  const points = (Array.isArray(r.timestamp) ? r.timestamp : []).map((t, i) => ({ t, v: closes[i] })).filter((p): p is { t: number; v: number } => typeof p.v === "number" && p.v > 0);
  if (points.length < 2) return null;
  const [before, last] = points.slice(-2);
  return { pct: Math.round((last.v / before.v - 1) * 1e6) / 1e4, date: new Date(last.t * 1000).toISOString().slice(0, 10), source: "Yahoo Finance" };
}

/** Reads "Today's Change ... 0.96 / 0.87%" off an FT fund page, and the day from its "as of" line; a move with no day is none. */
export function ftDayOf(page: string): FundDay | null {
  const text = page.replace(/<[^>]+>/g, " ").replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, " ");
  const m = /Today's Change\s+[-+]?[\d,.]+\s*\/\s*([-+]?[\d.]+)%/.exec(text);
  if (!m) return null;
  const pct = Number(m[1]);
  if (!Number.isFinite(pct)) return null;
  const asOf = /as of ([A-Z][a-z]{2}) (\d{1,2}) (\d{4})/.exec(text);
  const at = asOf ? Date.parse(`${asOf[1]} ${asOf[2]} ${asOf[3]} UTC`) : NaN;
  if (!Number.isFinite(at)) return null;
  return { pct, date: new Date(at).toISOString().slice(0, 10), source: "FT" };
}
