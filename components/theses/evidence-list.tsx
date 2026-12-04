import { ActionForm } from "@/components/app/action-form";
import { ListRow, ListSection } from "@/components/ui/list";
import { StatusPill } from "@/components/ui/status";
import { type Evidence } from "@/lib/theses";
import { longDate } from "@/lib/time";

import { editEvidenceAction, removeEvidenceAction } from "@/app/(app)/theses/actions";

const KIND_LABEL = { document: "Document", data: "Data", note: "Note" } as const;

type Subject = { kind: "stock" | "market"; id: string };

const inputClass = "mt-1 block w-full rounded-control border border-hairline-strong bg-surface px-3 py-2 text-body text-text";

/** The entry's three fields to correct, and a way to take it off (Hamza, 4 Dec 2026: "Make it so evidence notes can be edited"). */
function EditEntry({ entry: e, subject }: { entry: Evidence; subject: Subject }) {
  const hidden = (
    <>
      <input type="hidden" name="kind" value={subject.kind} />
      <input type="hidden" name="subject" value={subject.id} />
      <input type="hidden" name="evidence" value={e.id} />
    </>
  );
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-footnote text-accent-text">Edit or remove</summary>
      <ActionForm action={editEvidenceAction} label="Save the entry" pendingLabel="Saving" doneLabel="Saved" size="sm" className="mt-2">
        {hidden}
        <label className="block text-footnote text-text-secondary">
          What it is
          <input name="source" defaultValue={e.source} maxLength={200} required className={inputClass} />
        </label>
        <label className="mt-2 block text-footnote text-text-secondary">
          What it says
          <textarea name="summary" defaultValue={e.summary} rows={4} maxLength={1500} required className={inputClass} />
        </label>
        <label className="mt-2 mb-3 block text-footnote text-text-secondary">
          What it changed (leave empty for nothing)
          <textarea name="changes" defaultValue={e.changes ?? ""} rows={2} maxLength={800} className={inputClass} />
        </label>
      </ActionForm>
      <ActionForm action={removeEvidenceAction} label="Remove the entry" pendingLabel="Removing" doneLabel="Removed" variant="ghost" size="sm" className="mt-2">
        {hidden}
      </ActionForm>
    </details>
  );
}

/** What was folded into a thesis over time, newest first: the source, what it said, what it changed, and who added it. */
export function EvidenceList({ evidence, id = "evidence", subject, editable = false }: { evidence: readonly Evidence[]; id?: string; subject?: Subject; editable?: boolean }) {
  if (!evidence.length) return null;
  const rows = [...evidence].reverse();
  const canEdit = editable && !!subject;
  return (
    <ListSection
      grid="wide"
      id={id}
      header={`Added to the thesis · ${rows.length}`}
      footer={`Each entry says what the document, data or note said and what it changed; the thesis above is the result. Added by Claude means your own Claude read it through the connector.${canEdit ? " Edit or remove corrects an entry; it does not change the thesis." : ""}`}
      className="mb-8"
    >
      {rows.map((e) => (
        <ListRow
          key={e.id}
          wrap
          label={
            <span className="flex flex-wrap items-center gap-2">
              <span>{e.source}</span>
              <span className="data text-caption text-text-tertiary">{longDate(e.at)}</span>
            </span>
          }
          detail={
            <div>
              <p>{e.summary}</p>
              {e.changes ? <p className="mt-1 text-text">Changed: {e.changes}</p> : <p className="mt-1 text-text-tertiary">Nothing in the thesis changed.</p>}
              {canEdit && subject ? <EditEntry entry={e} subject={subject} /> : null}
            </div>
          }
          value={
            <span className="flex flex-col items-end gap-1">
              <StatusPill tone={e.via === "claude" ? "info" : "neutral"}>{e.via === "claude" ? "Added by Claude" : "Your note"}</StatusPill>
              <span className="text-caption text-text-tertiary">{KIND_LABEL[e.kind]}</span>
            </span>
          }
        />
      ))}
    </ListSection>
  );
}
