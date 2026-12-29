"use client";

import { useActionState, useState } from "react";

import { CopyButton } from "@/components/app/copy-button";
import { reached } from "@/components/app/reach";
import { Button } from "@/components/ui/button";

type KeyState = { error: string | null; token: string | null; id: string | null; name: string | null; endpoint: string | null; setup: null | string };

/**
 * Makes the phone widgets' key and shows it once, like an agent's
 * (`AgentKeyMaker`), with no name to type and no boxes to tick: the key
 * carries the widget's scope alone. The key is pasted into Scriptable, which
 * keeps it in the iPhone's Keychain; Invariant keeps only a hash of it.
 */
export function WidgetKeyMaker({ action, liveIds, full, another }: { action: (prev: KeyState, form: FormData) => Promise<KeyState>; liveIds: string[] | null; full: boolean; another: boolean }) {
  const [state, run, pending] = useActionState<KeyState, FormData>(reached(action), { error: null, token: null, id: null, name: null, endpoint: null, setup: null });
  const [putAway, setPutAway] = useState<string | null>(null);
  const stillLive = liveIds === null || (state.id !== null && liveIds.includes(state.id));
  if (state.token && state.token !== putAway && stillLive) {
    return (
      <div className="card space-y-3 px-4 py-4" role="status">
        <p className="text-subhead">The widget key is made. Copy it now: it is shown this once, on this screen alone.</p>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-[8px] bg-surface-2 px-3 py-2 font-mono text-footnote">{state.token}</code>
          <CopyButton text={state.token} label="Copy the key" />
        </div>
        <p className="text-footnote text-text-secondary">Paste it only into Scriptable when the script asks for it. Scriptable keeps it in this iPhone&apos;s Keychain. If you lose it, revoke it below and make another.</p>
        <Button type="button" variant="secondary" size="sm" onClick={() => setPutAway(state.token)}>
          Done, it is copied
        </Button>
      </div>
    );
  }
  if (full && another) return null;
  if (full) return <p className="card px-4 py-4 text-subhead text-text-secondary">You have as many live keys as there can be. Revoke one to make the widget key.</p>;
  return (
    <form action={run} className="card space-y-2 px-4 py-4">
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Making the key" : another ? "Make a key for another iPhone" : "Make the widget key"}
      </Button>
      {state.error ? <p className="text-footnote text-danger">{state.error}</p> : null}
    </form>
  );
}
