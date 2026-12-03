import type * as React from "react";

import { FileAction } from "@/components/app/file-action";
import { ProposalReview } from "@/components/theses/proposal-review";
import { ACCEPT, type Proposal } from "@/lib/thesis-review";

import { addToThesisAction } from "@/app/(app)/theses/actions";

/**
 * Add to the thesis, in the app (Hamza, 19 Oct 2026), one upload for
 * everything since 3 Dec 2026 ("Anything I add to the thesis ... is a research
 * document"): a PDF is kept whole under Research and laid out in the app's own
 * style, and every file is read on the model against this thesis and the
 * methodology it lives under, the proposed changes laid under it, highlighted,
 * for the person to approve, deny or amend. With `ask` (the beta: the AI on
 * demand runs on the person's own Claude) the upload keeps the PDF and the
 * "Ask your Claude" card under it does the reading.
 */
export function AddToThesis({ subject, pending, editable, hasModel, ask }: { subject: { kind: "stock"; symbol: string } | { kind: "market"; id: string }; pending: Proposal | null; editable: boolean; hasModel: boolean; ask?: React.ReactNode }) {
  return (
    <>
      <div id="add" className="card mb-3 scroll-mt-20 px-4 py-4">
        <p className="mb-1 font-semibold">Add to the thesis</p>
        {ask ? (
          <p className="mb-3 text-subhead text-text-secondary">A research PDF, up to 4 MB. It is kept whole under Research in your own Drive, with its charts and its text. Your own Claude lays it out in the app&apos;s style and reads it against this thesis and your methodology: the card below has the prompt.</p>
        ) : (
          <p className="mb-3 text-subhead text-text-secondary">
            A report, a transcript, a filing, a note or a table of data (PDF, text, Markdown, CSV or JSON, up to 4 MB). A PDF is kept whole under Research in your own Drive and laid out there in the app&apos;s own style. Every file is read against this thesis and your methodology (its classes, its rules and where this holding stands under them today), and what it suggests changing (the words, the pathway, a pillar or a watch item, each with what it was, what it becomes and the rule or class it answers) waits below for you to approve, deny or amend. Nothing moves until you apply.
          </p>
        )}
        {editable ? (
          <FileAction
            action={addToThesisAction}
            name="document"
            accept={ask ? ".pdf,application/pdf" : ACCEPT}
            label="Add research"
            pendingLabel="Adding"
            doneLabel="Added"
            drop
            note={ask ? "Keeping the PDF in your own Drive with its charts and its text." : "Keeping it, laying it out and reading it against the thesis and your methodology. This takes a minute or two."}
            extra={
              <>
                <input type="hidden" name="kind" value={subject.kind} />
                <input type="hidden" name="subject" value={subject.kind === "stock" ? subject.symbol : subject.id} />
              </>
            }
          />
        ) : (
          <p className="text-footnote text-text-tertiary">The demo&apos;s theses are fictional and read-only. In your own copy you add research here.</p>
        )}
        {editable && !ask && !hasModel ? <p className="mt-2 text-footnote text-text-tertiary">The AI is not set up on this deployment yet: a PDF is kept, and nothing is read against the thesis.</p> : null}
        {ask ? null : <p className="mt-2 text-footnote text-text-tertiary">A text or data file is read once and not kept; what it said and what you approve stay under Added to the thesis. A valuation, a record, a class or an order never moves.</p>}
      </div>
      {ask}
      {pending ? <ProposalReview proposal={pending} /> : null}
    </>
  );
}
