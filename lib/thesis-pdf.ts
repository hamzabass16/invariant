import { figureChange, quarterWords, reactionWords, type EarningsReport } from "@/lib/earnings";
import type { PeerComparison } from "@/lib/peers";
import { PRICED_LABEL, type PricedIn } from "@/lib/research-agent";
import { maskMoney } from "@/lib/stealth";
import type { Evidence, FigureChart, PillarTag, ThesisFigure } from "@/lib/theses";
import type { Find } from "@/lib/thesis-hunter";
import { researchLine, type ResearchDoc } from "@/lib/thesis-research";

/**
 * A thesis as a PDF to keep or send to a friend (Hamza, 20 Oct 2026):
 * everything on the thesis page in one document marked Invariant, the
 * thesis, its pillars read today, what to watch, the kill signals and
 * triggers, the valuation per share, the latest results, the charts and
 * pictures, what was added to it and what the Thesis Hunter found. Made to be
 * shared, so it carries no amount of money: a weight in percent, a price and
 * a valuation per share, never what is held. Pure: the data the route
 * gathers and the charts' geometry; components/theses/thesis-pdf.tsx draws it.
 */

export type ThesisPdfFact = { label: string; value: string; detail: string | null; tone: "ok" | "warn" | "danger" | "neutral" };

export type ThesisPdfData = {
  kind: "stock" | "market";
  /** The symbol, or the market thesis's title. */
  title: string;
  /** The company's name, or "Market thesis". */
  subtitle: string;
  /** The day it was exported, YYYY-MM-DD. */
  exportedOn: string;
  /** The day the thesis was last changed, YYYY-MM-DD. */
  updatedOn: string | null;
  methodology: string | null;
  facts: ThesisPdfFact[];
  paragraphs: string[];
  pathway: string | null;
  pillars: { name: string; text: string; tag: PillarTag; words: string }[];
  watch: string[];
  signals: { label: string; kind: "kill" | "trigger"; reading: string; met: boolean | null }[];
  valuation: { low: number | null; base: number; high: number | null; price: number | null; currency: string; basis: string | null; asOf: string } | null;
  /** What the folder still owes, in the order to fill it. */
  owed: string[];
  figures: ThesisFigure[];
  evidence: Evidence[];
  hunted: Find[];
  /** The research kept on the thesis, newest first, each laid out in the app's own sections. */
  research: PdfResearch[];
  /** The rest of the page in its order (what the price assumes, the peers, the latest results, the study, the archive; a market thesis's indicators and basket), each a section of blocks. */
  more: PdfSection[];
  /** Documents bound in after the thesis, whole: the earnings report, a research PDF not laid out yet. Their pages are counted at render. */
  appendix: PdfAppendix[];
  /** Where the reader can try the app themselves. */
  tryUrl: string | null;
};

export type PdfTone = "ok" | "warn" | "danger" | "info" | "neutral";

/** One block of a section, drawn in the thesis PDF's own face: the research layout's kinds and a list of rows with a status. */
export type PdfBlock =
  | { kind: "text"; text: string; muted?: boolean }
  | { kind: "tiles"; tiles: { label: string; value: string; detail?: string | null }[] }
  | { kind: "table"; title?: string | null; columns: string[]; rows: string[][]; note?: string | null }
  | { kind: "points"; items: string[] }
  | { kind: "rows"; rows: { label: string; detail?: string | null; status?: { word: string; tone: PdfTone } | null; value?: string | null }[] }
  | { kind: "picture"; key: string; caption?: string | null }
  | { kind: "chart"; title: string; chart: FigureChart; caption?: string | null }
  | { kind: "links"; title?: string | null; items: { title: string; url: string | null }[] };

export type PdfSection = { kicker?: string | null; title: string; note?: string | null; blocks: PdfBlock[] };

/** A research document as the thesis page shows it: its title and line, then its layout, else its pictures (and a written report's words). */
export type PdfResearch = { id: string; title: string; line: string; subtitle: string | null; sections: PdfSection[]; note: string | null };

/** A whole document bound in after the thesis; `ref` names it for the run that reads it. */
export type PdfAppendix = { title: string; ref: { kind: "earnings"; key: string } | { kind: "research"; key: string; id: string } };

