import "server-only";

import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { PDFDocument } from "pdf-lib";
import { createElement, type ReactElement } from "react";

import { ThesisPdf, type BoundIn } from "@/components/theses/thesis-pdf";
import { historiesFor } from "@/lib/company-run";
import { reviewedDoc } from "@/lib/doc-review";
import { deckWaiting, reportKey, type EarningsReport } from "@/lib/earnings";
import { earningsDoc } from "@/lib/earnings-doc";
import { loadCloses } from "@/lib/markets-feed";
import { marketDef } from "@/lib/markets";
import { thesisPeers } from "@/lib/peers";
import { renderReportDocPdf } from "@/lib/report-doc-pdf-run";
import { measuredFrom } from "@/lib/theses";
import { returnSince, SCORE_BENCHMARK } from "@/lib/thesis-scorecard";
import { researchKey, researchOf, type ResearchDoc, type ResearchSubject } from "@/lib/thesis-research";
import { HISTORY_DAYS } from "@/lib/valuation-history";
import { publicPicture } from "@/lib/custom-data-run";
import { registerPdfFonts } from "@/lib/pdf-fonts";
import { deriveScreens } from "@/lib/screen-data";
import { capTone } from "@/lib/screens";
import { holdingFolder, marketReadings, marketThesisFor, paragraphsOf, pillarReadings, thesisFor } from "@/lib/theses";
import { huntFor, huntKey, shownFinds } from "@/lib/thesis-hunter";
import { peersSection, picturesOf, pricedInSection, researchPdf, researchPictureKey, resultsSection, type PdfAppendix, type PdfSection, type PdfPictures, type ThesisPdfData, type ThesisPdfFact } from "@/lib/thesis-pdf";
import { localDay } from "@/lib/time";
import { earningsFor, researchFor, screenerFor, thesesFor, thesisHunterFor, thesisResearchFor, type Workspace } from "@/lib/workspace";
import { demoBase } from "@/lib/deployment";

/**
 * A thesis's PDF (lib/thesis-pdf.ts plans it, components/theses/thesis-pdf.tsx
 * draws it): the same folder the thesis page reads, from the signed-in
 * person's own vault, and its pictures read once from their public addresses
 * (lib/custom-data-run.ts), none in the demo. Everything on the page but what
 * is pressed or typed in (Hamza, 4 Dec 2026): the research laid out and each
 * research PDF bound in whole, what the price assumes, the peers, the latest
 * results with the earnings report bound in, the study and the archive. No
 * amount of the person's money is put in it.
 */

/** Where a reader of a shared PDF can try the app: the public demo's tour. */
/** Where a reader can try the app: the deployment's demo (lib/deployment.ts), else none. */
const tryUrl = () => {
  const base = demoBase();
  return base ? `${base}/try` : null;
};
const n = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** What the PDF binds in after the thesis, kept beside its data for the render. */
export type ThesisPdfJob = { d: ThesisPdfData; report: EarningsReport | null; docs: ResearchDoc[]; subject: ResearchSubject; methodology: string | null };

/** The research on a thesis, newest first, and the documents bound in: the earnings report when it is whole, then every research PDF as it was added. */
function researchParts(docs: readonly ResearchDoc[], subject: ResearchSubject, report: EarningsReport | null, demo: boolean): { research: ThesisPdfData["research"]; appendix: PdfAppendix[] } {
  const newest = [...docs].reverse();
  const appendix: PdfAppendix[] = [];
  if (report && (demo || report.doc?.ready)) appendix.push({ title: `${report.symbol} earnings report${report.quarter ? `, ${report.quarter.replace("/", " ")}` : ""}`, ref: { kind: "earnings", key: reportKey(report) } });
  for (const doc of newest) if (doc.format === "pdf") appendix.push({ title: doc.title, ref: { kind: "research", key: researchKey(subject), id: doc.id } });
  return { research: newest.map(researchPdf), appendix };
}

