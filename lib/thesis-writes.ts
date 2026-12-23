/**
 * What the person's own Claude proposes to a thesis through write_thesis,
 * waiting for them (Hamza, 9 Nov 2026: the beta's write-back tools; "write_thesis
 * would land as a pending proposal with Approve, Deny and Amend"). The write
 * is checked against the thesis as kept when it arrives, then kept whole in
 * the vault's `thesis_writes` file, one per thesis, a newer write replacing an
 * older one but carrying over what the older held that the newer does not
 * restate (Hamza, 4 Dec 2026: "delete or edit or amend that thesis proposal
 * for the updated one"). The person keeps the parts they tick, may amend
 * every part that has words or levels and leave out single pillars,
 * triggers and charts, or delete the proposal, and only then is it applied
 * through the same path write_thesis
 * always took (`writeThesisInto`). An evidence entry alone (what a document or
 * a results call said, marked as added by Claude) changes none of their words
 * and is added at once. Pure.
 */
import { z } from "zod";

import { marketThesisFor, marketThesisId, thesisFor, thesisWriteSchema, type ThesesFile, type ThesisWrite } from "@/lib/theses";

/** The parts of a write the person keeps or leaves, in the order the card lists them. */
export const WRITE_PARTS = ["title", "text", "pathway", "pillars", "watch", "basket", "figures", "triggers", "levels", "valuation", "evidence"] as const;
export type WritePart = (typeof WRITE_PARTS)[number];
export const PART_WORDS: Record<WritePart, string> = {
  title: "Title",
  text: "The thesis",
  pathway: "Pathway",
  pillars: "Pillars",
  watch: "What to watch",
  basket: "Basket",
  figures: "Charts and pictures",
  triggers: "Kill signals and triggers",
  levels: "Price levels",
  valuation: "Valuation",
  evidence: "Evidence entry",
};

/** The parts a write carries. */
export function partsOf(w: ThesisWrite): WritePart[] {
  const has: Record<WritePart, boolean> = {
    title: w.kind === "market" && w.title !== undefined,
    text: w.text !== undefined,
    pathway: w.kind === "stock" && w.pathway !== undefined,
    pillars: w.pillars !== undefined,
    watch: w.watch !== undefined,
    basket: w.kind === "market" && w.basket !== undefined,
    figures: !!(w.figures?.length || w.removeFigures?.length),
    triggers: w.kind === "stock" && w.triggers !== undefined,
    levels: w.kind === "stock" && w.levels !== undefined,
    valuation: w.kind === "stock" && w.valuation !== undefined,
    evidence: w.evidence !== undefined,
  };
  return WRITE_PARTS.filter((p) => has[p]);
}

/** A write that only adds an evidence entry: applied at once, since it replaces none of the person's words. */
export const evidenceOnly = (w: ThesisWrite) => partsOf(w).join() === "evidence";

/** The thesis a write names: a stock by symbol, a market thesis by the id it has or will have. */
export type WriteSubject = { kind: "stock"; symbol: string } | { kind: "market"; id: string; title: string };

export function subjectOfWrite(file: ThesesFile | null, w: ThesisWrite): WriteSubject {
  if (w.kind === "stock") return { kind: "stock", symbol: w.symbol.toUpperCase() };
  const prev = marketThesisFor(file, w.thesis);
  const title = (w.title ?? prev?.title ?? w.thesis).trim();
  return { kind: "market", id: prev?.id ?? marketThesisId(title), title };
}

export const writeKeyOf = (s: WriteSubject) => (s.kind === "stock" ? `stock:${s.symbol}` : `market:${s.id}`);

export const pendingWriteSchema = z.object({
  id: z.string().max(40),
  key: z.string().max(60),
  /** The symbol, or the market thesis's title, as the card names it. */
  name: z.string().max(120),
  /** Whether the thesis was on file when it came; a new market thesis has no page until it is kept. */
  isNew: z.boolean(),
  at: z.string(),
  parts: z.array(z.enum(WRITE_PARTS)).max(WRITE_PARTS.length),
  write: thesisWriteSchema,
  /** When the proposal it updated was sent, and how many times the thesis's proposal has been updated; null for a first proposal. */
  replaces: z.object({ at: z.string(), count: z.number().int().min(1) }).nullable().default(null),
});
export type PendingWrite = z.infer<typeof pendingWriteSchema>;