/** A picture read for the PDF, by its address; one that could not be read is named with its page instead. */
export type PdfPictures = Record<string, { data: Buffer; format: "png" | "jpg" }>;

/** The file's name: the thesis and the day, safe for any file system. */
export function thesisPdfName(d: Pick<ThesisPdfData, "title" | "exportedOn">): string {
  return `${d.title.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim()} thesis ${d.exportedOn}.pdf`;
}

/** A research picture's key in the pictures map: the document and its number, never an address. */
export const researchPictureKey = (docId: string, n: number) => `research:${docId}:${n}`;

/** Every picture on the thesis and its finds, each address once. */
export const picturesOf = (d: Pick<ThesisPdfData, "figures" | "hunted">): string[] => [...new Set([...d.figures, ...d.hunted.map((f) => f.figure).filter((f): f is ThesisFigure => !!f)].map((f) => f.image?.url).filter((u): u is string => !!u))];

/** Whether the facts carry an amount of money (a currency sign or code before a number, as stealth mode reads it); a shared PDF must hold none of the person's. */
export const factsHoldMoney = (facts: readonly ThesisPdfFact[]): boolean => facts.some((f) => [f.value, f.detail ?? ""].some((x) => maskMoney(x) !== x));

// ---------------------------------------------------------------------------
// Chart geometry, in points

/** The figures' hues in fixed order, the review report's own; never a status colour. */
export const FIGURE_HUES = ["#2a78d6", "#eb6834", "#1baf7a", "#8e6cc9"] as const;

export type FigureGeometry = {
  width: number;
  height: number;
  plot: { x: number; y: number; w: number; h: number };
  ticks: { y: number; label: string }[];
  cols: { x: number; label: string }[];
  zeroY: number | null;
  lines: { label: string; colour: string; d: string }[];
  bars: { x: number; y: number; w: number; h: number; colour: string }[];
  legend: { label: string; colour: string }[];
};

function niceTicks(lo: number, hi: number): number[] {
  if (lo === hi) [lo, hi] = [lo - 1, hi + 1];
  const raw = (hi - lo) / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v <= hi + step * 0.001; v += step) out.push(Math.round(v * 1e6) / 1e6);
  if (out[out.length - 1] < hi) out.push(out[out.length - 1] + step);
  return out;
}

const tickText = (v: number, unit: string) => `${Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : Number.isInteger(v) ? v : v.toFixed(1)}${unit === "%" ? "%" : unit === "x" ? "x" : ""}`;

/** A thesis chart as geometry: one y-axis in its unit with a zero line when it spans zero, a label every few columns, a line per series or grouped bars, a hue per series in fixed order. Null without a value. */
export function figureGeometry(c: FigureChart, width = 515, height = 150): FigureGeometry | null {
  const vals = c.series.flatMap((s) => s.values).filter((v): v is number => v !== null && Number.isFinite(v));
  if (!vals.length) return null;
  const t = niceTicks(c.type === "bar" ? Math.min(0, ...vals) : Math.min(...vals), c.type === "bar" ? Math.max(0, ...vals) : Math.max(...vals));
  const plot = { x: 42, y: 6, w: width - 42 - 26, h: height - 6 - 22 };
  const lo = t[0];
  const hi = t[t.length - 1];
  const yOf = (v: number) => plot.y + plot.h - ((v - lo) / (hi - lo)) * plot.h;
  const n = c.labels.length;
  const legend = c.series.map((s, k) => ({ label: s.name, colour: FIGURE_HUES[k % FIGURE_HUES.length] }));
  const every = Math.max(1, Math.ceil(n / 8));
  const ticks = t.map((v) => ({ y: yOf(v), label: tickText(v, c.unit) }));
  const zeroY = lo <= 0 && hi >= 0 ? yOf(0) : null;
  if (c.type === "line") {
    const xOf = (i: number) => plot.x + (n === 1 ? 0 : (i / (n - 1)) * plot.w);
    const lines = c.series.map((s, k) => {
      const parts: string[] = [];
      let pen = false;
      s.values.forEach((v, i) => {
        if (v === null || !Number.isFinite(v)) {
          pen = false;
          return;
        }
        parts.push(`${pen ? "L" : "M"}${xOf(i).toFixed(1)} ${yOf(v).toFixed(1)}`);
        pen = true;
      });
      return { label: s.name, colour: legend[k].colour, d: parts.join(" ") };
    });
    const cols = c.labels.map((l, i) => ({ i, l })).filter(({ i }) => !(i % every) || i === n - 1).map(({ i, l }) => ({ x: xOf(i), label: l }));
    return { width, height, plot, ticks, cols, zeroY, lines, bars: [], legend };
  }
  const group = plot.w / n;
  const gap = Math.min(8, group * 0.25);
  const barW = Math.max(1, (group - gap) / c.series.length - 1);
  const base = zeroY ?? yOf(lo);
  const bars = c.series.flatMap((s, k) =>
    s.values.flatMap((v, i) => {
      if (v === null || !Number.isFinite(v)) return [];
      const y = yOf(v);
      return [{ x: plot.x + i * group + gap / 2 + k * (barW + 1), y: Math.min(y, base), w: barW, h: Math.max(0.5, Math.abs(base - y)), colour: legend[k].colour }];
    }),
  );
  const cols = c.labels.map((l, i) => ({ i, l })).filter(({ i }) => !(i % every) || i === n - 1).map(({ i, l }) => ({ x: plot.x + i * group + group / 2, label: l }));
  return { width, height, plot, ticks, cols, zeroY, lines: [], bars, legend };
}

