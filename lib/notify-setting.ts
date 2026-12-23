/**
 * The person's choice of how alerts reach them, as kept in their
 * preferences (`notify`). Only the shape lives here, so the preferences can
 * read it without the alerts; what it means is lib/agent-notify.ts. Pure.
 */
import { z } from "zod";

export const TIERS = ["normal", "high", "critical"] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_WORDS: Record<Tier, string> = {
  critical: "Critical: a rule broken, a kill signal or a trigger met",
  high: "High: a results report, a macro event's report, a warning, a large move",
  normal: "Normal: dates ahead, filings read, what the people you follow changed",
};

/** Minutes an agent has to confirm an alert before it falls back to email, by default. */
export const DEFAULT_GRACE_MINUTES = 60;
/** An agent not seen for this long is not relied on: its alerts fall back to email at once. */
export const AGENT_STALE_HOURS = 6;
/** The longest an agent may hold an alert for the person's quiet hours before the email fallback stops waiting for it. */
export const MAX_HOLD_HOURS = 16;

export const notifySchema = z.object({
  /** Alerts by email to the sign-in address: on for everyone until they turn it off. */
  email: z.boolean().default(true),
  /** The agent key (lib/agent-keys.ts, its id) whose agent delivers alerts; null for none. */
  agent: z.string().regex(/^[a-f0-9]{12}$/).nullable().default(null),
  /** The lowest tier the agent is offered. */
  agentTier: z.enum(TIERS).default("normal"),
  /** With email off, which alerts fall back to email when the agent does not confirm them: every tier, or the critical alone. */
  fallback: z.enum(["all", "critical"]).default("all"),
  /** Minutes the agent has to confirm before the fallback. */
  graceMinutes: z.number().int().min(15).max(720).default(DEFAULT_GRACE_MINUTES),
  // Quiet hours and exam gates were kept here until 23 Dec 2026 (Hamza: the agent knows them, so Invariant does not ask); a file written then still reads, the two fields dropped.
  /**
   * The agent's word that it told the person, in its own chat, how alerts
   * reach them now (Hamza, 23 Dec 2026): the setting's version as it read it,
   * the agent and when. Null until it does, and again once the setting
   * changes; a file kept before the field reads as not confirmed.
   */
  confirmed: z
    .object({ version: z.string().max(80), agent: z.string().regex(/^[a-f0-9]{12}$/), at: z.string().max(40) })
    .nullable()
    .default(null),
});
export type Notify = z.infer<typeof notifySchema>;
export const DEFAULT_NOTIFY: Notify = { email: true, agent: null, agentTier: "normal", fallback: "all", graceMinutes: DEFAULT_GRACE_MINUTES, confirmed: null };

/** The setting as one short word the agent echoes back to confirm it: every choice that changes how alerts reach the person, nothing else. */
export function versionOf(n: Notify): string {
  return [n.email ? "email" : "no-email", n.agent ?? "no-agent", n.agentTier, n.fallback, String(n.graceMinutes)].join(".");
}

/** Whether the agent chosen has confirmed the setting as it stands. */
export function confirmedNow(n: Notify): boolean {
  return n.agent !== null && n.confirmed !== null && n.confirmed.agent === n.agent && n.confirmed.version === versionOf(n);
}

/** The setting as saved again from the form: the agent's confirmation kept only while nothing it confirmed has changed. */
export function withSaved(prev: Notify, next: Notify): Notify {
  return { ...next, confirmed: prev.confirmed && next.agent === prev.confirmed.agent && versionOf(next) === prev.confirmed.version ? prev.confirmed : null };
}

/** The agent's confirmation laid on the setting, or why it is refused: the agent must be the one chosen and the version the one it stands at. */
export function withConfirmed(n: Notify, agent: string, version: string, at: string): { ok: true; notify: Notify } | { ok: false; why: string } {
  if (n.agent !== agent) return { ok: false, why: "The person has not chosen you to deliver their alerts, so there is no setting for you to confirm." };
  if (version !== versionOf(n)) return { ok: false, why: `The setting has changed since you read it: it is now ${versionOf(n)}. Call get_notifications again, tell the person what it says, then confirm that version.` };
  return { ok: true, notify: { ...n, confirmed: { version, agent, at } } };
}

