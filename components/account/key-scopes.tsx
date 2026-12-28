"use client";

import { useActionState, useEffect, useRef } from "react";

import { CopyButton } from "@/components/app/copy-button";
import { DoneMark, stamped, useDone, type Ran } from "@/components/app/done-mark";
import { Button } from "@/components/ui/button";

type ScopesState = { error: string | null; id: string | null; message: string | null; saved: string | null; scopes?: string[] | null };
type Scope = { id: string; title: string; words: string; writes: boolean };

/**
 * Change what a live key may do, folded under its card (Hamza, 27 Dec 2026:
 * "update the permissions for a current key"). The key stays the same, so
 * the agent keeps its connection; once saved, the card's own line reads the
 * new permissions and this shows the message to send the agent, which says
 * what changed and holds no key. The boxes are mounted afresh from the key's
 * saved scopes each time, so they never show a choice that was not kept.
 * The same-name notice on the key maker opens it through `#change-<id>`.
 */
export function KeyScopes({ action, id, name, current, scopes }: { action: (prev: ScopesState, form: FormData) => Promise<ScopesState>; id: string; name: string; current: string[]; scopes: Scope[] }) {
  const [state, run, pending] = useActionState<Ran<ScopesState>, FormData>(stamped(action), { error: null, id: null, message: null, saved: null });
  const done = useDone(state);
  // React resets a form after its action; the save's own answer holds what is now kept, so the boxes never show the old choice.
  const kept = (state.id === id && state.scopes) || current;
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const open = () => {
      if (window.location.hash === `#change-${id}` && box.current) {
        box.current.open = true;
        box.current.scrollIntoView({ block: "center" });
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [id]);
  const mine = state.id === id;
  return (
    <details ref={box} id={`change-${id}`}>
      <summary className="cursor-pointer text-footnote text-accent-text">Change what it may do</summary>
      <form action={run} key={kept.join(",")} className="mt-2 space-y-2">
        <input type="hidden" name="id" value={id} />
        <p className="text-footnote text-text-secondary">The key stays the same, so {name} keeps its connection and needs no new key. Only you can change this, signed in here.</p>
        {scopes.map((s) => (
          <label key={s.id} className="flex items-start gap-3">
            <input name="scope" value={s.id} type="checkbox" defaultChecked={kept.includes(s.id)} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
            <span>
              <span className="block text-subhead">
                {s.title}
                {s.writes ? " (writes to your own files)" : ""}
              </span>
              <span className="block text-footnote text-text-secondary">{s.words}</span>
            </span>
          </label>
        ))}
        <div className="flex items-center gap-3">
          <Button type="submit" variant="secondary" size="sm" loading={pending}>
            Save what it may do
          </Button>
          {mine && done && !pending ? <DoneMark label={state.message ? "Saved" : "Nothing changed"} /> : null}
        </div>
        {mine && state.error ? <p className="text-footnote text-danger">{state.error}</p> : null}
      </form>
      {mine && state.message ? (
        <div className="mt-3 space-y-2" role="status">
          <p className="text-footnote text-text-secondary">Send {name} this in your chat with it. It is already connected, so it only needs to know what changed; the key is not in it.</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-[8px] bg-surface-2 px-3 py-2 font-mono text-footnote">{state.message}</pre>
          <CopyButton text={state.message} label="Copy the message" />
        </div>
      ) : null}
    </details>
  );
}
