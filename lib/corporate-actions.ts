/**
 * Corporate actions that change a holding's shares: splits, reverse splits,
 * stock dividends, mergers paid in shares, cash or both, symbol changes and
 * write-offs (Hamza, 28 Dec 2026: "splits and mergers should be processed in
 * a way that does not mess up share count, avg cost, etc"; "it should inform
 * the user on these corporate actions"). Pure.
 *
 * The broker's own positions already carry the action (IBKR's open
 * positions are after the split, under the new symbol, at the cost IBKR
 * keeps), so nothing here touches a holding. What the app works out itself
 * from the ledger is put right instead:
 *
 * - `inTodaysShares` puts every buy and sale before a split in today's
 *   shares (quantity times the split, price over it), keeping each as it was
 *   traded in `asTraded`, so the lots, the average cost and the trade's line
 *   on a chart of split-adjusted closes all read one basis. Applied once:
 *   a ledger already put in today's shares is left as it is.
 * - `actionEventsOf` reads the actions out of the ledger as events, one per
 *   action whatever number of legs the broker lists, for the lot matching in
 *   lib/trades.ts (`matchLots` moves, closes or splits lots at each event)
 *   and for the notices in lib/alerts.ts.
 * - `actionRecords` carries the person's record across a symbol change and
 *   their own valuation across a split, so a per-share figure they wrote
 *   before is never read against a price after.
 */
import { baseAmountOf, type Book, type Transaction } from "@/lib/holdings";
import type { Records } from "@/lib/preferences";

/** What an action did to the shares. */
export type ActionKind = "split" | "rename" | "exchange" | "cash" | "mixed" | "writeoff" | "other";

export type ActionEvent = {
  date: string;
  account: string;
  /** IBKR's type code: FS, FI, RS, SD, TC, IC, DW or TO. */
  code: string;
  kind: ActionKind;
  /** The symbol the shares were, and the symbol they are now (the same for a split that keeps its symbol). */
  from: string;
  to: string;
  /** Shares removed and shares added, both positive. */
  out: number;
  in: number;
  /** For a split: new shares per old one, as the description states it (else the legs' own ratio); null when neither says. */
  factor: number | null;
  /** Cash paid, in base: a cash merger's price, a mixed merger's cash part, a split's cash in lieu of a fraction. */
  cash: number;
  /** The value the broker puts on the shares received, in base; null when it gives none. */
  value: number | null;
  /** The broker's realised P&L on the shares removed, in base; null when it gives none. */
  realized: number | null;
  /** The broker's words. */
  description: string;
  currency: string;
};

/** "SPLIT 4 FOR 1", "1 FOR 10": new shares for old ones. */
const RATIO = /(\d+(?:\.\d+)?)\s+FOR\s+(\d+(?:\.\d+)?)/i;
const SPLIT_CODES = ["FS", "FI", "RS", "SD"];
const EPS = 1e-9;

/** New shares per old one, read off the broker's words; a stock dividend's "1 FOR 20" is one more for each twenty held. */
export function ratioOf(code: string, description: string): number | null {
  const m = RATIO.exec(description);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (!(a > 0) || !(b > 0)) return null;
  return code === "SD" ? 1 + a / b : a / b;
}

function inBase(v: number, t: Transaction, book: Book): number {
  if (!v) return 0;
  const base = baseAmountOf({ ...t, amount: v, amountBase: undefined }, book.fx);
  return base ?? v;
}

