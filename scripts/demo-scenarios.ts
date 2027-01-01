/**
 * The demo setups the smoke run walks, shared with the preview pictures
 * (scripts/shots.ts). A setup is the pos_demo_setup cookie the demo reads in
 * place of a vault: fictional samples only, never a person's own data.
 */
import type { BrowserContext } from "playwright";

import { DEFAULT_PREFERENCES, EMPTY_RECORDS } from "../lib/preferences";

export type Scenario = { name: string; setup: Record<string, unknown> | null; routes: string[] };
const base = { version: 1, ownerName: "Sample", helperName: null, updated: "2026-10-11T00:00:00.000Z" };
export const individual = { ...base, profile: "individual", baseCurrency: "USD", inputs: ["ibkr", "schwab"], tradesOptions: true };
export const family = { ...base, profile: "family_office", baseCurrency: "EUR", inputs: ["bank_statements", "fund_reports", "property"], tradesOptions: false, helperName: "Sam" };
export const ref = (sample: string, drop: string[] = []) => ({ sample, drop });
export const SCENARIOS: Scenario[] = [
  { name: "new", setup: null, routes: ["/welcome", "/setup", "/sign-in", "/sign-up", "/privacy", "/terms", "/cookies", "/open-data", "/annual/2026", "/open-data/research", "/calls", "/calls/cost-b53f328dd5cc"] },
  { name: "individual", setup: { ...individual, methodology: null }, routes: ["/welcome?step=rules", "/welcome?step=money", "/welcome?step=holdings", "/welcome?step=reads", "/welcome?step=done", "/setup?built=1&tour=1", "/setup?tour=5", "/?tour=8", "/customise?tour=11", "/setup?tour=12", "/", "/holdings", "/holdings/AAPL", "/performance", "/performance?window=3M", "/performance?window=Since%20start", "/trades", "/trades?window=Since%20start", "/watchlist", "/check", "/decisions", "/notifications", "/holdings?corr=1Y", "/options", "/methodology", "/methodology/graph", "/setup", "/customise", "/more"] },
  { name: "individual-method", setup: { ...individual, methodology: ref("individual") }, routes: ["/", "/notifications", "/after-close", "/holdings", "/holdings/AAPL", "/performance", "/performance?window=YTD", "/earnings", "/earnings?month=2026-11&day=2026-11-03", "/markets", "/flows", "/trades", "/signals", "/watchlist", "/check", "/check?side=buy&symbol=AAPL&amount=1000", "/decisions", "/decisions?symbol=AAPL", "/decisions?kind=trade&symbol=AAPL&title=Trim&text=Draft", "/todo", "/calendar", "/methodology", "/methodology?view=evaluation", "/methodology/graph", "/methodology/ontology", "/reports", "/newsletters", "/research", "/analyst", "/theses", "/theses/AAPL", "/theses/market/rates-stay-higher", "/community", "/community/quiet-compounder", "/community/macro-first", "/clubs", "/clubs/riverside-investment-club", "/clubs/riverside-investment-club?tab=competitions", "/clubs/riverside-investment-club?tab=members", "/clubs/riverside-investment-club?tab=library", "/clubs/riverside-investment-club?tab=meetings", "/clubs/league", "/clubs/riverside-investment-club?tab=treasury", "/clubs/riverside-investment-club?tab=course", "/methodology?view=shadow", "/methodology?view=versions", "/community/mentors", "/clubs/riverside-investment-club?tab=watchlist", "/methodology/market", "/receipt/2c206941693805cbb7d9a7111598a80ef8f1d5359eb7bb6fe7ec9ddd2596405d", "/clubs/riverside-investment-club/c/riverside-investment-club-autumn-term-challenge-20261001", "/more", "/account", "/help", "/dividends", "/screener", "/screener?view=map&index=ndx", "/screener?view=classes", "/screener?cap=mega&sort=pe&dir=asc", "/top-funds", "/companies", "/companies?q=apple", "/agents", "/agents/company_news", "/agents/thesis_hunter", "/agents/lenses", "/recap"] },
  { name: "individual-hcmp", setup: { ...individual, methodology: ref("hcmp") }, routes: ["/", "/earnings", "/markets", "/flows", "/holdings", "/performance", "/holdings/AAPL", "/signals", "/methodology", "/methodology?view=evaluation"] },
  { name: "individual-dividend", setup: { ...individual, methodology: ref("dividend_growth") }, routes: ["/", "/dividends", "/holdings", "/performance", "/todo", "/methodology", "/methodology/graph", "/research", "/analyst", "/analyst/0000000000d0"] },
  { name: "individual-draft", setup: { ...individual, methodology: null, draft: ref("dividend_growth", ["payout-ratio", "reinvest"]) }, routes: ["/methodology", "/methodology/graph?draft=1"] },
  { name: "showcase", setup: { ...individual, inputs: ["ibkr"], tradesOptions: false, methodology: ref("showcase"), showcase: true }, routes: ["/?tour=1", "/after-close?tour=2", "/notifications?tour=3", "/setup?tour=4", "/setup?tour=7", "/setup?tour=10", "/setup?tour=12", "/holdings?tour=13", "/performance?tour=14", "/earnings?tour=15", "/signals?tour=16", "/methodology?tour=17", "/customise?tour=18", "/research?tour=19", "/reports?tour=20", "/?tour=21", "/setup", "/methodology?view=evaluation", "/holdings?vm=delivered", "/methodology?view=classes", "/methodology?view=rules", "/methodology?view=figures", "/trades", "/decisions", "/notifications", "/after-close", "/markets-today", "/flows", "/earnings", "/earnings?report=MA%3A2026-10-14#report", "/earnings?decks=all#decks", "/trades?fills=all#fills", "/trades/MA", "/trades/MA?span=6M", "/trades/MA?span=5Y", "/theses", "/theses/MA", "/theses/ASML", "/theses/market/rates-stay-higher", "/community", "/community/quiet-compounder", "/reports", "/screener", "/screener?view=map", "/screener?view=classes", "/screener?pe=15-25&all=1", "/top-funds", "/companies", "/companies?q=ma", "/agents", "/agents/company_news", "/agents/research_agent", "/agents/thesis_hunter", "/company/MA", "/recap", "/recap?year=2025", "/recap?play=1", "/?tip=phone_widgets", "/widgets"] },
  { name: "family", setup: { ...family, methodology: null }, routes: ["/", "/holdings", "/allocation", "/income", "/funds", "/properties", "/statements", "/newsletters", "/more", "/customise", "/reports"] },
  { name: "family-method", setup: { ...family, methodology: ref("family_office") }, routes: ["/", "/holdings", "/trades", "/signals", "/check", "/decisions", "/todo", "/calendar", "/methodology", "/methodology/graph", "/research", "/analyst", "/more"] },
  { name: "family-banks-method", setup: { ...family, inputs: ["bank_statements"], methodology: ref("family_office") }, routes: ["/"] },
];

/** The pages a person adds on Customise; off by default, so a scenario that visits one adds it first. */
export const PRACTICE_PAGES: Record<string, string> = { "/trades": "trade_log", "/check": "trade_check", "/decisions": "decision_log", "/todo": "todo_list" };

/** Opens the demo as `setup` on `url`, with the practice pages `routes` visit switched on and, when given, the theme. */
export async function demoCookies(ctx: BrowserContext, url: string, setup: Record<string, unknown> | null, routes: readonly string[] = [], theme?: string) {
  await ctx.clearCookies();
  if (setup) await ctx.addCookies([{ name: "pos_demo_setup", value: encodeURIComponent(JSON.stringify(setup)), url }]);
  const practices = [...new Set(routes.map((r) => PRACTICE_PAGES[r.split("?")[0]]).filter(Boolean))];
  if (practices.length) await ctx.addCookies([{ name: "pos_demo_prefs", value: encodeURIComponent(JSON.stringify({ preferences: { ...DEFAULT_PREFERENCES, practices }, records: EMPTY_RECORDS })), url }]);
  if (theme) await ctx.addCookies([{ name: "pos_theme", value: theme, url }]);
}
