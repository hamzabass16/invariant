/**
 * Holds lib/wrapped.ts (Invariant Wrapped, phase 1) to a worked fictional
 * year: four companies, one sold early that then rose, one sold mid-year that
 * then fell, one bought with the proceeds of the first that fell 40% and came
 * back, one that rose all year. Every card is checked against the figure
 * worked by hand here; sold names are counted; the archetype rules are tried
 * one by one; a kept story is never replaced once final; and no card, on this
 * book or the demo's, states an amount of money.
 * Run: npm run check:wrapped (also run by npm run check:performance).
 */
import { readFileSync } from "node:fs";

import { bookSchema, type Book } from "../lib/holdings";
import { decisionsFileSchema } from "../lib/decisions";
import { expandSampleCloses, pickSampleCloses, sampleClosesSchema } from "../lib/demo-markets";
import { withCloses } from "../lib/markets";
import { maskMoney } from "../lib/stealth";
import { addDaysTo } from "../lib/time";
import {
  ARCHETYPE_IDS,
  archetypeOf,
  contributions,
  defaultYear,
  EMPTY_WRAPPED,
  isFinal,
  keepWrapped,
  weightHistory,
  wrappedFileSchema,
  wrappedOf,
  wrappedStorySchema,
  wrappedSymbols,
  wrappedYears,
  yearWindow,
  type ArchetypeFacts,
  type WrappedStory,
} from "../lib/wrapped";
import { fillsOf } from "../lib/trades";

