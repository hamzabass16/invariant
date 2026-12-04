import { z } from "zod";

import { MODELS } from "@/lib/models";
import { numbersIn, printed } from "@/lib/statements";
import { figureChartSchema } from "@/lib/theses";
import { uncheckedFiguresIn } from "@/lib/thesis-review";

/**
 * Research on a thesis (Hamza, 2 Dec 2026: "embed it within the app, so it
 * looks like it's part of the app rather than an attachment", "in general for
 * any research"). A PDF the person adds to a stock or market thesis is kept
 * whole in their own vault, with the charts it carries as pictures and its
 * text; then it is laid out in the app's own type and colours, section by
 * section, its words, tables and figures as the document prints them. The
 * original stays one press away.
 *
 * The layout is written by a model (the person's own Claude through the
 * connector's write_research, or the app on its key where the AI on demand
 * runs here) and checked by the app: a block stating a figure the document's
 * text does not print is left out and named, a chart is redrawn only from
 * printed values, a picture is placed only by the number the app gave it.
 *
 * Pure: schemas, limits, the brief, the check. The files are kept by
 * lib/thesis-research-run.ts.
 */

/** Documents kept on one thesis; the oldest is the one to remove past it. */
export const MAX_RESEARCH = 8;
/** A PDF larger than this is not taken: a request to the app carries 4.5 MB at most. */
export const MAX_RESEARCH_BYTES = 4 * 1024 * 1024;
/** The document's text, kept for the check and the brief; a longer one is cut and said so. */
export const MAX_RESEARCH_TEXT = 200_000;
/** Charts and pictures taken from one document, in page order. */
export const MAX_PICTURES = 30;
/** A picture smaller than this on either side is an icon or a logo, not a chart. */
export const MIN_PICTURE_SIDE = { width: 300, height: 150 } as const;
/** Laid out on the standard tier; a layout that does not hold together is asked once more a tier up. */
export const LAYOUT_MODEL = MODELS.standard;
/** Room for a whole document's words, tables and tiles in one answer. */
export const LAYOUT_MAX_TOKENS = 16_000;

const ID = /^[a-f0-9]{10}$/;
const DAY_TIME = z.string().min(10).max(40);

export const researchPictureSchema = z.object({
  /** The number the brief and the layout name it by, from 1, in page order. */
  n: z.number().int().min(1).max(MAX_PICTURES),
  page: z.number().int().min(1).max(2000),
  width: z.number().int().min(1).max(20_000),
  height: z.number().int().min(1).max(20_000),
  /** The vault's id for the PNG (lib/vault.ts `saveFile`). */
  file: z.string().min(1).max(400),
});
export type ResearchPicture = z.infer<typeof researchPictureSchema>;

const https = (u: string) => /^https:\/\/[^\s/]+\.[^\s]+$/i.test(u);

/** One block of a section, in the app's own components: words, tiles, a table, points, a picture from the document, or a chart redrawn from its printed values. */
export const researchBlockSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("text"), text: z.string().min(1).max(5000).describe("A paragraph in the document's own words.") }),
  z.object({
    kind: z.literal("tiles"),
    tiles: z
      .array(z.object({ label: z.string().min(1).max(120), value: z.string().min(1).max(60), detail: z.string().max(500).optional() }))
      .min(1)
      .max(8)
      .describe("Headline figures the document shows as cards or callouts."),
  }),
  z.object({
    kind: z.literal("table"),
    title: z.string().max(200).optional(),
    columns: z.array(z.string().max(100)).min(1).max(10),
    rows: z.array(z.array(z.string().max(400)).min(1).max(10)).min(1).max(40),
    note: z.string().max(800).optional(),
  }),
  z.object({ kind: z.literal("points"), items: z.array(z.string().min(1).max(900)).min(1).max(20).describe("A list as the document lists it.") }),
  z.object({ kind: z.literal("picture"), picture: z.number().int().min(1).max(MAX_PICTURES).describe("The picture's number from the brief."), caption: z.string().max(400).optional() }),
  z.object({
    kind: z.literal("chart"),
    title: z.string().min(1).max(120),
    chart: figureChartSchema,
    caption: z.string().max(400).optional(),
    replaces: z.number().int().min(1).max(MAX_PICTURES).optional().describe("The picture this chart redraws, which is then not shown."),
  }),
]);
export type ResearchBlock = z.infer<typeof researchBlockSchema>;

