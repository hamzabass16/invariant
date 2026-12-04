import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";

import { extractImages, extractLinks, extractText, getDocumentProxy, getMeta } from "unpdf";

import { callChecked } from "@/lib/methodology-draft";
import { modelFor, type ModelProvider, type ModelRequest } from "@/lib/model-provider";
import { textLooksReadable } from "@/lib/statements";
import { SyncError } from "@/lib/sync-error";
import {
  checkLayout,
  EMPTY_THESIS_RESEARCH,
  filesOf,
  findResearch,
  isFigurePicture,
  LAYOUT_MODEL,
  linksIn,
  layoutRequestBody,
  MAX_PICTURES,
  MAX_RESEARCH_BYTES,
  MAX_RESEARCH_TEXT,
  pagedText,
  parseLayoutResponse,
  thesisResearchFileSchema,
  researchKey,
  researchTitle,
  subjectOfKey,
  withDoc,
  withoutResearch,
  withResearch,
  writtenName,
  type ResearchDoc,
  type ThesisResearchFile,
  type ResearchLayout,
  type ResearchPicture,
  type ResearchSubject,
} from "@/lib/thesis-research";
import type { Vault } from "@/lib/vault";
import { researchFileName } from "@/lib/vault-keys";

/**
 * Research on a thesis, the server half (lib/thesis-research.ts is the pure
 * half): keeps the PDF as it is in the person's vault with its charts as
 * PNGs and its text, lays it out on the app's key where the AI on demand
 * runs here, keeps a layout the person's own Claude wrote through the
 * connector, and removes a document with its files. Every layout is checked
 * against the document's own text before it is kept.
 */

export type Upload = { name: string; bytes: Uint8Array };

const isPdf = (b: Uint8Array): boolean => b.length > 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;

/** Charts sent to the vault at once; a Drive upload is a request each. */
const UPLOADS_AT_ONCE = 4;

async function readFile(vault: Vault): Promise<ThesisResearchFile> {
  return (await vault.readJson("thesis_research", thesisResearchFileSchema)) ?? EMPTY_THESIS_RESEARCH;
}

// ---------------------------------------------------------------------------
// A picture as a PNG

const PNG_SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** PNG's colour type for grey, RGB and RGBA. */
const COLOUR_TYPE: Record<1 | 3 | 4, number> = { 1: 0, 3: 2, 4: 6 };

function chunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}

/** The raw pixels unpdf gives, as a PNG file: eight bits a channel, no filter, deflated. */
export function pngOf(width: number, height: number, channels: 1 | 3 | 4, data: Uint8ClampedArray | Uint8Array): Uint8Array {
  const row = width * channels;
  const raw = Buffer.alloc((row + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (row + 1)] = 0;
    raw.set(data.subarray(y * row, (y + 1) * row), y * (row + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = COLOUR_TYPE[channels];
  return new Uint8Array(Buffer.concat([PNG_SIGNATURE, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 6 })), chunk("IEND", new Uint8Array(0))]));
}

// ---------------------------------------------------------------------------
// Reading the PDF

type Read = { pages: string[]; total: number; title: string | null; links: string[]; pictures: { page: number; width: number; height: number; png: Uint8Array }[] };

/** The PDF's pages of text, its title, its web links and its chart pictures in page order; a picture drawn twice is kept once. */
async function readPdf(bytes: Uint8Array): Promise<Read> {
  let pdf;
  try {
    // unpdf takes ownership of the buffer it is given, so it reads a copy.
    pdf = await getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 });
  } catch {
    throw new SyncError("Not kept: the PDF could not be opened. Save it again as PDF and add it once more.", "research pdf open");
  }
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const meta = await getMeta(pdf).catch(() => null);
  const title = typeof meta?.info?.Title === "string" ? meta.info.Title : null;
  const links = await extractLinks(pdf)
    .then((l) => Array.from(new Set(l.links.filter((u) => /^https:\/\//i.test(u)))).slice(0, 200))
    .catch(() => [] as string[]);
  const pictures: Read["pictures"] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= totalPages && pictures.length < MAX_PICTURES; page++) {
    const images = await extractImages(pdf, page).catch(() => []);
    for (const img of images) {
      if (pictures.length >= MAX_PICTURES) break;
      if (!isFigurePicture(img.width, img.height, img.channels, img.data)) continue;
      const hash = createHash("sha256").update(img.data).digest("hex");
      if (seen.has(hash)) continue;
      seen.add(hash);
      pictures.push({ page, width: img.width, height: img.height, png: pngOf(img.width, img.height, img.channels, img.data) });
    }
  }
  return { pages: text, total: totalPages, title, links, pictures };
}

/** Sends a few at a time, in order; a failure stops the rest. */
async function inTurns<T, R>(items: readonly T[], each: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += UPLOADS_AT_ONCE) out.push(...(await Promise.all(items.slice(i, i + UPLOADS_AT_ONCE).map(each))));
  return out;
}

/** Files already sent are put back in the bin when keeping the rest fails, so nothing is left behind unnamed. */
async function binQuietly(vault: Vault, ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    await vault.removeResearchFile(id).catch((e: unknown) => console.error(`[research] file not binned: ${e instanceof SyncError ? (e.logDetail ?? "failed") : "failed"}`));
  }
}

