/**
 * check:wrapped: Invariant Wrapped (Hamza, 16 Dec 2026) tells the year in
 * percent and points, keeps money apart, sets every return beside the whole
 * book against SPY and QQQ, places the year in an archetype by fixed rules,
 * stays fixed once made until the year's last close, and shares only what
 * the person chose, the honest headline always among it.
 */
import { readFileSync } from "node:fs";

import { expandSampleCloses, sampleClosesSchema } from "../lib/demo-markets";
import { bookSchema, type Book } from "../lib/holdings";
import { emailWorthy, RECAP_NOTICE_PREFIX } from "../lib/alerts";
import { SCREENS, SLOTS } from "../lib/ontology";
import { DEFAULT_PREFERENCES, preferencesSchema } from "../lib/preferences";
import { maskMoney } from "../lib/stealth";
import { VAULT_KEYS } from "../lib/vault-keys";
import { againstWords, amountText, LINK_CODE, monthsOnly, publicWrapped, publicWrappedSchema, SHARE_SIZE, shareText, shareView, whatsappHref, yearOfPublic, archetypeOf, ARCHETYPE_IDS, ARCHETYPES, CARD_IDS, choiceFor, defaultYear, needsMaking, PRIVATE_BY_DEFAULT, RETURN_CARDS, sharedCard, sharedCards, STEP_MS, STORY_STEPS, storySteps, figureAt, withoutTickers, withShareChoices, withYear, recapDue, recapNotices, withRecapOpened, wrappedFileSchema, wrappedOf, wrappedYearSchema, type Metrics, type WrappedInput, type WrappedYear } from "../lib/wrapped";

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? `\n     ${detail}` : ""}`);
}
const read = (f: string) => readFileSync(f, "utf8");
const json = (f: string) => JSON.parse(read(f));

// --- The showcase's year -----------------------------------------------------
const book = bookSchema.parse(json("data/samples/showcase.book.json"));
const closes = expandSampleCloses(sampleClosesSchema.parse(json("data/samples/closes.json")));
const sectors: Record<string, string | null> = {};
for (const [k, e] of Object.entries<{ sector?: string | null }>(json("data/samples/showcase.filings.json").bySymbol)) sectors[k.toUpperCase()] = e.sector ?? null;
const input: WrappedInput = { book, year: 2026, closes, sectors, decisions: json("data/samples/showcase.decisions.json"), rules: { kept: 14, measured: 16 }, clean: { since: "2026-09-01", breachesNow: 0 }, methodology: "Sample rules", currency: "USD", now: "2026-12-16T09:00:00.000Z" };
const y = wrappedOf(input);
check("the showcase's 2026 is a Wrapped that its own schema holds", !!y && wrappedYearSchema.safeParse(y).success, JSON.stringify(y && wrappedYearSchema.safeParse(y).error?.issues.slice(0, 3)));
if (y) {
  check("every card is there once, in the order the spec lists", y.cards.map((c) => c.id).join(",") === CARD_IDS.join(","));
  check("the story's steps name every card once", STORY_STEPS.flat().slice().sort().join(",") === [...CARD_IDS].sort().join(","));
  check("the year runs from the last close of the year before to the book's last close", y.from === "2025-12-31" && y.to <= book.asOf && y.to.startsWith("2026-"));
  const vs = y.cards.find((c) => c.id === "vs_market")!;
  check("the honest headline is the whole book's return, the same figure the footer carries", vs.figureValue !== null && y.whole.book !== null && Math.abs(vs.figureValue - y.whole.book) < 0.01 && y.whole.spy !== null && y.whole.qqq !== null);
  check("against the market in plain words: ahead or behind by points, never a bragging verb", /(ahead of|behind) the S&P 500 by [\d.]+ points/.test(vs.line) && !/\bbeat|crush|smash|destroy/i.test(y.cards.map((c) => `${c.line} ${c.detail ?? ""}`).join(" ")));
  const words = y.cards.map((c) => [c.kicker, c.figure ?? "", c.line, c.detail ?? "", ...c.bars.map((b) => b.label)].join(" | "));
  const leaks = words.filter((w) => maskMoney(w) !== w);
  check("no card's words name an amount of money: money lives in `amount` alone", leaks.length === 0, leaks.slice(0, 2).join("\n     "));
  check("a card that has money keeps it apart, in the base currency", y.cards.some((c) => c.amount !== null) && y.cards.every((c) => c.amount === null || Number.isFinite(c.amount.value)));
  check("a shared card never names a day finer than the month", y.cards.every((c) => !/\b\d{4}-\d{2}-\d{2}\b/.test(`${c.line} ${c.detail ?? ""}`) || c.id === "cover"));
  check("the archetype comes from the rules and the title from it", !!y.archetype && ARCHETYPE_IDS.includes(y.archetype.id) && !!y.title && y.cards.find((c) => c.id === "archetype")?.figure === ARCHETYPES[y.archetype.id].name);
  check("a missed exit keeps its reason only when it names no amount", y.cards.filter((c) => c.id === "best_exit" || c.id === "worst_exit").every((c) => !/•/.test(c.detail ?? "")));
  check("no card counts trades as a reward: the trade count is on the cover alone", y.cards.filter((c) => c.id !== "cover" && c.id !== "discipline" && c.id !== "archetype" && c.id !== "outro").every((c) => !/\d+ trades\b/.test(c.line)));
  check("a year made before its last close is not final", !y.final && y.kind === "year");

  // --- Kept and fixed ---------------------------------------------------------
  check("a year with nothing kept is made", needsMaking(null, 2026, "2026-12-15") === "make");
  check("a kept year stays as made while the year is open", needsMaking(y, 2026, "2026-12-30") === null);
  check("a kept year is made once more after the year's last close", needsMaking(y, 2026, "2026-12-31") === "final" && needsMaking({ ...y, final: true }, 2026, "2027-01-05") === null);
  check("a kept year of an older shape is made again", needsMaking({ ...y, version: 0 } as unknown as WrappedYear, 2026, "2026-12-15") === "make");
  check("December opens this year; any other month the year before", defaultYear("2026-12-16") === 2026 && defaultYear("2027-01-04") === 2026 && defaultYear("2027-06-30") === 2026);

  // --- Sharing ------------------------------------------------------------------
  check("the cards that sting are out of the shared set by default; the rest are in", [...PRIVATE_BY_DEFAULT].every((id) => !choiceFor(y, id).share) && choiceFor(y, "best_contributor").share);
  const hidden = withShareChoices(y, { vs_market: { share: false, amounts: false } }, false);
  check("the honest headline cannot be taken out of the shared set", choiceFor(hidden, "vs_market").share && sharedCards(hidden).some((c) => c.id === "vs_market"));
  const best = y.cards.find((c) => c.id === "best_contributor")!;
  check("a shared card carries no amount unless that card's amounts are on", sharedCard(y, best).amount === null && sharedCard(withShareChoices(y, { best_contributor: { share: true, amounts: true } }, false), best).amount !== null);
  const top = y.cards.find((c) => c.id === "top_holding")!;
  const anon = withoutTickers(top);
  check("Hide tickers takes every named symbol out of the words and the bars", top.symbols.every((s) => !anon.line.includes(s) && !(anon.detail ?? "").includes(s) && anon.bars.every((b) => b.label !== s) && anon.figure !== s));
  check("Hide tickers applies to the whole shared set", sharedCards(withShareChoices(y, {}, true)).every((c) => c.symbols.length === 0));
  check("a return card in the shared set is one the footer names", [...RETURN_CARDS].every((id) => CARD_IDS.includes(id)));
  const file = withYear(withYear(null, withShareChoices(y, { best_exit: { share: false, amounts: true } }, true)), { ...y, final: true });
  check("made again, a year keeps the person's share choices and Hide tickers", wrappedFileSchema.safeParse(file).success && file.years.length === 1 && file.years[0].final && !choiceFor(file.years[0], "best_exit").share && file.years[0].hideTickers);
}

if (y) {
  const exits = y.cards.filter((c) => c.id === "best_exit" || c.id === "worst_exit");
  check("an exit's figure is the stock's move since the sale, so it carries no good or bad colour", exits.length === 2 && exits.every((c) => c.tone === null));
}

// --- Short books and no books -------------------------------------------------
const short = (from: string): Book => {
  const nav = book.series?.nav?.filter((p) => p.date >= from) ?? [];
  return { ...book, series: { ...book.series!, nav } };
};
const first = wrappedOf({ ...input, book: short("2026-09-01") });
check("a book under 90 days old is told as its first months", !!first && first.kind === "first_months" && first.cards[0].kicker === "Your first months", first ? `${first.kind} ${first.from}` : "null");
check("a book with no value series in the year has no Wrapped, never a zero", wrappedOf({ ...input, year: 2019 }) === null && wrappedOf({ ...input, book: { ...book, series: undefined } as Book }) === null);
check("against the market: level within a twentieth of a point", againstWords(5.02, 5, "S&P 500") === "level with the S&P 500" && againstWords(4, 5.5, "S&P 500") === "behind the S&P 500 by 1.5 points");

// --- The archetype rules --------------------------------------------------------
const none: Metrics = { turnover: null, avgDays: null, rotationSharePct: null, top5EndPct: null, incomeSharePct: null, incomeYieldPct: null, contrarianPct: null, buys: 0, reasonedPct: null, newNames: 0, names: 0, maxFallPct: null, trades: 0 };
const calm: Metrics = { ...none, turnover: 0.5, avgDays: 200, top5EndPct: 40, incomeSharePct: 10, incomeYieldPct: 0.3, contrarianPct: 20, buys: 10, reasonedPct: 50, newNames: 1, names: 20, maxFallPct: 18, trades: 30 };
const typed = (m: Partial<Metrics>) => archetypeOf({ ...calm, ...m });
check("nothing read places nobody", archetypeOf(none) === null);
check("turnover at most 0.3 and a year held: the Patient Compounder", typed({ turnover: 0.1, avgDays: 500 })?.id === "patient_compounder");
check("a rotation of a fifth of the book: the Rotator", typed({ rotationSharePct: 35 })?.id === "rotator");
check("the top five at 60% or more: the Concentrator", typed({ top5EndPct: 80 })?.id === "concentrator");
check("payers half the book and dividends 2% of it: the Income Builder", typed({ incomeSharePct: 80, incomeYieldPct: 3.5 })?.id === "income_builder" && typed({ incomeSharePct: 80, incomeYieldPct: 0.5 })?.id !== "income_builder");
check("40% of the buying in the worst months, three buys or more: the Contrarian", typed({ contrarianPct: 70 })?.id === "contrarian" && typed({ contrarianPct: 70, buys: 2 })?.id !== "contrarian");
check("turnover once or more with 90% reasoned: the Disciplined Trader", typed({ turnover: 2, reasonedPct: 100 })?.id === "disciplined_trader" && typed({ turnover: 2, reasonedPct: 60 })?.id !== "disciplined_trader");
check("five new names, 40% of those held: the Explorer", typed({ newNames: 12, names: 15 })?.id === "explorer");
check("a worst fall under 10% and twelve trades or fewer: the Steady Hand", typed({ maxFallPct: 4, trades: 3 })?.id === "steady_hand");
const near = typed({});
check("when no rule holds, the nearest is named and marked so", !!near && near.nearest);
check("every archetype has its rule, its line and its watch line in words", ARCHETYPE_IDS.every((id) => ARCHETYPES[id].rule && ARCHETYPES[id].line && ARCHETYPES[id].watch && ARCHETYPES[id].hue.startsWith("var(--")));

// --- The story -------------------------------------------------------------------
if (y) {
  const steps = storySteps(y);
  check("the story leaves out cards that wait for data and never draws an empty screen", steps.length > 0 && steps.every((s) => s.length > 0 && s.every((c) => !c.needs)));
  check("the story opens on the cover and carries the honest headline", steps[0][0].id === "cover" && steps.flat().some((c) => c.id === "vs_market"));
  const waiting = { cards: y.cards.map((c) => (c.id === "dividends" ? { ...c, needs: "dividends in the ledger" } : c)) };
  check("a card that waits for data is not a screen of the story", !storySteps(waiting).flat().some((c) => c.id === "dividends"));
}
check("each screen stays between five and seven seconds", STEP_MS >= 5000 && STEP_MS <= 7000);
check("a figure counts up with its sign, decimals and unit", figureAt("+2.8 pts", 1) === "+2.8 pts" && figureAt("+2.8 pts", 0.5) === "+1.4 pts" && figureAt("12.5%", 0.2) === "2.5%");
check("no sign in front of zero while counting up", figureAt("\u22121.5%", 0) === "0.0%" && figureAt("+3%", 0) === "0%");
check("grouping is kept while counting up", figureAt("1,234", 1) === "1,234" && figureAt("1,234", 0.5) === "617");
check("a figure with no number is shown as it is", figureAt("AMZN", 0.3) === "AMZN" && figureAt("Technology", 0) === "Technology");
const player = read("components/wrapped/story-player.tsx");
check("the player fades only under reduced motion, pauses, closes on Escape and draws over the page", /prefers-reduced-motion/.test(player) && /story-fade/.test(player) && /Pause/.test(player) && /Escape/.test(player) && /createPortal/.test(player) && /aria-modal/.test(player));
check("the player celebrates nothing: no confetti", !/confetti/i.test(player));

// --- Share pictures and the public link ----------------------------------------
check("a shared text names a date to its month alone", monthsOnly("Sold on 2026-03-14, bought 2025-11-02.") === "Sold on March 2026, bought November 2025.");
check("a shared text masks any amount, the last check", maskMoney(shareText("It cost $12,400 on 2026-05-03.")) === shareText("It cost $12,400 on 2026-05-03.") && !/12,400/.test(shareText("It cost $12,400.")));
check("an amount reads in the base currency, whole", amountText({ label: "What it cost", value: 12345.6 }, "USD") === "What it cost: USD 12,346" && amountText({ label: "Lost", value: -50 }, "EUR") === "Lost: −EUR 50");
check("a share picture is a phone screen, 9:16", SHARE_SIZE.width * 16 === SHARE_SIZE.height * 9);
if (y) {
  const buy = y.cards.find((c) => c.id === "biggest_buy" && c.amount && !c.needs);
  if (buy) {
    check("a picture shows the amount only when the person turned it on", shareView(y, buy, { hideTickers: false, amounts: false, allowAmounts: true }).amount === null && shareView(y, buy, { hideTickers: false, amounts: true, allowAmounts: true }).amount !== null);
    check("a public picture never shows money, whatever was chosen", shareView(y, buy, { hideTickers: false, amounts: true, allowAmounts: false }).amount === null);
    const hidden = shareView(y, buy, { hideTickers: true, amounts: true, allowAmounts: true });
    check("Hide tickers takes the symbol out of every text of the picture, its amount's label too", buy.symbols.every((sym) => ![hidden.kicker, hidden.figure, hidden.line, hidden.detail, hidden.amount].some((t) => t && new RegExp(`\\b${sym}\\b`).test(t))));
  }
  const vsCard = y.cards.find((c) => c.id === "vs_market")!;
  check("a return card's picture carries the whole book against SPY and QQQ", !!shareView(y, vsCard, { hideTickers: false, amounts: false, allowAmounts: false }).whole?.includes("S&P 500"));
  const pub = publicWrapped({ ...y, share: { ...y.share, biggest_buy: { share: true, amounts: true } } });
  const text = JSON.stringify(pub);
  check("the public link keeps what its schema holds", publicWrappedSchema.safeParse(pub).success);
  check("the public link keeps no amount, even of a card whose amounts were turned on", pub.cards.every((c) => c.amount === null) && maskMoney(text) === text);
  check("the public link keeps the honest headline and leaves out the two that sting", pub.cards.some((c) => c.id === "vs_market") && !pub.cards.some((c) => PRIVATE_BY_DEFAULT.has(c.id)));
  check("the public link names no day finer than the month", !/\b\d{4}-\d{2}-\d{2}\b/.test(text));
  const symbols = [...new Set(y.cards.flatMap((c) => c.symbols))].filter((sym) => sym.length > 2);
  const pubHidden = JSON.stringify(publicWrapped({ ...y, hideTickers: true }));
  check("Hide tickers on the public link takes every ticker out, the title too", symbols.length > 0 && symbols.every((sym) => !new RegExp(`\\b${sym}\\b`).test(pubHidden)), symbols.filter((sym) => new RegExp(`\\b${sym}\\b`).test(pubHidden)).join(","));
  const back = yearOfPublic(pub);
  check("a public card draws with the link's own whole-book line", shareView(back, back.cards.find((c) => c.id === "vs_market")!, { hideTickers: false, amounts: false, allowAmounts: false, wholeLine: pub.wholeLine }).whole === pub.wholeLine);
}
check("the WhatsApp link carries the page and the words before it", whatsappHref("https://x.test/r/abc", 2026) === `https://wa.me/?text=${encodeURIComponent("My 2026 investing year, in percent: https://x.test/r/abc")}`);
check("a link's code is the shape randomBytes(18) makes", LINK_CODE.test("Qx3_-a9ZbcdEfGhIjKlMnOpQ") && !LINK_CODE.test("short") && !LINK_CODE.test("../../etc/passwd"));
const picture = read("components/wrapped/share-image.tsx");
check("the picture is drawn with flexbox alone, its faces read from the app's own fonts", !/display:\s*"grid"/.test(picture) && /public\/fonts/.test(picture) && /Not investment advice|NOT_ADVICE/.test(picture));
const publicPage = read("app/r/[code]/page.tsx");
check("the public page is not indexed, says it is not advice, offers to make one's own and opens nothing in the demo", /index: false/.test(publicPage) && /NOT_ADVICE/.test(publicPage) && /Make your own/.test(publicPage) && /storageMode\(\) === "demo"/.test(publicPage));
const publicImage = read("app/r/[code]/image/route.ts");
check("the public picture never allows money", /allowAmounts: false/.test(publicImage) && !/allowAmounts: true/.test(publicImage));
const panel = read("components/wrapped/share-panel.tsx");
check("Share hands the picture to the system share sheet, with Save image beside it", /navigator\.canShare/.test(panel) && /navigator\.share/.test(panel) && /Save image/.test(panel) && /download=/.test(panel));
check("deleting an account deletes its Wrapped links", /forgetWrappedLinks/.test(read("lib/beta-run.ts")) && /delete from wrapped_links where email/.test(read("lib/registry.ts")));
check("the privacy page says what a Recap link keeps", /Recap link/.test(read("app/privacy/page.tsx")));

