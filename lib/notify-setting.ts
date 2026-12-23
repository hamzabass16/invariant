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
/** At most this many exam gates kept. */
export const MAX_GATES = 12;
export const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export const quietHoursSchema = z.object({
  /** HH:MM on the person's clock, when the quiet starts; it may run past midnight. */
  from: z.string().regex(CLOCK),
  to: z.string().regex(CLOCK),
  /** The zone the clock is read in, as the browser reported it when they were set. */
  zone: z.string().min(1).max(60),
});
export type QuietHours = z.infer<typeof quietHoursSchema>;

export const gateSchema = z.object({
  /** ISO instants: nothing reaches the agent between them, critical alerts included. */
  from: z.string().max(40),
  to: z.string().max(40),
  label: z.string().trim().min(1).max(60),
});
export type Gate = z.infer<typeof gateSchema>;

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
  quiet: quietHoursSchema.nullable().default(null),
  gates: z.array(gateSchema).max(MAX_GATES).default([]),
});
export type Notify = z.infer<typeof notifySchema>;
export const DEFAULT_NOTIFY: Notify = { email: true, agent: null, agentTier: "normal", fallback: "all", graceMinutes: DEFAULT_GRACE_MINUTES, quiet: null, gates: [] };