// ---------------------------------------------------------------------------
// The rest of the page, as sections (Hamza, 4 Dec 2026: "everything in the
// whole page should show ... except obviously the DCF thing. Anything
// interactive in here shouldn't really show ... all research should show ...
// The earnings report as an embedded PDF, everything"). The valuation
// calculator, the forms and the buttons are left out; what they keep (the
// valuation per share) is not.

/** Inline Markdown made plain: emphasis marks dropped, a link as its words with its address after. */
const plainInline = (t: string) =>
  t
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, "$1 ($2)")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[^\w*])\*(?!\s)([^*\n]+?)\*(?=[^\w*]|$)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .trim();

const tableCells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => plainInline(c));
const isRuleRow = (line: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

/**
 * Web addresses in a written report, each as a numbered reference ("[3]")
 * with the address listed once under Sources: an address is one long word a
 * line of the PDF cannot break, so inline it runs past the margin.
 */
function withReferences(t: string, urls: string[]): string {
  const ref = (u: string) => {
    const url = u.replace(/[.,;:]+$/, "");
    let n = urls.indexOf(url);
    if (n < 0) n = urls.push(url) - 1;
    return `[${n + 1}]${u.slice(url.length)}`;
  };
  return t.replace(/\s?\((https?:\/\/[^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\)/g, (_, u: string) => ` ${ref(u)}`).replace(/https?:\/\/[^\s)\]]+/g, (u) => ref(u));
}

/** A word longer than a line can hold split into parts a line may break between, so nothing runs past the margin (an address, a long name). */
export function pdfWordParts(word: string): string[] {
  if (word.length <= 36) return [word];
  const parts: string[] = [];
  for (let i = 0; i < word.length; i += 24) parts.push(word.slice(i, i + 24));
  return parts;
}

/**
 * A report written in Markdown, as sections of the PDF's own blocks: a heading
 * starts a section, a list is points, a pipe table is a table, the rest are
 * paragraphs, each web address a numbered reference listed under Sources.
 * Used for a report the person's Claude wrote before it is laid out.
 */
export function markdownSections(md: string, fallbackTitle: string): PdfSection[] {
  const out: PdfSection[] = [];
  let cur: PdfSection = { title: fallbackTitle, blocks: [] };
  let para: string[] = [];
  let points: string[] = [];
  let table: string[][] = [];
  const urls: string[] = [];
  const inline = (t: string) => withReferences(plainInline(t), urls);
  const flush = () => {
    if (para.length) cur.blocks.push({ kind: "text", text: inline(para.join(" ")) });
    if (points.length) cur.blocks.push({ kind: "points", items: points });
    if (table.length) {
      const [head, ...rows] = table;
      const w = head.length;
      cur.blocks.push({ kind: "table", columns: head, rows: rows.map((r) => Array.from({ length: w }, (_, i) => r[i] ?? "")) });
    }
    para = [];
    points = [];
    table = [];
  };
  for (const raw of md.replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    const h = /^(#{1,4})\s+(.+)$/.exec(line.trim());
    if (h) {
      flush();
      if (cur.blocks.length) out.push(cur);
      // The document's own title, its first heading, is already the research's title.
      cur = { title: plainInline(h[2]), blocks: [] };
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      if (para.length || points.length) {
        const keep = table;
        table = [];
        flush();
        table = keep;
      }
      if (!isRuleRow(line)) table.push(tableCells(line).map((c) => withReferences(c, urls)));
      continue;
    }
    const li = /^\s*(?:[-*+]|\d+[.)])\s+(.+)$/.exec(line);
    if (li) {
      if (para.length || table.length) {
        const keep = points;
        points = [];
        flush();
        points = keep;
      }
      points.push(inline(li[1]));
      continue;
    }
    if (!line.trim() || /^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      flush();
      continue;
    }
    if (points.length || table.length) flush();
    para.push(line.trim().replace(/^>\s?/, ""));
  }
  flush();
  if (cur.blocks.length) out.push(cur);
  if (urls.length) out.push({ title: "Sources", blocks: [{ kind: "links", items: urls.map((u) => ({ title: u, url: u })) }] });
  return out;
}

/** A research document for the PDF: its layout as the page draws it, a picture shown only once and not where a chart redraws it; else, before it is laid out, its pictures (a PDF, which is then bound in whole) or its words (a written report). */
export function researchPdf(doc: ResearchDoc): PdfResearch {
  const has = new Set(doc.pictures.map((p) => p.n));
  const title = doc.layout?.title ?? doc.title;
  const line = researchLine(doc).replace("written by your Claude", "written by the author's Claude").replace("laid out by your Claude", "laid out by the author's Claude");
  if (doc.layout) {
    const replaced = new Set(doc.layout.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === "chart" && b.replaces ? [b.replaces] : []))));
    const sections: PdfSection[] = doc.layout.sections.map((s) => ({
      kicker: s.kicker ?? null,
      title: s.title,
      blocks: s.blocks.flatMap((b): PdfBlock[] => {
        switch (b.kind) {
          case "text":
            return [{ kind: "text", text: b.text }];
          case "points":
            return [{ kind: "points", items: b.items }];
          case "tiles":
            return [{ kind: "tiles", tiles: b.tiles.map((t) => ({ label: t.label, value: t.value, detail: t.detail ?? null })) }];
          case "table":
            return [{ kind: "table", title: b.title ?? null, columns: b.columns, rows: b.rows, note: b.note ?? null }];
          case "picture":
            return has.has(b.picture) && !replaced.has(b.picture) ? [{ kind: "picture", key: researchPictureKey(doc.id, b.picture), caption: b.caption ?? null }] : [];
          case "chart":
            return [{ kind: "chart", title: b.title, chart: b.chart, caption: b.caption ?? null }];
        }
      }),
    }));
    if (doc.layout.sources.length) sections.push({ title: "Sources", blocks: [{ kind: "links", items: doc.layout.sources.map((x) => ({ title: x.title, url: x.url ?? null })) }] });
    return { id: doc.id, title, line, subtitle: doc.layout.subtitle ?? null, sections: sections.filter((x) => x.blocks.length), note: `Laid out from the document's own words; every figure is in the original${doc.format === "pdf" ? ", which is bound in whole at the end of this PDF" : ""}.` };
  }
  if (doc.format === "markdown") return { id: doc.id, title, line, subtitle: null, sections: markdownSections(doc.text, title), note: "As the author's Claude wrote it." };
  // Not laid out yet: the original is bound in whole, so its charts are not drawn twice.
  return { id: doc.id, title, line, subtitle: null, sections: [], note: "Not laid out yet: the document itself is bound in whole at the end of this PDF." };
}