let failed = 0;
let passed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "ok  " : "MISS"} ${name}${detail ? `: ${detail}` : ""}`);
  if (ok) passed += 1;
  else failed += 1;
}
const near = (a: number | null | undefined, b: number, tol = 0.01) => a !== null && a !== undefined && Math.abs(a - b) <= tol;

type Pt = { date: string; value: number };
type Tx = Book["transactions"][number];
const tx = (date: string, kind: Tx["kind"], symbol: string, quantity: number, price: number | null, amount: number): Tx => ({ date, account: "Test", kind, symbol, quantity, price, amount, currency: "USD" });

// ── The worked year ─────────────────────────────────────────────────────────
// A close every week from 31 Dec 2025, and the last on 31 Dec 2026.
const dates: string[] = [];
for (let d = "2025-12-31"; d < "2026-12-31"; d = addDaysTo(d, 7)) dates.push(d);
dates.push("2026-12-31");
const N = dates.length;
const SOLD_CCC = 9; // early March
const BOUGHT_BBB = SOLD_CCC + 1;
const SOLD_DDD = 24; // June
const BBB_LOW = 30; // July
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const price = {
  // Rises all year, 100 to 150.
  AAA: (i: number) => lerp(100, 150, i / (N - 1)),
  // Falls 50 to 40 until the sale, then doubles to 80 by the end.
  CCC: (i: number) => (i <= SOLD_CCC ? lerp(50, 40, i / SOLD_CCC) : lerp(40, 80, (i - SOLD_CCC) / (N - 1 - SOLD_CCC))),
  // Flat at 20 until the sale, then halves.
  DDD: (i: number) => (i <= SOLD_DDD ? 20 : lerp(20, 10, (i - SOLD_DDD) / (N - 1 - SOLD_DDD))),
  // 100 when bought, down 40% by July, back to 90.
  BBB: (i: number) => (i <= BOUGHT_BBB ? 100 : i <= BBB_LOW ? lerp(100, 60, (i - BOUGHT_BBB) / (BBB_LOW - BOUGHT_BBB)) : lerp(60, 90, (i - BBB_LOW) / (N - 1 - BBB_LOW))),
  SPY: (i: number) => lerp(100, 110, i / (N - 1)),
  QQQ: (i: number) => lerp(100, 115, i / (N - 1)),
};
const series = (s: keyof typeof price): Pt[] => dates.map((date, i) => ({ date, value: price[s](i) }));

// Start: 100 AAA, 100 CCC, 200 DDD, no cash. CCC's proceeds buy BBB a week later; DDD's stay in cash.
const cccProceeds = 100 * price.CCC(SOLD_CCC);
const bbbShares = cccProceeds / price.BBB(BOUGHT_BBB);
const dddProceeds = 200 * price.DDD(SOLD_DDD);
const DIVIDEND = 30;
const DIVIDEND_AT = 26;
const nav: Pt[] = dates.map((date, i) => {
  const ccc = i < SOLD_CCC ? 100 * price.CCC(i) : 0;
  const ddd = i < SOLD_DDD ? 200 * price.DDD(i) : 0;
  const bbb = i >= BOUGHT_BBB ? bbbShares * price.BBB(i) : 0;
  const cash = (i >= SOLD_CCC && i < BOUGHT_BBB ? cccProceeds : 0) + (i >= SOLD_DDD ? dddProceeds : 0) + (i >= DIVIDEND_AT ? DIVIDEND : 0);
  return { date, value: 100 * price.AAA(i) + ccc + ddd + bbb + cash };
});

const holding = (symbol: string, quantity: number, sector: string) => ({
  id: symbol,
  account: "Test",
  source: "ibkr",
  assetClass: "equity",
  symbol,
  name: symbol,
  quantity,
  price: price[symbol as keyof typeof price](N - 1),
  value: quantity * price[symbol as keyof typeof price](N - 1),
  costBasis: null,
  currency: "USD",
  asOf: "2026-12-31",
  valuation: "broker",
  country: "US",
  sector,
  themes: [],
});

const worked: Book = bookSchema.parse({
  asOf: "2026-12-31",
  holdings: [holding("AAA", 100, "Technology"), holding("BBB", bbbShares, "Health Care")],
  lookThrough: [],
  transactions: [
    tx("2024-06-03", "buy", "AAA", 100, 80, -8000),
    tx("2024-06-03", "buy", "CCC", 100, 60, -6000),
    tx("2025-06-02", "buy", "DDD", 200, 25, -5000),
    tx(dates[SOLD_CCC], "sell", "CCC", -100, price.CCC(SOLD_CCC), cccProceeds),
    tx(dates[BOUGHT_BBB], "buy", "BBB", bbbShares, price.BBB(BOUGHT_BBB), -cccProceeds),
    tx(dates[SOLD_DDD], "sell", "DDD", -200, price.DDD(SOLD_DDD), dddProceeds),
    tx(dates[DIVIDEND_AT], "dividend", "AAA", 0, null, DIVIDEND),
  ],
  fx: { base: "USD", asOf: "2026-12-31", rates: {}, source: "test" },
  series: {
    nav,
    benchmarks: { SPY: series("SPY"), QQQ: series("QQQ") },
    holdings: { AAA: series("AAA"), BBB: series("BBB"), CCC: series("CCC"), DDD: series("DDD"), SPY: series("SPY") },
    source: "test",
  },
});

const decisions = decisionsFileSchema.parse({
  version: 1,
  updated: "2026-03-04T10:00:00Z",
  entries: [{ id: "d1", date: dates[SOLD_CCC], kind: "trade", symbol: "CCC", title: "Sold CCC: the thesis broke", text: "", filedAt: "2026-03-04T10:00:00Z", action: { on: `trade:CCC:${dates[SOLD_CCC]}:sell`, outcome: "sell", targetPct: null, by: null, votedClass: null, reading: null } }],
});

const story = wrappedOf({ book: worked, year: 2026, made: "2027-01-05T09:00:00Z", decisions, sectors: { CCC: "Energy", DDD: "Materials" } });
const card = (id: string) => story?.cards.find((c) => c.id === id);
const text = (id: string) => {
  const c = card(id);
  return c ? [c.headline, ...c.lines].join(" | ") : "(no card)";
};

check("a year with an account series makes a story", story !== null);
check("the story passes its own schema", story !== null && wrappedStorySchema.safeParse(story).success);
check("the year runs from the last close before 1 January to the last close in it", story?.from === "2025-12-31" && story?.to === "2026-12-31", `${story?.from} to ${story?.to}`);
check("a full year is not 'your first months'", story?.firstMonths === false);
check("the cover opens, the market comes second, the outro closes", story?.cards[0].id === "cover" && story?.cards[1].id === "vs_market" && story?.cards[story.cards.length - 1].id === "outro", story?.cards.map((c) => c.id).join(", "));
check("the cover names the months of the year itself, not the December close it starts from", text("cover").includes("From January to December 2026"), text("cover"));
check("the cover counts trades and companies", card("cover")?.headline === "2026. 3 trades. 4 companies.", card("cover")?.headline);

// The book's return: no flows, so the time-weighted return is the account's own change.
const mine = (nav[N - 1].value / nav[0].value - 1) * 100;
check("the year against the market states the book's time-weighted return", card("vs_market")?.headline === `You returned ${mine >= 0 ? "+" : "-"}${Math.abs(mine).toFixed(1)}%.`, `${card("vs_market")?.headline} (worked ${mine.toFixed(2)}%)`);
check("and SPY's and QQQ's over the same dates", text("vs_market").includes("The S&P 500 (SPY) +10.0%") && text("vs_market").includes("The Nasdaq-100 (QQQ) +15.0%"), text("vs_market"));
check("and says the method and that it is not advice", card("vs_market")?.method?.includes("Not investment advice") === true);

// Weights: AAA at the first close is its value over the book's.
const history = weightHistory(worked, dates, fillsOf(worked));
check("a holding's weight is its value over the book's that day", near(history.weights.get("AAA")?.[0], (100 * 100 * 100) / nav[0].value, 1e-6), String(history.weights.get("AAA")?.[0]));
check("a name sold during the year still has its weight before the sale", (history.weights.get("CCC")?.[0] ?? 0) > 0 && history.weights.get("CCC")?.[SOLD_CCC + 1] === 0);
check("a name bought during the year weighs nothing before it", history.weights.get("BBB")?.[0] === 0 && (history.weights.get("BBB")?.[BOUGHT_BBB] ?? 0) > 0);
check("no symbol is missing its closes", history.missing.length === 0, history.missing.join(", "));

// Contribution: AAA's, worked from the same weights by hand.
let aaaWorked = 0;
for (let i = 1; i < N; i += 1) aaaWorked += ((100 * price.AAA(i - 1)) / nav[i - 1].value) * (price.AAA(i) / price.AAA(i - 1) - 1) * 100;
const contrib = contributions(worked, history);
check("a contribution is each day's weight times that day's move, in points", near(contrib.get("AAA"), aaaWorked, 1e-6), `${contrib.get("AAA")?.toFixed(3)} against ${aaaWorked.toFixed(3)}`);
check("the best contributor is the one that rose all year", card("best_contributor")?.headline.startsWith("AAA: +") === true, card("best_contributor")?.headline);
check("the worst contributor can be one sold during the year", card("worst_contributor")?.headline.startsWith("CCC: -") === true, card("worst_contributor")?.headline);
check("and it says so", text("worst_contributor").includes("Sold during the year, and still counted."), text("worst_contributor"));

// Biggest buy and sell, as a share of the book the day before.
const before = (i: number) => nav[i - 1].value;
const cccShare = Math.round((cccProceeds / before(SOLD_CCC)) * 100);
const dddShare = Math.round((dddProceeds / before(SOLD_DDD)) * 100);
const bigSell = cccShare >= dddShare ? `CCC, ${cccShare}% of the book, in March.` : `DDD, ${dddShare}% of the book, in June.`;
check("the biggest buy is BBB, its cost over the book the day before", card("biggest_buy")?.headline === `BBB, ${Math.round((cccProceeds / before(BOUGHT_BBB)) * 100)}% of the book, in March.`, card("biggest_buy")?.headline);
check("the biggest sale is the larger share of the book", card("biggest_sell")?.headline === bigSell, `${card("biggest_sell")?.headline} (worked ${bigSell})`);

// The rotation: CCC's proceeds into BBB within ten days, named by CCC's sector.
check("the rotation names the sector sold and the name bought", card("rotation")?.headline === "Out of Energy, into BBB.", card("rotation")?.headline);
const avgNav = nav.slice(0).reduce((a, p) => a + p.value, 0) / N;
check("the rotation's size is a share of the average book", text("rotation").includes(`${Math.round((cccProceeds / avgNav) * 100)}% of the average book moved.`), text("rotation"));

// Exits: DDD halved after the sale, CCC doubled.
check("the best exit is the sale that fell most after", card("best_exit")?.headline === "DDD: -50.0% since you sold in June.", card("best_exit")?.headline);
check("the worst exit is the sale that rose most after", card("worst_exit")?.headline === "CCC: +100.0% since you sold in March.", card("worst_exit")?.headline);

// Diamond hands: BBB fell 40% from 100 to 60, then rose 50% to 90.
check("diamond hands is the deepest fall held through", card("diamond_hands")?.headline === "BBB: down 40% in July. You held.", card("diamond_hands")?.headline);
check("with the move since the low", text("diamond_hands").includes("+50.0% since the low."), text("diamond_hands"));

check("months names a best and a worst month", /was yours\. .* was not\./.test(card("months")?.headline ?? ""), card("months")?.headline);
check("dividends counts the payers", card("dividends")?.headline === "1 company paid you this year.", card("dividends")?.headline);
const turnover = (cccProceeds + dddProceeds) / avgNav;
check("turnover is sales over the average book", card("turnover")?.headline === `You turned the book over ${turnover.toFixed(1)} times.`, `${card("turnover")?.headline} (worked ${turnover.toFixed(2)})`);
check("concentration compares the top 5 at the start and the end, cash from the DDD sale left out of it", card("concentration")?.headline === "Your top 5 went from 100% to 82%.", card("concentration")?.headline);
check("sectors names the sectors at the start and the end", card("sectors") !== undefined && text("sectors").includes("Energy:") && text("sectors").includes("Health Care:"), text("sectors"));
check("discipline counts the trades with a reason in the Decision Log", card("discipline")?.headline === "33% of trades had a reason in the Decision Log.", card("discipline")?.headline);
check("the archetype card carries the archetype", card("archetype")?.headline === story?.archetype.name && ARCHETYPE_IDS.includes(story!.archetype.id));
check("the year's title follows the archetype or the rotation", (card("title")?.headline ?? "").startsWith("2026: The year"), card("title")?.headline);

// No amount of money anywhere: a share card must never show the size of the book.
const allText = (s: WrappedStory | null) => (s ? s.cards.flatMap((c) => [c.kicker, c.headline, ...c.lines, c.method ?? ""]).concat(s.archetype.why, s.notRead) : []);
const money = (lines: string[]) => lines.filter((l) => maskMoney(l) !== l || /[$€£¥]|USD|EUR|GBP/.test(l));
check("no card states an amount of money", money(allText(story)).length === 0, money(allText(story)).join(" / "));
check("no card names a day of the month", allText(story).every((l) => !/\b\d{4}-\d{2}-\d{2}\b/.test(l)));

// Without a Decision Log, discipline still reads, as none.
const bare = wrappedOf({ book: worked, year: 2026, made: "2027-01-05T09:00:00Z" });
check("with no Decision Log, no trade has a reason", bare?.cards.find((c) => c.id === "discipline")?.headline === "0% of trades had a reason in the Decision Log.");
check("with no sector for a sold name, the rotation names the name", bare?.cards.find((c) => c.id === "rotation")?.headline === "Out of CCC, into BBB.");

// ── The year, the first months, the file ───────────────────────────────────
check("in the first two weeks of January the story is last year's", defaultYear("2027-01-10") === 2026 && defaultYear("2027-01-20") === 2027 && defaultYear("2026-11-03") === 2026);
check("the years the series reaches, newest first", wrappedYears(worked).join(",") === "2026");
check("a year the series does not reach has no window", yearWindow(dates, 2024) === null);
check("a year with nothing before it starts at its first close", yearWindow(["2026-03-02", "2026-03-09"], 2026)?.from === "2026-03-02");

const young: Book = bookSchema.parse({ ...worked, series: { ...worked.series, nav: nav.slice(45) } });
const youngStory = wrappedOf({ book: young, year: 2026, made: "2026-12-31T20:00:00Z" });
check("under 90 days of history it is 'your first months'", youngStory?.firstMonths === true && youngStory.cards[0].headline.startsWith("Your first months."), youngStory?.cards[0].headline);
check("no account series is no story", wrappedOf({ book: bookSchema.parse({ ...worked, series: undefined }), year: 2026, made: "2026-12-31T20:00:00Z" }) === null);

const midYear = wrappedOf({ book: bookSchema.parse({ ...worked, asOf: "2026-11-03", series: { ...worked.series, nav: nav.filter((p) => p.date <= "2026-11-03") } }), year: 2026, made: "2026-11-03T20:00:00Z" })!;
check("a story made before the year ends is not final", !isFinal(midYear));
check("one that reaches 31 December is", story !== null && isFinal(story));
const keptOnce = keepWrapped(EMPTY_WRAPPED, midYear);
const keptAgain = keepWrapped(keptOnce, story!);
check("a later story replaces one that was not final", keptAgain.years["2026"].to === "2026-12-31");
check("a final story is never replaced", keepWrapped(keptAgain, midYear).years["2026"].to === "2026-12-31");
check("the kept file passes its schema", wrappedFileSchema.safeParse(keptAgain).success);
check("the closes asked for are every name held or traded, and SPY and QQQ", wrappedSymbols(worked, 2026).join(",") === "AAA,BBB,CCC,DDD,QQQ,SPY", wrappedSymbols(worked, 2026).join(","));

// ── The archetypes, one rule at a time ─────────────────────────────────────
const quiet: ArchetypeFacts = { turnover: 0.7, reasonedPct: null, plannedPct: null, rotationPct: null, topFiveEndPct: 40, payersWeightPct: null, yieldPct: null, worstMonthsBuyPct: null, buys: 2, newNames: 1, newNamesPct: 10, maxDrawdownPct: -20, trades: 20 };
const placed = (over: Partial<ArchetypeFacts>) => archetypeOf({ ...quiet, ...over }).id;
check("much trading, nearly every trade reasoned and most planned: the Disciplined Trader", placed({ turnover: 1.4, reasonedPct: 95, plannedPct: 60 }) === "disciplined_trader");
check("much trading without the reasons is not", placed({ turnover: 1.4, reasonedPct: 50, plannedPct: 60 }) !== "disciplined_trader");
check("a rotation of 15% of the book or more: the Rotator", placed({ rotationPct: 18 }) === "rotator");
check("the Disciplined Trader is read before the Rotator", placed({ turnover: 1.4, reasonedPct: 95, plannedPct: 60, rotationPct: 18 }) === "disciplined_trader");
check("a top 5 of 60% or more: the Concentrator", placed({ topFiveEndPct: 65 }) === "concentrator");
check("payers half the book or more: the Income Builder", placed({ payersWeightPct: 55 }) === "income_builder");
check("a yield of 3% or more: the Income Builder", placed({ yieldPct: 3.2 }) === "income_builder");
check("half the money in during the worst months: the Contrarian", placed({ worstMonthsBuyPct: 60, buys: 4 }) === "contrarian");
check("but not on two buys", placed({ worstMonthsBuyPct: 60, buys: 2 }) !== "contrarian");
check("five new names, 40% of the end book: the Explorer", placed({ newNames: 6, newNamesPct: 45 }) === "explorer");
check("turnover under half: the Patient Compounder", placed({ turnover: 0.3 }) === "patient_compounder");
check("a shallow fall and few trades: the Steady Hand", placed({ maxDrawdownPct: -8, trades: 10 }) === "steady_hand");
check("no rule met with turnover under once: the Patient Compounder", placed({}) === "patient_compounder");
check("no rule met at all: the Explorer, said so", placed({ turnover: 1.5 }) === "explorer" && archetypeOf({ ...quiet, turnover: 1.5 }).why[0].startsWith("No single pattern"));
check("every archetype carries why and what to watch", ARCHETYPE_IDS.every((id) => {
  const facts: Record<string, Partial<ArchetypeFacts>> = {
    disciplined_trader: { turnover: 1.4, reasonedPct: 95, plannedPct: 60 },
    rotator: { rotationPct: 18 },
    concentrator: { topFiveEndPct: 65 },
    income_builder: { yieldPct: 4 },
    contrarian: { worstMonthsBuyPct: 60, buys: 4 },
    explorer: { newNames: 6, newNamesPct: 45 },
    patient_compounder: { turnover: 0.3 },
    steady_hand: { maxDrawdownPct: -8, trades: 10 },
  };
  const a = archetypeOf({ ...quiet, ...facts[id] });
  return a.id === id && a.why.length > 0 && a.watch.length > 0 && money([a.line, a.watch, ...a.why]).length === 0;
}));

// ── The demo's book ─────────────────────────────────────────────────────────
const showcase: Book = bookSchema.parse(JSON.parse(readFileSync("data/samples/showcase.book.json", "utf8")));
const rawCloses = sampleClosesSchema.parse(JSON.parse(readFileSync("data/samples/closes.json", "utf8")));
const year = defaultYear(showcase.asOf);
const demoCloses = pickSampleCloses(expandSampleCloses(rawCloses), rawCloses, wrappedSymbols(showcase, year).join(","), showcase.asOf, 420);
const demo = wrappedOf({ book: withCloses(showcase, demoCloses), year, made: "2026-11-03T21:00:00Z" });
check("the demo's book makes a story", demo !== null && demo.cards.length >= 10, `${demo?.cards.length} cards`);
check("every closes the demo needs is in its sample", demoCloses.problems.length === 0, demoCloses.problems.join(" "));
check("the demo's story states no amount of money", money(allText(demo)).length === 0, money(allText(demo)).join(" / "));
check("the demo's story passes its schema", demo !== null && wrappedStorySchema.safeParse(demo).success);

console.log(failed ? `\n${failed} check(s) failed, ${passed} passed.` : `\nAll ${passed} checks passed.`);
process.exit(failed ? 1 : 0);
