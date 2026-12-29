import "server-only";

import { alertsView } from "@/lib/alerts";
import { companyFeed } from "@/lib/company-news";
import { isTradingHours, liveBook, liveSubjects } from "@/lib/live";
import { bookDay, closedBy, sessionOf } from "@/lib/market-day";
import { loadCloses, loadCompanyHeadlines, loadLive, loadMarketDay } from "@/lib/markets-feed";
import { LISTED_FOR_DAY, ownerValueOf } from "@/lib/ontology";
import { lensView } from "@/lib/portfolios";
import { DECISION_ACTS, resonanceOf } from "@/lib/resonance";
import { deriveScreens } from "@/lib/screen-data";
import { SyncError } from "@/lib/sync-error";
import { localDay } from "@/lib/time";
import { widgetPayload, type WidgetInput, type WidgetPayload } from "@/lib/widget";
import type { Workspace } from "@/lib/workspace";

/**
 * The widget's answer for one person (lib/widget.ts), from the same reads
 * the Dashboard makes: the whole book under the methodology for all
 * portfolios, the day at live prices (the session so far, or its close
 * after the bell) and, when the price feed does not answer, at the holdings'
 * own closes; the Resonance score and the to-do from the methodology's
 * findings; the open alerts; the holdings' headlines. Nothing is kept and
 * nothing of the book is logged.
 */
export async function widgetFor(ws: Workspace, origin: string, now: Date = new Date()): Promise<WidgetPayload> {
  const setup = ws.baseSetup;
  if (!setup) throw new SyncError("Setup is not finished in Invariant yet, so the widget has nothing to show. Finish Setup in the app first.", "widget without setup");
  const today = localDay(now);
  const open = isTradingHours(now);
  const view = lensView(ws.portfolios, null, setup.methodology, ws.fullBook);
  const book = view.book;
  const notes: string[] = [];
  const base: Omit<WidgetInput, "day" | "weights" | "spx" | "nasdaq" | "resonance" | "waits" | "todo" | "alerts" | "news"> = { now, open, origin, ccy: setup.baseCurrency, notes, todoPath: ws.screens.includes("todo") ? "/todo" : "/notifications" };
  if (!book) {
    notes.push("No figures have arrived yet: the first statement or broker fetch has not come in.");
    return widgetPayload({ ...base, day: null, weights: [], spx: null, nasdaq: null, resonance: null, waits: "Waits for your first figures.", todo: null, alerts: [], news: [] });
  }
  const m = view.methodology;
  const data = deriveScreens({ book, methodology: m, inputs: setup.inputs, shown: ws.shown, filings: ws.filings, decisions: ws.decisions, preferences: ws.preferences, research: ws.research, alerts: ws.alerts, statements: ws.statements }, today);

  // The listed holdings, as the Dashboard's day reads them.
  const listed = new Map<string, { symbol: string; name: string; value: number }>();
  for (const h of book.holdings) {
    if (!LISTED_FOR_DAY.has(h.assetClass)) continue;
    const got = listed.get(h.symbol.toUpperCase()) ?? { symbol: h.symbol, name: h.name, value: 0 };
    got.value += ownerValueOf(h, book);
    listed.set(h.symbol.toUpperCase(), got);
  }
  const symbols = [...listed.values()].map((l) => l.symbol);
  const weights = data.weights.filter((w) => listed.has(w.symbol.toUpperCase())).map((w) => ({ symbol: w.symbol, weight: w.weight }));

  // The day: live prices where the deployment reads them, else the holdings' own closes and the kept session.
  let day: WidgetInput["day"] = null;
  let spx: number | null = null;
  let nasdaq: number | null = null;
  const [live, headlines] = await Promise.all([
    ws.mode === "drive" && symbols.length ? loadLive(symbols).catch(() => null) : Promise.resolve(null),
    symbols.length ? loadCompanyHeadlines(symbols, today).catch(() => ({ items: [], problems: ["The headlines could not be read just now."] })) : Promise.resolve({ items: [], problems: [] }),
  ]);
  if (live) {
    const lb = liveBook(liveSubjects(data.weights, book.fx), data.netWorth, live.quotes, now);
    if (lb) day = { session: lb.session, changePct: lb.changePct, change: lb.change, pricedPct: lb.pricedPct, rows: lb.rows, source: "live" };
    spx = live.indices.find((x) => x.symbol === "SPX")?.changePct ?? null;
    nasdaq = live.indices.find((x) => x.symbol === "COMP")?.changePct ?? null;
  }
  if (!day || spx === null) {
    const [session, closes] = await Promise.all([loadMarketDay().catch(() => null), symbols.length ? loadCloses(symbols.join(","), today).catch(() => null) : Promise.resolve(null)]);
    const kept = session?.day ?? null;
    spx ??= kept?.indices.find((x) => x.symbol === "SPX")?.changePct ?? null;
    nasdaq ??= kept?.indices.find((x) => x.symbol === "COMP")?.changePct ?? null;
    if (!day) {
      const listedAsOf = book.holdings.reduce<string | null>((d, h) => (LISTED_FOR_DAY.has(h.assetClass) && (!d || h.asOf > d) ? h.asOf : d), null);
      const lastClose = kept?.session ?? (closes ? Object.values(closes.series).reduce<string | null>((best, pts) => { const d = sessionOf(pts, closedBy(now)); return d && (!best || d > best) ? d : best; }, null) : null);
      const bd = lastClose ? bookDay([...listed.values()], data.netWorth, lastClose, listedAsOf, kept, closes?.series ?? {}) : null;
      if (bd && bd.rows.length) day = { session: bd.session, changePct: bd.changePct, change: bd.change, pricedPct: bd.pricedPct, rows: bd.rows, source: "closes" };
    }
  }
  if (symbols.length && !day) notes.push("The day's prices could not be read just now.");
  if (spx === null) notes.push("The S&P 500's day could not be read just now.");

  const resonance = m ? resonanceOf(data.findings, data.todo, data.notices) : null;
  const waits = m ? null : ws.portfolios.mode === "each" ? "Each portfolio keeps its own methodology; its Resonance is on the Dashboard." : ws.draft ? "Waits for you to confirm your methodology." : "Waits for a confirmed methodology.";
  const now1 = data.todo.filter((t) => t.group === "now");
  const first = now1.find((t) => DECISION_ACTS.includes(t.act)) ?? now1[0] ?? null;
  const news = companyFeed(headlines.items, today).filter((n) => n.kind === "news");
  if (headlines.problems.length && !news.length) notes.push("No headlines could be read just now.");
  return widgetPayload({
    ...base,
    day,
    weights,
    spx,
    nasdaq,
    resonance: resonance ? { score: resonance.score, kept: resonance.kept, measured: resonance.measured, breaches: resonance.breaches, owed: resonance.owed } : null,
    waits,
    todo: first ? { title: first.title, section: first.section } : null,
    alerts: alertsView(data.alerts).now,
    news: news.map((n) => ({ symbol: n.symbol, title: n.title, url: n.url, source: n.source, at: n.at })),
  });
}