export const researchSectionSchema = z.object({
  kicker: z.string().max(140).optional().describe("The small label above the heading, such as 'Section 01'."),
  title: z.string().min(1).max(240),
  blocks: z.array(researchBlockSchema).min(1).max(40),
});
export type ResearchSection = z.infer<typeof researchSectionSchema>;

/** The document laid out: what a model writes and the app checks. */
export const researchLayoutSchema = z.object({
  title: z.string().min(1).max(240),
  subtitle: z.string().max(800).optional(),
  sections: z.array(researchSectionSchema).min(1).max(30),
  sources: z.array(z.object({ title: z.string().min(1).max(240), url: z.string().max(1000).optional() })).max(60).default([]),
});
export type ResearchLayout = z.infer<typeof researchLayoutSchema>;

export const researchDocSchema = z.object({
  id: z.string().regex(ID),
  title: z.string().min(1).max(240),
  /** The file's own name as it was chosen. */
  name: z.string().min(1).max(160),
  bytes: z.number().int().min(0),
  pages: z.number().int().min(0),
  /** The vault's id for the original: the PDF as added, or the Markdown the person's Claude wrote. */
  file: z.string().min(1).max(400),
  /** A PDF added on the thesis, or a report the person's Claude wrote through the connector's add_research (Hamza, 4 Dec 2026). */
  format: z.enum(["pdf", "markdown"]).default("pdf"),
  addedAt: DAY_TIME,
  /** The document's text, page by page under `[Page n]` (a written report as written), for the check and the brief; never shown as it is. */
  text: z.string().max(MAX_RESEARCH_TEXT),
  cut: z.boolean().default(false),
  /** The document's own web links, which a source may name. */
  links: z.array(z.string().max(1000)).max(200).default([]),
  pictures: z.array(researchPictureSchema).max(MAX_PICTURES).default([]),
  layout: researchLayoutSchema.nullable().default(null),
  /** Who laid it out and when, and what the check left out. */
  laidOut: z.object({ at: DAY_TIME, by: z.enum(["claude", "app"]), dropped: z.array(z.string().max(400)).max(80).default([]) }).nullable().default(null),
  /** The last layout that did not hold together, said once on the page until one does. */
  problem: z.string().max(400).nullable().default(null),
});
export type ResearchDoc = z.infer<typeof researchDocSchema>;

export const thesisResearchFileSchema = z.object({
  version: z.literal(1),
  /** By thesis: `stock:NVDA` or `market:<id>` (`researchKey`), newest last. */
  byKey: z.record(z.string(), z.array(researchDocSchema).max(MAX_RESEARCH)).default({}),
  updated: z.string().default(""),
});
export type ThesisResearchFile = z.infer<typeof thesisResearchFileSchema>;
export const EMPTY_THESIS_RESEARCH: ThesisResearchFile = { version: 1, byKey: {}, updated: "" };

export type ResearchSubject = { kind: "stock"; symbol: string } | { kind: "market"; id: string };

/** The thesis a document is kept under, as the proposals and the Claude writes key theirs. */
export const researchKey = (s: ResearchSubject): string => (s.kind === "stock" ? `stock:${s.symbol.toUpperCase()}` : `market:${s.id}`);

/** The key's subject back, or null for a key that is not one. */
export function subjectOfKey(key: string): ResearchSubject | null {
  const stock = key.match(/^stock:([A-Z][A-Z0-9.-]{0,9})$/);
  if (stock) return { kind: "stock", symbol: stock[1] };
  const market = key.match(/^market:([a-z0-9][a-z0-9-]{0,39})$/);
  return market ? { kind: "market", id: market[1] } : null;
}

/** The thesis page a document is shown on. */
export const researchHref = (s: ResearchSubject): string => (s.kind === "stock" ? `/theses/${encodeURIComponent(s.symbol)}` : `/theses/market/${encodeURIComponent(s.id)}`);

export const researchOf = (file: ThesisResearchFile, s: ResearchSubject): ResearchDoc[] => file.byKey[researchKey(s)] ?? [];

export function findResearch(file: ThesisResearchFile, key: string, id: string): ResearchDoc | null {
  return file.byKey[key]?.find((d) => d.id === id) ?? null;
}

