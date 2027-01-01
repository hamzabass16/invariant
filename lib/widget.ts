/**
 * Phone widgets (Hamza, 28 Dec 2026: "build the iPhone widgets"; Tasks rows
 * T-20261228-2339 and T-20261228-2343): the day's move front and centre, the
 * book against the S&P 500, the holdings by ticker with their day, the
 * Resonance score with its distance to 100 and the first decision owed, the
 * open alerts and the holdings' headlines. Since 29 Dec 2026 (Hamza: "how
 * much of that 0.5% came from each holding ... the same thing as well for the
 * S&P"), the day split into its parts: each holding's share of the book's
 * move, and each company's share of the S&P 500's, in percentage points, the
 * same figures as the Dashboard's book day and drivers (bookDay, liveBook and
 * indexDrivers), the parts and the rest adding up to the total shown.
 *
 * An iPhone draws a web app's widget only through an app that runs a script
 * for it, so the widgets are a Scriptable script (free, no developer
 * account; lib/widget-script.ts) that reads one private answer:
 * `/api/widget`, behind a key made for it alone (the `widget:read` scope of
 * lib/agent-keys.ts). This module shapes that answer from what the screens
 * already compute, and nothing else: no figure is made up here, a part the
 * data cannot fill is null, and the words say what it waits for.
 *
 * What goes to the phone: percentages, tickers, the score and counts. The
 * day's change in money is sent too, for the Home Screen alone and only when
 * the person turns it on in the script; the lock screen never draws it. An
 * alert's or a to-do's words are sent with every amount masked, so no figure
 * of the book's money reaches a widget unasked. Never a net worth, a value,
 * a quantity or an account.
 *
 * Pure: imports nothing server-only.
 */
import { maskMoney } from "@/lib/stealth";

/** The answer's shape version; the script says when it meets a newer one than it reads. */
export const WIDGET_VERSION = 1;
/** Holdings sent, the largest by weight first: a large widget's table. */
export const WIDGET_HOLDINGS = 12;
/** Risers and fallers sent each way. */
export const WIDGET_MOVERS = 3;
/** Headlines sent, the newest first. */
export const WIDGET_NEWS = 6;
/** Alert titles sent, the most pressing first: a large Resonance widget's list. */
export const WIDGET_ALERTS = 5;
/** Within this many percentage points of the S&P 500, the book is level with it. */
export const LEVEL_PTS = 0.005;
/** How long a phone may keep an answer before asking again, in minutes: the session's pace, and a slower one when the market is shut. iOS decides the real moment. */
export const REFRESH_OPEN_MINUTES = 15;
export const REFRESH_CLOSED_MINUTES = 60;
/** Parts of a day's move sent, the largest either way first: a large widget's rows. */
export const WIDGET_PARTS = 10;

/** A holding with its day: `pct` its own move, `pts` its part of the book's move in percentage points, both null with no price. */
export type WidgetHolding = { symbol: string; pct: number | null; pts: number | null; weight: number };
export type WidgetNews = { symbol: string; title: string; url: string; source: string; at: string };
/** One holding's or company's part in a day's move: `pts` its contribution in percentage points of the whole, `pct` its own move, `weight` its share of the whole. */
export type WidgetPart = { symbol: string; pts: number; pct: number; weight: number };
/**
 * A day's move split into its parts. `parts` are the largest either way,
 * the largest first; `rest[n]` is what all but the first n add, so the first
 * n parts and `rest[n]` add up to `total` to the hundredth, as drawn.
 */
export type WidgetSplit = { total: number; parts: WidgetPart[]; rest: number[]; others: number };
/** A row as the Dashboard's day reads it. */
export type SplitRow = { symbol: string; changePct: number; contribution: number; weight: number };

