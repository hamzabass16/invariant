/**
 * Invariant Wrapped, the year in review (Hamza, 16 Dec 2026, task
 * T-20261216-1533, after the spec of T-20261216-1332): a person's investing
 * year told as a short story of cards, ending on an investor archetype.
 *
 * Phase 1 of 3: the figures, the archetype rules and the vault file. The
 * story player (phase 2) and the share images (phase 3) draw what this
 * module returns and compute nothing of their own.
 *
 * Every card speaks in percent, points, counts and days, never an amount of
 * money, and names months, never days, so a card can later be shared without
 * showing the size of the book. Every return card sits beside the whole
 * book's time-weighted return against SPY and QQQ over the same dates (the
 * vs-market card is always in the story). Sold holdings count: the best and
 * worst contributor and the exits read every symbol held at any point in the
 * year, not only what is held at the end. No card rewards trading more.
 *
 * Pure: imports nothing server-only. The page lays the year's closes on the
 * book (series.holdings, SPY, QQQ) before calling `wrappedOf`.
 */
import { z } from "zod";
import type { DecisionsFile } from "@/lib/decisions";
import { rateOf, type Book } from "@/lib/holdings";
import { plannedTrades, reasonedTrades } from "@/lib/judgement";
import { benchmarkIndex, drawdownOver, monthlyGrid, navIndex, returnOver, valueOnOrBefore } from "@/lib/performance";
import { fillsOf, matchLots, rotationOutcomes, rotationsOf, ROTATION_DAYS, type Fill } from "@/lib/trades";
import { addDaysTo, daysBetween } from "@/lib/time";

// ---------------------------------------------------------------- the file

export const WRAPPED_VERSION = 1;

export const ARCHETYPE_IDS = [
  "disciplined_trader",
  "rotator",
  "concentrator",
  "income_builder",
  "contrarian",
  "explorer",
  "patient_compounder",
  "steady_hand",
] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const wrappedCardSchema = z.object({
  id: z.string(),
  /** The small line above the headline: what the card is about. */
  kicker: z.string(),
  headline: z.string(),
  lines: z.array(z.string()),
  /** How the figure is worked out, in one sentence. */
  method: z.string().optional(),
});
export type WrappedCard = z.infer<typeof wrappedCardSchema>;

export const archetypeSchema = z.object({
  id: z.enum(ARCHETYPE_IDS),
  name: z.string(),
  line: z.string(),
  /** The figures that placed the person here, in words. */
  why: z.array(z.string()),
  /** One honest line on what to watch next year. */
  watch: z.string(),
});
export type Archetype = z.infer<typeof archetypeSchema>;

export const wrappedStorySchema = z.object({
  version: z.literal(WRAPPED_VERSION),
  year: z.number().int(),
  /** The close the year is measured from (the last one before 1 January, else the first in the year). */
  from: isoDay,
  to: isoDay,
  /** Under FIRST_MONTHS_DAYS of history: told as "Your first months", not a year. */
  firstMonths: z.boolean(),
  /** When the story was made, an ISO instant. */
  made: z.string(),
  archetype: archetypeSchema,
  cards: z.array(wrappedCardSchema),
  /** What the story could not read, in sentences (symbols with no closes, a card left out and why). */
  notRead: z.array(z.string()),
});
export type WrappedStory = z.infer<typeof wrappedStorySchema>;

/** The vault's `wrapped` file: each year's story as made, by year. */
export const wrappedFileSchema = z.object({ years: z.record(z.string().regex(/^\d{4}$/), wrappedStorySchema) });
export type WrappedFile = z.infer<typeof wrappedFileSchema>;
export const EMPTY_WRAPPED: WrappedFile = { years: {} };

/** A year's story is final once one made after its 31 December close is kept. */
export function isFinal(story: WrappedStory): boolean {
  return story.to >= `${story.year}-12-31` || story.made.slice(0, 10) > `${story.year}-12-31`;
}

/** The file with this story kept for its year; a final story is never replaced. */
export function keepWrapped(file: WrappedFile, story: WrappedStory): WrappedFile {
  const key = String(story.year);
  const kept = file.years[key];
  if (kept && isFinal(kept)) return file;
  return { years: { ...file.years, [key]: story } };
}

/** Two stories say the same when everything but the moment they were made is the same. */
export function sameWrappedWords(a: WrappedStory, b: WrappedStory): boolean {
  return JSON.stringify({ ...a, made: "" }) === JSON.stringify({ ...b, made: "" });
}

// ---------------------------------------------------------------- the year

/** Under this many days of history the story is "Your first months". */
export const FIRST_MONTHS_DAYS = 90;
/** In the first days of January the story is still last year's. */
export const LAST_YEAR_UNTIL_DAY = 14;

/** The year a story opens on: the book's year, or last year in the first two weeks of January. */
export function defaultYear(asOf: string): number {
  const year = +asOf.slice(0, 4);
  return asOf.slice(5, 7) === "01" && +asOf.slice(8, 10) <= LAST_YEAR_UNTIL_DAY ? year - 1 : year;
}