/** The file with a document added, newest last; past the limit the oldest goes, and is returned so its files can go to the bin. */
export function withResearch(file: ThesisResearchFile, key: string, doc: ResearchDoc, now: string): { file: ThesisResearchFile; dropped: ResearchDoc[] } {
  const list = [...(file.byKey[key] ?? []).filter((d) => d.id !== doc.id), doc];
  const dropped = list.length > MAX_RESEARCH ? list.splice(0, list.length - MAX_RESEARCH) : [];
  return { file: { ...file, byKey: { ...file.byKey, [key]: list }, updated: now }, dropped };
}

export function withoutResearch(file: ThesisResearchFile, key: string, id: string, now: string): ThesisResearchFile {
  const list = (file.byKey[key] ?? []).filter((d) => d.id !== id);
  const byKey = { ...file.byKey };
  if (list.length) byKey[key] = list;
  else delete byKey[key];
  return { ...file, byKey, updated: now };
}

/** The file with one document replaced by `next`. */
export function withDoc(file: ThesisResearchFile, key: string, next: ResearchDoc, now: string): ThesisResearchFile {
  return { ...file, byKey: { ...file.byKey, [key]: (file.byKey[key] ?? []).map((d) => (d.id === next.id ? next : d)) }, updated: now };
}

/** Every file a document keeps in the vault: the original and its pictures. */
export const filesOf = (d: ResearchDoc): string[] => [d.file, ...d.pictures.map((p) => p.file)];

/** The document's title: the PDF's own when it names one, else the file's name without its extension. */
export function researchTitle(metaTitle: string | null | undefined, name: string): string {
  const t = (metaTitle ?? "").replace(/\s+/g, " ").trim();
  const fromName = name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[_]+/g, " ").trim();
  return (t && !/^(untitled|microsoft word|document\d*)$/i.test(t) ? t : fromName || "Research").slice(0, 240);
}

