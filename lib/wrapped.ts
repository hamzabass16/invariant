/**
 * Invariant Wrapped: the person's investing year told as a story of cards,
 * the way Spotify Wrapped tells a year of listening (Hamza, 16 Dec 2026, the
 * spec "Invariant Wrapped: Year in Review", task T-20261216-1332). Pure: the
 * cards are worked out here from the book, the closes, the Decision Log and
 * the rules kept, and kept in the vault's `wrapped` file, so the story is
 * fixed once made and made again only after the year's last close.
 *
 * Three rules from the spec hold every card:
 *
 *   1. Percent by default, money never by default. A card keeps its money
 *      apart (`amount`), drawn only once the person turns that card's
 *      amounts on.
 *   2. Every return card carries the whole book beside it: the year's
 *      time-weighted return against SPY and QQQ over the same dates
 *      (`whole`), so no card can be cherry-picked.
 *   3. Judgement, not activity. The archetype comes from fixed rules on the
 *      year's figures, never a model; no card rewards trading more.
 *
 * A figure the book cannot give is a sentence saying what it needs, never a
 * zero. Weights through the year are rebuilt from today's shares less the
 * fills since each date, at each date's close and today's exchange rate.
 */
import { z } from "zod";

import { RECAP_NOTICE_PREFIX } from "@/lib/alerts";
import type { DecisionsFile } from "@/lib/decisions";
import { baseAmountOf, rateOf, type Book } from "@/lib/holdings";
import { reasonedTrades, plannedTrades } from "@/lib/judgement";
import type { Notice } from "@/lib/screens";
import { maskMoney } from "@/lib/stealth";
import { LISTED_FOR_DAY, ownerValueOf } from "@/lib/ontology";
import { drawdownOver, monthEnd, monthlyGrid, navIndex, returnOver, valueOnOrBefore } from "@/lib/performance";
import { daysBetween } from "@/lib/time";
import { fillsOf, matchLots, rotationOutcomes, rotationsOf, type Fill } from "@/lib/trades";

/** Raised when what a kept Wrapped holds changes shape, so a kept one is made again. */
export const WRAPPED_VERSION = 1;
/** Fewer days of figures than this and the story is "Your first months", not a year. */
export const FIRST_MONTHS_DAYS = 90;
/** Wrappeds kept in the vault, the newest first: the Time Machine's shelf. */
export const MAX_WRAPPED_YEARS = 10;
/** A holding has to fall at least this far, in percent, before the diamond hands card names it. */
export const DIAMOND_MIN_FALL = 10;
/** A sale counts as held through a fall only when there was none from the high to this many days after the low. */
const HELD_AFTER_DAYS = 30;
/** The top this many holdings make the concentration card. */
export const TOP_N = 5;
/** The one line every shared card and the public page carry. */
export const NOT_ADVICE = "Not investment advice.";
/** How every return in Wrapped is measured, said on the outro and under every return card. */
export const METHOD_LINE = "Time-weighted, deposits and withdrawals taken out; holdings at each date's close and today's exchange rate.";

export const CARD_IDS = ["cover", "vs_market", "top_holding", "best_contributor", "worst_contributor", "biggest_buy", "biggest_sell", "rotation", "best_exit", "worst_exit", "diamond_hands", "months", "dividends", "turnover", "concentration", "sectors", "discipline", "streaks", "title", "archetype", "outro"] as const;
export type CardId = (typeof CARD_IDS)[number];

/**
 * The story's order (the spec's section 5): the honest headline second, the
 * mood rising to the archetype at the end. Cards that pair up on one screen
 * of the story player share a step.
 */
export const STORY_STEPS: readonly (readonly CardId[])[] = [
  ["cover"],
  ["vs_market"],
  ["top_holding"],
  ["best_contributor", "worst_contributor"],
  ["biggest_buy", "biggest_sell"],
  ["rotation"],
  ["best_exit", "worst_exit"],
  ["diamond_hands"],
  ["months"],
  ["dividends"],
  ["turnover", "concentration", "sectors"],
  ["discipline", "streaks"],
  ["title", "archetype"],
  ["outro"],
];

/** Cards that state a return: a shared one always prints the whole book's line under it. */
export const RETURN_CARDS: ReadonlySet<CardId> = new Set(["vs_market", "best_contributor", "worst_contributor", "best_exit", "worst_exit", "rotation", "diamond_hands", "months", "outro"]);
/** In the person's own story, off in the shared set until they turn it on (spec section 4). */
export const PRIVATE_BY_DEFAULT: ReadonlySet<CardId> = new Set(["worst_contributor", "worst_exit"]);
/** Always in a shared set, never removed from it: the honest headline (spec section 3, card 2). */
export const ALWAYS_SHARED: ReadonlySet<CardId> = new Set(["vs_market"]);

export const ARCHETYPE_IDS = ["patient_compounder", "rotator", "concentrator", "income_builder", "contrarian", "disciplined_trader", "explorer", "steady_hand"] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];

/**
 * The eight archetypes of the spec's draft list (its question 4, still open:
 * the defaults stand). Each has its rule in words, the positive line and one
 * honest line for next year, and the one bolder colour the story gives it.
 */
