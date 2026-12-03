/**
 * The book against the person's own fair values (Hamza, 4 Nov 2026: "for each
 * holding of mine the current market price relative to the fair value that
 * I've set ... then aggregate all of these: am I undervalued, overvalued, at
 * value?"). Pure. The fair value is the base case of the record's own
 * valuation (`ownValuation`, kept by the Valuation calculator's Keep on a
 * thesis, by write_thesis or by hand on Records), per share in the price's
 * own currency; the low and high are the bear and bull. The book's reading
 * weighs each holding by what it is worth today: its fair value is each
 * holding's value times its base over its price. Every gap is the price over
 * the fair value (Hamza, 1 Dec 2026, as on the Dashboard's grid): negative
 * while the price is under it, positive while over. The person's arithmetic,
 * never the app's forecast and never a verdict.
 */

/** Within this many percent of the base either way, a price is at value. */
export const AT_VALUE_PCT = 5;
/** A valuation set longer ago than this is marked as old. */
export const STALE_VALUATION_DAYS = 365;

export type FairBand = "under" | "at" | "over";
export const BAND_LABEL: Record<FairBand, string> = { under: "Under your fair value", at: "At your fair value", over: "Over your fair value" };
/** Where the price sits among the bear, base and bull. */
export type FairZone = "below_low" | "low_base" | "base_high" | "above_high";
export const ZONE_LABEL: Record<FairZone, string> = { below_low: "under your bear case", low_base: "between your bear and base", base_high: "between your base and bull", above_high: "over your bull case" };

export type OwnValuation = { low: number | null; base: number; high: number | null; asOf: string; basis: string | null };

export type FairInput = { symbol: string; name: string; value: number; price: number | null; currency: string | null; own: OwnValuation | null };

export type FairRow = {
  symbol: string;
  name: string;
  value: number;
  /** Share of the valued holdings' worth, in percent. */
  weightPct: number;
  price: number;
  currency: string | null;
  own: OwnValuation;
  /** The price as a share of the base, in percent (87 is 13% below it). */
  pctOfBase: number;
  /** The price against the base, in percent (−20 is 20% under it). */
  gapPct: number;
  /** The holding's worth today less its worth at the base (negative while under it). */
  gapMoney: number;
  band: FairBand;
  zone: FairZone | null;
  stale: boolean;
};

export type FairCase = { fair: number; gapPct: number; gapMoney: number; band: FairBand; atBase: number };

export type FairBook = {
  rows: FairRow[];
  /** Listed holdings with no valuation of the person's own, or no price to set against it. */
  missing: { symbol: string; name: string; value: number; why: string }[];
  /** What the valued holdings are worth today, and what they would be at the bases. */
  value: number;
  fair: number;
  /** The valued holdings' worth as a share of the base values, in percent. */
  pctOfFair: number | null;
  /** The valued holdings' worth against their worth at the bases, in percent (negative while under them). */
  gapPct: number | null;
  /** The same in money: worth today less worth at the bases. */
  gapMoney: number | null;
  band: FairBand | null;
  /** The same on the bear and the bull, a holding with no bear or bull counted at its base (`atBase`). */
  bear: FairCase | null;
  bull: FairCase | null;
  /** Share of the listed holdings' worth that has a valuation, in percent. */
  coveredPct: number;
  counts: Record<FairBand, number>;
};

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86_400_000);

/** Under, at or over the fair value from the price's gap to it. */
export function bandOf(gapPct: number): FairBand {
  if (gapPct < -AT_VALUE_PCT) return "under";
  if (gapPct > AT_VALUE_PCT) return "over";
  return "at";
}