/** The years the account series reaches, newest first. */
export function wrappedYears(book: Book): number[] {
  const idx = navIndex(book);
  if (!idx) return [];
  const years = new Set(idx.dates.slice(1).map((d) => +d.slice(0, 4)));
  return [...years].sort((a, b) => b - a);
}

/** The year's window: from the last close before 1 January (else the first close in the year) to the last close in it. */
export function yearWindow(dates: readonly string[], year: number): { from: string; to: string; dates: string[] } | null {
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  const inYear = dates.filter((d) => d >= start && d <= end);
  if (!inYear.length) return null;
  const before = dates.filter((d) => d < start);
  const from = before.length ? before[before.length - 1] : inYear[0];
  const days = from === inYear[0] ? inYear : [from, ...inYear];
  if (days.length < 2) return null;
  return { from, to: days[days.length - 1], dates: days };
}

// ---------------------------------------------------------------- wording

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthOf = (iso: string) => MONTH_NAMES[+iso.slice(5, 7) - 1];

const signed = (v: number, digits = 1) => `${v > 0 ? "+" : v < 0 ? "-" : ""}${Math.abs(v).toFixed(digits)}`;
const pct = (v: number, digits = 1) => `${signed(v, digits)}%`;
const share = (v: number) => `${Math.round(v)}%`;
const points = (v: number) => `${signed(v)} points`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const METHOD_LINE = "Time-weighted return, deposits and withdrawals taken out. Not investment advice.";

// ---------------------------------------------------------------- inputs

export type WrappedInput = {
  /** The book with the year's daily closes laid on: series.holdings for every symbol held or traded in the year, and SPY and QQQ benchmarks. */
  book: Book;
  year: number;
  /** An ISO instant. */
  made: string;
  decisions?: DecisionsFile | null;
  /** Sector by symbol for those the holdings do not carry (sold names). */
  sectors?: Readonly<Record<string, string | null>>;
  /** Weeks in a row without a broken rule, when the caller can read it. */
  cleanWeeks?: number | null;
};

type Points = readonly { date: string; value: number }[];

const up = (s: string) => s.trim().toUpperCase();

/** The close on or before a date; null before the series starts or when it starts more than a week after the date. */
function closeOn(points: Points | undefined, date: string): number | null {
  if (!points?.length || daysBetween(date, points[0].date) > 7) return null;
  let v: number | null = null;
  for (const p of points) {
    if (p.date > date) break;
    v = p.value;
  }
  return v;
}

/** One symbol on one day on one side is one trade, however many fills the broker split it into. */
function tradesOf(fills: readonly Fill[]): Fill[] {
  const merged = new Map<string, Fill>();
  for (const f of fills) {
    const key = `${f.date}:${up(f.symbol)}:${f.side}`;
    const m = merged.get(key);
    merged.set(key, m ? { ...m, quantity: m.quantity + f.quantity, amount: m.amount + f.amount } : { ...f, symbol: up(f.symbol) });
  }
  return [...merged.values()].sort((a, b) => a.date.localeCompare(b.date) || a.symbol.localeCompare(b.symbol));
}

// ---------------------------------------------------------------- weights

export type WeightHistory = {
  dates: string[];
  /** Weight in percent of the whole book by symbol, one value per date. */
  weights: Map<string, number[]>;
  /** Symbols held or traded in the year whose closes the book lacks. */
  missing: string[];
};

/**
 * Each listed symbol's weight on each date: the units held that evening (the
 * units held now less the fills after it) times the close, in the base at
 * today's rate, over the account's value that day. A symbol with no closes
 * is named in `missing`, never weighted at zero silently.
 */
export function weightHistory(book: Book, dates: readonly string[], fills: readonly Fill[]): WeightHistory {
  const nav = (book.series?.nav ?? []).slice().sort((a, b) => a.date.localeCompare(b.date));
  const navDates = nav.map((p) => p.date);
  const navValues = nav.map((p) => p.value);
  const now = new Map<string, { quantity: number; currency: string }>();
  for (const h of book.holdings) {
    if (h.assetClass !== "equity" && h.assetClass !== "etf") continue;
    const s = up(h.symbol);
    const prev = now.get(s);
    now.set(s, { quantity: (prev?.quantity ?? 0) + h.quantity, currency: h.currency });
  }
  const bySymbol = new Map<string, Fill[]>();
  for (const f of fills) bySymbol.set(up(f.symbol), [...(bySymbol.get(up(f.symbol)) ?? []), f]);
  const from = dates[0];
  const symbols = new Set<string>();
  for (const [s, held] of now) if (held.quantity > 0) symbols.add(s);
  for (const f of fills) if (f.date > from) symbols.add(up(f.symbol));
  const closes = book.series?.holdings ?? {};
  const weights = new Map<string, number[]>();
  const missing: string[] = [];
  for (const s of [...symbols].sort()) {
    const ownFills = bySymbol.get(s) ?? [];
    const currency = now.get(s)?.currency ?? ownFills[ownFills.length - 1]?.currency ?? book.fx.base;
    const rate = rateOf(currency, book.fx);
    const series = closes[s] ?? closes[s.toLowerCase()];
    const row = dates.map((d) => {
      const after = ownFills.filter((f) => f.date > d).reduce((q, f) => q + (f.side === "buy" ? f.quantity : -f.quantity), 0);
      const quantity = (now.get(s)?.quantity ?? 0) - after;
      if (quantity <= 1e-9) return 0;
      const close = closeOn(series, d);
      const value = valueOnOrBefore(navDates, navValues, d);
      if (close === null || rate === null || !value || value <= 0) return Number.NaN;
      return ((quantity * close * rate) / value) * 100;
    });
    if (row.some((w) => Number.isNaN(w))) missing.push(s);
    weights.set(s, row.map((w) => (Number.isNaN(w) ? 0 : w)));
  }
  return { dates: [...dates], weights, missing };
}