const listSection = (title: string, note: string | null, rows: { label: string; detail?: string | null; value?: string | null }[]): PdfSection => ({ title, note, blocks: [{ kind: "rows", rows }] });

/** A stock thesis's PDF; null when the symbol has neither a holding nor a thesis. */
export async function stockThesisPdf(ws: Workspace, symbol: string): Promise<ThesisPdfJob | null> {
  const today = localDay();
  const demo = ws.mode === "demo";
  const [{ file }, earnings, hunter, docs] = await Promise.all([thesesFor(ws), earningsFor(ws), thesisHunterFor(ws), thesisResearchFor(ws)]);
  const holding = ws.book?.holdings.find((h) => h.symbol.toUpperCase() === symbol) ?? null;
  const thesis = thesisFor(file, symbol);
  if (!holding && !thesis) return null;
  const setup = ws.setup;
  const data = ws.book && setup ? deriveScreens({ book: ws.book, methodology: setup.methodology, inputs: setup.inputs, shown: ws.shown, filings: ws.filings, decisions: ws.decisions, preferences: ws.preferences }, today) : null;
  // The page's own slots decide what it shows; the PDF follows them.
  const slots = data?.slots("theses") ?? [];
  const on = (id: (typeof slots)[number]) => slots.includes(id);
  const w = data?.weights.find((x) => x.symbol === symbol) ?? null;
  const f = holdingFolder({ symbol, holding, thesis, earnings: earnings.file, studies: ws.research.studies, today });
  const price = holding?.price ?? null;
  const rec = f.record;
  const kills = f.signals.filter((s) => s.kind === "kill");
  const facts: ThesisPdfFact[] = [];
  if (ws.shown.classes && w?.classId) facts.push({ label: "Class", value: w.classLabel, detail: null, tone: "neutral" });
  if (w) facts.push({ label: "Weight", value: `${w.weight.toFixed(2)}%`, detail: w.cap ? `cap ${w.cap.cap}% (${w.cap.rule.section})` : "of the portfolio", tone: w.cap ? capTone(w.state) : "neutral" });
  if (price !== null && holding) facts.push({ label: "Price", value: `${n(price)} ${holding.currency}`, detail: `on ${today}`, tone: "neutral" });
  if (rec?.ownValuation) facts.push({ label: "Valuation per share", value: n(rec.ownValuation.base), detail: rec.ownValuation.basis ?? "base case", tone: price !== null ? (price > rec.ownValuation.base ? "warn" : "ok") : "neutral" });
  if (kills.length) facts.push({ label: "Kill signals", value: `${kills.filter((k) => k.met).length} of ${kills.length} met`, detail: null, tone: kills.some((k) => k.met) ? "danger" : "ok" });

  const more: PdfSection[] = [];
  if (on("thesis_priced_in")) {
    const reading = (await researchFor(ws)).file.pricedIn[symbol];
    if (reading) more.push(pricedInSection(reading));
  }
  if (on("thesis_peers")) {
    const screener = await screenerFor(ws);
    const filing = ws.filings?.bySymbol[symbol] ?? null;
    const histories = await historiesFor(symbol, filing, holding?.currency ?? "USD", demo, today);
    more.push(peersSection(symbol, thesisPeers({ symbol, filing, fundamentals: holding?.fundamentals ?? null, held: !!holding, lastClose: histories.price ?? null, listed: screener.file.bySymbol[symbol], companies: Object.values(screener.file.bySymbol) }), histories.consensus ?? null));
  }
  const subject: ResearchSubject = { kind: "stock", symbol };
  const report = on("thesis_report") ? f.latest : null;
  const parts = researchParts(on("thesis_research") ? researchOf(docs.file, subject) : [], subject, report, demo);
  if (on("thesis_report")) {
    if (f.latest) more.push(resultsSection(f.latest, parts.appendix.some((a) => a.ref.kind === "earnings"), deckWaiting(f.latest, ws.hasModelKey, today)));
    else more.push({ title: "Latest results", blocks: [{ kind: "text", text: "No results read yet. Once the company reports, the report is written here from its filings, the methodology, this thesis and the valuation.", muted: true }] });
  }
  if (on("thesis_study") && f.study) more.push(listSection("Study on the stock template", "Kept in Invariant, with its own PDF in the stock template's face.", [{ label: f.study.templateTitle, detail: `${f.study.question || "No question"} · ${(f.study.finishedAt ?? f.study.requestedAt).slice(0, 10)}`, value: "Done" }]));
  const earlier = f.reports.slice(1);
  const otherStudies = f.studies.filter((x) => x.id !== f.study?.id);
  if (on("thesis_archive") && (earlier.length || otherStudies.length))
    more.push(
      listSection("Archive", "Every earlier report and every earlier study, newest first; each is kept in Invariant.", [
        ...earlier.map((r) => ({ label: `${r.quarter ? r.quarter.replace("/", " ") : "Results"} · ${r.date}`, detail: r.headline })),
        ...otherStudies.map((x) => ({ label: x.templateTitle, detail: (x.finishedAt ?? x.requestedAt).slice(0, 10), value: x.status })),
      ]),
    );

  const d: ThesisPdfData = {
    kind: "stock",
    title: symbol,
    subtitle: holding?.name ?? f.name ?? (f.held ? "Holding" : "Watchlist"),
    exportedOn: today,
    updatedOn: thesis?.updatedAt.slice(0, 10) ?? null,
    methodology: setup?.methodology?.name ?? null,
    facts: facts.slice(0, 4),
    owed: f.owed.map((o) => o.words),
    paragraphs: paragraphsOf(thesis?.text),
    pathway: thesis?.pathway ?? null,
    pillars: f.pillars.map((p) => ({ name: p.pillar.name, text: p.pillar.text, tag: p.tag, words: p.words })),
    watch: thesis?.watch ?? [],
    signals: f.signals.map((s) => ({ label: s.label, kind: s.kind, reading: `${s.reading === null ? "No reading today" : `Today ${n(s.reading)}`}${s.note ? ` · ${s.note}` : ""}`, met: s.met })),
    valuation: rec?.ownValuation ? { low: rec.ownValuation.low, base: rec.ownValuation.base, high: rec.ownValuation.high, price, currency: holding?.currency ?? f.latest?.currency ?? "", basis: rec.ownValuation.basis, asOf: rec.ownValuation.asOf } : null,
    figures: thesis?.figures ?? [],
    evidence: [...(thesis?.evidence ?? [])].reverse(),
    hunted: shownFinds(huntFor(hunter.file, huntKey({ kind: "stock", symbol }))),
    research: parts.research,
    more,
    appendix: parts.appendix,
    tryUrl: tryUrl(),
  };
  return { d, report, docs: researchOf(docs.file, subject), subject, methodology: setup?.methodology?.name ?? null };
}