/** Every share-changing action in the ledger, in date order, its legs read as one event. */
export function actionEventsOf(book: Book): ActionEvent[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of book.transactions) {
    if (t.kind !== "corporate_action" || !t.action) continue;
    const words = (t.description ?? "").replace(/\s+/g, " ").trim().toUpperCase();
    const key = `${t.account}|${t.date}|${t.action}|${words}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const events: ActionEvent[] = [];
  for (const rows of groups.values()) {
    const first = rows[0];
    const code = first.action ?? "";
    const outs = rows.filter((r) => r.quantity < 0);
    const ins = rows.filter((r) => r.quantity > 0);
    const out = outs.reduce((a, r) => a - r.quantity, 0);
    const added = ins.reduce((a, r) => a + r.quantity, 0);
    const from = (outs[0] ?? ins[0] ?? first).symbol.trim().toUpperCase();
    const to = (ins[0] ?? outs[0] ?? first).symbol.trim().toUpperCase();
    const cash = rows.reduce((a, r) => a + inBase(Math.max(0, r.amount), r, book), 0);
    const valued = ins.filter((r) => r.value !== undefined);
    const value = valued.length ? valued.reduce((a, r) => a + inBase(Math.abs(r.value ?? 0), r, book), 0) : null;
    const realisedRows = rows.filter((r) => r.realized !== undefined);
    const realized = realisedRows.length ? realisedRows.reduce((a, r) => a + inBase(r.realized ?? 0, r, book), 0) : null;
    const description = first.description ?? "";
    let kind: ActionKind;
    let factor: number | null = null;
    if (SPLIT_CODES.includes(code)) {
      kind = "split";
      factor = ratioOf(code, description) ?? (out > EPS && added > EPS ? added / out : null);
    } else if (code === "IC") {
      kind = from !== to ? "rename" : "other";
      factor = out > EPS && added > EPS ? added / out : 1;
    } else if (code === "DW") kind = "writeoff";
    else if (out > EPS && added > EPS && from !== to) kind = cash > EPS ? "mixed" : "exchange";
    else if (out > EPS && !added && cash > EPS) kind = "cash";
    else kind = "other";
    events.push({ date: first.date, account: first.account, code, kind, from, to, out, in: added, factor, cash, value, realized, description, currency: first.currency });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.from.localeCompare(b.from));
}

/** The kinds of fill a split restates: share trades and what came in a spin-off. An option is left as it is. */
function restated(t: Transaction): boolean {
  if (t.option) return false;
  return t.kind === "buy" || t.kind === "sell" || t.kind === "spinoff" || t.kind === "assignment" || t.kind === "exercise";
}

/**
 * The book with every share trade before a split in today's shares, so the
 * lots and the average cost read the shares held now and the trade sits on
 * a chart of split-adjusted closes at the right price. Only trades of the
 * split's own symbol, in its own account, before its day are restated, each
 * keeping how it was traded (`asTraded`); the cash, the broker's realised
 * P&L and the commission are money and stay as they were. A ledger already
 * restated is returned as it is.
 */
export function inTodaysShares(book: Book): Book {
  if (book.transactions.some((t) => t.asTraded)) return book;
  const splits = actionEventsOf(book).filter((e) => e.kind === "split" && e.factor !== null && Math.abs(e.factor - 1) > EPS);
  if (!splits.length) return book;
  const transactions = book.transactions.map((t) => {
    if (!restated(t)) return t;
    const symbol = t.symbol.trim().toUpperCase();
    let f = 1;
    for (const e of splits) if (e.from === symbol && e.account === t.account && t.date < e.date) f *= e.factor!;
    if (Math.abs(f - 1) <= EPS) return t;
    return { ...t, quantity: t.quantity * f, price: t.price === null ? null : t.price / f, asTraded: { symbol: t.symbol, quantity: t.quantity, price: t.price } };
  });
  return { ...book, transactions };
}

/** The split a record's per-share figures are read across: every split of the symbol after the day they were written. */
function splitSince(events: readonly ActionEvent[], symbol: string, asOf: string): number {
  let f = 1;
  for (const e of events) if (e.kind === "split" && e.factor && e.to === symbol && e.date > asOf) f *= e.factor;
  return f;
}

/**
 * The person's records read across the actions: a symbol change carries the
 * old symbol's record to the new one when the new has none, and a split
 * puts their own bear, base and bull written before it in today's shares,
 * saying so in its basis. Their levels and price triggers are left as they
 * wrote them; the notice of the split names each with its value in today's
 * shares, for them to change.
 */
export function actionRecords(book: Book, records: Records | null): Records | null {
  if (!records) return records;
  const events = actionEventsOf(book);
  if (!events.length) return records;
  const bySymbol = { ...records.bySymbol };
  let changed = false;
  for (const e of events) {
    if ((e.kind === "rename" || e.kind === "split") && e.from !== e.to && bySymbol[e.from] && !bySymbol[e.to]) {
      bySymbol[e.to] = bySymbol[e.from];
      changed = true;
    }
  }
  for (const [symbol, r] of Object.entries(bySymbol)) {
    const v = r.ownValuation;
    if (!v) continue;
    const f = splitSince(events, symbol, v.asOf);
    if (Math.abs(f - 1) <= EPS) continue;
    const basis = `${v.basis ? `${v.basis}; ` : ""}in today's shares after a ${splitWords(f)} split`.slice(0, 80);
    bySymbol[symbol] = { ...r, ownValuation: { ...v, low: v.low === null ? null : v.low / f, base: v.base / f, high: v.high === null ? null : v.high / f, basis } };
    changed = true;
  }
  return changed ? { ...records, bySymbol } : records;
}

/** "4 for 1", "1 for 10", "21 for 20": the split as people say it. */
export function splitWords(factor: number): string {
  if (factor >= 1) {
    const whole = Math.round(factor);
    if (Math.abs(factor - whole) < 1e-6) return `${whole} for 1`;
    for (const d of [2, 3, 4, 5, 10, 20, 100]) if (Math.abs(factor * d - Math.round(factor * d)) < 1e-6) return `${Math.round(factor * d)} for ${d}`;
    return `${factor.toFixed(4).replace(/0+$/, "")} for 1`;
  }
  const inverse = 1 / factor;
  const whole = Math.round(inverse);
  if (Math.abs(inverse - whole) < 1e-6) return `1 for ${whole}`;
  return `${factor.toFixed(4).replace(/0+$/, "")} for 1`;
}