const pct1 = (v: number | null) => (v === null ? "n/a" : `${v >= 0 ? "" : "-"}${Math.abs(v).toFixed(1)}%`);
const PRICED_TONE = { priced: "neutral", partly: "info", not_priced: "ok", bet_against: "warn" } as const;

/** What the price assumes, as the thesis page shows a kept reading: the app's figures, then each pillar's reading with its pages. */
export function pricedInSection(x: PricedIn): PdfSection {
  const f = x.facts;
  const blocks: PdfBlock[] = [
    {
      kind: "tiles",
      tiles: [
        { label: "What the price needs", value: f.implied ? `${pct1(f.implied.cagrPct)} a year` : "n/a", detail: f.implied ? `Revenue growth, end margin ${pct1(f.implied.marginPct)}; reverse DCF on ${f.implied.basis}` : "No reverse DCF until the filings are read" },
        { label: "What was delivered", value: f.delivered ? (f.delivered.cagrPct !== null ? `${pct1(f.delivered.cagrPct)} a year` : pct1(f.delivered.lastPct)) : "n/a", detail: f.delivered ? `Revenue growth${f.delivered.cagrPct !== null ? ` over ${f.delivered.years} years, ${pct1(f.delivered.lastPct)} in the latest` : " in the latest year"}` : "No years of filings read yet" },
        { label: "The author's cases", value: f.cases ? `${f.cases.low.toFixed(0)} · ${f.cases.base.toFixed(0)} · ${f.cases.high.toFixed(0)}` : "none", detail: f.cases ? `Bear, base and bull a share against ${f.price !== null ? `${f.price.toFixed(2)} ${f.currency ?? ""}`.trimEnd() : "the price"}` : null },
      ],
    },
  ];
  if (f.guidance) blocks.push({ kind: "text", text: `Guidance on file: ${f.guidance}`, muted: true });
  blocks.push({ kind: "text", text: x.summary });
  if (x.pillars.length)
    blocks.push({
      kind: "rows",
      rows: x.pillars.map((p) => ({ label: p.pillar, detail: [p.evidence, ...p.sources.map((s) => (s.url ? `${s.title} (${s.url})` : s.title))].join("  ·  "), status: { word: PRICED_LABEL[p.verdict], tone: PRICED_TONE[p.verdict] } })),
    });
  return { title: "What the price assumes", note: `Read ${x.day} with the AI${x.web ? ", with the web" : ", from the kept news alone"}. The figures are the app's; the reading of each pillar is the AI's, with its pages.`, blocks };
}