const average = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Each symbol's contribution to the year's return in points: the weight the evening before times the day's move, summed. */
export function contributions(book: Book, history: WeightHistory): Map<string, number> {
  const closes = book.series?.holdings ?? {};
  const out = new Map<string, number>();
  for (const [s, row] of history.weights) {
    const series = closes[s] ?? closes[s.toLowerCase()];
    let total = 0;
    for (let i = 1; i < history.dates.length; i += 1) {
      const w = row[i - 1];
      if (!w) continue;
      const a = closeOn(series, history.dates[i - 1]);
      const b = closeOn(series, history.dates[i]);
      if (a && b) total += (w / 100) * (b / a - 1) * 100;
    }
    out.set(s, total);
  }
  return out;
}

const topFiveShare = (history: WeightHistory, i: number) =>
  [...history.weights.values()]
    .map((row) => row[i] ?? 0)
    .sort((a, b) => b - a)
    .slice(0, 5)
    .reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- archetypes

/** The levels each archetype is read at; first match wins, in this order. */
export const ARCHETYPE_RULES = {
  disciplined_trader: { minTurnover: 1, minReasonedPct: 90, minPlannedPct: 50 },
  rotator: { minRotationPct: 15 },
  concentrator: { minTopFivePct: 60 },
  income_builder: { minPayersWeightPct: 50, minYieldPct: 3 },
  contrarian: { minWorstMonthsBuyPct: 50, minBuys: 3, worstMonths: 3 },
  explorer: { minNewNames: 5, minNewNamesPct: 40 },
  patient_compounder: { maxTurnover: 0.5 },
  steady_hand: { maxDrawdownPct: 10, maxTrades: 12 },
} as const;

const ARCHETYPE_WORDS: Record<ArchetypeId, { name: string; line: string; watch: string }> = {
  disciplined_trader: {
    name: "The Disciplined Trader",
    line: "You traded often, and nearly every trade had a written reason and a plan.",
    watch: "Next year, check whether the trading added more than it cost against simply holding.",
  },
  rotator: {
    name: "The Rotator",
    line: "One large move from one part of the book to another shaped your year.",
    watch: "Next year, watch how the rotation does against the names you left.",
  },
  concentrator: {
    name: "The Concentrator",
    line: "You put most of the book in a few names you believed in.",
    watch: "Next year, keep an eye on how much one bad quarter in a top name could cost.",
  },
  income_builder: {
    name: "The Income Builder",
    line: "Companies that pay you carried the book.",
    watch: "Next year, watch that each payout is still covered by the cash the company makes.",
  },
  contrarian: {
    name: "The Contrarian",
    line: "You bought most when the book was having its worst months.",
    watch: "Next year, check that each buy into weakness still fits its thesis, not only the price.",
  },
  explorer: {
    name: "The Explorer",
    line: "You brought many new companies into the book.",
    watch: "Next year, check that each new name earned its place with a thesis you can test.",
  },
  patient_compounder: {
    name: "The Patient Compounder",
    line: "You traded little and let the companies do the work.",
    watch: "Next year, keep checking that each holding still meets your rules, not only that it is still held.",
  },
  steady_hand: {
    name: "The Steady Hand",
    line: "A calm book: a shallow worst fall and few trades.",
    watch: "Next year, check that calm did not mean leaving a broken thesis alone.",
  },
};

export type ArchetypeFacts = {
  turnover: number | null;
  reasonedPct: number | null;
  plannedPct: number | null;
  rotationPct: number | null;
  topFiveEndPct: number | null;
  payersWeightPct: number | null;
  yieldPct: number | null;
  worstMonthsBuyPct: number | null;
  buys: number;
  newNames: number;
  newNamesPct: number | null;
  maxDrawdownPct: number | null;
  trades: number;
};

