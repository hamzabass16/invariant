/**
 * The Scriptable script that draws Invariant's phone widgets (lib/widget.ts;
 * Hamza, 28 Dec 2026). Scriptable is a free iPhone app that runs a script as
 * a Home Screen or Lock Screen widget, so the widgets need no developer
 * account, no paid app and no app of Invariant's own.
 *
 * The script holds the deployment's address and nothing else: on its first
 * run in Scriptable it asks for the widget key and keeps it in the iPhone's
 * Keychain, and it sends the key as a header, never in an address. It keeps
 * the last answer in Scriptable's own cache on the phone, so a widget shows
 * the last reading, marked with its time, when the network is away.
 *
 * One script, four views, chosen with the widget's Parameter in Edit Widget:
 * today (the default), holdings, news, resonance. Each draws small, medium
 * and large on the Home Screen and the three Lock Screen shapes, where the
 * day's change in money is never drawn.
 *
 * Pure: the text of the script, with the app's address laid in.
 */

/** The views a widget's Parameter chooses, the first the default. */
export const WIDGET_VIEWS = ["today", "holdings", "news", "resonance"] as const;

export function widgetScript(origin: string): string {
  return `// Invariant widgets for Scriptable. Made by ${origin}/account#widgets
// Parameter (Edit Widget): today, holdings, news or resonance. Empty is today.
// Read-only: percentages, tickers, the score and counts. Not investment advice.

const APP = ${JSON.stringify(origin)};
// Set to true to show the day's change in money on the Home Screen. Never on the Lock Screen.
const SHOW_AMOUNTS = false;
${SCRIPT_BODY}`;
}