/**
 * Keeps a research PDF on a thesis: the file as it is, its charts as PNGs
 * beside it, its text page by page and its links, under the thesis's key.
 * Past the limit the oldest document goes to the bin with its files.
 */
export async function keepResearchInto(vault: Vault, subject: ResearchSubject, upload: Upload, now: Date): Promise<ResearchDoc> {
  if (upload.bytes.length > MAX_RESEARCH_BYTES) throw new SyncError("Not kept: the PDF is over 4 MB. Print it to PDF again at a smaller size, or save the pages that matter.", "research size");
  if (!isPdf(upload.bytes)) throw new SyncError("Not kept: research is added as a PDF. Print or save the document as PDF first.", "research not pdf");
  const read = await readPdf(upload.bytes);
  const { text, cut } = pagedText(read.pages);
  const id = randomBytes(5).toString("hex");
  const sent: string[] = [];
  try {
    const file = await vault.saveResearchFile(researchFileName(id), "application/pdf", upload.bytes);
    sent.push(file);
    const pictures: ResearchPicture[] = await inTurns(read.pictures, async (p) => {
      const n = read.pictures.indexOf(p) + 1;
      const fileId = await vault.saveResearchFile(researchFileName(id, n), "image/png", p.png);
      sent.push(fileId);
      return { n, page: p.page, width: p.width, height: p.height, file: fileId };
    });
    const doc: ResearchDoc = {
      id,
      title: researchTitle(read.title, upload.name),
      name: upload.name.slice(0, 160),
      bytes: upload.bytes.length,
      pages: read.total,
      file,
      format: "pdf",
      addedAt: now.toISOString(),
      text,
      cut,
      links: read.links,
      pictures,
      layout: null,
      laidOut: null,
      problem: textLooksReadable(text) ? null : "Its text cannot be read (a scan or a picture of pages), so it stays as the original.",
    };
    const kept = withResearch(await readFile(vault), researchKey(subject), doc, now.toISOString());
    await vault.writeJson("thesis_research", kept.file);
    await binQuietly(vault, kept.dropped.flatMap(filesOf));
    return doc;
  } catch (e) {
    await binQuietly(vault, sent);
    throw e;
  }
}

/**
 * Keeps a report the person's own Claude wrote on a thesis through the
 * connector's add_research (Hamza, 4 Dec 2026: "If it cannot take research,
 * make it so that it can"): the Markdown as written is the original, its text
 * is what a layout is checked against, and its links are the ones a source may
 * name. Past the limit the oldest document goes to the bin, as for a PDF.
 */