/** The archetype the year's figures place the person in, with the figures that placed them; decided by rules, never by a model. */
export function archetypeOf(f: ArchetypeFacts): Archetype {
  const R = ARCHETYPE_RULES;
  const pick = (id: ArchetypeId, why: string[]): Archetype => ({ id, ...ARCHETYPE_WORDS[id], why });
  if (f.turnover !== null && f.turnover >= R.disciplined_trader.minTurnover && (f.reasonedPct ?? 0) >= R.disciplined_trader.minReasonedPct && (f.plannedPct ?? 0) >= R.disciplined_trader.minPlannedPct)
    return pick("disciplined_trader", [`Turned the book over ${f.turnover.toFixed(1)} times.`, `${share(f.reasonedPct ?? 0)} of trades had a reason on file, ${share(f.plannedPct ?? 0)} were planned ahead.`]);
  if (f.rotationPct !== null && f.rotationPct >= R.rotator.minRotationPct) return pick("rotator", [`The largest rotation moved ${share(f.rotationPct)} of the book.`]);
  if (f.topFiveEndPct !== null && f.topFiveEndPct >= R.concentrator.minTopFivePct) return pick("concentrator", [`The top 5 held ${share(f.topFiveEndPct)} of the book at the end of the year.`]);
  if ((f.payersWeightPct ?? 0) >= R.income_builder.minPayersWeightPct || (f.yieldPct ?? 0) >= R.income_builder.minYieldPct)
    return pick("income_builder", [f.payersWeightPct !== null ? `Dividend payers were ${share(f.payersWeightPct)} of the book at the end of the year.` : `Dividends came to ${(f.yieldPct ?? 0).toFixed(1)}% of the average book.`]);
  if (f.worstMonthsBuyPct !== null && f.buys >= R.contrarian.minBuys && f.worstMonthsBuyPct >= R.contrarian.minWorstMonthsBuyPct)
    return pick("contrarian", [`${share(f.worstMonthsBuyPct)} of the money you put to work went in during the book's ${R.contrarian.worstMonths} worst months.`]);
  if (f.newNames >= R.explorer.minNewNames && (f.newNamesPct ?? 0) >= R.explorer.minNewNamesPct)
    return pick("explorer", [`${plural(f.newNames, "new company", "new companies")}, ${share(f.newNamesPct ?? 0)} of the names held at the end.`]);
  if (f.turnover !== null && f.turnover < R.patient_compounder.maxTurnover) return pick("patient_compounder", [`Turned the book over ${f.turnover.toFixed(2)} times.`]);
  if (f.maxDrawdownPct !== null && Math.abs(f.maxDrawdownPct) <= R.steady_hand.maxDrawdownPct && f.trades <= R.steady_hand.maxTrades)
    return pick("steady_hand", [`The worst fall was ${share(Math.abs(f.maxDrawdownPct))}, over ${plural(f.trades, "trade")}.`]);
  if (f.turnover !== null && f.turnover < 1) return pick("patient_compounder", [`Turned the book over ${f.turnover.toFixed(1)} times, under once.`]);
  return pick("explorer", ["No single pattern led the year, so it is read as a year of trying things."]);
}

// ---------------------------------------------------------------- the story

/**
 * The year's story, card by card, in the spec's order (section 5): cover,
 * the year against the market, top holding, best and worst contributor,
 * biggest buy and sell, the rotation, best and worst exit, diamond hands,
 * best and worst month, dividends, turnover and concentration, sectors,
 * discipline and streaks, the year's title, the archetype and the outro.
 * A card the data cannot fill is left out and said so in `notRead`, except
 * the year against the market, which is always there.
 */