/** One holding's price against its own valuation; null without a price or a base above zero. */
export function fairRow(i: FairInput, today: string): Omit<FairRow, "weightPct"> | null {
  if (!i.own || !(i.own.base > 0) || i.price === null || !(i.price > 0)) return null;
  const { low, base, high } = i.own;
  const gapPct = (i.price / base - 1) * 100;
  const zone: FairZone | null = low !== null && i.price < low ? "below_low" : high !== null && i.price > high ? "above_high" : i.price <= base ? (low !== null ? "low_base" : null) : high !== null ? "base_high" : null;
  return { symbol: i.symbol, name: i.name, value: i.value, price: i.price, currency: i.currency, own: i.own, pctOfBase: (i.price / base) * 100, gapPct, gapMoney: i.value - (i.value * base) / i.price, band: bandOf(gapPct), zone, stale: daysBetween(i.own.asOf, today) > STALE_VALUATION_DAYS };
}

function caseOf(rows: readonly FairRow[], value: number, pick: (r: FairRow) => number | null): FairCase | null {
  if (!rows.length || value <= 0) return null;
  let atBase = 0;
  const fair = rows.reduce((t, r) => {
    const v = pick(r);
    if (v === null || !(v > 0)) atBase += 1;
    return t + (r.value * (v !== null && v > 0 ? v : r.own.base)) / r.price;
  }, 0);
  const gapPct = (value / fair - 1) * 100;
  return { fair, gapPct, gapMoney: value - fair, band: bandOf(gapPct), atBase };
}

/** Every listed holding against its own fair value, and the book's reading over those valued, by value. */
export function fairValueBook(inputs: readonly FairInput[], today: string): FairBook {
  const listed = inputs.filter((i) => i.value > 0);
  const valued = listed.map((i) => ({ i, r: fairRow(i, today) }));
  const kept = valued.filter((x): x is { i: FairInput; r: Omit<FairRow, "weightPct"> } => x.r !== null);
  const value = kept.reduce((t, x) => t + x.r.value, 0);
  const rows: FairRow[] = kept.map((x) => ({ ...x.r, weightPct: value > 0 ? (x.r.value / value) * 100 : 0 })).sort((a, b) => a.gapPct - b.gapPct);
  const missing = valued
    .filter((x) => x.r === null)
    .map((x) => ({ symbol: x.i.symbol, name: x.i.name, value: x.i.value, why: !x.i.own ? "no valuation of yours yet" : !(x.i.own.base > 0) ? "a base of zero" : "no price to set against it" }))
    .sort((a, b) => b.value - a.value);
  const fair = rows.reduce((t, r) => t + (r.value * r.own.base) / r.price, 0);
  const listedValue = listed.reduce((t, i) => t + i.value, 0);
  const gapPct = rows.length && fair > 0 ? (value / fair - 1) * 100 : null;
  const counts: Record<FairBand, number> = { under: 0, at: 0, over: 0 };
  for (const r of rows) counts[r.band] += 1;
  return {
    rows,
    missing,
    value,
    fair,
    pctOfFair: rows.length && fair > 0 ? (value / fair) * 100 : null,
    gapPct,
    gapMoney: rows.length ? value - fair : null,
    band: gapPct === null ? null : bandOf(gapPct),
    bear: caseOf(rows, value, (r) => r.own.low),
    bull: caseOf(rows, value, (r) => r.own.high),
    coveredPct: listedValue > 0 ? (value / listedValue) * 100 : 0,
    counts,
  };
}

/** The book's reading in a sentence. */
export function fairSentence(b: FairBook): string {
  if (b.gapPct === null || !b.band) return "None of your listed holdings has a valuation of yours with a price to set against it yet.";
  const pct = Math.abs(b.gapPct).toFixed(1);
  const of = `${b.rows.length} holding${b.rows.length === 1 ? "" : "s"} you have valued (${b.coveredPct.toFixed(0)}% of the listed book by value)`;
  if (b.band === "at") return `At your fair value: the ${of} trade within ${AT_VALUE_PCT}% of your base cases by value, ${pct}% ${b.gapPct < 0 ? "under" : "over"} them.`;
  return `${BAND_LABEL[b.band]}: the ${of} trade ${pct}% ${b.band} your base cases by value.`;
}
