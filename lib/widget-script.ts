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
 * One script, six views, chosen with the widget's Parameter in Edit Widget:
 * today (the default), holdings, moved (the day by holding, in points),
 * sp500 (what moved the S&P 500, in points), news, resonance. Each draws small, medium
 * and large on the Home Screen and the three Lock Screen shapes, where the
 * day's change in money is never drawn.
 *
 * Pure: the text of the script, with the app's address laid in.
 */

/** The views a widget's Parameter chooses, the first the default. */
export const WIDGET_VIEWS = ["today", "holdings", "moved", "sp500", "news", "resonance"] as const;

export function widgetScript(origin: string): string {
  return `// Invariant widgets for Scriptable. Made by ${origin}/account#widgets
// Parameter (Edit Widget): today, holdings, moved, sp500, news or resonance. Empty is today.
// Read-only: percentages, points, tickers, the score and counts. Not investment advice.

const APP = ${JSON.stringify(origin)};
// Set to true to show the day's change in money on the Home Screen. Never on the Lock Screen.
const SHOW_AMOUNTS = false;
${SCRIPT_BODY}`;
}

const SCRIPT_BODY = String.raw`
const KEY = "invariant-widget-key";
const CACHE = "invariant-widget.json";
const VIEWS = ["today", "holdings", "moved", "sp500", "news", "resonance"];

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

// Points: what a holding or a company added to the whole's move, in percentage points.
const hundredths = (n) => Math.round(n * 100);
const sp = (n) => (n === null || n === undefined ? "–" : (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(2));
// What the parts not drawn add, so the rows drawn and this add up to the total to the hundredth.
const restOf = (total, shown) => (hundredths(total) - shown.reduce((s, p) => s + (p === null ? 0 : hundredths(p)), 0)) / 100;
// The largest parts either way, in the order of the day: on a day up the most added first, on a day down the most taken away first.
const largest = (split, n) => (split ? split.parts.slice(0, n).slice().sort((a, b) => (split.total < 0 ? a.pts - b.pts : b.pts - a.pts)) : []);

function rule(stack, vertical) {
  // A stack with a spacer fills its side, so the line runs the whole width or height.
  const r = stack.addStack();
  r.backgroundColor = RULE;
  if (vertical) {
    r.layoutVertically();
    r.size = new Size(1, 0);
  } else {
    r.size = new Size(0, 1);
  }
  r.addSpacer();
  return r;
}

// A bar from the middle: right for what added, left for what took away.
function bar(stack, value, max, width, height) {
  const b = row(stack, 0);
  b.size = new Size(width, height || 6);
  const half = width / 2;
  const len = max > 0 && value ? Math.max(1, Math.min(half, (Math.abs(value) / max) * half)) : 0;
  const left = b.addStack();
  left.size = new Size(half, height || 6);
  left.addSpacer();
  if (value < 0 && len) {
    const f = left.addStack();
    f.size = new Size(len, height || 6);
    f.backgroundColor = DOWN;
    f.cornerRadius = 1.5;
  }
  const right = b.addStack();
  right.size = new Size(half, height || 6);
  if (value > 0 && len) {
    const f = right.addStack();
    f.size = new Size(len, height || 6);
    f.backgroundColor = UP;
    f.cornerRadius = 1.5;
  }
  right.addSpacer();
  return b;
}

// A phone with a Home button (an iPhone SE) has the shortest large widget, 324 pt, so its long lists draw fewer rows.
const shortPhone = () => Device.screenSize().height < 700;

// The space between a table's cells. Every large table's widths and gaps add up to 296 pt or less, so it fits the
// narrowest large widget (an iPhone SE's, 321 pt less the padding) and a five-letter ticker is never cut.
const CELL_GAP = 4;

// One table row. cols: which cells, each [width, kind].
function tableRow(stack, cols, r, size, max) {
  const line = row(stack, CELL_GAP);
  for (const [width, kind] of cols) {
    if (kind === "sym") cell(line, width, r.symbol, mono(size, "semibold"), INK);
    else if (kind === "label") cell(line, width, r.label, sans(size - 1), SUB);
    else if (kind === "gap") line.addSpacer();
    else if (kind === "bar") {
      if (width) bar(line, r.pts, max, width, 6);
      else line.addSpacer();
    } else if (kind === "pct") cell(line, width, pct(r.pct), mono(size, "medium"), tone(r.pct), true);
    else if (kind === "pts") cell(line, width, sp(r.pts), mono(size, "semibold"), tone(r.pts), true);
    else if (kind === "none") {
      const e = line.addStack();
      e.size = new Size(width, 1);
    } else if (kind === "wt") cell(line, width, r.weight === null || r.weight === undefined ? "" : r.weight.toFixed(1) + "%", mono(size - 1), TER, true);
  }
  return line;
}

function tableHead(stack, cols, names) {
  const line = row(stack, CELL_GAP);
  cols.forEach(([width, kind], i) => {
    if (kind === "gap" || (kind === "bar" && !width)) return line.addSpacer();
    cell(line, width, names[i] || "", sans(10, "medium"), TER, kind === "pct" || kind === "pts" || kind === "wt");
  });
  return line;
}

// A rest row: its label under the tickers and its points, no day and no bar, since it is many parts and not one.
const restCols = (cols) => cols.map(([w, k]) => (k === "sym" ? [w, "label"] : k === "pct" || k === "wt" || (k === "bar" && w) ? [w, "none"] : [w, k]));

// The holdings by weight with their day and points, then what the rest add, so the column adds up to the day.
function holdingsTable(stack, d, list, cols, size, withRest, restLabel) {
  const max = Math.max(0.01, ...list.map((h) => Math.abs(h.pts || 0)));
  for (const h of list) tableRow(stack, cols, h, size, max);
  if (withRest && d.bookSplit) {
    const rest = restOf(d.bookSplit.total, list.map((h) => h.pts));
    tableRow(stack, restCols(cols), { label: restLabel || "Others", pts: rest }, size, max);
  }
}

// The largest parts of a split in the order of the day, then what the rest add.
function splitTable(stack, split, n, cols, size, restLabel) {
  const shown = largest(split, n);
  const max = Math.max(0.01, ...shown.map((p) => Math.abs(p.pts)));
  for (const p of shown) tableRow(stack, cols, p, size, max);
  const rest = restOf(split.total, shown.map((p) => p.pts));
  tableRow(stack, restCols(cols), { label: restLabel, pts: rest }, size, max);
}

// The S&P 500 in short: the most it gained from and lost to, two columns.
function spxBrief(stack, d, rows) {
  const s = d.spxSplit;
  const head = row(stack, 4);
  text(head, "What moved the S&P 500", sans(12, "semibold"), SUB);
  head.addSpacer();
  text(head, pct(s ? s.actual : d.indices.spx), mono(12, "semibold"), tone(s ? s.actual : d.indices.spx));
  // No split: say why, as the app read it, rather than guess one.
  if (!s) return text(stack, d.spxWhy || "Not in yet for this session.", sans(12), TER, 2);
  // The largest movers either way, by size, down the first column and on into the second, so both halves fill.
  const shown = s.parts.slice(0, rows * 2);
  const max = Math.max(0.01, ...shown.map((p) => Math.abs(p.pts)));
  const t = row(stack, 12);
  t.topAlignContent();
  const cols = [[46, "sym"], [44, "bar"], [0, "gap"], [38, "pts"]];
  const a = column(t, 2);
  for (const p of shown.slice(0, rows)) tableRow(a, cols, p, 12, max);
  const b = column(t, 2);
  for (const p of shown.slice(rows)) tableRow(b, cols, p, 12, max);
  const rest = restOf(s.total, shown.map((p) => p.pts));
  const foot = row(stack, 4);
  text(foot, "Rest of the index " + sp(rest) + " · parts add to " + pct(s.total), sans(11), TER);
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

// One line a headline: the ticker and the title, each a tap to the article.
function headlineLines(stack, list, n) {
  for (const item of list.slice(0, n)) {
    const r = row(stack, 6);
    r.url = item.url;
    const sym = r.addStack();
    sym.size = new Size(46, 0);
    text(sym, item.symbol, mono(11, "semibold"), INK);
    sym.addSpacer();
    // Cut at the line's end rather than shrunk, so every headline reads at one size.
    text(r, item.title, sans(12), INK).minimumScaleFactor = 1;
    r.addSpacer();
  }
}

function scoreWords(d) {
  if (!d.resonance) return d.waits || "Waits for a confirmed methodology.";
  if (d.resonance.score === null) return "No rule can be measured yet";
  return d.resonance.toFull === 0 ? "Every measured rule kept" : d.resonance.toFull + " to 100";
}

function mostLine(stack, d) {
  const top = d.bookSplit && d.bookSplit.parts[0];
  if (!top) return;
  const r = row(stack, 4);
  text(r, "Most", sans(11), TER);
  text(r, top.symbol, mono(11, "semibold"), INK);
  text(r, sp(top.pts) + " pt", mono(11, "medium"), tone(top.pts));
}

// ---------------------------------------------------------------------------
// The views

function today(w, d, fam, stale) {
  if (fam === "small") {
    header(w, d, stale, "Today");
    w.addSpacer(6);
    text(w, "Your book", sans(12), SUB);
    hero(w, d, 30);
    w.addSpacer(4);
    indexLine(w, "S&P 500", d.indices.spx);
    text(w, against(d.against.pts), sans(11), TER);
    mostLine(w, d);
    w.addSpacer();
    return;
  }
  if (fam === "medium") {
    const body = row(w, 10);
    body.topAlignContent();
    const left = column(body, 2);
    left.size = new Size(118, 0);
    header(left, d, stale, "Today");
    left.addSpacer();
    text(left, "Your book", sans(12), SUB);
    hero(left, d, 28);
    left.addSpacer(4);
    indexLine(left, "S&P 500", d.indices.spx);
    text(left, against(d.against.pts), sans(11), TER);
    rule(body, true);
    const right = column(body, 2);
    const cols = [[46, "sym"], [0, "gap"], [48, "pct"], [40, "pts"]];
    tableHead(right, cols, ["Holding", "", "Day", "Pts"]);
    holdingsTable(right, d, d.holdings.slice(0, 6), cols, 12, true);
    return;
  }
  // large
  header(w, d, stale, "Today");
  w.addSpacer(4);
  const top = row(w, 12);
  top.topAlignContent();
  const a = column(top, 0);
  text(a, "Your book", sans(12), SUB);
  hero(a, d, 32);
  top.addSpacer();
  const b = column(top, 2);
  b.size = new Size(150, 0);
  indexLine(b, "S&P 500", d.indices.spx, 13);
  indexLine(b, "Nasdaq", d.indices.nasdaq, 13);
  text(b, against(d.against.pts), sans(11), TER);
  // The room left over goes between the parts, never to an empty band at the foot.
  w.addSpacer();
  rule(w, false);
  w.addSpacer(6);
  const shown = d.holdings.slice(0, 12);
  const half = Math.ceil(shown.length / 2);
  const cols = [[46, "sym"], [0, "gap"], [46, "pct"], [38, "pts"]];
  const table = row(w, 12);
  table.topAlignContent();
  const c1 = column(table, 2);
  tableHead(c1, cols, ["Holding", "", "Day", "Pts"]);
  holdingsTable(c1, d, shown.slice(0, half), cols, 12, false);
  const c2 = column(table, 2);
  tableHead(c2, cols, ["Holding", "", "Day", "Pts"]);
  holdingsTable(c2, d, shown.slice(half), cols, 12, false);
  if (d.bookSplit) {
    const rest = restOf(d.bookSplit.total, shown.map((h) => h.pts));
    const r = row(w, 4);
    text(r, (d.holdings.length > shown.length ? "Other holdings " + sp(rest) + " pts" : "Points add up to your day") + " · Day " + pct(d.bookSplit.total), sans(11), TER);
  }
  w.addSpacer();
  rule(w, false);
  w.addSpacer(6);
  spxBrief(w, d, 3);
  // With no split the brief is two lines; the room its table would take shows the week's headlines on the holdings.
  if (!d.spxSplit && d.news.length) {
    w.addSpacer();
    rule(w, false);
    w.addSpacer(6);
    text(w, "On your holdings", sans(12, "semibold"), SUB);
    w.addSpacer(2);
    headlineLines(column(w, 3), d.news, shortPhone() ? 1 : 2);
  }
  w.addSpacer();
  rule(w, false);
  w.addSpacer(6);
  const res = row(w, 6);
  text(res, "Resonance", sans(12, "semibold"), SUB);
  text(res, d.resonance && d.resonance.score !== null ? String(d.resonance.score) : "–", mono(13, "bold"), INK);
  text(res, scoreWords(d), sans(12), TER);
  res.addSpacer();
  if (d.resonance && d.resonance.owed) text(res, d.resonance.owed + " owed", sans(12, "medium"), WARN);
}

function holdings(w, d, fam, stale) {
  header(w, d, stale, fam === "small" ? "Holdings" : "Holdings today");
  w.addSpacer(4);
  if (!d.holdings.length) {
    text(w, "No listed holdings yet.", sans(13), SUB, 2);
    w.addSpacer();
    return;
  }
  if (fam === "small") {
    const cols = [[38, "sym"], [0, "gap"], [44, "pct"], [36, "pts"]];
    const t = column(w, 1);
    tableHead(t, cols, ["", "", "Day", "Pts"]);
    holdingsTable(t, d, d.holdings.slice(0, 6), cols, 11, true);
    w.addSpacer();
    return;
  }
  if (fam === "medium") {
    const cols = [[46, "sym"], [0, "gap"], [44, "pct"], [36, "pts"]];
    const t = row(w, 8);
    t.topAlignContent();
    const a = column(t, 2);
    tableHead(a, cols, ["Holding", "", "Day", "Pts"]);
    holdingsTable(a, d, d.holdings.slice(0, 6), cols, 12, false);
    rule(t, true);
    const b = column(t, 2);
    tableHead(b, cols, ["Holding", "", "Day", "Pts"]);
    // The left column's six and the right's five, then what the rest add, so the points add up to the day.
    holdingsTable(b, d, d.holdings.slice(6, 11), cols, 12, false);
    if (d.bookSplit) {
      const rest = restOf(d.bookSplit.total, d.holdings.slice(0, 11).map((h) => h.pts));
      tableRow(b, restCols(cols), { label: "Others", pts: rest }, 12, 1);
    }
    w.addSpacer();
    return;
  }
  const cols = [[46, "sym"], [96, "bar"], [54, "pct"], [44, "pts"], [40, "wt"]];
  const t = column(w, 2);
  tableHead(t, cols, ["Holding", "", "Day", "Pts", "Weight"]);
  const many = shortPhone() ? 8 : 12;
  holdingsTable(t, d, d.holdings.slice(0, many), cols, 12, true, d.holdings.length > many ? "Others" : "Rest");
  w.addSpacer(6);
  rule(w, false);
  w.addSpacer(6);
  spxBrief(w, d, 3);
  w.addSpacer();
}

function moved(w, d, fam, stale) {
  const s = d.bookSplit;
  header(w, d, stale, fam === "large" ? "Your day by holding" : "Your day", fam === "small");
  if (!s) {
    w.addSpacer(6);
    text(w, "The day's prices are not in yet.", sans(13), SUB, 3);
    w.addSpacer();
    return;
  }
  if (fam === "small") {
    hero(w, d, 26);
    w.addSpacer(4);
    splitTable(column(w, 1), s, 4, [[42, "sym"], [0, "gap"], [44, "pts"]], 12, "Others");
    w.addSpacer();
    return;
  }
  if (fam === "medium") {
    const body = row(w, 10);
    body.topAlignContent();
    const left = column(body, 2);
    left.size = new Size(104, 0);
    left.addSpacer(2);
    hero(left, d, 26);
    left.addSpacer(4);
    indexLine(left, "S&P 500", d.indices.spx, 11);
    text(left, against(d.against.pts), sans(11), TER, 2);
    rule(body, true);
    const right = column(body, 1);
    splitTable(right, s, 6, [[46, "sym"], [70, "bar"], [0, "gap"], [44, "pts"]], 12, "Others");
    return;
  }
  w.addSpacer(4);
  const top = row(w, 12);
  top.topAlignContent();
  const a = column(top, 0);
  text(a, "Your book", sans(12), SUB);
  hero(a, d, 32);
  top.addSpacer();
  const b = column(top, 2);
  b.size = new Size(150, 0);
  indexLine(b, "S&P 500", d.indices.spx, 13);
  text(b, against(d.against.pts), sans(11), TER);
  w.addSpacer(8);
  // The bar takes what the ticker and the two figures leave, so the figures end at the right edge.
  const cols = [[46, "sym"], [132, "bar"], [58, "pct"], [48, "pts"]];
  const t = column(w, 3);
  tableHead(t, cols, ["Holding", "", "Its day", "Pts"]);
  const rows = shortPhone() ? 7 : 10;
  splitTable(t, s, rows, cols, 13, "Others");
  const others = s.others + s.parts.length - Math.min(rows, s.parts.length);
  w.addSpacer(6);
  text(w, (others ? "Others: the other " + others + " holdings. " : "") + "Points: each holding's weight at the close before times its move." + (s.unpriced ? " " + s.unpriced + " with no price count as unchanged." : ""), sans(10), TER, 3);
  w.addSpacer();
}

function sp500(w, d, fam, stale) {
  const s = d.spxSplit;
  header(w, d, stale, fam === "large" ? "What moved the S&P 500" : "S&P 500", fam === "small");
  if (!s) {
    w.addSpacer(6);
    text(w, d.spxWhy || "What moved the S&P 500 is not in yet.", sans(13), SUB, 4);
    w.addSpacer();
    return;
  }
  const actual = s.actual;
  const gap = actual !== null && Math.abs(hundredths(actual) - hundredths(s.total)) >= 1;
  if (fam === "small") {
    text(w, pct(actual === null ? s.total : actual), mono(26, "bold"), tone(actual === null ? s.total : actual));
    w.addSpacer(4);
    splitTable(column(w, 1), s, 4, [[42, "sym"], [0, "gap"], [44, "pts"]], 12, "Rest");
    w.addSpacer();
    return;
  }
  if (fam === "medium") {
    const body = row(w, 10);
    body.topAlignContent();
    const left = column(body, 2);
    left.size = new Size(104, 0);
    left.addSpacer(2);
    text(left, pct(actual === null ? s.total : actual), mono(26, "bold"), tone(actual === null ? s.total : actual));
    left.addSpacer(4);
    text(left, gap ? "Parts add to " + pct(s.total) + ", by market value" : "By market value at the close before", sans(11), TER, 3);
    rule(body, true);
    const right = column(body, 1);
    splitTable(right, s, 6, [[46, "sym"], [70, "bar"], [0, "gap"], [44, "pts"]], 12, "Rest");
    return;
  }
  w.addSpacer(4);
  const top = row(w, 12);
  top.topAlignContent();
  const a = column(top, 0);
  text(a, "The index", sans(12), SUB);
  text(a, pct(actual === null ? s.total : actual), mono(32, "bold"), tone(actual === null ? s.total : actual));
  top.addSpacer();
  const b = column(top, 2);
  b.size = new Size(150, 0);
  indexLine(b, "Your book", d.day.pct, 13);
  indexLine(b, "Nasdaq", d.indices.nasdaq, 13);
  w.addSpacer(8);
  const cols = [[46, "sym"], [132, "bar"], [58, "pct"], [48, "pts"]];
  const t = column(w, 3);
  tableHead(t, cols, ["Company", "", "Its day", "Pts"]);
  const rows = shortPhone() ? 7 : 10;
  splitTable(t, s, rows, cols, 13, "Rest");
  w.addSpacer(6);
  text(w, "Rest: the other " + (s.priced - Math.min(rows, s.parts.length)) + " companies. Points: each one's market value at the close before times its move." + (gap ? " They add to " + pct(s.total) + "; the index's own weights differ." : ""), sans(10), TER, 3);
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
  const s = column(w, fam === "medium" ? 8 : 7);
  newsRows(s, d.news, fam === "medium" ? 2 : 6, 2);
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
  const body = row(w, fam === "medium" ? 12 : 16);
  body.topAlignContent();
  const left = column(body, 1);
  left.size = new Size(fam === "medium" ? 118 : 128, 0);
  scoreBlock(left, d, fam === "medium" ? 36 : 40);
  // A line from top to bottom only where this row is the whole widget; above the alerts it would push the row to fill.
  if (fam === "medium") rule(body, true);
  firstToAnswer(column(body, 2), d, fam === "medium" ? 4 : 5);
  if (fam === "medium") {
    w.addSpacer();
    return;
  }
  w.addSpacer(8);
  rule(w, false);
  w.addSpacer(8);
  text(w, d.alerts.open + (d.alerts.open === 1 ? " alert open" : " alerts open"), sans(12, "semibold"), SUB);
  w.addSpacer(3);
  const list = column(w, 5);
  for (const t of d.alerts.titles) text(list, t, sans(12), INK, 2);
  w.addSpacer();
}

// ---------------------------------------------------------------------------
// The Lock Screen: percentages and points only, in iOS's own tint.

function lockSplit(w, fam, label, total, split) {
  const top = split ? split.parts.slice(0, 4) : [];
  if (fam === "accessoryInline") return text(w, label + " " + pct(total) + (top[0] ? ": " + top[0].symbol + " " + sp(top[0].pts) + " pt" : ""), sans(12));
  if (fam === "accessoryCircular") {
    w.addSpacer();
    const c = w.addText(pct(total, 1));
    c.font = mono(15, "bold");
    c.minimumScaleFactor = 0.6;
    c.centerAlignText();
    if (top[0]) {
      const l = w.addText(top[0].symbol + " " + sp(top[0].pts));
      l.font = sans(9);
      l.minimumScaleFactor = 0.6;
      l.centerAlignText();
    }
    w.addSpacer();
    return;
  }
  const a = row(w, 4);
  text(a, label, sans(13, "semibold"));
  a.addSpacer();
  text(a, pct(total), mono(14, "bold"));
  if (!split) return text(w, "Not in yet", sans(12));
  for (const two of [top.slice(0, 2), top.slice(2, 4)]) {
    if (!two.length) continue;
    const line = row(w, 6);
    for (const p of two) {
      text(line, p.symbol + " " + sp(p.pts), mono(11, "medium"));
      line.addSpacer();
    }
  }
}

function lock(w, d, fam, view) {
  const r = d.resonance;
  if (view === "moved") return lockSplit(w, fam, "Your day", d.day.pct, d.bookSplit);
  if (view === "sp500") return lockSplit(w, fam, "S&P 500", d.spxSplit && d.spxSplit.actual !== null ? d.spxSplit.actual : d.indices.spx, d.spxSplit);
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
    w.setPadding(12, 12, 12, 12);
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
  else if (view === "moved") moved(w, d, fam, got.stale);
  else if (view === "sp500") sp500(w, d, fam, got.stale);
  else if (view === "news") news(w, d, fam, got.stale);
  else if (view === "resonance") resonance(w, d, fam, got.stale);
  else today(w, d, fam, got.stale);
  if (!w.url) w.url = view === "holdings" || view === "moved" ? d.links.holdings : view === "sp500" ? d.links.market || d.links.app : view === "news" ? d.links.news : view === "resonance" ? d.links.todo : d.links.app;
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
  menu.message = "Add a Scriptable widget to your Home Screen or Lock Screen, choose this script, and type today, holdings, moved, sp500, news or resonance as its Parameter.";
  const shown = [["Today, medium", "medium", "today"], ["Holdings, large", "large", "holdings"], ["Your day by holding, medium", "medium", "moved"], ["What moved the S&P 500, medium", "medium", "sp500"], ["News, medium", "medium", "news"], ["Resonance, small", "small", "resonance"], ["Lock Screen, rectangular", "accessoryRectangular", "today"]];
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
