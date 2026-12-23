"use client";

import * as React from "react";

import { ActionForm } from "@/components/app/action-form";
import { DoneMark } from "@/components/app/done-mark";
import { Button } from "@/components/ui/button";
import { TIER_WORDS, TIERS, type Notify } from "@/lib/notify-setting";

const field = "block w-full rounded-[10px] border border-hairline bg-bg px-3 py-2 text-body";

/**
 * How alerts reach you: email (the default), an agent you connected
 * instead, or both; with email off, which alerts fall back to it and after
 * how long; the agent's lowest tier. Quiet hours are the agent's to keep,
 * not this form's (Hamza, 23 Dec 2026). Nothing changes until Save.
 */
type SaveAction = (prev: { error: string | null }, form: FormData) => Promise<{ error: string | null }>;

/**
 * The saved choice in words, with Change to open the form (Hamza, 23 Dec
 * 2026: once saved it should look saved). A save that works folds the form
 * at once, so it never shows the radios React put back after the action.
 * Under it, whether the agent chosen has told the person the setting in its
 * own chat and confirmed it (`confirm_setting`), and when.
 */
export function NotifyForm({ action, notify, agents, summary, agentName, confirmedAt }: { action: SaveAction; notify: Notify; agents: { id: string; name: string }[]; summary: string; agentName: string | null; confirmedAt: string | null }) {
  const [open, setOpen] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<number | null>(null);
  const save = React.useCallback<SaveAction>(
    async (prev, form) => {
      const res = await action(prev, form);
      if (!res.error) {
        setOpen(false);
        setSavedAt(Date.now());
      }
      return res;
    },
    [action],
  );
  React.useEffect(() => {
    if (savedAt === null) return;
    const t = window.setTimeout(() => setSavedAt(null), 2800);
    return () => window.clearTimeout(t);
  }, [savedAt]);
  if (!open)
    return (
      <div className="card space-y-3 px-4 py-4">
        <p className="text-subhead">{summary}</p>
        {notify.agent && agentName ? (
          <p className="text-footnote text-text-secondary">
            {confirmedAt ? `${agentName} confirmed this setting in its chat, ${confirmedAt}.` : `${agentName} has not confirmed this setting yet. It tells you in its chat the next time it checks Invariant, then confirms it here.`}
          </p>
        ) : null}
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
            Change
          </Button>
          {savedAt !== null ? <DoneMark label="Saved" /> : null}
        </span>
      </div>
    );
  return <NotifyFields action={save} notify={notify} agents={agents} onCancel={() => setOpen(false)} />;
}

/** The fields, mounted afresh each time the form opens, so they start from what is saved. */
function NotifyFields({ action, notify, agents, onCancel }: { action: SaveAction; notify: Notify; agents: { id: string; name: string }[]; onCancel: () => void }) {
  const [channel, setChannel] = React.useState(notify.agent ? (notify.email ? "both" : "agent") : "email");
  return (
    <ActionForm action={action} label="Save" doneLabel="Saved" className="card space-y-4 px-4 py-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-subhead">Alerts come</legend>
        {[
          ["email", "By email, to your sign-in address"],
          ["both", "By email and through an agent"],
          ["agent", "Through an agent, with email as the fallback"],
        ].map(([v, words]) => (
          <label key={v} className="flex items-start gap-3">
            <input type="radio" name="channel" value={v} checked={channel === v} disabled={v !== "email" && !agents.length} onChange={() => setChannel(v)} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
            <span className="text-subhead">{words}</span>
          </label>
        ))}
        {!agents.length ? <p className="text-footnote text-text-secondary">Make a key with Read alerts and Confirm alerts delivered under Agents to choose one.</p> : null}
      </fieldset>
      {channel !== "email" ? (
        <>
          <label className="block">
            <span className="mb-1 block text-subhead">The agent</span>
            <select name="agent" defaultValue={notify.agent ?? agents[0]?.id} className={field}>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-subhead">It is offered alerts from</span>
            <select name="agentTier" defaultValue={notify.agentTier} className={field}>
              {TIERS.map((t) => (
                <option key={t} value={t}>
                  {TIER_WORDS[t]}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}
      {channel === "agent" ? (
        <>
          <label className="block">
            <span className="mb-1 block text-subhead">By email instead when the agent has not confirmed</span>
            <select name="fallback" defaultValue={notify.fallback} className={field}>
              <option value="all">Any alert</option>
              <option value="critical">Critical alerts only</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-subhead">After this many minutes</span>
            <input name="grace" type="number" min={15} max={720} step={5} defaultValue={notify.graceMinutes} className={field} />
          </label>
          <p className="text-footnote text-text-secondary">An agent not seen for six hours, or revoked, is not waited for: its alerts go by email at the next check.</p>
        </>
      ) : null}
      {channel !== "email" ? <p className="text-footnote text-text-secondary">Your quiet hours stay with your agent: it asks you in its own chat if it does not know them, and tells Invariant when it holds an alert until morning, so the email fallback waits for it.</p> : null}
      <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="mr-3">
        Keep as it is
      </Button>
    </ActionForm>
  );
}