/**
 * Where a proposal was decided (Hamza, 23 Dec 2026: "the user says approve or
 * deny, and then it's done already on invariant ... there should be a way for
 * you to know that"): on the Theses screen, or by the person telling their own
 * Claude, which records it through the connector's decide_thesis_proposal.
 */
export const DECIDED_WHERE = ["app", "claude"] as const;
export type DecidedWhere = (typeof DECIDED_WHERE)[number];

/** A proposal once decided: what it was, what was kept, where and when; never the words again, which the thesis or the bin now hold. */
export const decidedWriteSchema = z.object({
  id: z.string().max(40),
  key: z.string().max(60),
  name: z.string().max(120),
  /** When it was proposed, and when it was decided. */
  at: z.string(),
  decidedAt: z.string(),
  outcome: z.enum(["approved", "partly", "denied"]),
  kept: z.array(z.enum(WRITE_PARTS)).max(WRITE_PARTS.length),
  left: z.array(z.enum(WRITE_PARTS)).max(WRITE_PARTS.length),
  /** Whether any kept part was amended before it was kept (the screen's Amend). */
  amended: z.boolean().default(false),
  where: z.enum(DECIDED_WHERE),
  /** The person's own words, as their Claude quoted them, when it was decided through Claude. */
  said: z.string().max(200).nullable().default(null),
});
export type DecidedWrite = z.infer<typeof decidedWriteSchema>;

export const MAX_PENDING_WRITES = 40;
export const MAX_DECIDED_WRITES = 40;
export const thesisWritesFileSchema = z.object({
  version: z.literal(1),
  pending: z.array(pendingWriteSchema).max(MAX_PENDING_WRITES),
  /** The proposals decided lately, newest first; a file kept before 23 Dec 2026 has none. */
  decided: z.array(decidedWriteSchema).max(MAX_DECIDED_WRITES).default([]),
  updated: z.string(),
});
export type ThesisWritesFile = z.infer<typeof thesisWritesFileSchema>;
export const EMPTY_THESIS_WRITES: ThesisWritesFile = { version: 1, pending: [], decided: [], updated: "" };

/** The fields of a write that make up each part. */
const PART_FIELDS: Record<WritePart, readonly string[]> = {
  title: ["title"],
  text: ["text"],
  pathway: ["pathway"],
  pillars: ["pillars"],
  watch: ["watch"],
  basket: ["basket"],
  figures: ["figures", "removeFigures"],
  triggers: ["triggers"],
  levels: ["levels"],
  valuation: ["valuation"],
  evidence: ["evidence"],
};

/** A newer write laid on the one still pending for the same thesis: each part the newer carries replaces the older's, and the older's other parts stay. */
export function mergedWrite(older: ThesisWrite, newer: ThesisWrite): ThesisWrite {
  if (older.kind !== newer.kind) return newer;
  const has = new Set(partsOf(newer));
  const carried: Record<string, unknown> = {};
  for (const part of partsOf(older)) {
    if (has.has(part)) continue;
    for (const f of PART_FIELDS[part]) {
      const v = (older as Record<string, unknown>)[f];
      if (v !== undefined) carried[f] = v;
    }
  }
  return thesisWriteSchema.parse({ ...carried, ...newer });
}

