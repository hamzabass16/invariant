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
 * Every alert has an urgency tier (`tierOf`, from its tone and kind). The
 * person's quiet hours are the agent's to keep, not Invariant's (Hamza,
 * 23 Dec 2026: "the agent itself ... would know the quiet hours, so
 * invariant doesn't need to know that"; exam gates dropped as too
 * specific): `get_notifications` asks the agent to keep them and, when it
 * does not know them, to ask the person in its own chat. An alert the agent
 * takes in their quiet hours it confirms as held, with the time it will send
 * it (`mark_delivered` with `hold_until`, at most `MAX_HOLD_HOURS` ahead),
 * and the email fallback waits for that time and the grace after it rather
 * than emailing in the night; an agent that holds and then goes quiet is not
 * waited for. One firing is delivered once (its id), and a condition that
 * clears and fires again is offered again only after `EMAIL_AGAIN_DAYS`, as
 * the email does.
 *
 * Pure. Invariant sends nothing to the agent: the agent asks, as hard rule 1
 * keeps the one outbound message the person's own email.
 */
import { EMAIL_AGAIN_DAYS, newsWorthy, RECAP_NOTICE_PREFIX, type AlertItem, type AlertsFile } from "@/lib/alerts";
import { AGENT_STALE_HOURS, DEFAULT_GRACE_MINUTES, MAX_HOLD_HOURS, notifySchema, TIERS, type Notify, type Tier } from "@/lib/notify-setting";

export { AGENT_STALE_HOURS, DEFAULT_GRACE_MINUTES, DEFAULT_NOTIFY, MAX_HOLD_HOURS, notifySchema, TIERS, TIER_WORDS } from "@/lib/notify-setting";
export type { Notify, Tier } from "@/lib/notify-setting";

/** How far back an agent is offered alerts: fired today or yesterday, as the email. */
const LOOKBACK_MS = 86_400_000;

const rank = (t: Tier) => TIERS.indexOf(t);

/** An alert's urgency: a broken rule, a kill signal or a met trigger is critical (the danger tone); a report, a warning or a move is high; the rest normal. */
export function tierOf(item: Pick<AlertItem, "key" | "tone">): Tier {
  if (item.tone === "danger") return "critical";
  if (item.tone === "warn" || /^(earnings-report|macro-report|move|valuation-low|thesis-watch|watcher|broker):/.test(item.key)) return "high";
  return "normal";
}

/** The latest an agent may hold an alert from now: `MAX_HOLD_HOURS` ahead. */
export function holdLimit(now: Date): string {
  return new Date(now.getTime() + MAX_HOLD_HOURS * 3_600_000).toISOString();
}

/** An alert an agent may deliver: news, open, not dismissed, never the Recap waiting to be opened. */
const agentWorthy = (i: AlertItem) => newsWorthy(i) && !i.key.startsWith(RECAP_NOTICE_PREFIX) && i.clearedAt === null && i.dismissedAt === null;

/** The firings this agent already confirmed sent, by id, the keys it sent lately, for the once-only rule, and those it holds, with until when. */
function deliveredBy(file: AlertsFile, agent: string, now: Date) {
  const again = new Date(now.getTime() - EMAIL_AGAIN_DAYS * 86_400_000).toISOString();
  const mine = file.deliveries.filter((d) => d.agent === agent);
  const sent = mine.filter((d) => d.heldUntil === null);
  return { ids: new Set(sent.map((d) => d.id)), keys: new Set(sent.filter((d) => d.at >= again).map((d) => d.key)), held: new Map(mine.filter((d) => d.heldUntil !== null).map((d) => [d.id, d.heldUntil!])) };
}

/** An alert for the agent: its tier, and when it holds it for the person's quiet hours, until when; null when it is due now. */
export type Due = { item: AlertItem; tier: Tier; heldUntil: string | null };

/**
 * What the agent should deliver: the alerts fired today or yesterday at or
 * above its tier that it has not confirmed sent, most urgent first, those it
 * holds marked with until when. Empty when the person has not named this
 * agent to deliver.
 */
export function agentQueue(file: AlertsFile, n: Notify, agent: string, now: Date): Due[] {
  if (n.agent !== agent) return [];
  const since = new Date(now.getTime() - LOOKBACK_MS).toISOString().slice(0, 10);
  const done = deliveredBy(file, agent, now);
  return file.items
    .filter((i) => agentWorthy(i) && i.firedAt.slice(0, 10) >= since && rank(tierOf(i)) >= rank(n.agentTier) && !done.ids.has(i.id) && !done.keys.has(i.key))
    .map((item) => ({ item, tier: tierOf(item), heldUntil: done.held.get(item.id) ?? null }))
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
 * agent: only what the agent has not confirmed sent, within the fallback
 * chosen, once the grace has passed (after the time it holds an alert to,
 * when it holds one for the person's quiet hours), or at once when the agent
 * is not seen. Email off with no agent never happens (the setting refuses
 * it), and is read as email on.
 */
export function emailCarries(candidates: readonly AlertItem[], file: AlertsFile, n: Notify, health: AgentHealth, now: Date): AlertItem[] {
  if (n.email || !n.agent) return [...candidates];
  const done = deliveredBy(file, n.agent, now);
  const relied = health === "seen";
  return candidates.filter((i) => {
    if (done.ids.has(i.id)) return false;
    if (n.fallback === "critical" && tierOf(i) !== "critical") return false;
    if (!relied) return true;
    const held = done.held.get(i.id);
    const from = Date.parse(held ?? i.notedAt ?? i.firedAt);
    return now.getTime() - from >= n.graceMinutes * 60_000;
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
export function notifyFrom(raw: { channel: string; agent: string | null; agentTier: string; fallback: string; grace: string }, agents: readonly string[]): { ok: true; notify: Notify } | { ok: false; why: string } {
  const channel = raw.channel === "agent" || raw.channel === "both" ? raw.channel : "email";
  const agent = channel === "email" ? null : raw.agent;
  if (channel !== "email" && (!agent || !agents.includes(agent))) return { ok: false, why: "Choose one of your agents to deliver alerts, or keep email alone." };
  const parsed = notifySchema.safeParse({
    email: channel !== "agent",
    agent,
    agentTier: raw.agentTier,
    fallback: raw.fallback,
    graceMinutes: Number(raw.grace) || DEFAULT_GRACE_MINUTES,
  });
  if (!parsed.success) return { ok: false, why: "That setting does not fit: the grace is 15 to 720 minutes and the tier one of normal, high or critical." };
  return { ok: true, notify: parsed.data };
}