export type WidgetPayload = {
  v: typeof WIDGET_VERSION;
  /** When the answer was made, ISO. */
  at: string;
  /** Whether the US market is open now, and so whether the prices are live. */
  open: boolean;
  /** The New York date the prices are from: today's while the market is open, else the last session's; null with none. */
  session: string | null;
  /** Live prices (the session so far, or its close after the bell) or the holdings' closes when the price feed did not answer. */
  source: "live" | "closes" | null;
  /** The book's move that session, percent of net worth; `change` in the base currency, drawn only when the person turns amounts on. */
  day: { pct: number | null; change: number | null; ccy: string; pricedPct: number | null };
  /** The S&P 500 and the Nasdaq that session, percent. */
  indices: { spx: number | null; nasdaq: number | null };
  /** The book's move less the S&P 500's, in percentage points, and the words for it. */
  against: { pts: number | null; words: string };
  holdings: WidgetHolding[];
  movers: { up: WidgetHolding[]; down: WidgetHolding[] };
  /** Rules kept out of the rules the app can measure, and the decisions owed; null with no confirmed methodology (`waits` says why). */
  resonance: { score: number | null; toFull: number | null; kept: number; measured: number; breaches: number; owed: number } | null;
  waits: string | null;
  /** The first thing the to-do asks now, its words with any amount masked. */
  todo: { title: string; section: string | null } | null;
  alerts: { open: number; titles: string[] };
  news: WidgetNews[];
  /** The book's day by holding: the total is the day's move above; `unpriced` holdings had no price and count as unchanged. Null with no day. */
  bookSplit: (WidgetSplit & { unpriced: number }) | null;
  /**
   * The S&P 500's day by company, each weighted by its market value at the
   * close before. `total` is what the parts add up to and `actual` the index's
   * own move: market values stand in for S&P's float-adjusted weights, so
   * the two can differ by a few hundredths, and both are drawn. Null when the
   * session or its market values could not be read.
   */
  spxSplit: (WidgetSplit & { actual: number | null; session: string; live: boolean; members: number; priced: number }) | null;
  /** Why `spxSplit` is null, in words the widget shows in its place; null when there is a split. */
  spxWhy: string | null;
  /** Where a tap goes, in the app. */
  links: { app: string; holdings: string; notifications: string; todo: string; news: string; market: string };
  /** How long before the phone asks again, in minutes. */
  refreshMinutes: number;
  /** What could not be read, as sentences; never a figure. */
  notes: string[];
};

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;
const pctOrNull = (n: number | null | undefined, places = 2) => (typeof n === "number" && Number.isFinite(n) ? round(n, places) : null);

/** "Ahead of the S&P 500 by 0.44 pts", "Behind the S&P 500 by 1.20 pts", "Level with the S&P 500"; never "beat". */
export function againstWords(pts: number | null): string {
  if (pts === null) return "The S&P 500's day is not in yet";
  if (Math.abs(pts) < LEVEL_PTS) return "Level with the S&P 500";
  return `${pts > 0 ? "Ahead of" : "Behind"} the S&P 500 by ${Math.abs(pts).toFixed(2)} pts`;
}

/** The risers and the fallers of the day, the largest moves first; a holding with no move is neither. */
export function moversOf<H extends { symbol: string; pct: number | null }>(rows: readonly H[], n = WIDGET_MOVERS): { up: H[]; down: H[] } {
  const moved = rows.filter((r): r is H & { pct: number } => r.pct !== null);
  return {
    up: moved.filter((r) => r.pct > 0).sort((a, b) => b.pct - a.pct || a.symbol.localeCompare(b.symbol)).slice(0, n),
    down: moved.filter((r) => r.pct < 0).sort((a, b) => a.pct - b.pct || a.symbol.localeCompare(b.symbol)).slice(0, n),
  };
}

/**
 * Splits a day's move into its parts, from the rows the Dashboard reads.
 * Each contribution is put in hundredths so they add up to the total exactly
 * (the largest remainders take the rounding), the largest either way are
 * kept, and `rest` carries what the others add after each count kept.
 */
function inHundredths(rows: readonly SplitRow[], goal: number): { r: SplitRow; x: number; h: number }[] {
  const raw = rows.filter((r) => Number.isFinite(r.contribution)).map((r) => ({ r, x: r.contribution * 100 }));
  const hundredths = raw.map((p) => Math.floor(p.x));
  let gap = goal - hundredths.reduce((a, b) => a + b, 0);
  const order = raw.map((p, i) => ({ i, left: p.x - Math.floor(p.x) })).sort((a, b) => b.left - a.left);
  for (let k = 0; gap > 0 && order.length; k = (k + 1) % order.length, gap--) hundredths[order[k].i] += 1;
  for (let k = order.length - 1; gap < 0 && order.length; k = (k - 1 + order.length) % order.length, gap++) hundredths[order[k].i] -= 1;
  return raw.map((p, i) => ({ ...p, h: hundredths[i] }));
}

/** Each row's part in hundredths of a point, adding up to the total exactly, by symbol. */
export function pointsBySymbol(rows: readonly SplitRow[], total: number): Map<string, number> {
  return new Map(inHundredths(rows, Math.round(total * 100)).map((p) => [p.r.symbol.toUpperCase(), p.h / 100]));
}

export function splitOf(rows: readonly SplitRow[], total: number, keep = WIDGET_PARTS): WidgetSplit {
  const goal = Math.round(total * 100);
  const ranked = inHundredths(rows, goal)
    .map((p) => ({ p, h: p.h }))
    .sort((a, b) => Math.abs(b.h) - Math.abs(a.h) || Math.abs(b.p.x) - Math.abs(a.p.x) || a.p.r.symbol.localeCompare(b.p.r.symbol));
  const kept = ranked.slice(0, keep);
  const rest: number[] = [];
  let left = goal;
  rest.push(left / 100);
  for (const k of kept) {
    left -= k.h;
    rest.push(left / 100);
  }
  return {
    total: goal / 100,
    parts: kept.map((k) => ({ symbol: k.p.r.symbol, pts: k.h / 100, pct: round(k.p.r.changePct, 2), weight: round(k.p.r.weight, 2) })),
    rest,
    others: ranked.length - kept.length,
  };
}