/** The file with a write kept pending: one per thesis, the newer replacing the older; the oldest fall off past the limit. */
export function withPendingWrite(file: ThesisWritesFile | null, theses: ThesesFile | null, w: ThesisWrite, now: Date): { file: ThesisWritesFile; entry: PendingWrite } {
  const s = subjectOfWrite(theses, w);
  const key = writeKeyOf(s);
  const at = now.toISOString();
  const isNew = s.kind === "stock" ? !thesisFor(theses, s.symbol) : !marketThesisFor(theses, s.id);
  const older = (file?.pending ?? []).find((p) => p.key === key) ?? null;
  const write = older ? mergedWrite(older.write, w) : w;
  const replaces = older ? { at: older.at, count: (older.replaces?.count ?? 0) + 1 } : null;
  const entry = pendingWriteSchema.parse({ id: `w${at.replace(/\D/g, "").slice(2, 16)}`, key, name: s.kind === "stock" ? s.symbol : s.title.slice(0, 120), isNew, at, parts: partsOf(write), write, replaces });
  const pending = [entry, ...(file?.pending ?? []).filter((p) => p.key !== key)].slice(0, MAX_PENDING_WRITES);
  return { file: thesisWritesFileSchema.parse({ version: 1, pending, decided: file?.decided ?? [], updated: at }), entry };
}

/** The thesis page a pending write belongs on, from its key. */
export const claudeWriteHref = (p: PendingWrite) => (p.key.startsWith("stock:") ? `/theses/${encodeURIComponent(p.key.slice(6))}` : `/theses/market/${encodeURIComponent(p.key.slice(7))}`);

export function pendingWriteFor(file: ThesisWritesFile | null, s: WriteSubject): PendingWrite | null {
  return file?.pending.find((p) => p.key === writeKeyOf(s)) ?? null;
}

export function withoutPendingWrite(file: ThesisWritesFile | null, id: string, now: string): ThesisWritesFile {
  return thesisWritesFileSchema.parse({ version: 1, pending: (file?.pending ?? []).filter((p) => p.id !== id), decided: file?.decided ?? [], updated: now });
}

/** How a decision reads: every part kept is approved, some is partly, none is denied. */
export function outcomeOf(parts: readonly WritePart[], kept: readonly WritePart[]): DecidedWrite["outcome"] {
  if (!kept.length) return "denied";
  return parts.every((p) => kept.includes(p)) ? "approved" : "partly";
}

/**
 * The file once a pending write is decided: taken off the pending list and
 * kept on the decided one, newest first, the oldest falling off past the limit.
 * `kept` is the parts applied, none for a denial.
 */
export function withDecidedWrite(file: ThesisWritesFile | null, p: PendingWrite, d: { kept: readonly WritePart[]; amended: boolean; where: DecidedWhere; said: string | null }, now: string): { file: ThesisWritesFile; decided: DecidedWrite } {
  const kept = p.parts.filter((x) => d.kept.includes(x));
  const decided = decidedWriteSchema.parse({
    id: p.id,
    key: p.key,
    name: p.name,
    at: p.at,
    decidedAt: now,
    outcome: outcomeOf(p.parts, kept),
    kept,
    left: p.parts.filter((x) => !kept.includes(x)),
    amended: kept.length > 0 && d.amended,
    where: d.where,
    said: d.where === "claude" && d.said ? d.said.trim().slice(0, 200) || null : null,
  });
  const rest = withoutPendingWrite(file, p.id, now);
  return { file: thesisWritesFileSchema.parse({ ...rest, decided: [decided, ...rest.decided.filter((x) => x.id !== p.id)].slice(0, MAX_DECIDED_WRITES) }), decided };
}

/** A decision in words: what became of the proposal, where, and when. */
export function decidedWords(d: DecidedWrite): string {
  const parts = (xs: readonly WritePart[]) => xs.map((x) => PART_WORDS[x].toLowerCase()).join(", ");
  const what = d.outcome === "denied" ? "Denied" : d.outcome === "approved" ? `Approved${d.amended ? " with amendments" : ""} (${parts(d.kept)})` : `Partly approved${d.amended ? " with amendments" : ""}: kept ${parts(d.kept)}, left ${parts(d.left)}`;
  return `${what}, ${d.where === "claude" ? "through Claude" : "on the Theses screen"}`;
}