/** A market thesis's PDF; null when it is not on file. */
export async function marketThesisPdf(ws: Workspace, id: string): Promise<ThesisPdfJob | null> {
  const today = localDay();
  const [{ file }, hunter, docs] = await Promise.all([thesesFor(ws), thesisHunterFor(ws), thesisResearchFor(ws)]);
  const m = marketThesisFor(file, id);
  if (!m) return null;
  const rows = ws.book?.markets?.rows ?? [];
  const pillars = pillarReadings(m.pillars, marketReadings(rows));
  const more: PdfSection[] = [];
  const indicators = [...new Set(m.pillars.map((p) => p.test?.field).filter((x): x is string => !!x))];
  if (indicators.length)
    more.push(
      listSection(
        "The indicators it reads",
        "From the Markets feed, read-only.",
        indicators.map((sym) => {
          const row = rows.find((r) => r.symbol === sym) ?? null;
          const def = marketDef(sym);
          return { label: def?.name ?? sym, detail: def?.about ?? null, value: row ? n(row.level) : "unread" };
        }),
      ),
    );
  if (m.basket.length) {
    // The basket against SPY from the day the thesis was written, as its page measures it.
    const from = measuredFrom(m);
    const closes = await loadCloses([...m.basket, SCORE_BENCHMARK].join(","), today, "budget", HISTORY_DAYS);
    const sgn = (v: number | null) => (v === null ? "n/a" : `${v > 0 ? "+" : ""}${v.toFixed(1)}%`);
    const members = m.basket.map((s) => ({ s, r: returnSince(closes?.series[s], from.day) }));
    const got = members.filter((x) => x.r !== null);
    const basketPct = got.length ? got.reduce((a, x) => a + x.r!, 0) / got.length : null;
    const spyPct = closes ? returnSince(closes.series[SCORE_BENCHMARK], from.day) : null;
    more.push(listSection(`The basket · ${basketPct === null ? "not measured yet" : `${sgn(basketPct)} against ${SCORE_BENCHMARK} ${sgn(spyPct)}`}`, `In equal parts, each from its close on ${from.day}. Only measured: it changes no rule and buys nothing.`, members.map((x) => ({ label: x.s, value: sgn(x.r) }))));
  }
  const subject: ResearchSubject = { kind: "market", id: m.id };
  const parts = researchParts(researchOf(docs.file, subject), subject, null, ws.mode === "demo");
  const d: ThesisPdfData = {
    kind: "market",
    title: m.title,
    subtitle: "Market thesis",
    exportedOn: today,
    updatedOn: m.updatedAt.slice(0, 10),
    methodology: ws.setup?.methodology?.name ?? null,
    facts: [],
    owed: [],
    paragraphs: paragraphsOf(m.text),
    pathway: null,
    pillars: pillars.map((p) => ({ name: p.pillar.name, text: p.pillar.text, tag: p.tag, words: p.words })),
    watch: m.watch,
    signals: [],
    valuation: null,
    figures: m.figures,
    evidence: [...m.evidence].reverse(),
    hunted: shownFinds(huntFor(hunter.file, huntKey({ kind: "market", id: m.id }))),
    research: parts.research,
    more,
    appendix: parts.appendix,
    tryUrl: tryUrl(),
  };
  return { d, report: null, docs: researchOf(docs.file, subject), subject, methodology: ws.setup?.methodology?.name ?? null };
}