const mult = (v: number | null) => (v === null ? "–" : `${v.toFixed(1)}x`);
const signed0 = (v: number | null) => (v === null ? "–" : `${v > 0 ? "+" : ""}${v.toFixed(0)}%`);

/** The company's multiples against its peers' median and its sector taken whole, with the analysts' forward P/E as its own line. */
export function peersSection(symbol: string, c: PeerComparison, consensus: { pe: number | null; words: string; readAt: string } | null): PdfSection {
  const blocks: PdfBlock[] = [];
  if (c.rows.some((r) => r.company !== null || r.peersMedian !== null || r.sectorWhole !== null)) {
    const rows = c.rows.map((r) => [r.label, mult(r.company), `${mult(r.peersMedian)}${r.peersN ? ` (${r.peersN})` : ""}`, signed0(r.vsPeersPct), `${mult(r.sectorWhole)}${r.sectorMedian !== null ? `, median ${r.sectorMedian.toFixed(1)}x` : ""}`, signed0(r.vsSectorPct)]);
    rows.push(["Fwd P/E, analysts", mult(consensus?.pe ?? null), "", "", "", ""]);
    blocks.push({ kind: "table", columns: ["Multiple", symbol, "Peers' median", "vs peers", "Sector, whole", "vs sector"], rows, note: consensus ? `${consensus.words} Their estimate, read ${consensus.readAt.slice(0, 10)}; not read for the peers.` : "No analysts' consensus is read for this company yet." });
  } else blocks.push({ kind: "text", text: "No multiple is read for the company, its peers or its sector yet.", muted: true });
  if (c.peers.length) blocks.push({ kind: "text", text: `The largest peers: ${c.peers.map((p) => (p.name ? `${p.symbol} (${p.name})` : p.symbol)).join(", ")}.`, muted: true });
  for (const n of c.notes) blocks.push({ kind: "text", text: n, muted: true });
  return { title: "Against its peers and its sector", note: `${c.words}${c.sector ? ` Sector: ${c.sector}, ${c.sectorCount} ${c.sectorCount === 1 ? "company" : "companies"}, taken whole: its market value over the figure under it.` : ""}`, blocks };
}