export function wrappedOf(input: WrappedInput): WrappedStory | null {
  const { book, year } = input;
  const idx = navIndex(book);
  if (!idx) return null;
  const win = yearWindow(idx.dates, year);
  if (!win) return null;
  const { from, to, dates } = win;
  const days = daysBetween(from, to);
  // The returns run from the last close before 1 January; the words name the first month of the year itself.
  const opens = dates.find((d) => d >= `${year}-01-01`) ?? from;
  const firstMonths = from >= `${year}-01-01` && days < FIRST_MONTHS_DAYS;
  const notRead: string[] = [];
  const cards: WrappedCard[] = [];
  const span = firstMonths ? "your first months" : String(year);

  const allFills = fillsOf(book);
  const fills = allFills.filter((f) => f.date > from && f.date <= to);
  const trades = tradesOf(fills);
  const buys = trades.filter((t) => t.side === "buy");
  const sells = trades.filter((t) => t.side === "sell");
  const history = weightHistory(book, dates, allFills);
  if (history.missing.length) notRead.push(`No daily closes for ${history.missing.join(", ")}, so their weight and contribution are left out.`);

  const navPoints = (book.series?.nav ?? []).slice().sort((a, b) => a.date.localeCompare(b.date));
  const navDates = navPoints.map((p) => p.date);
  const navValues = navPoints.map((p) => p.value);
  const navBefore = (d: string) => valueOnOrBefore(navDates, navValues, addDaysTo(d, -1)) ?? valueOnOrBefore(navDates, navValues, d);
  const averageNav = average(dates.map((d) => valueOnOrBefore(navDates, navValues, d) ?? 0).filter((v) => v > 0));

  const heldAtStart = new Set([...history.weights].filter(([, row]) => row[0] > 0).map(([s]) => s));
  const heldAtEnd = new Set([...history.weights].filter(([, row]) => row[row.length - 1] > 0).map(([s]) => s));
  const companies = new Set([...heldAtStart, ...heldAtEnd, ...trades.map((t) => t.symbol)]);

  // 1. Cover
  cards.push({
    id: "cover",
    kicker: firstMonths ? "Your first months" : `${year} Wrapped`,
    headline: `${firstMonths ? "Your first months" : year}. ${plural(trades.length, "trade")}. ${plural(companies.size, "company", "companies")}.`,
    lines: [`From ${monthOf(opens)} to ${monthOf(to)} ${to.slice(0, 4)}, ${plural(days, "day")}.`],
  });

  // 2. The year against the market (always in the story)
  const mine = returnOver(idx.dates, idx.index, from, to);
  const against = (symbol: string) => {
    const b = benchmarkIndex(book, symbol);
    return b ? returnOver(b.dates, b.index, from, to) : null;
  };
  const spy = against("SPY");
  const qqq = against("QQQ");
  const vsLine = (name: string, r: number | null) => {
    if (r === null || mine === null) return `${name}: no closes for these dates.`;
    const gap = mine - r;
    return `${name} ${pct(r)}. ${Math.abs(gap) < 0.05 ? "Level with it" : `${gap > 0 ? "Ahead" : "Behind"} by ${Math.abs(gap).toFixed(1)} points`} over the same dates.`;
  };
  cards.push({
    id: "vs_market",
    kicker: "You against the market",
    headline: mine === null ? "Your return could not be read for these dates." : `You returned ${pct(mine)}.`,
    lines: [vsLine("The S&P 500 (SPY)", spy), vsLine("The Nasdaq-100 (QQQ)", qqq), `Same ${plural(days, "day")}, ${monthOf(opens)} to ${monthOf(to)}.`],
    method: METHOD_LINE,
  });

  // 3. Top holding by average weight
  const averageWeights = [...history.weights].map(([s, row]) => ({ s, w: average(row.slice(1).length ? row.slice(1) : row) })).filter((x) => x.w > 0).sort((a, b) => b.w - a.w);
  if (averageWeights.length) {
    const top = averageWeights[0];
    const next = averageWeights.slice(1, 5).map((x) => `${x.s} ${share(x.w)}`);
    cards.push({
      id: "top_holding",
      kicker: "Your number one",
      headline: `${top.s}. On average ${share(top.w)} of everything.`,
      lines: next.length ? [`Then ${next.join(", ")}.`] : [],
      method: "Average weight over every close of the year, at each day's close.",
    });
  } else notRead.push("Top holding: no weights could be read for the year.");

  // 4 and 5. Best and worst contributor
  const contrib = [...contributions(book, history)].map(([s, v]) => ({ s, v })).sort((a, b) => b.v - a.v);
  const yearLine = mine !== null ? [`The whole book: ${pct(mine)}${spy !== null ? `, the S&P 500 ${pct(spy)}` : ""}.`] : [];
  const best = contrib[0];
  const worst = contrib[contrib.length - 1];
  if (best && best.v > 0) {
    cards.push({ id: "best_contributor", kicker: "This one carried you", headline: `${best.s}: ${points(best.v)}.`, lines: [...(heldAtEnd.has(best.s) ? [] : ["Sold during the year, and still counted."]), ...yearLine], method: "Each day's weight times that day's move, summed over the year, in points of the book's return." });
  } else notRead.push("Best contributor: no holding added to the year's return.");
  if (worst && worst.v < 0) {
    cards.push({ id: "worst_contributor", kicker: "The one that hurt", headline: `${worst.s}: ${points(worst.v)}.`, lines: [...(heldAtEnd.has(worst.s) ? [] : ["Sold during the year, and still counted."]), ...yearLine], method: "Each day's weight times that day's move, summed over the year, in points of the book's return." });
  } else notRead.push("Worst contributor: no holding took from the year's return.");

  // 6 and 7. Biggest buy and biggest sell, as a share of the book that day
  const sized = (t: Fill) => {
    const v = navBefore(t.date);
    return v && v > 0 ? (t.amount / v) * 100 : null;
  };
  const biggest = (list: Fill[]) => list.map((t) => ({ t, p: sized(t) })).filter((x): x is { t: Fill; p: number } => x.p !== null).sort((a, b) => b.p - a.p)[0];
  const bigBuy = biggest(buys);
  if (bigBuy) cards.push({ id: "biggest_buy", kicker: "Your biggest bet", headline: `${bigBuy.t.symbol}, ${share(bigBuy.p)} of the book, in ${monthOf(bigBuy.t.date)}.`, lines: [`One of ${plural(buys.length, "buy")} this year.`], method: "The buy's cost over the book's value the day before." });
  else notRead.push("Biggest buy: no buys in the year.");
  const bigSell = biggest(sells);
  if (bigSell) cards.push({ id: "biggest_sell", kicker: "Your biggest exit", headline: `${bigSell.t.symbol}, ${share(bigSell.p)} of the book, in ${monthOf(bigSell.t.date)}.`, lines: [`One of ${plural(sells.length, "sale")} this year.`], method: "The sale's proceeds over the book's value the day before." });
  else notRead.push("Biggest sell: no sales in the year.");

  // 10. The rotation
  const closes = book.series?.holdings ?? {};
  const sectorOf = (s: string) => book.holdings.find((h) => up(h.symbol) === s)?.sector ?? input.sectors?.[s] ?? null;
  const rotations = rotationOutcomes(rotationsOf(fills, ROTATION_DAYS), closes, to);
  let rotationPct: number | null = null;
  let rotationTitle: string | null = null;
  if (rotations.length && averageNav > 0) {
    const groups = new Map<string, { label: string; amount: number; bought: Map<string, number>; spread: number; judged: number }>();
    for (const r of rotations) {
      const label = sectorOf(up(r.sold)) ?? up(r.sold);
      const g = groups.get(label) ?? { label, amount: 0, bought: new Map(), spread: 0, judged: 0 };
      g.amount += r.amount;
      g.bought.set(up(r.bought), (g.bought.get(up(r.bought)) ?? 0) + r.amount);
      if (r.spreadPts !== null) {
        g.spread += r.spreadPts * r.amount;
        g.judged += r.amount;
      }
      groups.set(label, g);
    }
    const g = [...groups.values()].sort((a, b) => b.amount - a.amount)[0];
    rotationPct = (g.amount / averageNav) * 100;
    const into = [...g.bought].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s]) => s);
    rotationTitle = `The year you moved out of ${g.label}`;
    cards.push({
      id: "rotation",
      kicker: "The rotation",
      headline: `Out of ${g.label}, into ${into.join(", ")}.`,
      lines: [
        `${share(rotationPct)} of the average book moved.`,
        g.judged > 0 ? `Since then, where the money went has done ${Math.abs(g.spread / g.judged).toFixed(1)} points ${g.spread >= 0 ? "better" : "worse"} than staying put.` : "Not judged yet: the closes do not cover both sides.",
      ],
      method: `A sale's proceeds spread over the buys of other names within ${ROTATION_DAYS} days; judged by each side's move since the sale.`,
    });
  } else notRead.push("The rotation: no sale was followed by a buy of another name within ten days.");

  // 8 and 9. Best and worst exit, the move since the sale
  const exits = sells
    .map((t) => {
      const series = closes[t.symbol];
      const a = closeOn(series, t.date);
      const b = closeOn(series, to);
      return a && b && b !== a ? { t, since: (b / a - 1) * 100 } : null;
    })
    .filter((x): x is { t: Fill; since: number } => x !== null);
  const bestExit = exits.filter((x) => x.since < 0).sort((a, b) => a.since - b.since)[0];
  const worstExit = exits.filter((x) => x.since > 0).sort((a, b) => b.since - a.since)[0];
  if (bestExit) cards.push({ id: "best_exit", kicker: "You sold at the right time", headline: `${bestExit.t.symbol}: ${pct(bestExit.since)} since you sold in ${monthOf(bestExit.t.date)}.`, lines: yearLine, method: "The close on the day of the sale against the last close of the year." });
  if (worstExit) cards.push({ id: "worst_exit", kicker: "The one that got away", headline: `${worstExit.t.symbol}: ${pct(worstExit.since)} since you sold in ${monthOf(worstExit.t.date)}.`, lines: yearLine, method: "The close on the day of the sale against the last close of the year." });
  if (!exits.length) notRead.push("Exits: no sale in the year with closes before and after it.");

  // 11. Diamond hands: the deepest fall a holding took while held, and what came after
  const holds = [...history.weights]
    .map(([s, row]) => {
      const series = closes[s];
      let peak = 0;
      let deepest = 0;
      let troughAt = -1;
      for (let i = 0; i < history.dates.length; i += 1) {
        if (!(row[i] > 0)) {
          peak = 0;
          continue;
        }
        const c = closeOn(series, history.dates[i]);
        if (!c) continue;
        peak = Math.max(peak, c);
        const dd = (c / peak - 1) * 100;
        if (dd < deepest) {
          deepest = dd;
          troughAt = i;
        }
      }
      if (troughAt < 0 || !(row[row.length - 1] > 0)) return null;
      const trough = closeOn(series, history.dates[troughAt]);
      const last = closeOn(series, to);
      return trough && last ? { s, deepest, month: monthOf(history.dates[troughAt]), since: (last / trough - 1) * 100 } : null;
    })
    .filter((x): x is { s: string; deepest: number; month: string; since: number } => x !== null)
    .sort((a, b) => a.deepest - b.deepest);
  const bookFall = drawdownOver(book, { from, to });
  if (holds[0] && holds[0].deepest <= -10) {
    const h = holds[0];
    cards.push({ id: "diamond_hands", kicker: "Diamond hands", headline: `${h.s}: down ${share(Math.abs(h.deepest))} in ${h.month}. You held.`, lines: [`${pct(h.since)} since the low.`], method: "The deepest fall from its high while held, then the move from that low to the last close of the year." });
  } else notRead.push("Diamond hands: no holding kept through the year fell 10% or more from its high.");

  // 21. Best and worst month
  const grid = monthlyGrid(book, ["SPY"]).years.find((y) => y.year === year);
  const months = (grid?.months ?? []).filter((c): c is NonNullable<typeof c> => c !== null && `${c.ym}-31` > from);
  const monthReturns = months.map((c) => ({ ym: c.ym, r: c.account }));
  if (months.length >= 2) {
    const sorted = [...months].sort((a, b) => b.account - a.account);
    const hi = sorted[0];
    const lo = sorted[sorted.length - 1];
    cards.push({ id: "months", kicker: "Best and worst month", headline: `${monthOf(`${hi.ym}-01`)} was yours. ${monthOf(`${lo.ym}-01`)} was not.`, lines: [`${monthOf(`${hi.ym}-01`)} ${pct(hi.account)}, ${monthOf(`${lo.ym}-01`)} ${pct(lo.account)}.`] });
  } else notRead.push("Best and worst month: fewer than two months of history.");

  // 16. Dividends
  const dividends = book.transactions.filter((t) => t.kind === "dividend" && t.date > from && t.date <= to && t.amount > 0);
  const payers = new Set(dividends.map((t) => up(t.symbol)));
  let yieldPct: number | null = null;
  let payersWeightPct: number | null = null;
  if (payers.size && averageNav > 0) {
    const received = dividends.reduce((sum, t) => sum + (t.amountBase ?? t.amount * (rateOf(t.currency, book.fx) ?? 0)), 0);
    yieldPct = (received / averageNav) * 100;
    payersWeightPct = [...payers].reduce((sum, s) => sum + (history.weights.get(s)?.[history.dates.length - 1] ?? 0), 0);
    cards.push({ id: "dividends", kicker: "Dividends", headline: `${plural(payers.size, "company", "companies")} paid you this year.`, lines: [`${yieldPct.toFixed(1)}% of the average book, paid in cash.`] });
  } else notRead.push("Dividends: none received in the year.");

  // 13 and 14. Turnover and concentration
  const sold = sells.reduce((sum, t) => sum + t.amount, 0);
  const turnover = averageNav > 0 ? sold / averageNav : null;
  const closedLots = matchLots(book).closed.filter((l) => l.closed > from && l.closed <= to && l.daysHeld !== null);
  const lotCost = closedLots.reduce((sum, l) => sum + l.cost, 0);
  const daysHeld = lotCost > 0 ? closedLots.reduce((sum, l) => sum + (l.daysHeld as number) * l.cost, 0) / lotCost : null;
  const topStart = topFiveShare(history, 0);
  const topEnd = topFiveShare(history, history.dates.length - 1);
  if (turnover !== null) {
    cards.push({
      id: "turnover",
      kicker: "Turnover",
      headline: `You turned the book over ${turnover.toFixed(1)} times.`,
      lines: [turnover < 0.5 ? "Patient." : turnover < 1 ? "Less than once through." : "More than once through.", ...(daysHeld !== null ? [`What you sold, you had held ${plural(Math.round(daysHeld), "day")} on average.`] : [])],
      method: "Sales over the average value of the book; days held weighted by what each lot cost.",
    });
  }
  if (history.weights.size) cards.push({ id: "concentration", kicker: "Concentration", headline: `Your top 5 went from ${share(topStart)} to ${share(topEnd)}.`, lines: [`Of the whole book, ${monthOf(opens)} against ${monthOf(to)}.`] });

  // 15. Sectors, start against end
  const sectorWeights = (i: number) => {
    const out = new Map<string, number>();
    for (const [s, row] of history.weights) if (row[i] > 0) out.set(sectorOf(s) ?? "Other", (out.get(sectorOf(s) ?? "Other") ?? 0) + row[i]);
    return out;
  };
  const sStart = sectorWeights(0);
  const sEnd = sectorWeights(history.dates.length - 1);
  const sectors = [...new Set([...sStart.keys(), ...sEnd.keys()])].sort((a, b) => (sEnd.get(b) ?? 0) - (sEnd.get(a) ?? 0)).slice(0, 5);
  if (sectors.length && !(sectors.length === 1 && sectors[0] === "Other")) {
    cards.push({ id: "sectors", kicker: "Where the money sat", headline: `${sectors[0]} led at the end of the year.`, lines: sectors.map((s) => `${s}: ${share(sStart.get(s) ?? 0)} to ${share(sEnd.get(s) ?? 0)}.`) });
  } else notRead.push("Sectors: no sector is known for the holdings.");

  // 19 and 18. Discipline and streaks
  const inYear = <T extends { date: string }>(rows: readonly T[]) => rows.filter((r) => r.date > from && r.date <= to);
  const reasonedRows = inYear(reasonedTrades(book, input.decisions ?? null, closes, to).rows);
  const plannedRows = inYear(plannedTrades(book, input.decisions ?? null, closes, to).rows);
  const reasonedPct = reasonedRows.length ? (reasonedRows.filter((r) => r.reason).length / reasonedRows.length) * 100 : null;
  const plannedPct = plannedRows.length ? (plannedRows.filter((r) => r.planned).length / plannedRows.length) * 100 : null;
  let upRun = 0;
  let run = 0;
  for (let i = 1; i < idx.dates.length; i += 1) {
    if (idx.dates[i] <= from || idx.dates[i] > to) continue;
    run = idx.index[i] > idx.index[i - 1] ? run + 1 : 0;
    upRun = Math.max(upRun, run);
  }
  const disciplineLines = [
    ...(plannedPct !== null ? [`${share(plannedPct)} were planned at least a day ahead.`] : []),
    ...(input.cleanWeeks ? [`${plural(input.cleanWeeks, "week")} in a row without breaking a rule.`] : []),
    `Longest run of up days: ${upRun}.`,
  ];
  cards.push({
    id: "discipline",
    kicker: "Discipline",
    headline: reasonedPct === null ? "No trades to judge this year." : reasonedPct >= 99.5 ? "Every trade had a reason." : `${share(reasonedPct)} of trades had a reason in the Decision Log.`,
    lines: disciplineLines,
  });

  // 24. The archetype, from the figures above
  const worstMonths = [...monthReturns].sort((a, b) => a.r - b.r).slice(0, ARCHETYPE_RULES.contrarian.worstMonths).map((m) => m.ym);
  const buyMoney = buys.reduce((sum, t) => sum + t.amount, 0);
  const worstMoney = buys.filter((t) => worstMonths.includes(t.date.slice(0, 7))).reduce((sum, t) => sum + t.amount, 0);
  const newNames = [...new Set(buys.map((t) => t.symbol))].filter((s) => !heldAtStart.has(s));
  const archetype = archetypeOf({
    turnover,
    reasonedPct,
    plannedPct,
    rotationPct,
    topFiveEndPct: history.weights.size ? topEnd : null,
    payersWeightPct,
    yieldPct,
    worstMonthsBuyPct: buyMoney > 0 && monthReturns.length > ARCHETYPE_RULES.contrarian.worstMonths ? (worstMoney / buyMoney) * 100 : null,
    buys: buys.length,
    newNames: newNames.length,
    newNamesPct: heldAtEnd.size ? (newNames.filter((s) => heldAtEnd.has(s)).length / heldAtEnd.size) * 100 : null,
    maxDrawdownPct: bookFall ? bookFall.maxDrawdown : null,
    trades: trades.length,
  });

  // 23. The year's title, then the archetype
  const title = rotationTitle && rotationPct !== null && rotationPct >= ARCHETYPE_RULES.rotator.minRotationPct ? rotationTitle : `The year of ${archetype.name.replace(/^The /, "the ")}`;
  cards.push({ id: "title", kicker: "The year's title", headline: `${firstMonths ? "Your first months" : year}: ${title}.`, lines: [] });
  cards.push({ id: "archetype", kicker: "Your investor archetype", headline: archetype.name, lines: [archetype.line, ...archetype.why, archetype.watch] });

  // 29. Outro
  cards.push({
    id: "outro",
    kicker: `${span[0].toUpperCase()}${span.slice(1)} in one card`,
    headline: archetype.name,
    lines: [mine !== null ? `You returned ${pct(mine)}.` : "Your return could not be read.", vsLine("The S&P 500 (SPY)", spy), vsLine("The Nasdaq-100 (QQQ)", qqq), ...(reasonedPct !== null ? [`${share(reasonedPct)} of trades had a reason.`] : []), `${monthOf(opens)} to ${monthOf(to)} ${to.slice(0, 4)}.`],
    method: METHOD_LINE,
  });

  return { version: WRAPPED_VERSION, year, from, to, firstMonths, made: input.made, archetype, cards, notRead };
}

/** The symbols whose closes the story needs for a year: held at any point in it or traded in it, and SPY and QQQ. */
export function wrappedSymbols(book: Book, year: number): string[] {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  const out = new Set<string>(["SPY", "QQQ"]);
  for (const h of book.holdings) if ((h.assetClass === "equity" || h.assetClass === "etf") && h.quantity > 0) out.add(up(h.symbol));
  for (const f of fillsOf(book)) if (f.date >= addDaysTo(from, -1) && f.date <= addDaysTo(to, 400)) out.add(up(f.symbol));
  return [...out].sort();
}