/** The decisions of the last `days` days, newest first. */
export function decidedSince(file: ThesisWritesFile | null, now: Date, days: number): DecidedWrite[] {
  const from = now.getTime() - days * 86_400_000;
  return (file?.decided ?? []).filter((d) => Date.parse(d.decidedAt) >= from);
}

/** Days the Theses screen lists what was decided. */
export const DECIDED_SHOWN_DAYS = 14;

/**
 * What the person changed on a proposal before keeping it: the words of any
 * part with words (the thesis, the pathway, the title, the watch items, the
 * basket, the evidence entry), the levels, and the pillars, triggers and
 * charts they left in, by their place in the proposal.
 */
export type WriteAmendments = {
  text?: string;
  pathway?: string | null;
  title?: string;
  watch?: string[];
  basket?: string[];
  evidence?: { source: string; summary: string; changes: string | null };
  levels?: { below: number | null; above: number | null };
  pillars?: number[];
  triggers?: number[];
  figures?: number[];
};

/** The items left in, by their place; leaving every item of a list out keeps none of the part, so a list Claude gave never becomes one that clears the thesis's own. */
function keptAt<T>(xs: readonly T[] | undefined, at: readonly number[] | undefined): T[] | undefined {
  if (xs === undefined || at === undefined) return xs ? [...xs] : undefined;
  const kept = xs.filter((_, i) => at.includes(i));
  return kept.length || !xs.length ? kept : undefined;
}

/**
 * The write the person approved: the parts ticked, each as amended; null when
 * nothing is kept. The subject (symbol, thesis) stays as Claude named it.
 */
export function chosenWrite(p: PendingWrite, keep: ReadonlySet<WritePart>, amended: WriteAmendments = {}): ThesisWrite | null {
  const w = p.write;
  const on = (part: WritePart) => p.parts.includes(part) && keep.has(part);
  const base = {
    evidence: on("evidence") && w.evidence ? (amended.evidence ? { ...w.evidence, ...amended.evidence } : w.evidence) : undefined,
    text: on("text") ? (amended.text ?? w.text) : undefined,
    pillars: on("pillars") ? keptAt(w.pillars, amended.pillars) : undefined,
    watch: on("watch") ? (amended.watch ?? w.watch) : undefined,
    figures: on("figures") ? keptAt(w.figures, amended.figures) : undefined,
    removeFigures: on("figures") ? w.removeFigures : undefined,
  };
  const levels = (lv: { below: number | null; above: number | null }) => (lv.below === null && lv.above === null ? null : lv);
  const next: ThesisWrite =
    w.kind === "stock"
      ? {
          kind: "stock",
          symbol: w.symbol,
          ...base,
          pathway: on("pathway") ? (amended.pathway !== undefined ? amended.pathway : w.pathway) : undefined,
          triggers: on("triggers") ? keptAt(w.triggers, amended.triggers) : undefined,
          levels: on("levels") ? (amended.levels ? levels(amended.levels) : w.levels) : undefined,
          valuation: on("valuation") ? w.valuation : undefined,
        }
      : { kind: "market", thesis: w.thesis, ...base, title: on("title") ? amended.title || w.title : undefined, basket: on("basket") ? (amended.basket ?? w.basket) : undefined };
  const clean = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)) as ThesisWrite;
  return partsOf(clean).length ? thesisWriteSchema.parse(clean) : null;
}

/** One part of a pending write as the card draws it: the words before and after where it has words, else what it does in a line. */
export type PartView = {
  part: WritePart;
  words: string;
  before: string | null;
  after: string | null;
  line: string | null;
  /** Pillars, triggers and charts one line each, so each can be left out. */
  items?: string[];
  /** How the part is amended: its words, its lines, a list of tickers, the evidence entry's three fields or the two levels; none for a part kept or left whole. */
  edit?: { kind: "words" | "lines" | "list" } | { kind: "evidence"; source: string; summary: string; changes: string } | { kind: "levels"; below: number | null; above: number | null };
};