// --- Wiring -------------------------------------------------------------------------
check("the Wrapped screen is in the ontology, on with a value series, its cards a slot", SCREENS.wrapped.href === "/recap" && SCREENS.wrapped.shown === "series" && SCREENS.wrapped.slots.includes("wrapped_cards") && !!SLOTS.wrapped_cards && SCREENS.wrapped.slots.includes("wrapped_story") && !!SLOTS.wrapped_story && SCREENS.wrapped.slots.includes("wrapped_share") && !!SLOTS.wrapped_share);
check("it shows as Recap: the menu, the page, the public page and the pictures' file name", SCREENS.wrapped.label === "Recap" && /title="Recap"/.test(read("app/(app)/recap/page.tsx")) && /Invariant Recap/.test(publicPage) && /invariant-recap-/.test(panel) && !/Wrapped/.test(SCREENS.wrapped.about + SLOTS.wrapped_cards.about + SLOTS.wrapped_story.about + SLOTS.wrapped_share.about));
check("no visible Wrapped is left in the page, the public page or a card's words", ![read("app/(app)/recap/page.tsx"), publicPage].some((f) => /"[^"\n]*Wrapped[^"\n]*"|`[^`\n]*[Ww]rapped`|>[^<{\n]*Wrapped/.test(f.replace(/\/\*\*[\s\S]*?\*\//g, ""))) && !/, wrapped`/.test(read("lib/wrapped.ts")));
check("an old /wrapped or /w link lands on Recap", /redirect\(`\/recap/.test(read("app/(app)/wrapped/page.tsx")) && /redirect\(`\/r\//.test(read("app/w/[code]/page.tsx")) && /\/r\/\$\{encodeURIComponent\(code\)\}\/image/.test(read("app/w/[code]/image/route.ts")));
check("the vault keeps it under its own fixed name", (VAULT_KEYS as readonly string[]).includes("wrapped"));
check("the privacy page says what the wrapped file keeps", /wrapped/i.test(read("app/privacy/page.tsx")) && /never shown unless you turn it on/.test(read("app/privacy/page.tsx")));
check("the demo keeps nothing: the run writes only to a vault it opened", /ws\.mode === "demo" \? null/.test(read("lib/wrapped-run.ts")));

// --- The Recap is ready (Hamza, 19 Dec 2026) ----------------------------------------
check("from 1 December the Recap of this year is due", recapDue("2026-12-01", []) === 2026 && recapDue("2026-12-31", []) === 2026);
check("through January the Recap of the year before is still due", recapDue("2027-01-31", []) === 2026);
check("from February to November nothing is due", ["2026-02-01", "2026-06-15", "2026-11-30"].every((d) => recapDue(d, []) === null));
check("once a year's Recap is opened it is no longer due", recapDue("2026-12-19", [2026]) === null && recapDue("2027-01-05", [2026]) === null && recapDue("2026-12-19", [2025]) === 2026);
const ready = recapNotices("2026-12-19", [], true);
check("the notice says the year is ready and opens its story", ready.length === 1 && ready[0].key === `${RECAP_NOTICE_PREFIX}2026` && /2026 Recap is ready/.test(ready[0].title) && ready[0].href === "/recap?year=2026&play=1" && maskMoney(ready[0].detail ?? "") === (ready[0].detail ?? ""));
check("no notice once it is opened, out of season or with Recap off", recapNotices("2026-12-19", [2026], true).length === 0 && recapNotices("2026-10-19", [], true).length === 0 && recapNotices("2026-12-19", [], false).length === 0);
check("the notice is shown, never emailed", !emailWorthy({ key: ready[0].key, tone: ready[0].tone }));
check("an opened year is kept once, newest first, at most 20", JSON.stringify(withRecapOpened([2025], 2026)) === "[2026,2025]" && JSON.stringify(withRecapOpened([2026], 2026)) === "[2026]" && withRecapOpened(Array.from({ length: 25 }, (_, i) => 2000 + i), 2030).length === 20);
check("a preferences file kept before has opened none", DEFAULT_PREFERENCES.recapsOpened.length === 0 && preferencesSchema.parse(Object.fromEntries(Object.entries(DEFAULT_PREFERENCES).filter(([k]) => k !== "recapsOpened"))).recapsOpened.length === 0);
check("the Dashboard draws the card first while the Recap is on", SCREENS.today.slots[0] === "recap_ready" && SLOTS.recap_ready.shown === "series" && /RecapReady/.test(read("app/(app)/page.tsx")) && /recapDue/.test(read("app/(app)/page.tsx")));
check("opening a year's Recap marks it opened", /MarkRecapOpened/.test(read("app/(app)/recap/page.tsx")) && /markRecapOpenedAction/.test(read("components/wrapped/mark-opened.tsx")) && /ws\.error \|\| !ws\.setup/.test(read("app/(app)/recap/actions.ts")));
check("Account settings lists every kept year", /Your recaps/.test(read("app/(app)/account/page.tsx")) && /keptRecapYears/.test(read("app/(app)/account/page.tsx")) && /\/recap\?year=/.test(read("app/(app)/account/page.tsx")));

if (failed) {
  console.error(`\n${passed} passed, ${failed} failed`);
  process.exit(1);
}
console.log(`\ncheck:wrapped ok (${passed} passed): the year in percent and points, money kept apart, every return beside the whole book, the archetype from fixed rules, kept once made, and only the chosen cards shared.`);
