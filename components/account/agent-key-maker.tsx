"use client";

import { useActionState } from "react";

import { CopyButton } from "@/components/app/copy-button";
import { reached } from "@/components/app/reach";
import { Button } from "@/components/ui/button";

type KeyState = { error: string | null; token: string | null; name: string | null; endpoint: string | null };

const field = "block w-full rounded-[10px] border border-hairline bg-bg px-3 py-2 text-body";

/**
 * Makes a key for one of the person's own agents and shows it once, with
 * the two lines the agent needs: the address and the header. The scopes come
 * from lib/agent-keys.ts through the page, which keeps node:crypto off the
 * browser's bundle. The page keeps
 * the key nowhere: once this is left, only its name and id remain.
 */
export function AgentKeyMaker({ action, full, scopes }: { action: (prev: KeyState, form: FormData) => Promise<KeyState>; full: boolean; scopes: { id: string; title: string; words: string; writes: boolean; ticked: boolean }[] }) {
  const [state, run, pending] = useActionState<KeyState, FormData>(reached(action), { error: null, token: null, name: null, endpoint: null });
  if (state.token) {
    return (
      <div className="card space-y-3 px-4 py-4" role="status">
        <p className="text-subhead">
          The key for {state.name}. Copy it now: it is shown this once, and Invariant keeps only a hash of it.
        </p>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-[8px] bg-surface-2 px-3 py-2 font-mono text-footnote">{state.token}</code>
          <CopyButton text={state.token} />
        </div>
        <p className="text-footnote text-text-secondary">In the agent, add a remote MCP server (Streamable HTTP):</p>
        <ul className="space-y-1 text-footnote text-text-secondary">
          <li>
            Address: <code className="font-mono">{state.endpoint}</code>
          </li>
          <li>
            Header: <code className="font-mono">Authorization: Bearer</code> and the key, or <code className="font-mono">X-API-Key</code> and the key.
          </li>
          <li>Put the key into the agent&apos;s own secure credential box, never into a chat, a sheet or an email.</li>
        </ul>
      </div>
    );
  }
  if (full) return <p className="card px-4 py-4 text-subhead text-text-secondary">You have as many live keys as there can be. Revoke one to make another.</p>;
  return (
    <form action={run} className="card space-y-3 px-4 py-4">
      <label className="block">
        <span className="mb-1 block text-subhead">The agent&apos;s name</span>
        <input name="name" required maxLength={40} placeholder="Tensor" className={field} />
      </label>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-subhead">What it may do</legend>
        {scopes.map((s) => (
          <label key={s.id} className="flex items-start gap-3">
            <input name="scope" value={s.id} type="checkbox" defaultChecked={s.ticked} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
            <span>
              <span className="block text-subhead">
                {s.title}
                {s.writes ? " (writes to your own files)" : ""}
              </span>
              <span className="block text-footnote text-text-secondary">{s.words}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-footnote text-text-secondary">The key opens your files alone, as your sign-in does, and none of anyone else&apos;s. It never places an order or changes your thesis, rules or valuation. To deliver alerts, tick Read alerts and Confirm alerts delivered.</p>
      <Button type="submit" loading={pending}>
        Make the key
      </Button>
      {state.error ? <p className="text-footnote text-danger">{state.error}</p> : null}
    </form>
  );
}
