"use client";

import * as React from "react";

import { ActionForm } from "@/components/app/action-form";
import { TIER_WORDS, TIERS, type Notify } from "@/lib/notify-setting";

const field = "block w-full rounded-[10px] border border-hairline bg-bg px-3 py-2 text-body";

/** An ISO instant as the browser's datetime-local field shows it, on the device's own clock. */
function localInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** One exam gate: two times on the device's clock, sent as instants. */
function GateRow({ n, gate }: { n: number; gate: Notify["gates"][number] | undefined }) {
  const [from, setFrom] = React.useState(gate ? localInput(gate.from) : "");
  const [to, setTo] = React.useState(gate ? localInput(gate.to) : "");
  const iso = (v: string) => (v ? new Date(v).toISOString() : "");
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <input name={`gateLabel${n}`} defaultValue={gate?.label ?? ""} maxLength={60} placeholder="Exam" aria-label={`Gate ${n + 1}: name`} className={field} />
      <input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} aria-label={`Gate ${n + 1}: from`} className={field} />
      <input type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} aria-label={`Gate ${n + 1}: to`} className={field} />
      <input type="hidden" name={`gateFrom${n}`} value={iso(from)} />
      <input type="hidden" name={`gateTo${n}`} value={iso(to)} />
    </div>
  );
}

/**
 * How alerts reach you: email (the default), an agent you connected
 * instead, or both; with email off, which alerts fall back to it and after
 * how long; the agent's lowest tier; quiet hours and exam gates. Nothing
 * changes until Save.
 */
export function NotifyForm({ action, notify, agents }: { action: (prev: { error: string | null }, form: FormData) => Promise<{ error: string | null }>; notify: Notify; agents: { id: string; name: string }[] }) {
  const [channel, setChannel] = React.useState(notify.agent ? (notify.email ? "both" : "agent") : "email");
  const zone = React.useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", []);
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
      <fieldset className="space-y-2">
        <legend className="mb-1 text-subhead">Quiet hours for the agent</legend>
        <div className="grid grid-cols-2 gap-2">
          <input name="quietFrom" type="time" defaultValue={notify.quiet?.from ?? ""} aria-label="Quiet from" className={field} />
          <input name="quietTo" type="time" defaultValue={notify.quiet?.to ?? ""} aria-label="Quiet until" className={field} />
        </div>
        <input type="hidden" name="zone" value={notify.quiet?.zone ?? zone} />
        <p className="text-footnote text-text-secondary">On this device&apos;s clock ({notify.quiet?.zone ?? zone}). Only critical alerts reach you through the agent in them; the rest wait until they end. Leave both empty for none.</p>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-subhead">Exam gates</legend>
        {[0, 1, 2].map((n) => (
          <GateRow key={n} n={n} gate={notify.gates[n]} />
        ))}
        <p className="text-footnote text-text-secondary">Nothing reaches you through the agent between the two times, critical alerts included, and the email fallback waits too. Email on stays on.</p>
      </fieldset>
    </ActionForm>
  );
}