export async function keepWrittenResearchInto(vault: Vault, subject: ResearchSubject, written: { title: string; text: string }, now: Date): Promise<ResearchDoc> {
  const text = written.text.trim();
  if (text.length > MAX_RESEARCH_TEXT) throw new SyncError(`Not kept: the report is over ${MAX_RESEARCH_TEXT.toLocaleString("en-US")} characters. Keep the sections that bear on the thesis.`, "research text size");
  if (!textLooksReadable(text)) throw new SyncError("Not kept: the report has too little text to read.", "research text unreadable");
  const bytes = new TextEncoder().encode(text);
  const id = randomBytes(5).toString("hex");
  const file = await vault.saveResearchFile(researchFileName(id, "md"), "text/markdown", bytes);
  try {
    const title = written.title.replace(/\s+/g, " ").trim().slice(0, 240) || "Research";
    const doc: ResearchDoc = {
      id,
      title,
      name: writtenName(title),
      bytes: bytes.length,
      pages: 0,
      file,
      format: "markdown",
      addedAt: now.toISOString(),
      text,
      cut: false,
      links: linksIn(text),
      pictures: [],
      layout: null,
      laidOut: null,
      problem: null,
    };
    const kept = withResearch(await readFile(vault), researchKey(subject), doc, now.toISOString());
    await vault.writeJson("thesis_research", kept.file);
    await binQuietly(vault, kept.dropped.flatMap(filesOf));
    return doc;
  } catch (e) {
    await binQuietly(vault, [file]);
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Laying it out

/** The checked layout written on the document, with who laid it out and what the check left out. */
async function keepLayout(vault: Vault, key: string, id: string, layout: ResearchLayout, by: "claude" | "app", now: Date): Promise<{ doc: ResearchDoc; dropped: string[] }> {
  const file = await readFile(vault);
  const doc = findResearch(file, key, id);
  if (!doc) throw new SyncError("That research is no longer on the thesis; the page may be out of date.", "research missing");
  const checked = checkLayout(layout, doc);
  if (!checked.layout) {
    const problem = "Laid out, but nothing in it held against the document's text, so the original stands.";
    await vault.writeJson("thesis_research", withDoc(file, key, { ...doc, problem }, now.toISOString()));
    throw new SyncError(problem, "research layout empty");
  }
  const next: ResearchDoc = { ...doc, layout: checked.layout, laidOut: { at: now.toISOString(), by, dropped: checked.dropped }, problem: null };
  await vault.writeJson("thesis_research", withDoc(file, key, next, now.toISOString()));
  return { doc: next, dropped: checked.dropped };
}

/** Lays a kept document out on the app's key (the AI on demand where it runs here), checked before it is kept. */
export async function layOutResearchInto(vault: Vault, provider: ModelProvider, key: string, id: string, now: Date): Promise<ResearchDoc> {
  const subject = subjectOfKey(key);
  const doc = findResearch(await readFile(vault), key, id);
  if (!subject || !doc) throw new SyncError("That research is no longer on the thesis; the page may be out of date.", "research missing");
  if (!textLooksReadable(doc.text)) throw new SyncError("Its text cannot be read, so it stays as the original.", "research unreadable");
  const body = layoutRequestBody(doc, modelFor(provider, LAYOUT_MODEL));
  const parsed = await callChecked(provider, body as ModelRequest, { agent: "reader", step: "research_layout", subject: subject.kind === "stock" ? subject.symbol : subject.id }, parseLayoutResponse, (p) => p.ok);
  if (!parsed.ok) {
    console.error(`[research] layout: ${parsed.reason}`);
    throw new SyncError(parsed.called ? "Laid out, but what came back did not hold together. Try again." : "The model answered in words instead of laying the document out. Try again.", "research layout parse");
  }
  return (await keepLayout(vault, key, id, parsed.layout, "app", now)).doc;
}

/** A layout the person's own Claude wrote through the connector (write_research), checked like the app's own. */
export async function writeResearchLayoutInto(vault: Vault, key: string, id: string, layout: ResearchLayout, now: Date): Promise<{ doc: ResearchDoc; dropped: string[] }> {
  if (!subjectOfKey(key)) throw new SyncError("That is not a thesis's key; take it from get_research_to_lay_out.", "research key");
  return keepLayout(vault, key, id, layout, "claude", now);
}

/** Takes a document off the thesis and sends its PDF and charts to the vault's bin. */
export async function removeResearchFrom(vault: Vault, key: string, id: string, now: Date): Promise<void> {
  const file = await readFile(vault);
  const doc = findResearch(file, key, id);
  if (!doc) return;
  await vault.writeJson("thesis_research", withoutResearch(file, key, id, now.toISOString()));
  await binQuietly(vault, filesOf(doc));
}

/** One of a document's files, for the page to draw or open: the original (the PDF, or the Markdown a written report was kept as), or a picture by its number. */
export async function researchFileFor(vault: Vault, key: string, id: string, which: "pdf" | number): Promise<{ mime: string; bytes: Uint8Array; name: string }> {
  const doc = findResearch(await readFile(vault), key, id);
  const fileId = !doc ? null : which === "pdf" ? doc.file : (doc.pictures.find((p) => p.n === which)?.file ?? null);
  if (!doc || !fileId) throw new SyncError("That file is not part of this research.", "research file not kept");
  const got = await vault.readResearchFile(fileId);
  if (which !== "pdf") return { mime: "image/png", bytes: got.bytes, name: `${doc.id}-${which}.png` };
  return { mime: doc.format === "markdown" ? "text/markdown; charset=utf-8" : "application/pdf", bytes: got.bytes, name: doc.name };
}

/** What the connector's get_research_to_lay_out hands the person's Claude: each document not laid out yet, or one named, with its brief. */
export async function researchToLayOut(vault: Vault, only: { key: string; id: string } | null): Promise<{ key: string; doc: ResearchDoc }[]> {
  const file = await readFile(vault);
  const all = Object.entries(file.byKey).flatMap(([key, docs]) => docs.map((doc) => ({ key, doc })));
  if (only) return all.filter((x) => x.key === only.key && x.doc.id === only.id);
  return all.filter((x) => !x.doc.layout && textLooksReadable(x.doc.text));
}