/** Documents bound in may add up to this much; one past it is named on the thesis's last page instead, so the file stays one a mail can carry. */
export const MAX_BOUND_BYTES = 24 * 1024 * 1024;

type Bound = { title: string; bytes: Uint8Array; pages: number };

/** The documents bound in after the thesis, each read whole; one that cannot be read or would make the file too large is left out and said so. */
async function boundIn(job: ThesisPdfJob, demo: boolean, readResearch: ((fileId: string) => Promise<Uint8Array>) | null): Promise<{ bound: Bound[]; missed: string[] }> {
  const bound: Bound[] = [];
  const missed: string[] = [];
  let total = 0;
  for (const a of job.d.appendix) {
    try {
      let bytes: Uint8Array | null = null;
      if (a.ref.kind === "earnings" && job.report) bytes = await renderReportDocPdf(reviewedDoc(earningsDoc(job.report, job.methodology), job.report.doc?.drop ?? []));
      else if (a.ref.kind === "research" && readResearch && !demo) {
        const id = a.ref.id;
        const doc = job.docs.find((x) => x.id === id);
        if (doc) bytes = await readResearch(doc.file);
      }
      if (!bytes) continue;
      if (total + bytes.length > MAX_BOUND_BYTES) {
        missed.push(`${a.title}: too large to bind in with the rest; it is kept in Invariant.`);
        continue;
      }
      const pages = (await PDFDocument.load(bytes, { ignoreEncryption: true })).getPageCount();
      bound.push({ title: a.title, bytes, pages });
      total += bytes.length;
    } catch {
      missed.push(`${a.title}: could not be read for this PDF; it is kept in Invariant.`);
    }
  }
  return { bound, missed };
}