export type WidgetInput = {
  now: Date;
  open: boolean;
  origin: string;
  ccy: string;
  /** The book's day, live or from the closes; null when neither could be read. */
  day: { session: string; changePct: number; change: number; pricedPct: number; rows: readonly SplitRow[]; unpriced: number; source: "live" | "closes" } | null;
  /** Every listed holding with its weight in percent of net worth, so a holding with no price today still shows. */
  weights: readonly { symbol: string; weight: number }[];
  spx: number | null;
  nasdaq: number | null;
  /** What moved the S&P 500 that session, as the Dashboard's drivers card reads it; null when it could not be read. */
  spxDrivers: { session: string; live: boolean; actualPct: number | null; impliedPct: number; members: number; priced: number; drivers: readonly SplitRow[] } | null;
  /** Why there are no drivers (`driversMissingWhy`); absent or null when there are. */
  spxWhy?: string | null;
  resonance: { score: number | null; kept: number; measured: number; breaches: number; owed: number } | null;
  waits: string | null;
  todo: { title: string; section: string | null } | null;
  alerts: readonly { title: string }[];
  news: readonly WidgetNews[];
  notes: readonly string[];
  /** Where the to-do is answered: the to-do when that screen is on, else Notifications. */
  todoPath: string;
};

/** The answer the widget reads, from what the screens already computed. */
export function widgetPayload(i: WidgetInput): WidgetPayload {
  const moves = new Map((i.day?.rows ?? []).map((r) => [r.symbol.toUpperCase(), r.changePct]));
  const dayPct = i.day ? pctOrNull(i.day.changePct) : null;
  const points = i.day && dayPct !== null ? pointsBySymbol(i.day.rows, dayPct) : new Map<string, number>();
  const seen = new Set<string>();
  const holdings: WidgetHolding[] = [];
  for (const w of [...i.weights].sort((a, b) => b.weight - a.weight || a.symbol.localeCompare(b.symbol))) {
    const key = w.symbol.toUpperCase();
    if (seen.has(key) || !(w.weight > 0)) continue;
    seen.add(key);
    holdings.push({ symbol: w.symbol, pct: pctOrNull(moves.get(key)), pts: points.get(key) ?? null, weight: round(w.weight, 2) });
  }
  const spx = pctOrNull(i.spx);
  const pts = dayPct !== null && spx !== null ? round(dayPct - spx, 2) : null;
  const r = i.resonance;
  return {
    v: WIDGET_VERSION,
    at: i.now.toISOString(),
    open: i.open,
    session: i.day?.session ?? null,
    source: i.day?.source ?? null,
    day: { pct: dayPct, change: i.day ? round(i.day.change, 2) : null, ccy: i.ccy, pricedPct: i.day ? round(i.day.pricedPct, 1) : null },
    indices: { spx, nasdaq: pctOrNull(i.nasdaq) },
    against: { pts, words: againstWords(pts) },
    holdings: holdings.slice(0, WIDGET_HOLDINGS),
    movers: moversOf(holdings),
    resonance: r ? { ...r, toFull: r.score === null ? null : 100 - r.score } : null,
    waits: r ? null : i.waits,
    todo: i.todo ? { title: maskMoney(i.todo.title), section: i.todo.section } : null,
    alerts: { open: i.alerts.length, titles: i.alerts.slice(0, WIDGET_ALERTS).map((a) => maskMoney(a.title.replace(/\.$/, ""))) },
    news: i.news.slice(0, WIDGET_NEWS).map((n) => ({ ...n, url: n.url.startsWith("/") ? `${i.origin}${n.url}` : n.url })),
    bookSplit: i.day && dayPct !== null ? { ...splitOf(i.day.rows, dayPct), unpriced: i.day.unpriced } : null,
    spxSplit: i.spxDrivers && i.spxDrivers.drivers.length ? { ...splitOf(i.spxDrivers.drivers, i.spxDrivers.impliedPct), actual: pctOrNull(i.spxDrivers.actualPct), session: i.spxDrivers.session, live: i.spxDrivers.live, members: i.spxDrivers.members, priced: i.spxDrivers.priced } : null,
    spxWhy: i.spxDrivers && i.spxDrivers.drivers.length ? null : (i.spxWhy ?? "What moved the S&P 500 could not be read just now."),
    links: { app: `${i.origin}/`, holdings: `${i.origin}/holdings`, notifications: `${i.origin}/notifications`, todo: `${i.origin}${i.todoPath}`, news: `${i.origin}/after-close`, market: `${i.origin}/#session` },
    refreshMinutes: i.open ? REFRESH_OPEN_MINUTES : REFRESH_CLOSED_MINUTES,
    notes: i.notes.map(maskMoney),
  };
}