const SCRIPT_BODY = String.raw`
const KEY = "invariant-widget-key";
const CACHE = "invariant-widget.json";
const VIEWS = ["today", "holdings", "news", "resonance"];

const C = (light, dark) => Color.dynamic(new Color(light), new Color(dark));
const BG = C("#f7f7f5", "#0a0a0b");
const INK = C("#0b0b0c", "#ededee");
const SUB = C("#55575d", "#a1a1a8");
const TER = C("#666870", "#8a8a92");
const RULE = C("#e3e3df", "#1f1f23");
const UP = C("#2f5f8f", "#7ea6d6");
const DOWN = C("#b3372a", "#e0705f");
const OK = C("#2f7a52", "#5fa87f");
const WARN = C("#8f6413", "#d1a24a");

const mono = (size, weight) => (weight === "bold" ? Font.boldMonospacedSystemFont(size) : weight === "semibold" ? Font.semiboldMonospacedSystemFont(size) : weight === "medium" ? Font.mediumMonospacedSystemFont(size) : Font.regularMonospacedSystemFont(size));
const sans = (size, weight) => (weight === "bold" ? Font.boldSystemFont(size) : weight === "semibold" ? Font.semiboldSystemFont(size) : weight === "medium" ? Font.mediumSystemFont(size) : Font.systemFont(size));

const pct = (n, places) => (n === null || n === undefined ? "–" : (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(places === undefined ? 2 : places) + "%");
const tone = (n) => (n === null || n === undefined || n === 0 ? SUB : n > 0 ? UP : DOWN);
const pts = (n) => (n === null ? "–" : Math.abs(n).toFixed(2) + " pts");
const against = (n) => (n === null ? "S&P not in yet" : Math.abs(n) < 0.005 ? "Level with S&P" : (n > 0 ? "Ahead " : "Behind ") + pts(n));
const money = (n, ccy) => {
  try {
    return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toLocaleString(undefined, { style: "currency", currency: ccy, maximumFractionDigits: 0 });
  } catch (e) {
    return (n > 0 ? "+" : "") + Math.round(n) + " " + ccy;
  }
};
const day = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "short" });
const clock = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const ago = (iso) => {
  const h = Math.max(0, (Date.now() - Date.parse(iso)) / 3600000);
  return h < 1 ? Math.max(1, Math.round(h * 60)) + "m" : h < 48 ? Math.round(h) + "h" : Math.round(h / 24) + "d";
};

function text(stack, value, font, color, limit) {
  const t = stack.addText(String(value));
  t.font = font;
  t.textColor = color || INK;
  t.lineLimit = limit || 1;
  if ((limit || 1) === 1) t.minimumScaleFactor = 0.7;
  return t;
}
function row(stack, spacing) {
  const s = stack.addStack();
  s.layoutHorizontally();
  s.centerAlignContent();
  s.spacing = spacing || 0;
  return s;
}
function column(stack, spacing) {
  const s = stack.addStack();
  s.layoutVertically();
  // In a vertical stack "top" is the leading edge, so the lines start on one edge.
  s.topAlignContent();
  s.spacing = spacing || 0;
  return s;
}
function cell(stack, width, value, font, color, right) {
  const s = stack.addStack();
  s.size = new Size(width, 0);
  if (right) s.addSpacer();
  text(s, value, font, color);
  if (!right) s.addSpacer();
  return s;
}

// ---------------------------------------------------------------------------
// The answer: asked with the key from the Keychain, the last one kept in Scriptable's cache.

async function askKey() {
  const a = new Alert();
  a.title = "Invariant widget key";
  a.message = "Paste the key from Invariant, Account settings, Phone widgets. It is kept in this iPhone's Keychain and sent only to " + APP + ".";
  a.addSecureTextField("ivk_...", "");
  a.addAction("Save");
  a.addCancelAction("Cancel");
  if ((await a.present()) === -1) return false;
  const k = a.textFieldValue(0).trim();
  if (!/^ivk_[a-f0-9]{12}_[A-Za-z0-9_-]{43}$/.test(k)) {
    const b = new Alert();
    b.title = "That is not a widget key";
    b.message = "A key starts with ivk_. Make one on Account settings, under Phone widgets, and copy it whole.";
    b.addAction("OK");
    await b.present();
    return false;
  }
  Keychain.set(KEY, k);
  return true;
}

function cachePath() {
  const fm = FileManager.local();
  return fm.joinPath(fm.cacheDirectory(), CACHE);
}
function cached() {
  const fm = FileManager.local();
  const p = cachePath();
  if (!fm.fileExists(p)) return null;
  try {
    return JSON.parse(fm.readString(p));
  } catch (e) {
    return null;
  }
}

async function load() {
  if (!Keychain.contains(KEY)) return { problem: "Run this script once in Scriptable to add your widget key." };
  const req = new Request(APP + "/api/widget");
  req.headers = { Authorization: "Bearer " + Keychain.get(KEY), Accept: "application/json" };
  req.timeoutInterval = 30;
  try {
    const body = await req.loadJSON();
    const status = req.response ? req.response.statusCode : 0;
    if (status === 200 && body && body.v) {
      FileManager.local().writeString(cachePath(), JSON.stringify(body));
      return { data: body, stale: false };
    }
    const why = body && body.error_description ? body.error_description : "Invariant answered " + status + ".";
    if (status === 401 || status === 403) return { problem: why };
    const last = cached();
    return last ? { data: last, stale: true } : { problem: why };
  } catch (e) {
    const last = cached();
    return last ? { data: last, stale: true } : { problem: "Invariant could not be reached. The widget tries again by itself." };
  }
}

// ---------------------------------------------------------------------------
// The parts

function header(w, d, stale, label, compact) {
  const h = row(w, 4);
  text(h, label, sans(12, "semibold"), SUB);
  h.addSpacer();
  if (compact && !(d.open && !stale)) return;
  if (d.open && !stale) {
    const dot = h.addStack();
    dot.size = new Size(6, 6);
    dot.cornerRadius = 3;
    dot.backgroundColor = OK;
    text(h, "Live", sans(11, "medium"), SUB);
  } else {
    text(h, stale ? "As of " + clock(d.at) : d.session ? "Close " + day(d.session) : "", sans(11), TER);
  }
}

function hero(stack, d, size) {
  text(stack, pct(d.day.pct), mono(size, "bold"), tone(d.day.pct));
  if (SHOW_AMOUNTS && d.day.change !== null) text(stack, money(d.day.change, d.day.ccy), mono(12, "medium"), tone(d.day.change));
}

function indexLine(stack, label, n, size) {
  const r = row(stack, 4);
  text(r, label, sans(size || 12), SUB);
  r.addSpacer();
  text(r, pct(n), mono(size || 12, "medium"), tone(n));
}

function holdingRows(stack, list, n, size, withWeight) {
  for (const h of list.slice(0, n)) {
    const r = row(stack, 6);
    cell(r, 48, h.symbol, mono(size, "semibold"), INK);
    r.addSpacer();
    text(r, pct(h.pct), mono(size, "medium"), tone(h.pct));
    if (withWeight) cell(r, 44, h.weight.toFixed(1) + "%", mono(size - 1), TER, true);
  }
}

function newsRows(stack, list, n, lines) {
  for (const item of list.slice(0, n)) {
    const s = column(stack, 1);
    s.url = item.url;
    const top = row(s, 4);
    text(top, item.symbol, mono(11, "semibold"), INK);
    text(top, item.source + " · " + ago(item.at), sans(11), TER);
    text(s, item.title, sans(13, "medium"), INK, lines);
  }
}

function rule(stack, vertical) {
  const r = stack.addStack();
  r.backgroundColor = RULE;
  r.size = vertical ? new Size(1, 0) : new Size(0, 1);
  return r;
}

function scoreWords(d) {
  if (!d.resonance) return d.waits || "Waits for a confirmed methodology.";
  if (d.resonance.score === null) return "No rule can be measured yet";
  return d.resonance.toFull === 0 ? "Every measured rule kept" : d.resonance.toFull + " to 100";
}

// ---------------------------------------------------------------------------
// The views

function today(w, d, fam, stale) {
  if (fam === "small") {
    header(w, d, stale, "Today");
    w.addSpacer();
    text(w, "Your book", sans(12), SUB);
    hero(w, d, 30);
    w.addSpacer(6);
    indexLine(w, "S&P 500", d.indices.spx);
    text(w, against(d.against.pts), sans(11), TER);
    return;
  }
  if (fam === "medium") {
    const body = row(w, 12);
    body.topAlignContent();
    const left = column(body, 2);
    left.size = new Size(128, 0);
    header(left, d, stale, "Today");
    left.addSpacer();
    text(left, "Your book", sans(12), SUB);
    hero(left, d, 28);
    left.addSpacer(4);
    indexLine(left, "S&P 500", d.indices.spx);
    text(left, against(d.against.pts), sans(11), TER);
    rule(body, true);
    const right = column(body, 3);
    text(right, "Holdings", sans(12, "semibold"), SUB);
    holdingRows(right, d.holdings, 6, 12, true);
    return;
  }
  // large
  header(w, d, stale, "Today");
  w.addSpacer(8);
  const top = row(w, 12);
  top.topAlignContent();
  const a = column(top, 0);
  text(a, "Your book", sans(12), SUB);
  hero(a, d, 34);
  top.addSpacer();
  const b = column(top, 3);
  b.size = new Size(140, 0);
  indexLine(b, "S&P 500", d.indices.spx, 13);
  indexLine(b, "Nasdaq", d.indices.nasdaq, 13);
  text(b, against(d.against.pts), sans(11), TER);
  w.addSpacer(8);
  rule(w, false);
  w.addSpacer(8);
  const table = row(w, 14);
  table.topAlignContent();
  const half = Math.ceil(Math.min(d.holdings.length, 10) / 2);
  holdingRows(column(table, 4), d.holdings, half, 12, true);
  holdingRows(column(table, 4), d.holdings.slice(half), half, 12, true);
  w.addSpacer(8);
  rule(w, false);
  w.addSpacer(8);
  const res = row(w, 6);
  text(res, "Resonance", sans(12, "semibold"), SUB);
  text(res, d.resonance && d.resonance.score !== null ? String(d.resonance.score) : "–", mono(13, "bold"), INK);
  text(res, scoreWords(d), sans(12), TER);
  res.addSpacer();
  if (d.resonance && d.resonance.owed) text(res, d.resonance.owed + " owed", sans(12, "medium"), WARN);
  w.addSpacer(6);
  if (d.news.length) newsRows(w, d.news, 1, 2);
  else text(w, d.todo ? d.todo.title : "Nothing asks for a decision now.", sans(12), SUB, 2);
}

function holdings(w, d, fam, stale) {
  header(w, d, stale, fam === "small" ? "Holdings" : "Holdings today");
  w.addSpacer(6);
  if (!d.holdings.length) {
    text(w, "No listed holdings yet.", sans(13), SUB, 2);
    return;
  }
  if (fam === "small") {
    holdingRows(w, d.holdings, 6, 12, false);
    w.addSpacer();
    return;
  }
  if (fam === "medium") {
    const t = row(w, 14);
    t.topAlignContent();
    holdingRows(column(t, 3), d.holdings, 5, 13, false);
    rule(t, true);
    holdingRows(column(t, 3), d.holdings.slice(5), 5, 13, false);
    w.addSpacer();
    return;
  }
  const t = row(w, 14);
  t.topAlignContent();
  holdingRows(column(t, 4), d.holdings, 12, 13, true);
  w.addSpacer(8);
  rule(w, false);
  w.addSpacer(8);
  const m = row(w, 14);
  m.topAlignContent();
  const up = column(m, 3);
  text(up, "Rose most", sans(12, "semibold"), SUB);
  holdingRows(up, d.movers.up, 3, 12, false);
  const down = column(m, 3);
  text(down, "Fell most", sans(12, "semibold"), SUB);
  holdingRows(down, d.movers.down, 3, 12, false);
  w.addSpacer();
}

function news(w, d, fam, stale) {
  header(w, d, stale, "Your news");
  w.addSpacer(6);
  if (!d.news.length) {
    text(w, "No headline on your holdings this week.", sans(13), SUB, 3);
    w.addSpacer();
    return;
  }
  if (fam === "small") {
    w.url = d.news[0].url;
    newsRows(w, d.news, 1, 4);
    w.addSpacer();
    return;
  }
  const s = column(w, 8);
  newsRows(s, d.news, fam === "medium" ? 2 : 5, 2);
  w.addSpacer();
}

function scoreBlock(stack, d, size) {
  const r = d.resonance;
  text(stack, r && r.score !== null ? String(r.score) : "–", mono(size, "bold"), r && r.breaches ? DOWN : INK);
  text(stack, scoreWords(d), sans(12, "medium"), SUB, 2);
  if (r) text(stack, r.kept + " of " + r.measured + " rules kept", sans(11), TER);
  if (r && r.owed) text(stack, r.owed + (r.owed === 1 ? " decision owed" : " decisions owed"), sans(12, "medium"), WARN);
}

function firstToAnswer(stack, d, lines) {
  if (!d.todo) return text(stack, "Nothing asks for a decision now.", sans(13), SUB, 2);
  text(stack, "First to answer" + (d.todo.section ? " · " + d.todo.section : ""), sans(11, "semibold"), SUB);
  text(stack, d.todo.title, sans(13, "medium"), INK, lines);
}

function resonance(w, d, fam, stale) {
  header(w, d, stale, "Resonance", fam === "small");
  w.addSpacer(fam === "small" ? 4 : 6);
  if (fam === "small") {
    scoreBlock(w, d, 40);
    w.addSpacer();
    return;
  }
  if (fam === "medium") {
    const body = row(w, 12);
    body.topAlignContent();
    const left = column(body, 1);
    left.size = new Size(118, 0);
    scoreBlock(left, d, 36);
    rule(body, true);
    firstToAnswer(column(body, 2), d, 4);
    w.addSpacer();
    return;
  }
  scoreBlock(w, d, 44);
  w.addSpacer(8);
  rule(w, false);
  w.addSpacer(8);
  firstToAnswer(w, d, 3);
  w.addSpacer(10);
  text(w, d.alerts.open + (d.alerts.open === 1 ? " alert open" : " alerts open"), sans(12, "semibold"), SUB);
  for (const t of d.alerts.titles) text(w, t, sans(12), INK, 2);
  w.addSpacer();
}

// ---------------------------------------------------------------------------
// The Lock Screen: percentages only, in iOS's own tint.

function lock(w, d, fam, view) {
  const r = d.resonance;
  if (view === "resonance") {
    if (fam === "accessoryInline") return text(w, "Resonance " + (r && r.score !== null ? r.score : "–") + (r && r.owed ? " · " + r.owed + " owed" : ""), sans(12));
    if (fam === "accessoryCircular") {
      w.addSpacer();
      const c = w.addText(r && r.score !== null ? String(r.score) : "–");
      c.font = mono(20, "bold");
      c.centerAlignText();
      const l = w.addText("of 100");
      l.font = sans(9);
      l.centerAlignText();
      w.addSpacer();
      return;
    }
    text(w, "Resonance " + (r && r.score !== null ? r.score : "–"), sans(14, "bold"));
    text(w, scoreWords(d), sans(12));
    text(w, r && r.owed ? r.owed + " decisions owed" : "No decision owed", sans(12));
    return;
  }
  if (fam === "accessoryInline") return text(w, "Book " + pct(d.day.pct) + " · S&P " + pct(d.indices.spx), sans(12));
  if (fam === "accessoryCircular") {
    w.addSpacer();
    const c = w.addText(pct(d.day.pct, 1));
    c.font = mono(15, "bold");
    c.minimumScaleFactor = 0.6;
    c.centerAlignText();
    const l = w.addText("S&P " + pct(d.indices.spx, 1));
    l.font = sans(9);
    l.minimumScaleFactor = 0.6;
    l.centerAlignText();
    w.addSpacer();
    return;
  }
  const a = row(w, 4);
  text(a, "Book", sans(13, "semibold"));
  a.addSpacer();
  text(a, pct(d.day.pct), mono(14, "bold"));
  const b = row(w, 4);
  text(b, "S&P 500", sans(13));
  b.addSpacer();
  text(b, pct(d.indices.spx), mono(13, "medium"));
  text(w, against(d.against.pts), sans(12));
}

// ---------------------------------------------------------------------------

function problemWidget(w, words) {
  text(w, "Invariant", sans(12, "semibold"), SUB);
  w.addSpacer(6);
  text(w, words, sans(13), INK, 5);
  w.addSpacer();
}

async function build(fam, view) {
  const w = new ListWidget();
  const accessory = fam.indexOf("accessory") === 0;
  if (!accessory) {
    w.backgroundColor = BG;
    w.setPadding(14, 14, 14, 14);
  }
  const got = await load();
  if (!got.data) {
    if (accessory) text(w, "Invariant: open Scriptable", sans(12), INK, 2);
    else problemWidget(w, got.problem);
    w.refreshAfterDate = new Date(Date.now() + 30 * 60000);
    return w;
  }
  const d = got.data;
  if (accessory) lock(w, d, fam, view);
  else if (view === "holdings") holdings(w, d, fam, got.stale);
  else if (view === "news") news(w, d, fam, got.stale);
  else if (view === "resonance") resonance(w, d, fam, got.stale);
  else today(w, d, fam, got.stale);
  if (!w.url) w.url = view === "holdings" ? d.links.holdings : view === "news" ? d.links.news : view === "resonance" ? d.links.todo : d.links.app;
  w.refreshAfterDate = new Date(Date.now() + (d.refreshMinutes || 30) * 60000);
  return w;
}

const param = String(args.widgetParameter || "").trim().toLowerCase();
const view = VIEWS.indexOf(param) >= 0 ? param : "today";

if (config.runsInWidget) {
  Script.setWidget(await build(config.widgetFamily || "small", view));
} else {
  if (!Keychain.contains(KEY)) await askKey();
  const menu = new Alert();
  menu.title = "Invariant widgets";
  menu.message = "Add a Scriptable widget to your Home Screen or Lock Screen, choose this script, and type today, holdings, news or resonance as its Parameter.";
  const shown = [["Today, medium", "medium", "today"], ["Holdings, large", "large", "holdings"], ["News, medium", "medium", "news"], ["Resonance, small", "small", "resonance"], ["Lock Screen, rectangular", "accessoryRectangular", "today"]];
  for (const s of shown) menu.addAction("Preview: " + s[0]);
  menu.addAction("Replace the key");
  menu.addDestructiveAction("Remove the key from this iPhone");
  menu.addCancelAction("Done");
  const i = await menu.present();
  if (i >= 0 && i < shown.length) {
    const w = await build(shown[i][1], shown[i][2]);
    const fam = shown[i][1];
    if (fam === "small") await w.presentSmall();
    else if (fam === "large") await w.presentLarge();
    else if (fam === "accessoryRectangular" && typeof w.presentAccessoryRectangular === "function") await w.presentAccessoryRectangular();
    else await w.presentMedium();
  } else if (i === shown.length) {
    await askKey();
  } else if (i === shown.length + 1) {
    if (Keychain.contains(KEY)) Keychain.remove(KEY);
    const fm = FileManager.local();
    if (fm.fileExists(cachePath())) fm.remove(cachePath());
  }
}
Script.complete();
`;
