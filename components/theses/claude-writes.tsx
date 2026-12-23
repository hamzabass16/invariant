"use client";

import * as React from "react";

import { ActionForm } from "@/components/app/action-form";
import { StatusPill } from "@/components/ui/status";
import { cn } from "@/lib/utils";
import { wordDiff } from "@/lib/thesis-review";
import { decidedWords, type DecidedWrite, type PartView, type PendingWrite } from "@/lib/thesis-writes";
import { longDate } from "@/lib/time";

import { approveClaudeWriteAction, denyClaudeWriteAction } from "@/app/(app)/theses/actions";

/**
 * What the person's own Claude proposed to a thesis through write_thesis
 * (Hamza, 9 Nov 2026: "a pending proposal with Approve, Deny and Amend"):
 * each part ticked to keep, the words before and after highlighted, every
 * part with words, lines, levels or an evidence entry open to amend, each
 * pillar, trigger and chart ticked one by one; Keep applies the ticked parts,
 * Delete the proposal drops it. An updated proposal says what it replaced and
 * carries over what the earlier one proposed (Hamza, 4 Dec 2026: "delete or
 * edit or amend that thesis proposal for the updated one"). Nothing moves
 * until they choose.
 */
export function ClaudeWrites({ writes, decided = [], title = true }: { writes: { write: PendingWrite; parts: PartView[]; href: string | null }[]; decided?: DecidedWrite[]; title?: boolean }) {
  if (!writes.length && !decided.length) return null;
  return (
    <section id="claude-writes" className="mb-8 scroll-mt-20" aria-label="Proposed by your Claude">
      {title ? <h2 className="section-header mb-3">Proposed by your Claude</h2> : null}
      {writes.length ? (
        <div className="flex flex-col gap-4">
          {writes.map((w) => (
            <WriteCard key={w.write.id} pending={w.write} parts={w.parts} href={w.href} />
          ))}
        </div>
      ) : null}
      {decided.length ? <DecidedList decided={decided} /> : null}
    </section>
  );
}

/**
 * What became of the proposals lately (Hamza, 23 Dec 2026): approved,
 * partly or denied, here or by telling his Claude, so either side knows.
 */
