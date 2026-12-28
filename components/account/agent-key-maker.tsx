"use client";

import { useActionState, useState, type KeyboardEvent } from "react";

import { CopyButton } from "@/components/app/copy-button";
import { reached } from "@/components/app/reach";
import { Button } from "@/components/ui/button";
import { AgentGuides } from "@/components/account/agent-guides";

type KeyState = { error: string | null; token: string | null; id: string | null; name: string | null; endpoint: string | null; setup: string | null; replaces?: string | null };

const field = "block w-full rounded-[10px] border border-hairline bg-bg px-3 py-2 text-body";

/**
 * Makes a key for one of the person's own agents and shows it once, after
 * the setup message the person sends the agent so it sets itself up
 * (`agentSetupMessage`, without the key; Hamza, 23 Dec 2026: the user does
 * the least and the agent the most), the address and header folded under it. The scopes come
 * from lib/agent-keys.ts through the page, which keeps node:crypto off the
 * browser's bundle. The page keeps
 * the key nowhere: once this is left, only its name and id remain.
 *
 * Enter in the name moves on to the boxes and never makes the key: only the
 * button does, so the boxes are always seen first. The key shown is put
 * away by Done, and by its own revoking (it is no longer among `liveIds`),
 * so the form comes back without a reload (Hamza, 23 Dec 2026). With
 * `liveIds` null the keys could not be read, and the key stays shown.
 *
 * A name a live key already carries is noticed as it is typed (Hamza,
 * 27 Dec 2026: "they're both named the same thing"): the notice offers to
 * change that key's permissions instead, which keeps the agent connected,
 * and the button says a new key is made anyway. A key made anyway comes with
 * the message that asks the agent to swap keys (`agentReplaceMessage`) and a
 * step to revoke the older one once the new one works.
 */
export function AgentKeyMaker({ action, liveIds, live, full, scopes }: { action: (prev: KeyState, form: FormData) => Promise<KeyState>; liveIds: string[] | null; live: { id: string; name: string }[]; full: boolean; scopes: { id: string; title: string; words: string; writes: boolean; ticked: boolean }[] }) {
  const [state, run, pending] = useActionState<KeyState, FormData>(reached(action), { error: null, token: null, id: null, name: null, endpoint: null, setup: null });
  const [putAway, setPutAway] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const twin = typed.trim() ? live.find((k) => k.name.trim().toLowerCase() === typed.trim().toLowerCase()) ?? null : null;
  const stillLive = liveIds === null || (state.id !== null && liveIds.includes(state.id));
  if (state.token && state.token !== putAway && stillLive) {
    return (
      <div className="card space-y-3 px-4 py-4" role="status">
        <p className="text-subhead">The key for {state.name} is made. Three steps, and {state.name} does the rest:</p>
        <p className="text-footnote text-text-secondary">1. Send {state.name} this message in your chat with it. The key is not in it.{state.replaces ? ` ${state.name} is already connected with the older key ${state.replaces}, so the message asks it to swap keys rather than set up again.` : ""}</p>
        {state.setup ? (
          <>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-[8px] bg-surface-2 px-3 py-2 font-mono text-footnote">{state.setup}</pre>
            <CopyButton text={state.setup} label="Copy the setup message" />
            <AgentGuides />
          </>
        ) : null}
        <p className="text-footnote text-text-secondary">2. When {state.name} asks for the key, paste it into its secure credentials prompt, never into the chat, a sheet or an email. It is shown this once, on this screen alone: Invariant keeps only a hash of it, so your other devices will not show it, and neither will this one after you leave. If you will paste it on your phone, make the key on your phone.</p>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-[8px] bg-surface-2 px-3 py-2 font-mono text-footnote">{state.token}</code>
          <CopyButton text={state.token} label="Copy the key" />
        </div>
        <details>
          <summary className="cursor-pointer text-footnote text-accent-text">To set it up by hand</summary>
          <ul className="mt-2 space-y-1 text-footnote text-text-secondary">
            <li>
              A remote MCP server (Streamable HTTP) at <code className="font-mono">{state.endpoint}</code>
            </li>
            <li>
              Header: <code className="font-mono">Authorization: Bearer</code> and the key, or <code className="font-mono">X-API-Key</code> and the key.
            </li>
          </ul>
        </details>
        {state.replaces ? (
          <p className="text-footnote text-text-secondary">
            3. Once {state.name} says the new key works, choose the new key under{" "}
            <a href="#alerts" className="text-accent-text underline">
              How alerts reach you
            </a>{" "}
            if your alerts went through the older one, then revoke the older key {state.replaces} above.
          </p>
        ) : (
          <p className="text-footnote text-text-secondary">
            3. Once {state.name} says it is connected, choose it under{" "}
            <a href="#alerts" className="text-accent-text underline">
              How alerts reach you
            </a>
            . Email stays on unless you choose otherwise; until you choose, {state.name} reads but gets no alerts to deliver.
          </p>
        )}
        <Button type="button" variant="secondary" size="sm" onClick={() => {
            setPutAway(state.token);
            setTyped("");
          }}>
          Done, it is copied
        </Button>
      </div>
    );
  }
  if (full) return <p className="card px-4 py-4 text-subhead text-text-secondary">You have as many live keys as there can be. Revoke one to make another.</p>;
  return (
    <form action={run} onKeyDown={enterMovesOn} className="card space-y-3 px-4 py-4">
      <label className="block">
        <span className="mb-1 block text-subhead">The agent&apos;s name</span>
        <input name="name" required maxLength={40} placeholder="Tensor" enterKeyHint="next" className={field} value={typed} onChange={(e) => setTyped(e.target.value)} />
      </label>
      {twin ? (
        <div className="space-y-1 rounded-[8px] bg-surface-2 px-3 py-2" role="status">
          <p className="text-footnote">
            You already have a live key named {twin.name} <span className="font-mono text-text-tertiary">{twin.id}</span>. To give {twin.name} other permissions, change them on that key: it keeps working and {twin.name} needs no new key.
          </p>
          <a href={`#change-${twin.id}`} className="text-footnote text-accent-text underline">
            Change what {twin.name} may do
          </a>
          <p className="text-footnote text-text-secondary">A new key instead comes with a message asking {twin.name} to swap keys; then you revoke the older one.</p>
        </div>
      ) : null}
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
        {twin ? "Make a new key anyway" : "Make the key"}
      </Button>
      {state.error ? <p className="text-footnote text-danger">{state.error}</p> : null}
    </form>
  );
}

/**
 * Enter in a field of the form would submit it. Here it moves to the next
 * field instead, so the key is made only by pressing Make the key.
 */
function enterMovesOn(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
  e.preventDefault();
  const fields = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("input:not([type=hidden]), button[type=submit]"));
  fields[fields.indexOf(e.target) + 1]?.focus();
}