export const ARCHETYPES: Record<ArchetypeId, { name: string; rule: string; line: string; watch: string; hue: string }> = {
  patient_compounder: { name: "The Patient Compounder", rule: "Turnover at most 0.3 of the book and positions held a year or more on average.", line: "You bought, you waited, you let the companies do the work.", watch: "Next year: make sure patience is a decision each quarter, not a habit.", hue: "var(--cat-4)" },
  rotator: { name: "The Rotator", rule: "One rotation moved at least a fifth of the book's average value.", line: "One big move defined your year: you took money out of one place and put it to work in another.", watch: "Next year: set the rotation against staying put, and write down what would make you move back.", hue: "var(--cat-2)" },
  concentrator: { name: "The Concentrator", rule: "The top five holdings were at least 60% of the book at the year's end.", line: "You put your money where your conviction is.", watch: "Next year: know your caps before a holding finds them for you.", hue: "var(--cat-5)" },
  income_builder: { name: "The Income Builder", rule: "Companies that paid you a dividend were at least half of the book at the year's end, and their dividends at least 2% of its average value.", line: "Your book pays you to own it.", watch: "Next year: check each payer's safety, not only its yield.", hue: "var(--cat-3)" },
  contrarian: { name: "The Contrarian", rule: "At least 40% of the year's buying fell in the S&P 500's three worst months, over three buys or more.", line: "You bought when the market was falling.", watch: "Next year: be sure each of those buys had a reason beyond the price.", hue: "var(--cat-6)" },
  disciplined_trader: { name: "The Disciplined Trader", rule: "Turnover of the book once or more, with at least 90% of trades carrying a written reason.", line: "You traded often, and every trade had a reason on file.", watch: "Next year: compare the reasoned trades with SPY after a year, not only their count.", hue: "var(--cat-1)" },
  explorer: { name: "The Explorer", rule: "Five or more new companies, at least 40% of the names held.", line: "You went looking: new companies, new ideas.", watch: "Next year: each new name needs a thesis you could write in three lines.", hue: "var(--viz)" },
  steady_hand: { name: "The Steady Hand", rule: "The book's worst fall at most 10% and twelve trades or fewer.", line: "Few trades, shallow falls, a calm year.", watch: "Next year: steady is good; check it was by choice and not by not looking.", hue: "var(--viz-2)" },
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** One card, drawn the same way by the page, the story player and the share image. Money lives in `amount` alone. */
export const wrappedCardSchema = z.object({
  id: z.enum(CARD_IDS),
  kicker: z.string().max(80),
  /** The one large figure: a percent, points, a count, days, a ratio or a few words. */
  figure: z.string().max(60).nullable(),
  /** The figure as a number, for the story's count up; null for words. */
  figureValue: z.number().nullable(),
  unit: z.enum(["pct", "pts", "count", "days", "ratio", "text"]),
  line: z.string().max(240),
  detail: z.string().max(400).nullable(),
  tone: z.enum(["up", "down", "flat"]).nullable(),
  /** The tickers the card names, for Hide tickers. */
  symbols: z.array(z.string().max(24)).max(20),
  /** A small chart of percentages: months, sectors, the top holdings. */
  bars: z.array(z.object({ label: z.string().max(40), value: z.number() })).max(16),
  /** The money behind the card, in the base currency; drawn only when the person turns this card's amounts on. */
  amount: z.object({ label: z.string().max(60), value: z.number() }).nullable(),
  /** When the card has nothing to show: what it would need. */
  needs: z.string().max(300).nullable(),
});
export type WrappedCard = z.infer<typeof wrappedCardSchema>;

export const archetypeSchema = z.object({
  id: z.enum(ARCHETYPE_IDS),
  /** True when no rule held and this is the one the year came closest to. */
  nearest: z.boolean(),
  /** The figure that placed it, in words. */
  because: z.string().max(200),
});
export type Archetype = z.infer<typeof archetypeSchema>;

export const shareChoiceSchema = z.object({ share: z.boolean(), amounts: z.boolean() });
export type ShareChoice = z.infer<typeof shareChoiceSchema>;

export const wrappedYearSchema = z.object({
  version: z.literal(WRAPPED_VERSION),
  year: z.number().int().min(2000).max(2100),
  kind: z.enum(["year", "first_months"]),
  /** The close before the first day counted, and the last close counted. */
  from: isoDate,
  to: isoDate,
  madeAt: z.string(),
  /** Made after the year's last close: the final cut. */
  final: z.boolean(),
  /** When a kept Wrapped was made again with more of the year in it; null for the first. */
  revisedAt: z.string().nullable(),
  currency: z.string().max(8),
  methodology: z.string().max(120).nullable(),
  /** The whole book against the market over the same dates, in percent: the footer of every shared return card. */
  whole: z.object({ book: z.number().nullable(), spy: z.number().nullable(), qqq: z.number().nullable() }),
  title: z.string().max(120).nullable(),
  archetype: archetypeSchema.nullable(),
  cards: z.array(wrappedCardSchema).max(CARD_IDS.length),
  share: z.record(z.string(), shareChoiceSchema),
  hideTickers: z.boolean(),
});
export type WrappedYear = z.infer<typeof wrappedYearSchema>;

export const wrappedFileSchema = z.object({ version: z.literal(1), years: z.array(wrappedYearSchema).max(MAX_WRAPPED_YEARS) });
export type WrappedFile = z.infer<typeof wrappedFileSchema>;
export const EMPTY_WRAPPED: WrappedFile = { version: 1, years: [] };

// ---------------------------------------------------------------- words

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "March" for 2026-03-14; a shared card never names a day finer than the month (spec section 4). */
export const monthName = (date: string) => MONTHS[+date.slice(5, 7) - 1] ?? date.slice(0, 7);
const dayMonth = (date: string) => `${+date.slice(8, 10)} ${MONTHS[+date.slice(5, 7) - 1]?.slice(0, 3) ?? ""}`;
/** "1 Jan to 11 Dec" for the dates a card covers. */
export const spanWords = (from: string, to: string) => `${dayMonth(nextDay(from))} to ${dayMonth(to)}`;
const nextDay = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

export const signed = (v: number, digits = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}`;
const pctText = (v: number, digits = 1) => `${signed(v, digits)}%`;
const ptsText = (v: number) => `${signed(v)} pts`;
const plain = (v: number, digits = 0) => `${Math.abs(v).toFixed(digits)}`;
const toneOf = (v: number | null) => (v === null ? null : v > 0.05 ? "up" : v < -0.05 ? "down" : "flat");
const round = (v: number, digits = 2) => Math.round(v * 10 ** digits) / 10 ** digits;

/** "ahead of the S&P 500 by 3.2 points" or "behind it by 1.1 points": no bragging verbs (spec section 8). */
export function againstWords(book: number, other: number, name: string): string {
  const gap = book - other;
  if (Math.abs(gap) < 0.05) return `level with the ${name}`;
  return `${gap > 0 ? "ahead of" : "behind"} the ${name} by ${plain(gap, 1)} points`;
}

/** The whole book's line every shared return card carries in its footer. */
export function wholeLine(y: Pick<WrappedYear, "whole" | "from" | "to">): string {
  const parts = [y.whole.book === null ? "Whole book: no return read" : `Whole book ${pctText(y.whole.book)}`];
  if (y.whole.spy !== null) parts.push(`S&P 500 ${pctText(y.whole.spy)}`);
  if (y.whole.qqq !== null) parts.push(`Nasdaq-100 ${pctText(y.whole.qqq)}`);
  return `${parts.join(" · ")} · ${spanWords(y.from, y.to)}`;
}

// ---------------------------------------------------------------- the year's window

/** The year to open by default: this year in December, else the year before, whose story is final. */
export function defaultYear(today: string): number {
  const y = +today.slice(0, 4);
  return +today.slice(5, 7) === 12 ? y : y - 1;
}

/**
 * The year whose Recap is waiting to be opened, or null (Hamza, 19 Dec 2026:
 * "on the pop-up on notifications or the pop-up on the dashboard ... then
 * disappear ... once it's been opened"): from 1 December the year in
 * progress, through January the year just ended, until the person opens
 * it. Outside that window nothing is waiting; every kept year stays on
 * Account settings and the Recap page.
 */
export function recapDue(today: string, opened: readonly number[]): number | null {
  const month = +today.slice(5, 7);
  if (month !== 12 && month !== 1) return null;
  const year = defaultYear(today);
  return opened.includes(year) ? null : year;
}

/** The Recap waiting to be opened as a notice on Notifications, when the Recap screen is on; it clears once that year is opened. */
export function recapNotices(today: string, opened: readonly number[], screenOn: boolean): Notice[] {
  const year = screenOn ? recapDue(today, opened) : null;
  if (year === null) return [];
  return [{ key: `${RECAP_NOTICE_PREFIX}${year}`, date: `${year}-12-01`, tone: "info", title: `Your ${year} Recap is ready`, detail: "Your investing year as cards, in percent and points. This goes once you open it; every year stays on Account settings.", href: `/recap?year=${year}&play=1` }];
}

/** The years opened with this one added, the newest kept. */
export function withRecapOpened(opened: readonly number[], year: number): number[] {
  return [...new Set([...opened, year])].sort((a, b) => b - a).slice(0, 20);
}

/**
 * Whether the kept Wrapped for a year is to be made (again): none kept, an
 * older shape, or kept before the year's last close and the book now holds
 * it. Otherwise it stays as it was made, so the story does not move.
 */
export function needsMaking(kept: WrappedYear | null, year: number, bookAsOf: string): "make" | "final" | null {
  if (!kept || kept.version !== WRAPPED_VERSION) return "make";
  if (!kept.final && bookAsOf >= `${year}-12-31`) return "final";
  return null;
}

/** The share choices a new Wrapped starts with: every card shared but the two that sting, no amounts anywhere. */
export function defaultShare(): Record<string, ShareChoice> {
  return Object.fromEntries(CARD_IDS.map((id) => [id, { share: !PRIVATE_BY_DEFAULT.has(id), amounts: false }]));
}

/** The person's choice for a card, with the honest headline always in. */
export function choiceFor(y: Pick<WrappedYear, "share">, id: CardId): ShareChoice {
  const c = y.share[id] ?? { share: !PRIVATE_BY_DEFAULT.has(id), amounts: false };
  return ALWAYS_SHARED.has(id) ? { ...c, share: true } : c;
}

/** A year kept again in the file, the newest first; the person's share choices carry over to a Wrapped made again. */
export function withYear(file: WrappedFile | null, y: WrappedYear): WrappedFile {
  const prev = file?.years.find((k) => k.year === y.year) ?? null;
  const kept = prev ? { ...y, share: { ...y.share, ...prev.share }, hideTickers: prev.hideTickers } : y;
  return { version: 1, years: [kept, ...(file?.years ?? []).filter((k) => k.year !== y.year)].sort((a, b) => b.year - a.year).slice(0, MAX_WRAPPED_YEARS) };
}

/** The person's share choices laid on a kept year, the honest headline left in. */
export function withShareChoices(y: WrappedYear, share: Readonly<Record<string, ShareChoice>>, hideTickers: boolean): WrappedYear {
  const next: Record<string, ShareChoice> = { ...y.share };
  for (const id of CARD_IDS) if (share[id]) next[id] = ALWAYS_SHARED.has(id) ? { ...share[id], share: true } : share[id];
  return { ...y, share: next, hideTickers };
}

// ---------------------------------------------------------------- positions through the year

type Points = readonly { date: string; value: number }[];
export type Closes = Readonly<Record<string, Points>>;

function closeOn(points: Points | undefined, day: string, staleDays = 7): number | null {
  let out: { date: string; value: number } | null = null;
  for (const p of points ?? []) {
    if (p.date > day) break;
    out = p;
  }
  if (!out || daysBetween(out.date, day) > staleDays) return null;
  return out.value;
}

/** Points sorted by date, so a close can be found by walking them. */
function sortedCloses(closes: Closes): Record<string, Points> {
  const out: Record<string, Points> = {};
  for (const [k, pts] of Object.entries(closes)) out[k.toUpperCase()] = [...pts].sort((a, b) => a.date.localeCompare(b.date));
  return out;
}

type Position = { symbol: string; currency: string; sharesNow: number; fills: Fill[] };

/** Every listed symbol held now or traded in the year, with today's shares and its fills. */
function positionsOf(book: Book, fills: readonly Fill[]): Position[] {
  const out = new Map<string, Position>();
  for (const h of book.holdings) {
    if (!LISTED_FOR_DAY.has(h.assetClass)) continue;
    const k = h.symbol.toUpperCase();
    const p = out.get(k) ?? { symbol: k, currency: h.currency, sharesNow: 0, fills: [] };
    p.sharesNow += h.quantity;
    out.set(k, p);
  }
  for (const f of fills) {
    const k = f.symbol.toUpperCase();
    // An option or a symbol with an OCC code is no listed holding: its fills are left to the trades cards.
    if (!out.has(k) && /\s/.test(f.symbol)) continue;
    const p = out.get(k) ?? { symbol: k, currency: f.currency, sharesNow: 0, fills: [] };
    p.fills.push(f);
    out.set(k, p);
  }
  return [...out.values()];
}

/** Shares held at a day's close: today's shares less every fill after that day. */
function sharesAt(p: Position, day: string): number {
  let n = p.sharesNow;
  for (const f of p.fills) if (f.date > day) n -= f.side === "buy" ? f.quantity : -f.quantity;
  return Math.abs(n) < 1e-6 ? 0 : n;
}

/** A position's value in base at a day's close, or null when it was held and no close prices it. */
function valueAt(p: Position, day: string, closes: Record<string, Points>, book: Book): number | null {
  const shares = sharesAt(p, day);
  if (shares <= 0) return 0;
  const close = closeOn(closes[p.symbol], day);
  const rate = rateOf(p.currency, book.fx);
  if (close !== null && rate !== null) return shares * close * rate;
  // On the book's own day the holding's value stands in for a close the feed did not give.
  if (day >= book.asOf) {
    const held = book.holdings.filter((h) => h.symbol.toUpperCase() === p.symbol);
    if (held.length) return held.reduce((s, h) => s + ownerValueOf(h, book), 0);
  }
  return null;
}

/** The month ends inside the window, the window's two ends among them. */
function sampleDays(from: string, to: string): string[] {
  const days = new Set<string>([from, to]);
  for (let ym = from.slice(0, 7); ym <= to.slice(0, 7); ym = nextDay(monthEnd(ym)).slice(0, 7)) {
    const end = monthEnd(ym);
    if (end > from && end < to) days.add(end);
  }
  return [...days].sort();
}

// ---------------------------------------------------------------- the cards

export type WrappedInput = {
  book: Book;
  year: number;
  /** Daily closes by symbol, SPY and QQQ among them; the book's own series fill in where these lack one. */
  closes: Closes;
  /** Each symbol's sector, from the holdings and the filings; null where nothing places it. */
  sectors: Readonly<Record<string, string | null>>;
  decisions: DecisionsFile | null;
  /** The methodology's rules kept today (lib/resonance.ts); null with no methodology or nothing measured. */
  rules: { kept: number; measured: number } | null;
  /** The day the last breach of a hard rule ended (lib/community-run.ts lastBreachEnd), and the breaches open today; null with no methodology. */
  clean: { since: string | null; breachesNow: number } | null;
  methodology: string | null;
  currency: string;
  /** The instant it is made, ISO. */
  now: string;
};

export type Metrics = {
  turnover: number | null;
  avgDays: number | null;
  rotationSharePct: number | null;
  top5EndPct: number | null;
  incomeSharePct: number | null;
  incomeYieldPct: number | null;
  contrarianPct: number | null;
  buys: number;
  reasonedPct: number | null;
  newNames: number;
  names: number;
  maxFallPct: number | null;
  trades: number;
};

const card = (c: Partial<WrappedCard> & Pick<WrappedCard, "id" | "kicker" | "line">): WrappedCard => ({ figure: null, figureValue: null, unit: "text", detail: null, tone: null, symbols: [], bars: [], amount: null, needs: null, ...c });
const needsCard = (id: CardId, kicker: string, needs: string): WrappedCard => card({ id, kicker, line: needs, needs });

/**
 * The year as cards, or null when the book holds no value series over it.
 * Every return is time-weighted on the book's own index; every figure about a
 * holding is rebuilt at month ends from the fills and the closes.
 */
export function wrappedOf(i: WrappedInput): WrappedYear | null {
  const { book, year } = i;
  const idx = navIndex(book);
  if (!idx) return null;
  const yearFrom = `${year - 1}-12-31`;
  const yearTo = `${year}-12-31`;
  const to = [...idx.dates].reverse().find((d) => d <= yearTo && d <= book.asOf) ?? null;
  if (!to || to <= yearFrom) return null;
  // The year starts at the last close of the year before, or the series' first day when it began later.
  const from = idx.dates[0] > yearFrom ? idx.dates[0] : yearFrom;
  if (from >= to) return null;
  const days = daysBetween(from, to);
  const closes = sortedCloses({ ...(book.series?.holdings ?? {}), ...Object.fromEntries(Object.entries(book.series?.benchmarks ?? {})), ...i.closes });
  const indexOf = (symbol: string) => closes[symbol] ?? null;
  const benchReturn = (symbol: string): number | null => {
    const pts = indexOf(symbol);
    if (!pts?.length) return null;
    const a = closeOn(pts, from);
    const b = closeOn(pts, to);
    return a && b ? (b / a - 1) * 100 : null;
  };
  const bookReturn = returnOver(idx.dates, idx.index, from, to);
  const spy = benchReturn("SPY");
  const qqq = benchReturn("QQQ");
  const navOn = (d: string) => valueOnOrBefore(idx.dates, idx.nav, d);
  const navIn = idx.dates.map((d, k) => ({ d, v: idx.nav[k] })).filter((p) => p.d >= from && p.d <= to);
  const avgNav = navIn.length ? navIn.reduce((s, p) => s + p.v, 0) / navIn.length : null;

  const allFills = fillsOf(book);
  const fills = allFills.filter((f) => f.date > from && f.date <= to);
  const positions = positionsOf(book, allFills);
  const samples = sampleDays(from, to);
  // Each position's weight at each month end, in percent of the book that day; null where no close prices it.
  const weights = new Map<string, (number | null)[]>();
  const unpriced = new Set<string>();
  for (const p of positions) {
    const w = samples.map((d) => {
      const v = valueAt(p, d, closes, book);
      const nav = navOn(d);
      if (v === null) unpriced.add(p.symbol);
      return v === null || !nav ? null : (v / nav) * 100;
    });
    if (w.some((x) => x !== null && x > 0)) weights.set(p.symbol, w);
  }
  const avgWeight = (w: (number | null)[]) => {
    const read = w.filter((x): x is number => x !== null);
    return read.length ? read.reduce((s, x) => s + x, 0) / read.length : null;
  };
  const at = (k: number) => [...weights.entries()].map(([symbol, w]) => ({ symbol, weight: w[k] })).filter((r): r is { symbol: string; weight: number } => r.weight !== null && r.weight > 0).sort((a, b) => b.weight - a.weight);
  const startWeights = at(0);
  const endWeights = at(samples.length - 1);
  const names = weights.size;

  const cards: WrappedCard[] = [];
  const span = spanWords(from, to);

  // 1 Cover
  const tradesCount = new Set(fills.map((f) => `${f.date}:${f.symbol.toUpperCase()}:${f.side}`)).size;
  cards.push(card({ id: "cover", kicker: days < FIRST_MONTHS_DAYS ? "Your first months" : `Your ${year}`, figure: String(year), figureValue: null, unit: "text", line: `${tradesCount} ${tradesCount === 1 ? "trade" : "trades"}. ${names} ${names === 1 ? "company" : "companies"}. ${i.methodology ? "One methodology." : "Your own rules."}`, detail: `${span}.` }));

  // 2 You against the market
  if (bookReturn === null) cards.push(needsCard("vs_market", "You against the market", "The book's value series does not cover the year."));
  else {
    const against = [spy !== null ? againstWords(bookReturn, spy, "S&P 500") : null, qqq !== null ? againstWords(bookReturn, qqq, "Nasdaq-100") : null].filter(Boolean);
    cards.push(card({ id: "vs_market", kicker: "You against the market", figure: pctText(bookReturn), figureValue: round(bookReturn), unit: "pct", tone: toneOf(bookReturn), line: against.length ? `You returned ${pctText(bookReturn)}, ${against.join(", and ")}. Same ${days} days.` : `You returned ${pctText(bookReturn)} over ${days} days. SPY's and QQQ's closes were not read.`, detail: METHOD_LINE, bars: [{ label: "You", value: round(bookReturn) }, ...(spy !== null ? [{ label: "S&P 500", value: round(spy) }] : []), ...(qqq !== null ? [{ label: "Nasdaq-100", value: round(qqq) }] : [])] }));
  }

  // 3 Top holding by average weight
  const avg = [...weights.entries()].map(([symbol, w]) => ({ symbol, weight: avgWeight(w) })).filter((r): r is { symbol: string; weight: number } => r.weight !== null).sort((a, b) => b.weight - a.weight);
  if (!avg.length) cards.push(needsCard("top_holding", "Your number one", "No holding's daily closes were read, so no weight through the year can be worked out."));
  else cards.push(card({ id: "top_holding", kicker: "Your number one", figure: avg[0].symbol, unit: "text", symbols: avg.slice(0, TOP_N).map((r) => r.symbol), line: `On average ${plain(avg[0].weight)}% of everything you owned.`, detail: `Your top ${Math.min(TOP_N, avg.length)} by average weight, month end by month end.`, bars: avg.slice(0, TOP_N).map((r) => ({ label: r.symbol, value: round(r.weight, 1) })) }));

  // 4 and 5 What each holding added, in points of the book's average value
  const made = positions
    .map((p) => {
      const start = valueAt(p, from, closes, book);
      const end = valueAt(p, to, closes, book);
      if (start === null || end === null) return null;
      const mine = fills.filter((f) => f.symbol.toUpperCase() === p.symbol);
      const bought = mine.filter((f) => f.side === "buy").reduce((s, f) => s + f.amount, 0);
      const sold = mine.filter((f) => f.side === "sell").reduce((s, f) => s + f.amount, 0);
      const div = book.transactions.filter((t) => t.kind === "dividend" && t.symbol.toUpperCase() === p.symbol && t.date > from && t.date <= to).reduce((s, t) => s + (baseAmountOf(t, book.fx) ?? 0), 0);
      if (start === 0 && end === 0 && !mine.length) return null;
      return { symbol: p.symbol, made: end - start - bought + sold + div };
    })
    .filter((r): r is { symbol: string; made: number } => r !== null)
    .sort((a, b) => b.made - a.made);
  if (!made.length || !avgNav) {
    cards.push(needsCard("best_contributor", "This one carried you", "No holding's closes were read over the year."));
    cards.push(needsCard("worst_contributor", "The one that hurt", "No holding's closes were read over the year."));
  } else {
    const best = made[0];
    const worst = made[made.length - 1];
    const bestPts = (best.made / avgNav) * 100;
    const worstPts = (worst.made / avgNav) * 100;
    cards.push(card({ id: "best_contributor", kicker: "This one carried you", figure: ptsText(bestPts), figureValue: round(bestPts), unit: "pts", tone: toneOf(bestPts), symbols: [best.symbol], line: `${best.symbol} added ${ptsText(bestPts)} to your year.`, detail: "Points of the book's average value: its gain, sales and dividends included, sold holdings counted.", amount: { label: `What ${best.symbol} made`, value: round(best.made) } }));
    cards.push(
      worstPts < 0
        ? card({ id: "worst_contributor", kicker: "The one that hurt", figure: ptsText(worstPts), figureValue: round(worstPts), unit: "pts", tone: "down", symbols: [worst.symbol], line: `${worst.symbol} took ${plain(worstPts, 1)} points away.`, detail: "Points of the book's average value, sold holdings counted.", amount: { label: `What ${worst.symbol} lost`, value: round(worst.made) } })
        : card({ id: "worst_contributor", kicker: "The one that hurt", figure: "None", unit: "text", tone: null, symbols: [worst.symbol], line: `Every holding added to your year. The least was ${worst.symbol}, ${ptsText(worstPts)}.`, detail: "Points of the book's average value, sold holdings counted." }),
    );
  }

  // 6 and 7 The biggest buy and sale, as a share of the book that day
  const merged = mergeFills(fills);
  const biggest = (side: "buy" | "sell") =>
    merged
      .filter((f) => f.side === side)
      .map((f) => ({ f, share: navOn(f.date) ? (f.amount / (navOn(f.date) as number)) * 100 : null }))
      .filter((r): r is { f: Fill; share: number } => r.share !== null)
      .sort((a, b) => b.share - a.share)[0] ?? null;
  const buy = biggest("buy");
  const sale = biggest("sell");
  cards.push(buy ? card({ id: "biggest_buy", kicker: "Your biggest bet", figure: `${plain(buy.share, 1)}%`, figureValue: round(buy.share, 1), unit: "pct", symbols: [buy.f.symbol], line: `${buy.f.symbol}, ${plain(buy.share, 1)}% of the book, in ${monthName(buy.f.date)}.`, detail: "The largest buy as a share of the book's value that day.", amount: { label: "What it cost", value: round(buy.f.amount) } }) : needsCard("biggest_buy", "Your biggest bet", fills.length ? "The book's value series does not cover the days you bought." : "No buys in the ledger over the year."));
  cards.push(sale ? card({ id: "biggest_sell", kicker: "Your biggest exit", figure: `${plain(sale.share, 1)}%`, figureValue: round(sale.share, 1), unit: "pct", symbols: [sale.f.symbol], line: `${sale.f.symbol}, ${plain(sale.share, 1)}% of the book, in ${monthName(sale.f.date)}.`, detail: "The largest sale as a share of the book's value that day.", amount: { label: "What it brought in", value: round(sale.f.amount) } }) : needsCard("biggest_sell", "Your biggest exit", "No sales in the ledger over the year."));

  // 10 The rotation, grouped by where the money left
  const rotations = rotationOutcomes(rotationsOf(fills), closes, to);
  const groups = new Map<string, { out: string; amount: number; bought: Map<string, number>; spread: number; judged: number; sold: Set<string> }>();
  for (const r of rotations) {
    const out = i.sectors[r.sold.toUpperCase()] ?? r.sold.toUpperCase();
    const g = groups.get(out) ?? { out, amount: 0, bought: new Map(), spread: 0, judged: 0, sold: new Set<string>() };
    g.amount += r.amount;
    g.sold.add(r.sold.toUpperCase());
    g.bought.set(r.bought.toUpperCase(), (g.bought.get(r.bought.toUpperCase()) ?? 0) + r.amount);
    if (r.spreadPts !== null) {
      g.spread += r.spreadPts * r.amount;
      g.judged += r.amount;
    }
    groups.set(out, g);
  }
  const rot = [...groups.values()].sort((a, b) => b.amount - a.amount)[0] ?? null;
  const rotationSharePct = rot && avgNav ? (rot.amount / avgNav) * 100 : null;
  if (!rot) cards.push(needsCard("rotation", "The rotation", "No sale funded a buy of another company within ten days this year."));
  else {
    const into = [...rot.bought.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s);
    const spread = rot.judged > 0 ? rot.spread / rot.judged : null;
    cards.push(card({ id: "rotation", kicker: "The rotation", figure: spread === null ? `${plain(rotationSharePct ?? 0)}%` : ptsText(spread), figureValue: spread === null ? round(rotationSharePct ?? 0, 1) : round(spread), unit: spread === null ? "pct" : "pts", tone: toneOf(spread), symbols: [...rot.sold, ...into].slice(0, 20), line: `Out of ${rot.out}, into ${listWords(into.slice(0, 5))}.`, detail: spread === null ? `${plain(rotationSharePct ?? 0)}% of the book's average value moved. The closes on both sides were not read, so it is not judged.` : `${plain(rotationSharePct ?? 0)}% of the book's average value moved; where it went did ${spread >= 0 ? "better" : "worse"} than staying put by ${plain(spread, 1)} points to ${dayMonth(to)}.`, amount: { label: "Money that moved", value: round(rot.amount) } }));
  }

  // 8 and 9 The exits, judged by the closes since
  const reasons = reasonedTrades(book, i.decisions, {}, to).rows;
  // The person's own words, only when they name no amount: the card keeps money apart, and a reason with its money masked out reads as noise.
  const reasonOf = (f: Fill) => {
    const r = reasons.find((x) => x.side === "sell" && x.symbol === f.symbol.toUpperCase() && x.date === f.date)?.reason ?? null;
    if (!r) return null;
    return maskMoney(r) === r ? r : "on file in the Decision Log; it names amounts, so it stays off the card.";
  };
  const exits = merged
    .filter((f) => f.side === "sell")
    .map((f) => {
      const a = closeOn(closes[f.symbol.toUpperCase()], f.date);
      const b = closeOn(closes[f.symbol.toUpperCase()], to);
      const sa = closeOn(closes.SPY, f.date);
      const sb = closeOn(closes.SPY, to);
      if (!a || !b || f.date >= to) return null;
      return { f, since: (b / a - 1) * 100, spy: sa && sb ? (sb / sa - 1) * 100 : null, reason: reasonOf(f) };
    })
    .filter((r): r is { f: Fill; since: number; spy: number | null; reason: string | null } => r !== null)
    .sort((a, b) => a.since - b.since);
  if (!exits.length) {
    const why = merged.some((f) => f.side === "sell") ? "The closes of the companies you sold were not read." : "No sales in the ledger over the year.";
    cards.push(needsCard("best_exit", "You sold at the right time", why));
    cards.push(needsCard("worst_exit", "The one that got away", why));
  } else {
    const good = exits[0];
    const bad = exits[exits.length - 1];
    const spyWords = (e: typeof good) => (e.spy === null ? "" : ` The S&P 500 moved ${pctText(e.spy)} over the same days.`);
    // The figure is the stock's move since the sale, so its colour would read backwards: a well-timed sale is a fall.
    cards.push(good.since < 0 ? card({ id: "best_exit", kicker: "You sold at the right time", figure: pctText(good.since), figureValue: round(good.since), unit: "pct", tone: null, symbols: [good.f.symbol], line: `${good.f.symbol}, sold in ${monthName(good.f.date)}: ${pctText(good.since)} since you left.`, detail: `${spyWords(good).trim()}${good.reason ? ` Your reason: ${good.reason}` : ""}`.trim() || null }) : card({ id: "best_exit", kicker: "You sold at the right time", figure: pctText(good.since), figureValue: round(good.since), unit: "pct", tone: null, symbols: [good.f.symbol], line: `Every company you sold has risen since. The least, ${good.f.symbol}: ${pctText(good.since)}.`, detail: spyWords(good).trim() || null }));
    cards.push(bad.since > 0 && bad !== good ? card({ id: "worst_exit", kicker: "The one that got away", figure: pctText(bad.since), figureValue: round(bad.since), unit: "pct", tone: null, symbols: [bad.f.symbol], line: `${bad.f.symbol}, sold in ${monthName(bad.f.date)}: ${pctText(bad.since)} since.`, detail: bad.reason ? `Your reason at the time: ${bad.reason}` : "No reason was written in the Decision Log at the time." }) : card({ id: "worst_exit", kicker: "The one that got away", figure: "None", unit: "text", tone: null, line: "Nothing you sold this year has risen since.", detail: null }));
  }

  // 11 Diamond hands: the deepest fall held through
  const diamond = positions
    .map((p) => {
      const pts = (closes[p.symbol] ?? []).filter((x) => x.date >= from && x.date <= to);
      let peak: { date: string; value: number } | null = null;
      let best: { fall: number; peak: string; trough: string; troughValue: number } | null = null;
      for (const x of pts) {
        if (!peak || x.value > peak.value) peak = x;
        const fall = (x.value / peak.value - 1) * 100;
        if (!best || fall < best.fall) best = { fall, peak: peak.date, trough: x.date, troughValue: x.value };
      }
      if (!best || best.fall > -DIAMOND_MIN_FALL) return null;
      const held = sharesAt(p, best.peak) > 0 && sharesAt(p, best.trough) > 0;
      const until = [...samples, to].find((d) => d >= best.trough && daysBetween(best.trough, d) >= HELD_AFTER_DAYS) ?? to;
      const sold = p.fills.some((f) => f.side === "sell" && f.date > best.peak && f.date <= until);
      if (!held || sold) return null;
      const now = closeOn(pts, to);
      return { symbol: p.symbol, fall: best.fall, trough: best.trough, since: now ? (now / best.troughValue - 1) * 100 : null };
    })
    .filter((r): r is { symbol: string; fall: number; trough: string; since: number | null } => r !== null)
    .sort((a, b) => a.fall - b.fall)[0];
  cards.push(diamond ? card({ id: "diamond_hands", kicker: "Diamond hands", figure: pctText(diamond.fall), figureValue: round(diamond.fall), unit: "pct", tone: "down", symbols: [diamond.symbol], line: `${diamond.symbol} was down ${plain(diamond.fall)}% at its worst, in ${monthName(diamond.trough)}. You held.${diamond.since === null ? "" : ` ${diamond.since >= 0 ? "Up" : "Down"} ${plain(diamond.since)}% since.`}`, detail: "The deepest fall from its high this year that you sat through without selling." }) : needsCard("diamond_hands", "Diamond hands", unpriced.size && !weights.size ? "The holdings' daily closes were not read." : `No holding fell ${DIAMOND_MIN_FALL}% from its high this year while you held it without selling.`));

  // 21 Best and worst month
  const grid = monthlyGrid(book, ["SPY"]);
  const months = (grid.years.find((y) => y.year === year)?.months ?? []).filter((c): c is NonNullable<typeof c> => c !== null && c.ym >= from.slice(0, 7));
  if (months.length < 2) cards.push(needsCard("months", "Best and worst month", "Two months of the book's value are needed."));
  else {
    const sorted = [...months].sort((a, b) => b.account - a.account);
    const top = sorted[0];
    const low = sorted[sorted.length - 1];
    cards.push(card({ id: "months", kicker: "Best and worst month", figure: pctText(top.account), figureValue: round(top.account), unit: "pct", tone: toneOf(top.account), line: `${monthName(`${top.ym}-01`)} was yours, ${pctText(top.account)}. ${monthName(`${low.ym}-01`)} was not, ${pctText(low.account)}.`, detail: "Each month's time-weighted return.", bars: months.map((c) => ({ label: monthName(`${c.ym}-01`).slice(0, 3), value: round(c.account, 1) })) }));
  }

  // 16 Dividends
  const divs = book.transactions.filter((t) => t.kind === "dividend" && t.symbol && t.date > from && t.date <= to);
  const payers = new Set(divs.map((t) => t.symbol.toUpperCase()));
  const received = divs.reduce((s, t) => s + (baseAmountOf(t, book.fx) ?? 0), 0);
  cards.push(payers.size ? card({ id: "dividends", kicker: "Paid to own it", figure: String(payers.size), figureValue: payers.size, unit: "count", symbols: [...payers].slice(0, 20), line: `${payers.size} ${payers.size === 1 ? "company" : "companies"} paid you this year, ${divs.length} ${divs.length === 1 ? "payment" : "payments"} in all.`, detail: avgNav ? `About ${plain((received / avgNav) * 100, 2)}% of the book's average value, net of tax withheld.` : null, amount: { label: "Dividends received", value: round(received) } }) : needsCard("dividends", "Paid to own it", book.transactions.some((t) => t.kind === "dividend") ? "No dividend landed in the ledger this year." : "The ledger carries no dividends; the IBKR Flex query needs Cash Transactions ticked."));

  // 13 Turnover and how long you held
  const soldAmount = merged.filter((f) => f.side === "sell").reduce((s, f) => s + f.amount, 0);
  const turnover = avgNav ? soldAmount / avgNav : null;
  const lots = matchLots(book);
  const closedIn = lots.closed.filter((c) => c.closed > from && c.closed <= to && c.daysHeld !== null);
  const openLots = lots.open.map((o) => ({ cost: o.cost, days: Math.max(0, daysBetween(o.opened, to)) }));
  const held = [...closedIn.map((c) => ({ cost: c.cost, days: c.daysHeld as number })), ...openLots].filter((x) => x.cost > 0);
  const heldCost = held.reduce((s, x) => s + x.cost, 0);
  const avgDays = heldCost > 0 ? held.reduce((s, x) => s + x.days * x.cost, 0) / heldCost : null;
  if (turnover === null) cards.push(needsCard("turnover", "How patient you were", "The book's value series does not cover the year."));
  else cards.push(card({ id: "turnover", kicker: "How patient you were", figure: `${turnover.toFixed(1)}×`, figureValue: round(turnover, 2), unit: "ratio", line: turnover === 0 ? `You sold nothing this year${avgDays !== null ? `, and held for ${Math.round(avgDays)} days on average` : ""}.` : `You turned the book over ${turnover.toFixed(1)} ${turnover === 1 ? "time" : "times"}${avgDays !== null ? `, and held for ${Math.round(avgDays)} days on average` : ""}.`, detail: turnover <= 0.3 ? "Patient: what you sold was less than a third of the book." : "Sales over the book's average value. Holding period weighted by what each position cost." }));

  // 14 Concentration, start against end
  if (!endWeights.length) cards.push(needsCard("concentration", "How concentrated", "No holding's daily closes were read."));
  else {
    const topShare = (rows: { weight: number }[]) => rows.slice(0, TOP_N).reduce((s, r) => s + r.weight, 0);
    const a = startWeights.length ? topShare(startWeights) : null;
    const b = topShare(endWeights);
    cards.push(card({ id: "concentration", kicker: "How concentrated", figure: `${plain(b)}%`, figureValue: round(b, 1), unit: "pct", symbols: endWeights.slice(0, TOP_N).map((r) => r.symbol), line: a === null ? `Your top ${Math.min(TOP_N, endWeights.length)} were ${plain(b)}% of the book at the end.` : `Your top ${Math.min(TOP_N, endWeights.length)} went from ${plain(a)}% to ${plain(b)}% of the book.`, detail: "Weights at the year's end, at the last close.", bars: endWeights.slice(0, TOP_N).map((r) => ({ label: r.symbol, value: round(r.weight, 1) })) }));
  }

  // 15 Sectors, start against end
  const bySector = (rows: { symbol: string; weight: number }[]) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const s = i.sectors[r.symbol];
      if (s) m.set(s, (m.get(s) ?? 0) + r.weight);
    }
    return m;
  };
  const sEnd = bySector(endWeights);
  const sStart = bySector(startWeights);
  if (!sEnd.size) cards.push(needsCard("sectors", "Where the money sat", "No holding carries a sector yet; the filings read gives each one."));
  else {
    const moves = [...new Set([...sEnd.keys(), ...sStart.keys()])].map((s) => ({ s, d: (sEnd.get(s) ?? 0) - (sStart.get(s) ?? 0) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    const top = [...sEnd.entries()].sort((a, b) => b[1] - a[1]);
    const move = moves[0];
    cards.push(card({ id: "sectors", kicker: "Where the money sat", figure: top[0][0], unit: "text", line: `${top[0][0]} was ${plain(top[0][1])}% of the book at the end.`, detail: sStart.size && move && Math.abs(move.d) >= 1 ? `The biggest shift: ${move.s}, ${signed(move.d, 0)} points since ${dayMonth(nextDay(from))}.` : null, bars: top.slice(0, 6).map(([label, value]) => ({ label, value: round(value, 1) })) }));
  }

  // 19 Discipline: rules kept, trades with a reason, trades planned
  const inYear = <T extends { date: string }>(rows: readonly T[]) => rows.filter((r) => r.date > from && r.date <= to);
  const reasonedRows = inYear(reasons);
  const reasoned = reasonedRows.filter((r) => r.reason).length;
  const reasonedPct = reasonedRows.length ? (reasoned / reasonedRows.length) * 100 : null;
  const plannedRows = inYear(plannedTrades(book, i.decisions, {}, to).rows);
  const planned = plannedRows.filter((r) => r.planned).length;
  const rulesPct = i.rules && i.rules.measured > 0 ? (i.rules.kept / i.rules.measured) * 100 : null;
  if (rulesPct === null && reasonedPct === null) cards.push(needsCard("discipline", "Your discipline", "A confirmed methodology, or trades over the year, are needed to read it."));
  else cards.push(card({ id: "discipline", kicker: "Your discipline", figure: rulesPct !== null ? `${plain(rulesPct)}%` : `${plain(reasonedPct ?? 0)}%`, figureValue: round(rulesPct ?? reasonedPct ?? 0, 0), unit: "pct", tone: (rulesPct ?? reasonedPct ?? 0) >= 80 ? "up" : null, line: [rulesPct !== null ? `${plain(rulesPct)}% of your rules kept today.` : null, reasonedRows.length ? `${reasoned} of ${reasonedRows.length} trades had a written reason.` : null, planned > 0 ? `${planned} planned at least a day ahead.` : null].filter(Boolean).join(" "), detail: rulesPct !== null ? "Rules kept out of the rules the app can measure; a rule it cannot measure is yours to check and never counts as kept." : "Reasons from the Decision Log." }));

  // 18 Streaks: weeks with no hard rule broken, the longest run of up days
  let run = 0;
  let longest = 0;
  for (let k = 1; k < idx.dates.length; k += 1) {
    if (idx.dates[k] <= from || idx.dates[k] > to) continue;
    run = idx.index[k] > idx.index[k - 1] ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  const cleanWeeks = i.clean ? (i.clean.breachesNow > 0 ? 0 : Math.floor(daysBetween(i.clean.since && i.clean.since > from ? i.clean.since : nextDay(from), to) / 7)) : null;
  cards.push(card({ id: "streaks", kicker: "Streaks", figure: cleanWeeks !== null ? String(cleanWeeks) : String(longest), figureValue: cleanWeeks ?? longest, unit: cleanWeeks !== null ? "count" : "days", line: [cleanWeeks !== null ? (cleanWeeks > 0 ? `${cleanWeeks} ${cleanWeeks === 1 ? "week" : "weeks"} without a hard rule broken, to ${dayMonth(to)}.` : "A hard rule is broken today, so the streak starts again.") : null, longest > 0 ? `Your longest run of up days: ${longest}.` : null].filter(Boolean).join(" ") || "No streak to read yet.", detail: cleanWeeks !== null ? "Counted from the end of the last breach the alerts kept." : null }));

  // The archetype and the year's title
  const spyMonths = (grid.years.find((y) => y.year === year)?.months ?? []).filter((c): c is NonNullable<typeof c> => !!c && c.benchmarks.SPY !== null && c.benchmarks.SPY !== undefined).sort((a, b) => (a.benchmarks.SPY as number) - (b.benchmarks.SPY as number));
  const worstMonths = new Set(spyMonths.slice(0, 3).map((c) => c.ym));
  const buys = merged.filter((f) => f.side === "buy");
  const bought = buys.reduce((s, f) => s + f.amount, 0);
  const contrarianPct = spyMonths.length >= 3 && bought > 0 ? (buys.filter((f) => worstMonths.has(f.date.slice(0, 7))).reduce((s, f) => s + f.amount, 0) / bought) * 100 : null;
  const startHeld = new Set(startWeights.map((r) => r.symbol));
  const newNames = new Set(buys.map((f) => f.symbol.toUpperCase()).filter((s) => !startHeld.has(s))).size;
  const endTotal = endWeights.reduce((s, r) => s + r.weight, 0);
  const incomeSharePct = endTotal > 0 ? endWeights.filter((r) => payers.has(r.symbol)).reduce((s, r) => s + r.weight, 0) : null;
  const fall = drawdownOver(book, { from, to });
  const metrics: Metrics = {
    turnover,
    avgDays,
    rotationSharePct,
    top5EndPct: endWeights.length ? endWeights.slice(0, TOP_N).reduce((s, r) => s + r.weight, 0) : null,
    incomeSharePct,
    incomeYieldPct: avgNav ? (received / avgNav) * 100 : null,
    contrarianPct,
    buys: buys.length,
    reasonedPct,
    newNames,
    names,
    maxFallPct: fall ? -fall.maxDrawdown : null,
    trades: tradesCount,
  };
  const archetype = archetypeOf(metrics);
  const title = archetype ? titleOf(archetype.id, rot?.out ?? null, avg[0]?.symbol ?? null) : null;
  cards.push(title ? card({ id: "title", kicker: `${year}, in a line`, figure: title, unit: "text", symbols: avg[0] ? [avg[0].symbol] : [], line: title }) : needsCard("title", `${year}, in a line`, "Too few figures to name the year."));
  cards.push(archetype ? card({ id: "archetype", kicker: archetype.nearest ? "Closest to" : "Your investor archetype", figure: ARCHETYPES[archetype.id].name, unit: "text", line: ARCHETYPES[archetype.id].line, detail: `${archetype.because} ${ARCHETYPES[archetype.id].watch}` }) : needsCard("archetype", "Your investor archetype", "Too few figures to place the year."));

  // 29 The outro
  const vs = cards.find((c) => c.id === "vs_market");
  const disc = cards.find((c) => c.id === "discipline");
  cards.push(card({ id: "outro", kicker: `Your ${year} recap`, figure: bookReturn === null ? null : pctText(bookReturn), figureValue: bookReturn === null ? null : round(bookReturn), unit: bookReturn === null ? "text" : "pct", tone: toneOf(bookReturn), line: [archetype ? ARCHETYPES[archetype.id].name : null, vs?.needs ? null : vs?.line ?? null, disc && !disc.needs ? disc.line : null].filter(Boolean).join(" · "), detail: `${METHOD_LINE} ${NOT_ADVICE}` }));

  const order = new Map(CARD_IDS.map((id, k) => [id, k]));
  cards.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return {
    version: WRAPPED_VERSION,
    year,
    kind: days < FIRST_MONTHS_DAYS ? "first_months" : "year",
    from,
    to,
    madeAt: i.now,
    final: to >= yearTo || book.asOf >= yearTo,
    revisedAt: null,
    currency: i.currency,
    methodology: i.methodology,
    whole: { book: bookReturn === null ? null : round(bookReturn), spy: spy === null ? null : round(spy), qqq: qqq === null ? null : round(qqq) },
    title,
    archetype,
    cards,
    share: defaultShare(),
    hideTickers: false,
  };
}

/** One symbol's fills on one day on one side as one trade, as the trades screen counts them. */
function mergeFills(fills: readonly Fill[]): Fill[] {
  const m = new Map<string, Fill>();
  for (const f of fills) {
    const key = `${f.date}:${f.symbol.toUpperCase()}:${f.side}`;
    const prev = m.get(key);
    m.set(key, prev ? { ...prev, quantity: prev.quantity + f.quantity, amount: prev.amount + f.amount } : { ...f, symbol: f.symbol.toUpperCase() });
  }
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** "A, B and C". */
export function listWords(xs: readonly string[]): string {
  if (xs.length <= 1) return xs[0] ?? "";
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

// ---------------------------------------------------------------- the archetype

type Rule = { id: ArchetypeId; margin: number | null; because: string };

const ratio = (v: number, limit: number) => (v - limit) / limit;

/**
 * The archetype from fixed rules on the year's figures (spec section 3):
 * each rule's margin is how far past its line the year is, as a share of the
 * line; the rule held with the widest margin wins. When none holds, the one
 * the year came closest to, said so. A rule whose figure was not read takes
 * no part. Null when no rule can be read at all.
 */
export function archetypeOf(m: Metrics): Archetype | null {
  const both = (a: number | null, b: number | null) => (a === null || b === null ? null : Math.min(a, b));
  const rules: Rule[] = [
    { id: "patient_compounder", margin: m.turnover === null || m.avgDays === null ? null : both(-ratio(m.turnover, 0.3), ratio(m.avgDays, 365)), because: `Turnover ${m.turnover?.toFixed(2) ?? "unread"}, held ${m.avgDays === null ? "unread" : Math.round(m.avgDays)} days on average.` },
    { id: "rotator", margin: m.rotationSharePct === null ? null : ratio(m.rotationSharePct, 20), because: `The largest rotation moved ${m.rotationSharePct === null ? "none" : `${Math.round(m.rotationSharePct)}%`} of the book.` },
    { id: "concentrator", margin: m.top5EndPct === null ? null : ratio(m.top5EndPct, 60), because: `Your top five were ${m.top5EndPct === null ? "unread" : `${Math.round(m.top5EndPct)}%`} of the book at the end.` },
    { id: "income_builder", margin: m.incomeSharePct === null || m.incomeYieldPct === null ? null : both(ratio(m.incomeSharePct, 50), ratio(m.incomeYieldPct, 2)), because: `Dividend payers were ${m.incomeSharePct === null ? "unread" : `${Math.round(m.incomeSharePct)}%`} of the book at the end, paying ${m.incomeYieldPct === null ? "an unread share" : `${m.incomeYieldPct.toFixed(1)}%`} of its average value.` },
    { id: "contrarian", margin: m.contrarianPct === null || m.buys < 3 ? null : ratio(m.contrarianPct, 40), because: `${m.contrarianPct === null ? "No" : `${Math.round(m.contrarianPct)}% of your`} buying fell in the S&P 500's three worst months.` },
    { id: "disciplined_trader", margin: m.turnover === null || m.reasonedPct === null ? null : both(ratio(m.turnover, 1), (m.reasonedPct - 90) / 10), because: `Turnover ${m.turnover?.toFixed(2) ?? "unread"}, ${m.reasonedPct === null ? "no" : `${Math.round(m.reasonedPct)}% of`} trades reasoned.` },
    { id: "explorer", margin: m.names > 0 ? both(ratio(m.newNames, 5), ratio(m.newNames / m.names, 0.4)) : null, because: `${m.newNames} new ${m.newNames === 1 ? "company" : "companies"} out of ${m.names}.` },
    { id: "steady_hand", margin: m.maxFallPct === null ? null : both(-ratio(m.maxFallPct, 10), -ratio(m.trades, 12)), because: `The book's worst fall ${m.maxFallPct === null ? "unread" : `${m.maxFallPct.toFixed(1)}%`}, ${m.trades} trades.` },
  ];
  const read = rules.filter((r): r is Rule & { margin: number } => r.margin !== null && Number.isFinite(r.margin));
  if (!read.length) return null;
  const order = (a: Rule & { margin: number }, b: Rule & { margin: number }) => b.margin - a.margin || ARCHETYPE_IDS.indexOf(a.id) - ARCHETYPE_IDS.indexOf(b.id);
  const held = read.filter((r) => r.margin >= 0).sort(order);
  const pick = held[0] ?? [...read].sort(order)[0];
  return { id: pick.id, nearest: !held.length, because: pick.because };
}

/** The year's title, from the archetype and, for a rotator, where the money left. Never from a model. */
export function titleOf(id: ArchetypeId, rotatedOut: string | null, top: string | null): string {
  switch (id) {
    case "rotator":
      return rotatedOut ? `The year you left ${rotatedOut}` : "The year you moved the money";
    case "concentrator":
      return top ? `The year you backed ${top}` : "The year you went all in";
    case "patient_compounder":
      return "The year you let it compound";
    case "income_builder":
      return "The year the dividends came in";
    case "contrarian":
      return "The year you bought the falls";
    case "disciplined_trader":
      return "The year every trade had a reason";
    case "explorer":
      return "The year of new names";
    case "steady_hand":
      return "The year you stayed steady";
  }
}

// ---------------------------------------------------------------- sharing

/** A card with its tickers taken out, for Hide tickers: each named symbol becomes "a holding". */
export function withoutTickers(c: WrappedCard): WrappedCard {
  if (!c.symbols.length) return c;
  const symbols = [...c.symbols].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`\\b(${symbols.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "g");
  const scrub = (s: string) => s.replace(pattern, "a holding");
  const figure = c.figure && symbols.includes(c.figure) ? "A holding" : c.figure ? scrub(c.figure) : null;
  let n = 0;
  return { ...c, figure, line: capital(scrub(c.line)), detail: c.detail ? capital(scrub(c.detail)) : null, amount: c.amount ? { ...c.amount, label: capital(scrub(c.amount.label)) } : null, bars: c.bars.map((b) => (symbols.includes(b.label) ? { ...b, label: `#${(n += 1)}` } : b)), symbols: [] };
}

const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** The card as a shared image may show it: no money unless its amounts are on, tickers out when asked. */
export function sharedCard(y: WrappedYear, c: WrappedCard): WrappedCard {
  const choice = choiceFor(y, c.id);
  const kept = choice.amounts ? c : { ...c, amount: null };
  return y.hideTickers ? withoutTickers(kept) : kept;
}

/** The cards in the shared set, in the story's order. */
export function sharedCards(y: WrappedYear): WrappedCard[] {
  return y.cards.filter((c) => !c.needs && choiceFor(y, c.id).share).map((c) => sharedCard(y, c));
}

// ---------------------------------------------------------------- the story

/** How long each screen of the story stays before moving on by itself (the spec's 5 to 7 seconds). */
export const STEP_MS = 6000;

/**
 * The story's screens: `STORY_STEPS` with only the cards the year could
 * tell, a screen whose cards all wait for data left out.
 */
export function storySteps(y: Pick<WrappedYear, "cards">): WrappedCard[][] {
  const byId = new Map(y.cards.map((c) => [c.id, c]));
  return STORY_STEPS.map((ids) => ids.map((id) => byId.get(id)).filter((c): c is WrappedCard => !!c && !c.needs)).filter((step) => step.length > 0);
}

/**
 * The figure part of the way through counting up from zero: the same sign,
 * decimals, unit and words around the number, its size `share` of the way
 * there. A figure with no number in it (a ticker, a sector) is as it is.
 */
export function figureAt(figure: string, share: number): string {
  const m = /^([^\d]*)(\d[\d,]*(?:\.\d+)?)(.*)$/.exec(figure);
  if (!m) return figure;
  const [, before, digits, after] = m;
  const value = Number(digits.replace(/,/g, ""));
  if (!Number.isFinite(value)) return figure;
  const decimals = digits.includes(".") ? digits.split(".")[1].length : 0;
  const t = Math.max(0, Math.min(1, share));
  const now = (value * t).toFixed(decimals);
  const grouped = digits.includes(",") ? Number(now).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : now;
  // No sign in front of zero: "−0.0%" reads as a loss before it is one.
  const sign = t === 0 || Number(now) === 0 ? before.replace(/[+−-]/g, "") : before;
  return `${sign}${grouped}${after}`;
}

// ---------------------------------------------------------------- share images and the public link

/** A share image is a phone screen, 9:16, the size a story takes. */
export const SHARE_SIZE = { width: 1080, height: 1920 } as const;

/** A shared text names a date to its month alone: no trade date finer than the month leaves the app. */
export function monthsOnly(s: string): string {
  return s.replace(/\b(\d{4})-(\d{2})-\d{2}\b/g, (_, y: string, m: string) => `${MONTHS[+m - 1] ?? m} ${y}`);
}

/** A text as it may leave the app: dates to the month, then any amount masked, the last check. */
export const shareText = (s: string) => maskMoney(monthsOnly(s));

/** A card's money as words, drawn only when the person turned its amounts on. */
export function amountText(a: { label: string; value: number }, currency: string): string {
  return `${a.label}: ${a.value < 0 ? "−" : ""}${currency} ${Math.round(Math.abs(a.value)).toLocaleString("en-US")}`;
}

/** What a share image draws for one card: its words through `shareText`, the whole book under a return card, money only where asked and allowed. */
export type ShareView = {
  year: number;
  kicker: string;
  figure: string | null;
  tone: "up" | "down" | "flat" | null;
  line: string | null;
  detail: string | null;
  bars: { label: string; value: number }[];
  amount: string | null;
  whole: string | null;
  hue: string | null;
};

/**
 * One card as an image shows it. `hideTickers` and `amounts` are the
 * person's switches as they stand on the page; `allowAmounts` is false for
 * anything public, so the public link never draws money whatever was chosen.
 */
export function shareView(y: WrappedYear, c: WrappedCard, opts: { hideTickers: boolean; amounts: boolean; allowAmounts: boolean; wholeLine?: string }): ShareView {
  const kept = opts.hideTickers ? withoutTickers(c) : c;
  const amount = opts.allowAmounts && opts.amounts && kept.amount ? amountText(kept.amount, y.currency) : null;
  return {
    year: y.year,
    kicker: shareText(kept.kicker),
    figure: kept.figure ? shareText(kept.figure) : null,
    tone: kept.tone,
    line: kept.line && kept.line !== kept.figure ? shareText(kept.line) : null,
    detail: kept.detail ? shareText(kept.detail) : null,
    bars: kept.bars.map((b) => ({ label: shareText(b.label), value: b.value })),
    amount,
    whole: RETURN_CARDS.has(c.id) ? shareText(opts.wholeLine ?? wholeLine(y)) : null,
    hue: c.id === "archetype" && y.archetype ? ARCHETYPES[y.archetype.id].hue : null,
  };
}

/**
 * What the public link keeps in the registry: the cards in the shared set
 * as the person chose them, in percent and points, with no amount whatever
 * was chosen for the images, tickers out when asked, every text through
 * `shareText`. Nothing else of the year, and never a figure of money.
 */
export const publicWrappedSchema = z.object({
  year: z.number().int(),
  kind: z.enum(["year", "first_months"]),
  span: z.string().max(80),
  whole: z.object({ book: z.number().nullable(), spy: z.number().nullable(), qqq: z.number().nullable() }),
  wholeLine: z.string().max(200),
  title: z.string().max(120).nullable(),
  archetype: z.object({ id: z.enum(ARCHETYPE_IDS), name: z.string().max(60) }).nullable(),
  cards: z.array(wrappedCardSchema.extend({ amount: z.null() })).max(CARD_IDS.length),
});
export type PublicWrapped = z.infer<typeof publicWrappedSchema>;

export function publicWrapped(y: WrappedYear): PublicWrapped {
  const cards = y.cards
    .filter((c) => !c.needs && choiceFor(y, c.id).share)
    .map((c) => (y.hideTickers ? withoutTickers(c) : c))
    .map((c) => ({ ...c, kicker: shareText(c.kicker), figure: c.figure ? shareText(c.figure) : null, line: shareText(c.line), detail: c.detail ? shareText(c.detail) : null, bars: c.bars.map((b) => ({ ...b, label: shareText(b.label) })), amount: null }));
  // The year's title can name any holding of the year, so Hide tickers takes out every ticker the cards name.
  const symbols = [...new Set(y.cards.flatMap((c) => c.symbols))];
  const title = y.title && y.hideTickers && symbols.length && y.cards[0] ? withoutTickers({ ...y.cards[0], symbols, line: y.title }).line : y.title;
  return {
    year: y.year,
    kind: y.kind,
    span: spanWords(y.from, y.to),
    whole: y.whole,
    wholeLine: shareText(wholeLine(y)),
    title: title ? shareText(title) : null,
    archetype: y.archetype ? { id: y.archetype.id, name: ARCHETYPES[y.archetype.id].name } : null,
    cards,
  };
}

/** A public card as the year it was cut from, for `shareView` on the public image: no money to draw, the share set already applied. Its dates are not kept, so pass `wholeLine: p.wholeLine` to `shareView`. */
export function yearOfPublic(p: PublicWrapped): WrappedYear {
  return { version: WRAPPED_VERSION, year: p.year, kind: p.kind, from: "2000-01-01", to: "2000-01-01", madeAt: "", final: true, revisedAt: null, currency: "", methodology: null, whole: p.whole, title: p.title, archetype: p.archetype ? { id: p.archetype.id, nearest: false, because: "" } : null, cards: p.cards, share: {}, hideTickers: false };
}

/** The link the system share sheet or WhatsApp carries: the public card page, with the words before it. */
export function whatsappHref(url: string, year: number): string {
  return `https://wa.me/?text=${encodeURIComponent(`My ${year} investing year, in percent: ${url}`)}`;
}

/** A public link's code: what `randomBytes(18).toString("base64url")` makes, the same shape as a card's link. */
export const LINK_CODE = /^[A-Za-z0-9_-]{16,64}$/;