function DecidedList({ decided }: { decided: DecidedWrite[] }) {
  return (
    <div className="mt-4">
      <h3 className="mb-2 text-footnote font-semibold uppercase tracking-wide text-text-tertiary">Decided lately</h3>
      <ul className="flex flex-col gap-1.5">
        {decided.map((d) => (
          <li key={d.id} className="flex flex-wrap items-baseline gap-x-2 text-footnote">
            <StatusPill tone={d.outcome === "denied" ? "neutral" : d.outcome === "approved" ? "ok" : "info"}>{d.outcome === "denied" ? "Denied" : d.outcome === "approved" ? "Approved" : "Partly"}</StatusPill>
            <span className="font-semibold">{d.name}</span>
            <span className="text-text-secondary">
              {decidedWords(d)} on {longDate(d.decidedAt.slice(0, 10))}
              {d.said ? `, from "${d.said}"` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WriteCard({ pending: p, parts, href }: { pending: PendingWrite; parts: PartView[]; href: string | null }) {
  return (
    <div className="card px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">
            {href ? (
              <a href={href} className="hover:underline">
                {p.name}
              </a>
            ) : (
              p.name
            )}
          </p>
          <p className="text-footnote text-text-tertiary">
            {p.replaces ? "Updated" : "Sent"} by your Claude on {longDate(p.at.slice(0, 10))}
            {p.isNew ? " · a new thesis" : ""}
          </p>
          {p.replaces ? (
            <p className="mt-1 text-footnote text-text-secondary">
              Replaces the proposal of {longDate(p.replaces.at.slice(0, 10))} (updated {p.replaces.count} {p.replaces.count === 1 ? "time" : "times"}). What the earlier one proposed and this one does not restate is carried over below.
            </p>
          ) : null}
        </div>
        <StatusPill tone="info">{p.replaces ? "Updated, waiting for you" : "Waiting for you"}</StatusPill>
      </div>
      <ActionForm action={approveClaudeWriteAction} label="Keep what is ticked" pendingLabel="Keeping" doneLabel="Kept" className="mt-3" note="The ticked parts are written on the thesis, as amended, marked as added by Claude.">
        <input type="hidden" name="id" value={p.id} />
        <p className="mb-2 text-footnote text-text-secondary">Untick what you do not want, and press Amend to change a part&apos;s words or levels; nothing moves until you keep it.</p>
        <ol className="mb-4 flex flex-col gap-3">
          {parts.map((v) => (
            <PartCard key={v.part} view={v} />
          ))}
        </ol>
      </ActionForm>
      <div className="mt-3">
        <ActionForm action={denyClaudeWriteAction} label="Delete the proposal" pendingLabel="Deleting" doneLabel="Deleted" variant="ghost" size="sm" note="The thesis stays as it is.">
          <input type="hidden" name="id" value={p.id} />
        </ActionForm>
      </div>
    </div>
  );
}

function PartCard({ view: v }: { view: PartView }) {
  const [kept, setKept] = React.useState(true);
  const [amend, setAmend] = React.useState(false);
  const amendable = !!v.edit;
  return (
    <li className={cn("rounded-[12px] border border-hairline bg-surface-2 px-3 py-3 transition-opacity", !kept && "opacity-60")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-subhead font-semibold">
          <input type="checkbox" name="keep" value={v.part} checked={kept} onChange={(e) => setKept(e.target.checked)} className="size-4 accent-[var(--accent)]" />
          {v.words}
        </label>
        {amendable && kept ? (
          <button type="button" onClick={() => setAmend((a) => !a)} className="rounded-control px-2.5 py-1 text-footnote text-accent-text hover:bg-accent/10">
            {amend ? "Use Claude's words" : "Amend"}
          </button>
        ) : null}
      </div>
      {v.items && kept ? (
        <Items part={v.part} items={v.items} />
      ) : v.line !== null ? (
        <p className="mt-2 text-body leading-relaxed">{v.line}</p>
      ) : (
        <div className="mt-2 whitespace-pre-line text-body leading-relaxed">
          <Highlighted before={v.before ?? ""} after={v.after ?? ""} />
        </div>
      )}
      {amend && kept ? <Amend view={v} /> : null}
    </li>
  );
}

/** Each pillar, trigger or chart ticked on its own; the hidden field says the list was drawn, so leaving every item out keeps none. */
function Items({ part, items }: { part: string; items: string[] }) {
  return (
    <>
      <input type="hidden" name={`items_${part}`} value="1" />
      <ul className="mt-2 flex flex-col gap-1.5">
        {items.map((item, i) => (
          <li key={i}>
            <label className="flex cursor-pointer items-start gap-2 text-body leading-relaxed">
              <input type="checkbox" name={`item_${part}`} value={i} defaultChecked className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
              <span>{item}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}

const inputClass = "mt-1 block w-full rounded-control border border-hairline-strong bg-surface px-3 py-2 text-body text-text";

/** The part's words, lines, tickers, levels or evidence entry, as the person would have them. */
function Amend({ view: v }: { view: PartView }) {
  const e = v.edit;
  if (!e) return null;
  if (e.kind === "evidence")
    return (
      <div className="mt-2">
        <label className="block text-footnote text-text-secondary">
          What it is
          <input name="amend_evidence_source" defaultValue={e.source} maxLength={200} required className={inputClass} />
        </label>
        <label className="mt-2 block text-footnote text-text-secondary">
          What it says
          <textarea name="amend_evidence_summary" defaultValue={e.summary} rows={4} maxLength={1500} required className={inputClass} />
        </label>
        <label className="mt-2 block text-footnote text-text-secondary">
          What it changed
          <textarea name="amend_evidence_changes" defaultValue={e.changes} rows={2} maxLength={800} className={inputClass} />
        </label>
      </div>
    );
  if (e.kind === "levels")
    return (
      <div className="mt-2 grid grid-cols-2 gap-3">
        <label className="block text-footnote text-text-secondary">
          Alert at or below
          <input type="number" name="amend_levels_below" defaultValue={e.below ?? ""} min={0} step="any" className={inputClass} />
        </label>
        <label className="block text-footnote text-text-secondary">
          Alert at or above
          <input type="number" name="amend_levels_above" defaultValue={e.above ?? ""} min={0} step="any" className={inputClass} />
        </label>
      </div>
    );
  const name = `amend_${v.part}`;
  const words = v.after ?? "";
  const hint = e.kind === "lines" ? "Your words, one item a line" : e.kind === "list" ? "Your tickers, separated by commas" : "Your words";
  return (
    <label className="mt-2 block text-footnote text-text-secondary">
      {hint}
      {e.kind === "list" || v.part === "title" ? (
        <input name={name} defaultValue={words} maxLength={v.part === "title" ? 120 : 400} className={inputClass} />
      ) : (
        <textarea name={name} defaultValue={words} rows={v.part === "text" ? 6 : e.kind === "lines" ? 8 : 3} maxLength={6000} className={inputClass} />
      )}
    </label>
  );
}

/** The words before and after, the removed ones struck through, the added ones marked. */
function Highlighted({ before, after }: { before: string; after: string }) {
  if (!before) return <ins className="rounded-[4px] bg-ok/15 px-0.5 text-text no-underline">{after}</ins>;
  if (!after) return <del className="rounded-[4px] bg-danger/15 px-0.5 text-text-secondary">{before}</del>;
  return (
    <>
      {wordDiff(before, after).map((t, i) =>
        t.op === "eq" ? (
          <React.Fragment key={i}>{t.text}</React.Fragment>
        ) : t.op === "del" ? (
          <del key={i} className="rounded-[4px] bg-danger/15 px-0.5 text-text-secondary">
            {t.text}
          </del>
        ) : (
          <ins key={i} className="rounded-[4px] bg-ok/15 px-0.5 text-text no-underline">
            {t.text}
          </ins>
        ),
      )}
    </>
  );
}