const STATUS_WORD: Record<EarningsReport["status"], string> = { waiting: "Waiting for the filings", release: "Results out", complete: "Complete", failed: "Could not be read" };

/**
 * The latest results as the thesis page's report card says them. With the
 * earnings report bound in after the thesis, the card's headline and how the
 * stock took it, and a line pointing to it; without, the card itself: the
 * quarter's figures, the class test, the rules, the triggers and what the
 * release and the call said.
 */
export function resultsSection(r: EarningsReport, bound: boolean, waiting: string | null): PdfSection {
  const blocks: PdfBlock[] = [];
  blocks.push({ kind: "text", text: [`Reported ${r.date}`, r.quarter ? quarterWords(r.quarter) : null, r.weight !== null ? `${r.weight.toFixed(2)}% of the portfolio` : null, STATUS_WORD[r.status]].filter(Boolean).join(" · "), muted: true });
  blocks.push({ kind: "text", text: r.headline });
  if (r.sentence) blocks.push({ kind: "text", text: r.sentence, muted: true });
  const x = r.reaction;
  if (x) {
    blocks.push({ kind: "text", text: `How the stock took it: ${x.movePct > 0 ? "+" : ""}${x.movePct.toFixed(1)}% ${reactionWords(x)}` });
    if (x.why) blocks.push({ kind: "text", text: x.why });
  }
  if (bound) {
    blocks.push({ kind: "text", text: "The whole earnings report, with where the revenue went, the call, the guidance and the study's pages, is bound in after the thesis.", muted: true });
    return { title: "Latest results", blocks };
  }
  if (waiting) blocks.push({ kind: "text", text: waiting, muted: true });
  if (r.figures.length) {
    const prior = r.figures.some((f) => f.prior);
    blocks.push({
      kind: "table",
      title: `The quarter${r.period ? ` · ${r.period}` : ""}`,
      columns: [r.currency ? `In ${r.currency}` : "Figure", "Quarter", ...(prior ? ["Quarter before"] : []), "Year ago", "Change"],
      rows: r.figures.map((f) => [f.label, f.now, ...(prior ? [f.prior ?? "–"] : []), f.before ?? "–", figureChange(f)?.text ?? "–"]),
      note: r.figuresFrom === "release" ? "From the release itself, each figure found printed in its text." : "From the company's XBRL facts at the SEC; nothing estimated.",
    });
  }
  if (r.tests.length) blocks.push({ kind: "text", text: `The Classification Test on the new figures: ${r.tests.map((t) => `${t.label} ${t.passes} of ${t.of}${t.holds ? ", holds" : ""}`).join("; ")}.` });
  if (r.rules.length) blocks.push({ kind: "rows", rows: r.rules.map((u) => ({ label: u.text, detail: `${u.actual ?? "–"} against ${u.limit} (${u.section})`, status: { word: u.status === "fail" ? "Fails" : "Near", tone: u.status === "fail" ? "danger" : "warn" } })) });
  if (r.triggers.length) blocks.push({ kind: "rows", rows: r.triggers.map((t) => ({ label: `${t.kind === "kill" ? "Kill signal" : "Trigger"}: ${t.label}`, status: { word: t.met === null ? "No reading" : t.met ? "Met" : "Not met", tone: t.met === null ? "neutral" : t.met ? (t.kind === "kill" ? "danger" : "warn") : "ok" } })) });
  if (r.commentary) {
    blocks.push({ kind: "text", text: r.commentary.summary });
    if (r.commentary.points.length) blocks.push({ kind: "points", items: r.commentary.points.map((p) => `${p.line} (${p.source.title}, ${p.source.url})`) });
    for (const u of r.commentary.unexpected) blocks.push({ kind: "text", text: `${u.what} ${u.why}` });
  } else if (r.commentaryNote) blocks.push({ kind: "text", text: r.commentaryNote, muted: true });
  return { title: "Latest results", blocks };
}