const lines = (xs: readonly string[]) => xs.join("\n");
const pillarLine = (p: { name: string; text: string; test: { field: string; is: "gte" | "lte"; value: number } | null }) => `${p.name}${p.text ? `: ${p.text}` : ""}${p.test ? ` (${p.test.field} ${p.test.is === "gte" ? "at or above" : "at or below"} ${p.test.value})` : ""}`;

export function partViews(theses: ThesesFile | null, p: PendingWrite): PartView[] {
  const w = p.write;
  const s = subjectOfWrite(theses, w);
  const stock = s.kind === "stock" ? thesisFor(theses, s.symbol) : null;
  const market = s.kind === "market" ? marketThesisFor(theses, s.id) : null;
  const kept = stock ?? market;
  const words = (part: WritePart, before: string | null, after: string | null): PartView => ({ part, words: PART_WORDS[part], before, after, line: null });
  const line = (part: WritePart, l: string): PartView => ({ part, words: PART_WORDS[part], before: null, after: null, line: l });
  return p.parts.map((part) => {
    switch (part) {
      case "title":
        return { ...words(part, market?.title ?? "", w.kind === "market" ? (w.title ?? "") : ""), edit: { kind: "words" } };
      case "text":
        return { ...words(part, kept?.text ?? "", w.text ?? ""), edit: { kind: "words" } };
      case "pathway":
        return { ...words(part, stock?.pathway ?? "", w.kind === "stock" ? (w.pathway ?? "") : ""), edit: { kind: "words" } };
      case "pillars": {
        const after = (w.pillars ?? []).map((x) => pillarLine({ name: x.name, text: x.text ?? "", test: x.test ?? null }));
        return { ...words(part, lines((kept?.pillars ?? []).map(pillarLine)), lines(after)), items: after.length ? after : undefined };
      }
      case "watch":
        return { ...words(part, lines(kept?.watch ?? []), lines(w.watch ?? [])), edit: { kind: "lines" } };
      case "basket":
        return { ...words(part, (market?.basket ?? []).join(", "), w.kind === "market" ? (w.basket ?? []).map((x) => x.toUpperCase()).join(", ") : ""), edit: { kind: "list" } };
      case "figures": {
        const items = (w.figures ?? []).map((f) => `Adds "${f.title}" (${f.image ? "a picture" : "a chart"}, from ${f.source})`);
        return { ...line(part, [...items, ...(w.removeFigures ?? []).map((t) => `Takes off "${t}"`)].join("; ")), items: items.length ? items : undefined };
      }
      case "triggers": {
        const items = w.kind === "stock" && w.triggers ? w.triggers.map((t) => `${t.kind === "kill" ? "Kill signal" : "Trigger"}: ${t.field} ${t.is === "gte" ? "at or above" : "at or below"} ${t.value}${t.note ? ` (${t.note})` : ""}`) : [];
        return { ...line(part, items.length ? items.join("; ") : "Clears them"), items: items.length ? items : undefined };
      }
      case "levels": {
        const lv = w.kind === "stock" ? (w.levels ?? null) : null;
        return { ...line(part, lv ? [lv.below !== null ? `At or below ${lv.below}` : null, lv.above !== null ? `At or above ${lv.above}` : null].filter(Boolean).join("; ") || "Clears them" : "Clears them"), edit: { kind: "levels", below: lv?.below ?? null, above: lv?.above ?? null } };
      }
      case "valuation": {
        const v = w.kind === "stock" ? w.valuation : undefined;
        return line(part, v ? [v.method ? `Method ${v.method}` : null, v.cases ? `bear ${v.cases.bear}, base ${v.cases.base}, bull ${v.cases.bull} per share` : null, v.note ?? null].filter(Boolean).join("; ") || "The calculator's inputs" : "");
      }
      case "evidence":
        return { ...line(part, w.evidence ? `${w.evidence.source}: ${w.evidence.summary}${w.evidence.changes ? ` Changes: ${w.evidence.changes}` : ""}` : ""), edit: w.evidence ? { kind: "evidence", source: w.evidence.source, summary: w.evidence.summary, changes: w.evidence.changes ?? "" } : undefined };
    }
  });
}