/** Words in a text, for the line under a written report's title. */
export const wordCount = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** The https addresses a written report links, once each in the order written, without the Markdown or punctuation around them. */
export function linksIn(text: string): string[] {
  const found = [...text.matchAll(/https:\/\/[^\s<>()\[\]"'`]+/g)].map((m) => m[0].replace(/[.,;:!?*_]+$/, ""));
  return [...new Set(found)].filter((u) => u.length <= 1000).slice(0, 200);
}

/** A written report's file name, from its title. */
export function writtenName(title: string): string {
  const base = title.replace(/[^\w .,()-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 150) || "Research";
  return `${base}.md`;
}

/** The pages' text joined under their numbers, cut at the limit. */
export function pagedText(pages: readonly string[]): { text: string; cut: boolean } {
  const joined = pages.map((p, i) => `[Page ${i + 1}]\n${p.trim()}`).join("\n\n");
  return joined.length > MAX_RESEARCH_TEXT ? { text: joined.slice(0, MAX_RESEARCH_TEXT), cut: true } : { text: joined, cut: false };
}

/**
 * Whether a picture is a chart or figure worth keeping: large enough, and not
 * a soft glow or shadow (most of its pixels half transparent), which a page
 * printed from the web carries behind its cards.
 */
export function isFigurePicture(width: number, height: number, channels: number, data: ArrayLike<number>): boolean {
  if (width < MIN_PICTURE_SIDE.width || height < MIN_PICTURE_SIDE.height) return false;
  if (channels !== 4) return true;
  let soft = 0;
  let seen = 0;
  const step = Math.max(1, Math.floor((width * height) / 40_000));
  for (let i = 0; i < width * height; i += step) {
    const a = data[i * 4 + 3];
    seen += 1;
    if (a > 10 && a < 245) soft += 1;
  }
  return soft / seen < 0.4;
}

// ---------------------------------------------------------------------------
// The brief: what the model is given

export const LAYOUT_RULES = `Lay the document out as it is, for the person's own app to draw in its own type and colours. It must read as the document itself, not a summary.
- Keep the document's sections, headings and order. A section's small label above its heading (such as "SECTION 01") is its kicker.
- Keep its words: each paragraph as a text block, word for word, joined across the line breaks of the print. Never shorten, summarise, comment, translate or add.
- A table as a table, cell by cell, with its columns. Headline figures the document shows as cards or callouts as tiles (label, value, the line under it as detail). A list as points.
- Every chart or figure picture where it stands, by its number in the list of pictures (each with its page). Place each picture once; leave out a picture that is only decoration.
- Redraw a chart as a chart block only when the text prints every one of its values; then name the picture it replaces. Otherwise place the picture.
- Leave out what belongs to the print or the screen, not the document: page headers and footers, the date and time it was printed, file paths, page numbers, buttons and controls ("Click", sliders, "Reset", toggles), and a source line repeated under every card unless it is the card's own.
- Sources: the document's list of sources, each with its title, and its address only when it is among the document's own links.
- Every figure must be printed in the document's text as you give it; a block stating one that is not is left out.`;

/** The document as the model is given it: its pages, its pictures by number and page, its links. */
export function layoutBrief(d: Pick<ResearchDoc, "title" | "name" | "pages" | "text" | "cut" | "pictures" | "links"> & { format?: ResearchDoc["format"] }): string {
  const pictures = d.pictures.length ? d.pictures.map((p) => `${p.n}: page ${p.page}, ${p.width} by ${p.height}`).join("\n") : "None.";
  const written = d.format === "markdown";
  return [
    `Document: ${d.title} (${d.name}, ${written ? "a report written in Markdown" : `${d.pages} page${d.pages === 1 ? "" : "s"}`})${d.cut ? ". Its text was cut for length; lay out what is here." : ""}`,
    "",
    `Pictures, numbered in page order (several on a page in the order the page draws them):\n${pictures}`,
    "",
    `The document's own links:\n${d.links.length ? d.links.join("\n") : "None."}`,
    "",
    written ? "The text, as written (its headings, tables and lists in Markdown):" : "The text, page by page:",
    d.text,
  ].join("\n");
}

/** The request for the app's own layout: one call to record_layout. */
export function layoutRequestBody(d: Pick<ResearchDoc, "title" | "name" | "pages" | "text" | "cut" | "pictures" | "links"> & { format?: ResearchDoc["format"] }, model = LAYOUT_MODEL): Record<string, unknown> {
  const schema = z.toJSONSchema(researchLayoutSchema, { target: "draft-7", unrepresentable: "any", io: "input" }) as Record<string, unknown>;
  delete schema.$schema;
  return {
    model,
    max_tokens: LAYOUT_MAX_TOKENS,
    system: `You lay out a research document a person added to one of their investment theses, in their own portfolio app.\n\n${LAYOUT_RULES}\n- Your whole answer is one call to record_layout; write nothing outside it.`,
    tools: [{ name: "record_layout", description: "Record the document laid out in sections and blocks.", input_schema: schema }],
    // Asked for, not forced: Sonnet 5.5 and Opus 5.5 refuse a forced tool call with a 400 (Anthropic's tool-use docs, 4 Dec 2026); the parser says when no call came back.
    tool_choice: { type: "auto" },
    messages: [{ role: "user", content: [{ type: "text", text: layoutBrief(d) }] }],
  };
}

export type LayoutParse = { ok: true; layout: ResearchLayout } | { ok: false; reason: string; called: boolean };

/** Reads the answer: the one record_layout call, validated. */
export function parseLayoutResponse(body: unknown): LayoutParse {
  const content = (body as { content?: { type: string; name?: string; input?: unknown }[] } | null)?.content;
  const call = content?.find((c) => c.type === "tool_use" && c.name === "record_layout");
  if (!call) return { ok: false, reason: "the model answered in words instead of laying the document out", called: false };
  const parsed = researchLayoutSchema.safeParse(call.input);
  if (!parsed.success) return { ok: false, reason: `the layout did not fit (${parsed.error.issues.length} issues)`, called: true };
  return { ok: true, layout: parsed.data };
}

// ---------------------------------------------------------------------------
// The check: what the app keeps of a layout

/** The words of a block a figure could hide in. */
function blockWords(b: ResearchBlock): string[] {
  switch (b.kind) {
    case "text":
      return [b.text];
    case "tiles":
      return b.tiles.flatMap((t) => [t.label, t.value, t.detail ?? ""]);
    case "table":
      return [b.title ?? "", ...b.columns, ...b.rows.flat(), b.note ?? ""];
    case "points":
      return b.items;
    case "picture":
      return [b.caption ?? ""];
    case "chart":
      return [b.title, b.caption ?? "", ...b.chart.labels, ...b.chart.series.map((s) => s.name)];
  }
}

const KIND_WORDS: Record<ResearchBlock["kind"], string> = { text: "a paragraph", tiles: "the tiles", table: "a table", points: "a list", picture: "a picture's caption", chart: "a chart" };

export type LayoutCheck = { layout: ResearchLayout | null; dropped: string[]; unplaced: number[] };

/**
 * Keeps what holds: a block whose words state a figure the document's text
 * does not print is left out and named; a chart only when every value is
 * printed; a picture only by a number the document has, once; a source's
 * address only when the document links it. A section left empty goes.
 */
export function checkLayout(layout: ResearchLayout, d: Pick<ResearchDoc, "text" | "pictures" | "links">): LayoutCheck {
  const nums = numbersIn(d.text);
  const known = new Set(d.pictures.map((p) => p.n));
  const placed = new Set<number>();
  const dropped: string[] = [];
  const name = (s: ResearchSection) => `"${s.title.slice(0, 60)}"`;
  const sections: ResearchSection[] = [];
  for (const s of layout.sections) {
    const blocks: ResearchBlock[] = [];
    for (const b of s.blocks) {
      const unprinted = uncheckedFiguresIn(blockWords(b), d.text);
      if (unprinted.length) {
        dropped.push(`${name(s)}: ${KIND_WORDS[b.kind]} stating ${unprinted.slice(0, 4).join(", ")}, which the document does not print.`);
        continue;
      }
      if (b.kind === "picture") {
        if (!known.has(b.picture)) {
          dropped.push(`${name(s)}: picture ${b.picture}, which the document does not have.`);
          continue;
        }
        if (placed.has(b.picture)) continue;
        placed.add(b.picture);
      }
      if (b.kind === "chart") {
        const off = b.chart.series.flatMap((x) => x.values).filter((v): v is number => v !== null && !printed(v, nums));
        const ragged = b.chart.series.some((x) => x.values.length !== b.chart.labels.length);
        if (off.length || ragged) {
          dropped.push(`${name(s)}: the chart "${b.title.slice(0, 60)}"${ragged ? ", whose series do not match its labels" : ` with ${off.slice(0, 4).join(", ")}, which the document does not print`}; the picture stands instead.`);
          continue;
        }
        if (b.replaces !== undefined) {
          if (!known.has(b.replaces)) {
            blocks.push({ ...b, replaces: undefined });
            continue;
          }
          placed.add(b.replaces);
        }
      }
      blocks.push(b);
    }
    if (blocks.length) sections.push({ ...s, blocks });
    else if (s.blocks.length) dropped.push(`${name(s)}: nothing in it held, so the section is left out.`);
  }
  const links = new Set(d.links);
  const sources = layout.sources.map((x) => (x.url && (!https(x.url) || !links.has(x.url)) ? { title: x.title } : x));
  // A chart that replaces a picture is drawn in its place, so the picture is not placed twice.
  const replaced = new Set(sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === "chart" && b.replaces !== undefined ? [b.replaces] : []))));
  const kept: ResearchLayout = { ...layout, sections: sections.map((s) => ({ ...s, blocks: s.blocks.filter((b) => !(b.kind === "picture" && replaced.has(b.picture))) })).filter((s) => s.blocks.length), sources };
  const titleOff = uncheckedFiguresIn([layout.title, layout.subtitle ?? ""], d.text);
  if (titleOff.length) {
    dropped.push(`The subtitle stated ${titleOff.slice(0, 4).join(", ")}, which the document does not print.`);
    kept.subtitle = undefined;
    if (uncheckedFiguresIn([layout.title], d.text).length) kept.title = "Research";
  }
  return { layout: kept.sections.length ? kept : null, dropped: dropped.slice(0, 80), unplaced: [...known].filter((n) => !placed.has(n)).sort((a, b) => a - b) };
}

/** The pictures a layout draws, by number, in the order it draws them; before any layout, every one. */
export function picturesShown(d: ResearchDoc): ResearchPicture[] {
  if (!d.layout) return d.pictures;
  const nums = new Set(d.layout.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === "picture" ? [b.picture] : []))));
  return d.pictures.filter((p) => nums.has(p.n));
}

/** A line on a document for a list: its pages and pictures and whether it is laid out. */
export function researchLine(d: ResearchDoc): string {
  const parts = d.format === "markdown" ? [`${wordCount(d.text).toLocaleString("en-US")} words`, "written by your Claude"] : [`${d.pages} page${d.pages === 1 ? "" : "s"}`, `${d.pictures.length} chart${d.pictures.length === 1 ? "" : "s"}`];
  parts.push(d.layout ? `laid out by ${d.laidOut?.by === "claude" ? "your Claude" : "the app"}` : "not laid out yet");
  return parts.join(" · ");
}
