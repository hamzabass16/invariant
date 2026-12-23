/**
 * How alerts reach the person (Hamza, 23 Dec 2026: "Invariant notifications
 * should ping Hamza on WhatsApp through Tensor", then, correcting it, "email
 * remains available ... any user who connects a WhatsApp agent can choose
 * WhatsApp pings through that agent instead of, or alongside, email").
 *
 * Email stays the product's default and nothing changes for anyone until
 * they choose: `notify.email` is true and `notify.agent` is null. A person
 * who made an agent key (lib/agent-keys.ts) can name that agent to deliver:
 * the agent asks `get_notifications` for what is due, sends it on its own
 * channel (WhatsApp, for Tensor) and confirms each with `mark_delivered`.
 * Alongside email, both go. Instead of email, an alert the agent has not
 * confirmed within the grace, or any alert while the agent has not been seen
 * for `AGENT_STALE_HOURS`, falls back to email at the next check, within the
 * fallback the person chose.
 *
 * Every alert has an urgency tier (`tierOf`, from its tone and kind). Quiet
 * hours hold all but the critical until they end; an exam gate holds every
 * tier until it ends and holds the email fallback with it, since a hold is
 * not a failure. One firing is delivered once (its id), and a condition that
 * clears and fires again is offered again only after `EMAIL_AGAIN_DAYS`, as
 * the email does.
 *
 * Pure. Invariant sends nothing to the agent: the agent asks, as hard rule 1
 * keeps the one outbound message the person's own email.
 */
import { EMAIL_AGAIN_DAYS, newsWorthy, RECAP_NOTICE_PREFIX, type AlertItem, type AlertsFile } from "@/lib/alerts";
import { AGENT_STALE_HOURS, CLOCK, DEFAULT_GRACE_MINUTES, MAX_GATES, notifySchema, TIERS, type Gate, type Notify, type QuietHours, type Tier } from "@/lib/notify-setting";

export { AGENT_STALE_HOURS, DEFAULT_GRACE_MINUTES, DEFAULT_NOTIFY, MAX_GATES, notifySchema, TIERS, TIER_WORDS } from "@/lib/notify-setting";
export type { Gate, Notify, QuietHours, Tier } from "@/lib/notify-setting";

/** How far back an agent is offered alerts: fired today or yesterday, as the email. */
const LOOKBACK_MS = 86_400_000;

const rank = (t: Tier) => TIERS.indexOf(t);

/** An alert's urgency: a broken rule, a kill signal or a met trigger is critical (the danger tone); a report, a warning or a move is high; the rest normal. */
export function tierOf(item: Pick<AlertItem, "key" | "tone">): Tier {
  if (item.tone === "danger") return "critical";
  if (item.tone === "warn" || /^(earnings-report|macro-report|move|valuation-low|thesis-watch|watcher|broker):/.test(item.key)) return "high";
  return "normal";
}

/** Minutes past midnight on the zone's clock at an instant. */
function clockOf(at: Date, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return n("hour") * 60 + n("minute");
}

const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Whether the quiet hours hold at an instant, and the instant they end. A span past midnight (22:00 to 07:00) is read as one night. */
export function quietUntil(q: QuietHours, now: Date): string | null {
  let zone = q.zone;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
  } catch {
    zone = "UTC";
  }
  const from = minutesOf(q.from);
  const to = minutesOf(q.to);
  if (from === to) return null;
  const at = clockOf(now, zone);
  const inside = from < to ? at >= from && at < to : at >= from || at < to;
  if (!inside) return null;
  const left = (to - at + 1440) % 1440;
  return new Date(Math.floor(now.getTime() / 60_000) * 60_000 + left * 60_000).toISOString();
}

/** The exam gate open at an instant, if any. */
export function gateAt(gates: readonly Gate[], now: Date): Gate | null {
  const t = now.getTime();
  return gates.find((g) => Date.parse(g.from) <= t && t < Date.parse(g.to)) ?? null;
}

export type Hold = { until: string; why: string };

/** Why an alert waits before reaching the agent: an exam gate (every tier), quiet hours (all but the critical); null when it goes now. */
export function holdOf(item: Pick<AlertItem, "key" | "tone">, n: Notify, now: Date): Hold | null {
  const gate = gateAt(n.gates, now);
  if (gate) return { until: gate.to, why: `exam gate: ${gate.label}` };
  if (n.quiet && tierOf(item) !== "critical") {
    const until = quietUntil(n.quiet, now);
    if (until) return { until, why: `quiet hours ${n.quiet.from} to ${n.quiet.to}` };
  }
  return null;
}

/** An alert an agent may deliver: news, open, not dismissed, never the Recap waiting to be opened. */
const agentWorthy = (i: AlertItem) => newsWorthy(i) && !i.key.startsWith(RECAP_NOTICE_PREFIX) && i.clearedAt === null && i.dismissedAt === null;

/** The firings this agent already confirmed, by id, and the keys it confirmed lately, for the once-only rule. */
function deliveredBy(file: AlertsFile, agent: string, now: Date) {
  const again = new Date(now.getTime() - EMAIL_AGAIN_DAYS * 86_400_000).toISOString();
  const mine = file.deliveries.filter((d) => d.agent === agent);
  return { ids: new Set(mine.map((d) => d.id)), keys: new Set(mine.filter((d) => d.at >= again).map((d) => d.key)) };
}