/** The PDF itself: the thesis, then each document bound in whole. The pictures are read in parallel, none in the demo, and one that cannot be read is named with its page. */
export async function renderThesisPdf(job: ThesisPdfJob, demo: boolean): Promise<Uint8Array> {
  registerPdfFonts();
  const { d } = job;
  const pictures: PdfPictures = {};
  let readResearch: ((fileId: string) => Promise<Uint8Array>) | null = null;
  if (!demo) {
    const urls = picturesOf(d).slice(0, 16);
    const got = await Promise.all(urls.map((u) => publicPicture(u)));
    urls.forEach((u, i) => {
      if (got[i]) pictures[u] = got[i]!;
    });
    if (job.docs.length) {
      const { openVault } = await import("@/lib/vault");
      const vault = await openVault();
      readResearch = async (fileId) => (await vault.readResearchFile(fileId)).bytes;
      // The research pictures the layouts place, each read once from the person's own vault.
      const wanted = new Set(d.research.flatMap((r) => r.sections.flatMap((x) => x.blocks.flatMap((b) => (b.kind === "picture" ? [b.key] : [])))));
      const pics = job.docs.flatMap((doc) => doc.pictures.map((p) => ({ key: researchPictureKey(doc.id, p.n), file: p.file }))).filter((p) => wanted.has(p.key));
      const read = await Promise.all(pics.map((p) => readResearch!(p.file).catch(() => null)));
      pics.forEach((p, i) => {
        if (read[i]) pictures[p.key] = { data: Buffer.from(read[i]!), format: "png" };
      });
    }
  }
  const { bound, missed } = await boundIn(job, demo, readResearch);
  const withMissed: ThesisPdfData = missed.length ? { ...d, more: [...d.more, { title: "Not bound in", blocks: [{ kind: "points", items: missed }] }] } : d;
  const draw = async (appendix: BoundIn[]) => new Uint8Array(await renderToBuffer(createElement(ThesisPdf, { d: withMissed, pictures, appendix }) as unknown as ReactElement<DocumentProps>));
  const at = (thesisPages: number): BoundIn[] => {
    let from = thesisPages + 1;
    return bound.map((b) => {
      const x = { title: b.title, pages: b.pages, from };
      from += b.pages;
      return x;
    });
  };
  // The list of what is bound in says where each starts, so the thesis is drawn once to count its pages and again if the list moved them.
  let thesis = await draw(at(0));
  if (!bound.length) return thesis;
  let pages = (await PDFDocument.load(thesis)).getPageCount();
  const again = await draw(at(pages));
  const pagesAgain = (await PDFDocument.load(again)).getPageCount();
  thesis = pagesAgain === pages ? again : await draw(at((pages = pagesAgain)));
  const out = await PDFDocument.load(thesis);
  for (const b of bound) {
    const src = await PDFDocument.load(b.bytes, { ignoreEncryption: true });
    for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p);
  }
  return out.save();
}

/** The response that downloads it, streamed in parts, since a thesis with its research bound in can pass what one response may carry at once. */
export function pdfResponse(pdf: Uint8Array, name: string): Response {
  const CHUNK = 256 * 1024;
  let at = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (at >= pdf.length) return c.close();
      c.enqueue(pdf.slice(at, at + CHUNK));
      at += CHUNK;
    },
  });
  return new Response(body, { headers: { "content-type": "application/pdf", "content-length": String(pdf.length), "content-disposition": `attachment; filename="${name.replace(/"/g, "")}"`, "cache-control": "private, no-store" } });
}