export type Due = { item: AlertItem; tier: Tier; hold: Hold | null };

/**
 * What the agent should deliver now and what waits: the alerts fired today
 * or yesterday at or above its tier, that it has not confirmed, most urgent
 * first. Empty when the person has not named this agent to deliver.
 */
export function agentQueue(file: AlertsFile, n: Notify, agent: string, now: Date): Due[] {
  if (n.agent !== agent) return [];
  const since = new Date(now.getTime() - LOOKBACK_MS).toISOString().slice(0, 10);
  const done = deliveredBy(file, agent, now);
  return file.items
    .filter((i) => agentWorthy(i) && i.firedAt.slice(0, 10) >= since && rank(tierOf(i)) >= rank(n.agentTier) && !done.ids.has(i.id) && !done.keys.has(i.key))
    .map((item) => ({ item, tier: tierOf(item), hold: holdOf(item, n, now) }))
    .sort((a, b) => rank(b.tier) - rank(a.tier) || b.item.firedAt.localeCompare(a.item.firedAt));
}

export type AgentHealth = "seen" | "stale" | "never" | "revoked" | "unknown";

/** An agent key's state as the alerts check reads it: seen within `AGENT_STALE_HOURS`, not lately, never, or revoked. */
export function healthOf(k: { revokedAt: string | null; lastUsedAt: string | null } | null, now: Date): AgentHealth {
  if (!k) return "unknown";
  if (k.revokedAt) return "revoked";
  if (!k.lastUsedAt) return "never";
  return now.getTime() - Date.parse(k.lastUsedAt) <= AGENT_STALE_HOURS * 3_600_000 ? "seen" : "stale";
}

/**
 * Of the alerts the email would carry, those it should carry under the
 * person's choice. Email on: all of them, as always. Email off with an
 * agent: only what the agent has not confirmed, within the fallback chosen,
 * once the grace has passed or at once when the agent is not seen; nothing
 * while an exam gate holds. Email off with no agent never happens (the
 * setting refuses it), and is read as email on.
 */
export function emailCarries(candidates: readonly AlertItem[], file: AlertsFile, n: Notify, health: AgentHealth, now: Date): AlertItem[] {
  if (n.email || !n.agent) return [...candidates];
  if (gateAt(n.gates, now)) return [];
  const done = deliveredBy(file, n.agent, now);
  const relied = health === "seen";
  return candidates.filter((i) => {
    if (done.ids.has(i.id)) return false;
    if (n.fallback === "critical" && tierOf(i) !== "critical") return false;
    if (!relied) return true;
    const noted = Date.parse(i.notedAt ?? i.firedAt);
    return now.getTime() - noted >= n.graceMinutes * 60_000;
  });
}

/** The words for the person's choice, on Account settings and in the agent's answer. */
export function notifyWords(n: Notify, agentName: string | null): string {
  if (!n.agent) return "Alerts come by email.";
  const who = agentName ?? "your agent";
  if (n.email) return `Alerts come by email and through ${who}.`;
  return `Alerts come through ${who}; ${n.fallback === "critical" ? "a critical one" : "one"} it has not confirmed within ${n.graceMinutes} minutes comes by email.`;
}

/** Reads the setting a form sent, or the sentence why it cannot be kept. */
export function notifyFrom(raw: {
  channel: string;
  agent: string | null;
  agentTier: string;
  fallback: string;
  grace: string;
  quietFrom: string;
  quietTo: string;
  zone: string;
  gates: { from: string; to: string; label: string }[];
}, agents: readonly string[]): { ok: true; notify: Notify } | { ok: false; why: string } {
  const channel = raw.channel === "agent" || raw.channel === "both" ? raw.channel : "email";
  const agent = channel === "email" ? null : raw.agent;
  if (channel !== "email" && (!agent || !agents.includes(agent))) return { ok: false, why: "Choose one of your agents to deliver alerts, or keep email alone." };
  const quiet = raw.quietFrom && raw.quietTo ? { from: raw.quietFrom, to: raw.quietTo, zone: raw.zone || "UTC" } : null;
  if (quiet && (!CLOCK.test(quiet.from) || !CLOCK.test(quiet.to))) return { ok: false, why: "Quiet hours are two times, HH:MM." };
  const gates: Gate[] = [];
  for (const g of raw.gates) {
    if (!g.from && !g.to && !g.label) continue;
    const from = Date.parse(g.from);
    const to = Date.parse(g.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return { ok: false, why: "Each exam gate needs a start before its end." };
    gates.push({ from: new Date(from).toISOString(), to: new Date(to).toISOString(), label: g.label.trim() || "Exam" });
  }
  const parsed = notifySchema.safeParse({
    email: channel !== "agent",
    agent,
    agentTier: raw.agentTier,
    fallback: raw.fallback,
    graceMinutes: Number(raw.grace) || DEFAULT_GRACE_MINUTES,
    quiet,
    gates: gates.slice(-MAX_GATES),
  });
  if (!parsed.success) return { ok: false, why: "That setting does not fit: the grace is 15 to 720 minutes and the tier one of normal, high or critical." };
  return { ok: true, notify: parsed.data };
}
