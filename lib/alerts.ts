/**
 * Alerts: every notice the app derives (a breach, a watch, a clock or date
 * within a week, a study finished or stopped, a filings read) and every
 * watchlist level a price has reached, kept in the vault's alerts file so
 * Notifications shows what fired and when, a dismissed one stays dismissed,
 * and the twice-daily check emails each firing once. An alert fires when its
 * condition starts to hold and clears when it stops; it fires again only
 * after it has cleared. Nothing here decides anything: the notices come from
 * the methodology's rules (lib/screens.ts), the levels from the person's own
 * records. Pure.
 */
import { z } from "zod";

import { saleLogged, type DecisionsFile } from "@/lib/decisions";
import { actionEventsOf, splitWords } from "@/lib/corporate-actions";
import { costInBase, money, type Book, type HoldingRecord, type Transaction } from "@/lib/holdings";
import { FIELDS, type FieldId } from "@/lib/ontology";
import type { Notice } from "@/lib/screens";
import type { StatementsFile } from "@/lib/statements";
import { FLEX_EXPIRY_WARN_DAYS, flexFailure, type FlexSummary, type SyncStatus } from "@/lib/connections";
import { flexRefused } from "@/lib/flex";
import { daysBetween, localMoment, longDate } from "@/lib/time";
import { closeMinutesOf, isTradingHours, MARKET_CLOSE_MINUTES, MARKET_HOLIDAYS, MARKET_OPEN_MINUTES, sessionBefore } from "@/lib/live";
import { driversMissingWhy, indexDrivers, newYorkClock, type MarketDay } from "@/lib/market-day";
import { matchLots, SPINOFF_DISPOSAL_DAYS, spinoffSaleDetails, spinoffSales, spinoffWords } from "@/lib/trades";
import { HISTORY_LABEL, historyWords, type ValuationHistory } from "@/lib/valuation-history";

export const ALERT_TONES = ["danger", "warn", "info", "ok"] as const;

/** At most this many figures on one alert. */
export const MAX_NOTICE_FIGURES = 6;

export const alertItemSchema = z.object({
  /** The notice's key and the instant it fired: one firing of one condition. */
  id: z.string().max(260),
  key: z.string().max(200),
  firedAt: z.string(),
  /** When the condition stopped holding; null while it holds. */
  clearedAt: z.string().nullable(),
  tone: z.enum(ALERT_TONES),
  title: z.string().max(300),
  detail: z.string().max(500),
  href: z.string().max(200),
  /** The figures drawn as chips under the alert (an event's moves); none for most. */
  figures: z.array(z.object({ label: z.string().max(40), value: z.string().max(24), tone: z.enum(["up", "down", "flat"]) })).max(MAX_NOTICE_FIGURES).default([]),
  emailedAt: z.string().nullable(),
  dismissedAt: z.string().nullable(),
  /** The instant the check first laid this firing on the file; `firedAt` is often the day's start. An agent's grace before the email fallback counts from it (lib/agent-notify.ts). */
  notedAt: z.string().nullable().optional(),
});
export type AlertItem = z.infer<typeof alertItemSchema>;

/** At most this many delivery confirmations kept, the newest. */
export const MAX_DELIVERIES = 400;

export const deliverySchema = z.object({
  /** The alert's id: one firing. */
  id: z.string().max(260),
  key: z.string().max(200),
  /** The agent key's id (lib/agent-keys.ts) that confirmed it. */
  agent: z.string().max(12),
  /** The channel the agent says it used, in its own word (whatsapp). */
  channel: z.string().max(24),
  at: z.string(),
  /**
   * Set when the agent took the alert but holds it for the person's quiet
   * hours, which the agent keeps and Invariant does not (Hamza, 23 Dec 2026):
   * the instant it says it will send it. Null once it confirms it sent it.
   */
  heldUntil: z.string().max(40).nullable().default(null),
});
export type Delivery = z.infer<typeof deliverySchema>;

export const alertsFileSchema = z.object({
  version: z.literal(1),
  items: z.array(alertItemSchema).max(400),
  /** The last twice-daily (or by-hand) check. */
  checkedAt: z.string().nullable().default(null),
  /** Why the last check could not email, as a sentence; null when it could or had nothing to send. */
  emailProblem: z.string().max(300).nullable().default(null),
  /** What an agent the person connected confirmed it delivered (`markDelivered`): one row per firing and agent, never the words. */
  deliveries: z.array(deliverySchema).max(MAX_DELIVERIES).default([]),
  updated: z.string(),
});
export type AlertsFile = z.infer<typeof alertsFileSchema>;
export const EMPTY_ALERTS: AlertsFile = { version: 1, items: [], checkedAt: null, emailProblem: null, deliveries: [], updated: "" };

/** Cleared alerts are kept this many days, then dropped. */
export const KEEP_CLEARED_DAYS = 30;
/** Days before the same alert, fired again after it cleared, is emailed again; Notifications shows it at once. Shorter than KEEP_CLEARED_DAYS, so the last email is still on file. */
export const EMAIL_AGAIN_DAYS = 7;
/** The keys of watchlist levels: only a check with prices can say they cleared. */
export const WATCH_PREFIX = "watch:";
/** The keys of a holding's 2% move in a session: only a check with the recaps can say they cleared. */
export const MOVE_PREFIX = "move:";
/**
 * What the Thesis Hunter found (lib/thesis-hunter.ts): no alert at all since
 * 5 Nov 2026 (Hamza: "that should only show in the weekly report"), so not on
 * Notifications, the push or an email; the weekly and monthly review carry the
 * finds (`withHunterFinds`). The key stays only so a file kept before is cleaned.
 */
export const HUNTER_PREFIX = "hunter:";
/** A kept alert of a kind that is no longer an alert, dropped at every read and check. */
export const retiredAlert = (key: string) => key.startsWith(HUNTER_PREFIX);
/** What an agent the person built found (lib/custom-agents.ts): on Notifications and in the push, never an email of its own. */
export const CUSTOM_AGENT_PREFIX = "agent:";
/** The keys of a company near its five-year low on the valuation metric chosen: only a check that read its closes can say they cleared. */
export const VALUATION_LOW_PREFIX = "valuation-low:";

/** A notice that is news: everything but the routine "filings read" line when every filing was read. The close's one push counts these. */
export function newsWorthy(item: Pick<AlertItem, "key" | "tone">): boolean {
  return !(item.key === "filings" && item.tone === "ok") && !retiredAlert(item.key);
}

/** The IBKR Flex token's alerts: refused by IBKR, a fetch that failed, near the expiry kept, or no expiry kept; cleared by the next good fetch, a new token or a kept expiry. */
export const FLEX_PREFIX = "flex:";

/**
 * The IBKR Flex token, told where the person looks (Hamza, 29 Dec 2026: an
 * expired token left the book nine days old with only Setup saying so).
 * IBKR refused the token kept now: one alert, keyed by its code, until a
 * fetch works or a new token is kept. Any other failed fetch: one alert,
 * keyed by its day. Each says how to check the expiry in IBKR and replace
 * the token. The expiry kept within `FLEX_EXPIRY_WARN_DAYS`: one alert,
 * keyed by that day; no expiry kept: one asking for it.
 */
export function flexNotices(flex: FlexSummary, sync: SyncStatus | null, bookAsOf: string | null, today: string): Notice[] {
  if (!flex) return [];
  const out: Notice[] = [];
  const failed = flexFailure(flex, sync);
  const since = bookAsOf ? ` Your holdings stay as of ${longDate(bookAsOf)} until a fetch works.` : "";
  const why = (failed?.sentence ?? "").replace(/ The figures from the last fetch or upload stay\.$/, "");
  if (failed && flexRefused(failed.code)) {
    out.push({ key: `${FLEX_PREFIX}refused:${failed.code}`, date: failed.at.slice(0, 10), tone: "danger", title: failed.code === "1012" ? "Your IBKR Flex token has expired" : "IBKR refused your Flex token", detail: `${why}${since} ${failed.code === "1012" ? FLEX_WHERE_WORDS : FLEX_CHECK_WORDS}`.slice(0, 500), href: "/setup#ibkr" });
    return out;
  }
  // Any other failure is told the day it happens (Hamza, 29 Dec 2026: "the fetch has not been successful today"); the next good fetch clears it.
  if (failed) out.push({ key: `${FLEX_PREFIX}failed:${failed.at.slice(0, 10)}`, date: failed.at.slice(0, 10), tone: "warn", title: "Today's IBKR fetch did not work", detail: `${why}${since} The app asks again on opening, after the close and tomorrow morning. If it keeps failing, the token may have expired. ${FLEX_CHECK_WORDS}`.slice(0, 500), href: "/setup#ibkr" });
  if (flex.expiresOn) {
    const left = daysBetween(today, flex.expiresOn);
    if (left >= 0 && left <= FLEX_EXPIRY_WARN_DAYS) {
      out.push({ key: `${FLEX_PREFIX}expiring:${flex.expiresOn}`, date: today, tone: "warn", title: left === 0 ? "Your IBKR Flex token expires today" : `Your IBKR Flex token expires in ${left} day${left === 1 ? "" : "s"}`, detail: `IBKR stops sending the statement on ${longDate(flex.expiresOn)}. In IBKR, open Performance & Reports, then Flex Queries, press the gear beside Flex Web Service Configuration, choose 1 year under Should Expire After and Generate New Token. Then keep it on Setup under Replace the Flex token.`, href: "/setup#ibkr" });
    }
  } else {
    // A token kept before the expiry was asked for (Hamza's of 29 Dec 2026 among them): asked once, cleared once a day is kept.
    out.push({ key: `${FLEX_PREFIX}no-expiry`, date: flex.savedAt.slice(0, 10), tone: "info", title: "When does your IBKR Flex token expire?", detail: `IBKR does not tell the app. Keep its expiry on Setup, under Keep the token's expiry: one year from ${longDate(flex.savedAt.slice(0, 10))} if you chose 1 year when you made it. The app then warns you ${FLEX_EXPIRY_WARN_DAYS} days before.`, href: "/setup#ibkr" });
  }
  return out;
}

/**
 * What moved the S&P 500, missing for too long (Hamza, 30 Dec 2026, Tasks
 * T-20261230-1843: the widget said "Not in yet" for two weeks before anyone
 * saw why). Told to the deployment's operators alone, since it is the app's
 * own read and nothing of a person's. Late when, in New York:
 *  - the session has been open `DRIVERS_LATE_IN_SESSION_MINUTES` (10:30) and
 *    the session so far has no split;
 *  - from `DRIVERS_LATE_AFTER_CLOSE_MINUTES` after the regular close (17:30,
 *    on an early close too, since the close is read from 16:20 either way)
 *    until the next session's first hour, and the kept close of the last
 *    session has no split.
 * A weekend or a holiday asks for the session before it, so it never fires
 * for a day with no session.
 */
export const DRIVERS_PREFIX = "market-drivers:";
export const DRIVERS_LATE_IN_SESSION_MINUTES = 60;
export const DRIVERS_LATE_AFTER_CLOSE_MINUTES = 90;

const hasDrivers = (day: MarketDay | null) => (indexDrivers(day).find((x) => x.name === "S&P 500")?.drivers.length ?? 0) > 0;

export function driversNotices(now: Date, closed: MarketDay | null, live: MarketDay | null): Notice[] {
  const ny = newYorkClock(now);
  const trading = ny.weekday !== "Sat" && ny.weekday !== "Sun" && !MARKET_HOLIDAYS.includes(ny.date);
  const notice = (session: string, during: boolean, day: MarketDay | null): Notice => ({
    key: `${DRIVERS_PREFIX}${session}${during ? ":session" : ""}`,
    date: ny.date,
    tone: "warn",
    title: during ? `What moved the S&P 500 is missing ${ny.minutes - MARKET_OPEN_MINUTES} minutes into the ${longDate(session)} session` : `What moved the S&P 500 is missing for the ${longDate(session)} close`,
    detail: `${driversMissingWhy(day && day.session === session ? day : null) ?? "The split came back empty."} The widget and the Dashboard show no split until it is read. Look at the market day's read in the logs ("[markets] day").`,
    href: "/ops",
  });
  if (trading && isTradingHours(now)) {
    if (ny.minutes < MARKET_OPEN_MINUTES + DRIVERS_LATE_IN_SESSION_MINUTES) return closedLate(sessionBefore(ny.date));
    return live && live.session === ny.date && hasDrivers(live) ? [] : [notice(ny.date, true, live)];
  }
  // After today's close nothing is asked until 17:30, while the close is being read; before the open the session before is the one asked for.
  const lateFrom = Math.max(closeMinutesOf(ny.date), MARKET_CLOSE_MINUTES) + DRIVERS_LATE_AFTER_CLOSE_MINUTES;
  if (trading && ny.minutes >= MARKET_OPEN_MINUTES) return ny.minutes >= lateFrom ? closedLate(ny.date) : [];
  return closedLate(sessionBefore(trading ? ny.date : nextDay(ny.date)));

  function closedLate(session: string): Notice[] {
    return closed && closed.session === session && hasDrivers(closed) ? [] : [notice(session, false, closed)];
  }
}

const nextDay = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Where an expired token is made again, in IBKR's own names; the 1012 sentence already says to generate one. */
export const FLEX_WHERE_WORDS = "In IBKR it is under Performance & Reports, then Flex Queries: the gear beside Flex Web Service Configuration.";

/** Where IBKR shows a token's expiry and how to replace it, in IBKR's own names. */
export const FLEX_CHECK_WORDS = "To check, open Performance & Reports in IBKR, then Flex Queries, and press the gear beside Flex Web Service Configuration: Current Token Details shows its expiry. To replace it, choose 1 year under Should Expire After, Generate New Token and keep it on Setup.";

/** A year's Recap waiting to be opened (lib/wrapped.ts `recapNotices`): on Notifications and the Dashboard, never an email. */
export const RECAP_NOTICE_PREFIX = "recap:";

/** A notice worth an email of its own: news, less what the person's own agents found, which Agents and Notifications carry, and the Recap waiting to be opened. */
export function emailWorthy(item: Pick<AlertItem, "key" | "tone">): boolean {
  return newsWorthy(item) && !item.key.startsWith(CUSTOM_AGENT_PREFIX) && !item.key.startsWith(RECAP_NOTICE_PREFIX) && !stageOfOneEmailReport(item.key);
}

/**
 * A results report's release or figures alert from 4 Nov 2026 on: kept on
 * Notifications, never emailed, since the report goes out once, whole, as its
 * own email (Hamza, 4 Nov 2026: "one email per report, when complete").
 */
const stageOfOneEmailReport = (key: string) => {
  const m = /^earnings-report:[^:]+:(\d{4}-\d{2}-\d{2}):(release|figures)$/.exec(key);
  return !!m && m[1] >= "2026-11-04";
};

/**
 * When a condition first held: the notice's own day, never later than now, so
 * "since you last looked" means what it did before alerts were kept. A notice
 * dated after now (a date ahead, or the person's day already begun east of
 * UTC) fires at the start of now's own day, so its id holds still from one
 * request to the next and Dismiss can find it.
 */
export const firedAtOf = (n: Pick<Notice, "date">, now: string) => {
  const day = `${n.date}T00:00:00.000Z`;
  return day < now ? day : `${now.slice(0, 10)}T00:00:00.000Z`;
};

/**
 * The file after a check: a notice with no open alert opens one; an open
 * alert whose notice is still there takes its current wording; one whose
 * notice is gone is cleared. `keepPrefix` keeps open the alerts of the
 * prefixes the caller could not test (a screen without prices keeps the
 * watchlist's and the moves'). Returns the alerts that fired now.
 */
const figuresOf = (n: Notice): AlertItem["figures"] => (n.figures ?? []).slice(0, MAX_NOTICE_FIGURES).map((f) => ({ label: f.label.slice(0, 40), value: f.value.slice(0, 24), tone: f.tone }));

export function reconcile(prev: AlertsFile | null, current: readonly Notice[], now: string, keepPrefix: string | readonly string[] | null = null): { file: AlertsFile; fired: AlertItem[] } {
  const keep = keepPrefix === null ? [] : typeof keepPrefix === "string" ? [keepPrefix] : keepPrefix;
  const items = (prev?.items ?? []).filter((i) => !retiredAlert(i.key)).map((i) => ({ ...i }));
  const open = new Map(items.filter((i) => i.clearedAt === null).map((i) => [i.key, i]));
  const seen = new Set<string>();
  const fired: AlertItem[] = [];
  for (const n of current) {
    if (seen.has(n.key) || retiredAlert(n.key)) continue;
    seen.add(n.key);
    const got = open.get(n.key);
    if (got) {
      got.tone = n.tone;
      got.title = n.title.slice(0, 300);
      got.detail = n.detail.slice(0, 500);
      got.href = n.href.slice(0, 200);
      got.figures = figuresOf(n);
      continue;
    }
    const firedAt = firedAtOf(n, now);
    const item: AlertItem = { id: `${n.key}@${firedAt}`.slice(0, 260), key: n.key.slice(0, 200), firedAt, clearedAt: null, tone: n.tone, title: n.title.slice(0, 300), detail: n.detail.slice(0, 500), href: n.href.slice(0, 200), figures: figuresOf(n), emailedAt: null, dismissedAt: null, notedAt: now };
    // A condition that cleared and holds again the same day is the same firing, reopened.
    const again = items.find((i) => i.id === item.id);
    if (again) {
      Object.assign(again, { ...item, emailedAt: again.emailedAt, dismissedAt: again.dismissedAt, notedAt: again.notedAt ?? now });
      continue;
    }
    items.push(item);
    fired.push(item);
  }
  for (const i of items) {
    if (i.clearedAt !== null || seen.has(i.key)) continue;
    if (keep.some((k) => i.key.startsWith(k))) continue;
    i.clearedAt = now;
  }
  const cutoff = new Date(Date.parse(now) - KEEP_CLEARED_DAYS * 86_400_000).toISOString();
  const kept = items.filter((i) => i.clearedAt === null || i.clearedAt >= cutoff).sort((a, b) => b.firedAt.localeCompare(a.firedAt) || a.key.localeCompare(b.key));
  const ids = new Set(kept.map((i) => i.id));
  const deliveries = (prev?.deliveries ?? []).filter((d) => ids.has(d.id) || d.at >= cutoff).slice(-MAX_DELIVERIES);
  return { file: { version: 1, items: kept.slice(0, 400), checkedAt: prev?.checkedAt ?? null, emailProblem: prev?.emailProblem ?? null, deliveries, updated: now }, fired };
}

/**
 * Keeps an agent's word that it delivered these alerts (Hamza, 23 Dec 2026:
 * "mark notifications delivered"), or, with `heldUntil`, that it took them
 * and holds them for the person's quiet hours until then. Each id is one
 * firing; an id the file does not hold, or one this agent already confirmed
 * sent, is returned apart and changes nothing. A hold is replaced by a later
 * hold or by the delivery, and a hold past `maxHeld` is kept at `maxHeld`.
 * Nothing else on the alert moves: it stays unread on Notifications until
 * the person reads it there.
 */
export function markDelivered(file: AlertsFile, ids: readonly string[], agent: string, channel: string, now: string, heldUntil: string | null = null, maxHeld: string | null = null): { file: AlertsFile; marked: string[]; unknown: string[]; already: string[] } {
  const byId = new Map(file.items.map((i) => [i.id, i]));
  const mine = file.deliveries.filter((d) => d.agent === agent);
  const sent = new Set(mine.filter((d) => d.heldUntil === null).map((d) => d.id));
  const until = heldUntil && maxHeld && heldUntil > maxHeld ? maxHeld : heldUntil;
  const marked: string[] = [];
  const unknown: string[] = [];
  const already: string[] = [];
  const rows: Delivery[] = [];
  for (const id of new Set(ids)) {
    const item = byId.get(id);
    if (!item) unknown.push(id);
    else if (sent.has(id)) already.push(id);
    else {
      marked.push(id);
      rows.push({ id, key: item.key, agent, channel: channel.trim().toLowerCase().slice(0, 24) || "agent", at: now, heldUntil: until });
    }
  }
  if (!rows.length) return { file, marked, unknown, already };
  const replaced = new Set(rows.map((r) => r.id));
  const kept = file.deliveries.filter((d) => !(d.agent === agent && d.heldUntil !== null && replaced.has(d.id)));
  return { file: { ...file, deliveries: [...kept, ...rows].slice(-MAX_DELIVERIES), updated: now }, marked, unknown, already };
}

/**
 * The alerts an email should carry: open, not dismissed, not yet emailed,
 * news, and fired today or yesterday. A condition that began earlier and was
 * never emailed (a study finished last month, the first check after mail was
 * set up) is on Notifications but is not news, so it is not sent.
 */
export function toEmail(file: AlertsFile, now: string): AlertItem[] {
  const since = new Date(Date.parse(`${now.slice(0, 10)}T00:00:00.000Z`) - 86_400_000).toISOString();
  // A condition that cleared and held again (a price back over a level and under it once more) is emailed again only after EMAIL_AGAIN_DAYS (Hamza, 1 Dec 2026: the same alert two days running).
  const again = new Date(Date.parse(now) - EMAIL_AGAIN_DAYS * 86_400_000).toISOString();
  const lately = new Set(file.items.filter((i) => i.emailedAt !== null && i.emailedAt >= again).map((i) => i.key));
  return file.items.filter((i) => i.clearedAt === null && i.dismissedAt === null && i.emailedAt === null && i.firedAt >= since && emailWorthy(i) && !lately.has(i.key));
}

/** Marks alerts emailed, so the next check does not send them again. */
export function markEmailed(file: AlertsFile, ids: readonly string[], now: string): AlertsFile {
  const set = new Set(ids);
  return { ...file, items: file.items.map((i) => (set.has(i.id) ? { ...i, emailedAt: now } : i)), updated: now };
}

/** Dismisses one alert, or every open one when `id` is null. A dismissed alert stays out of sight until it clears and fires again. */
export function dismiss(file: AlertsFile, id: string | null, now: string): AlertsFile {
  return { ...file, items: file.items.map((i) => ((id === null ? i.clearedAt === null : i.id === id) && i.dismissedAt === null ? { ...i, dismissedAt: now } : i)), updated: now };
}

/**
 * Unread: open, not dismissed and not marked read. Once Mark all read has
 * kept ids (`read`), they decide alone, so an alert that fires later the same
 * day is unread although it is dated the day's start; a file marked before
 * the ids existed reads by the instant (`seen`), as it did.
 */
export function unreadAlerts(file: AlertsFile, seen: string | null, read: readonly string[] = []): AlertItem[] {
  const marked = new Set(read);
  return file.items.filter((i) => i.clearedAt === null && i.dismissedAt === null && !retiredAlert(i.key) && !marked.has(i.id) && (marked.size ? true : !seen || i.firedAt > seen));
}

/** The ids to keep as read after Mark all read: every alert in the file now (the rest can no longer be unread), within the preference's room. */
export function readIds(file: AlertsFile, before: readonly string[] = []): string[] {
  const now = new Set(file.items.map((i) => i.id));
  return [...new Set([...before.filter((id) => now.has(id)), ...file.items.map((i) => i.id)])].slice(-400);
}

/**
 * Reconciles one prefix's alerts alone: the notices are laid on the items of
 * that prefix as `reconcile` does, and every other item is kept as it was.
 * For a run that could read one source and nothing else (the followed cards
 * on opening the app).
 */
export function reconcilePrefix(prev: AlertsFile | null, prefix: string, current: readonly Notice[], now: string): { file: AlertsFile; fired: AlertItem[] } {
  const mine = (prev?.items ?? []).filter((i) => i.key.startsWith(prefix));
  const rest = (prev?.items ?? []).filter((i) => !i.key.startsWith(prefix) && !retiredAlert(i.key));
  const { file, fired } = reconcile(prev ? { ...prev, items: mine } : null, current.filter((n) => n.key.startsWith(prefix)), now);
  const items = [...rest, ...file.items].sort((a, b) => b.firedAt.localeCompare(a.firedAt) || a.key.localeCompare(b.key)).slice(0, 400);
  return { file: { ...file, items, checkedAt: prev?.checkedAt ?? null, emailProblem: prev?.emailProblem ?? null, deliveries: prev?.deliveries ?? [] }, fired };
}

/** What Notifications draws: what holds now, then what fired and cleared lately; dismissed ones are left out. */
export function alertsView(file: AlertsFile): { now: AlertItem[]; earlier: AlertItem[]; dismissed: number } {
  const order = (t: AlertItem["tone"]) => ALERT_TONES.indexOf(t);
  const live = file.items.filter((i) => i.dismissedAt === null && !retiredAlert(i.key));
  return {
    now: live.filter((i) => i.clearedAt === null).sort((a, b) => order(a.tone) - order(b.tone) || b.firedAt.localeCompare(a.firedAt)),
    earlier: live.filter((i) => i.clearedAt !== null).sort((a, b) => (b.clearedAt ?? "").localeCompare(a.clearedAt ?? "")),
    dismissed: file.items.filter((i) => i.dismissedAt !== null && i.clearedAt === null && !retiredAlert(i.key)).length,
  };
}

// ---------------------------------------------------------------------------
// Statements

/** A statement or fund report that waits for the person to confirm it, or could not be read: on its day, until they act on Statements. */
export function statementNotices(file: StatementsFile | null): Notice[] {
  const out: Notice[] = [];
  for (const d of file?.documents ?? []) {
    if (d.status === "review") out.push({ key: `statement:${d.id}`, date: d.receivedAt.slice(0, 10), tone: "warn", title: `${d.name} waits for you`, detail: d.sentence ?? "Some figures could not be found in its text; confirm them or remove it on Statements.", href: "/statements" });
    if (d.status === "failed") out.push({ key: `statement:${d.id}`, date: d.receivedAt.slice(0, 10), tone: "danger", title: `${d.name} could not be read`, detail: d.sentence ?? "Remove it on Statements, or send it again.", href: "/statements" });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Watchlist levels

const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: v >= 100 ? 2 : 4 });
/** A figure from the filings, as a person reads it: two decimals at most. */
const fmtFigure = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 2 });

/**
 * The levels a price has reached: for every record with a level, the price
 * at or below its "below" level or at or above its "above" level; and for a
 * watched symbol (one not held) with a valuation, the price at or below the
 * valuation's low. The level is in the key, so a changed level is a new
 * alert. A symbol with no price is not tested.
 */
export function levelNotices(records: Record<string, HoldingRecord>, held: ReadonlySet<string>, prices: Readonly<Record<string, number | null>>, today: string): Notice[] {
  const out: Notice[] = [];
  for (const [symbol, r] of Object.entries(records)) {
    const sym = symbol.toUpperCase();
    const price = prices[sym] ?? null;
    if (price === null || !Number.isFinite(price)) continue;
    const watched = !held.has(sym);
    const href = watched ? "/watchlist" : `/holdings/${encodeURIComponent(sym)}`;
    const below = r.levels?.below ?? null;
    const above = r.levels?.above ?? null;
    if (below !== null && price <= below) out.push({ key: `${WATCH_PREFIX}${sym}:below:${below}`, date: today, tone: "warn", title: `${sym} at ${fmt(price)}, at or below your ${fmt(below)}`, detail: r.note ? `Your note: ${r.note}` : "The level you set on the watchlist.", href });
    if (above !== null && price >= above) out.push({ key: `${WATCH_PREFIX}${sym}:above:${above}`, date: today, tone: "warn", title: `${sym} at ${fmt(price)}, at or above your ${fmt(above)}`, detail: r.note ? `Your note: ${r.note}` : "The level you set on the watchlist.", href });
    const low = r.ownValuation?.low ?? null;
    if (watched && low !== null && price <= low && below === null)
      out.push({ key: `${WATCH_PREFIX}${sym}:value-low:${low}`, date: today, tone: "info", title: `${sym} at ${fmt(price)}, at or below your low valuation of ${fmt(low)}`, detail: `Valued ${r.ownValuation!.asOf}${r.ownValuation!.basis ? ` (${r.ownValuation!.basis})` : ""}; base ${fmt(r.ownValuation!.base)}.`, href });
  }
  return out;
}

// ---------------------------------------------------------------------------
// A holding's own triggers and kill signals

/** A trigger's figure in words: "Price", or the ontology's label for the field. */
export function triggerFieldLabel(field: string): string {
  return field === "price" ? "Price" : (FIELDS[field as FieldId]?.label ?? field);
}

/** The reading a trigger tests on a holding: its price, or the fundamental from its filings or research; null when there is none. */
export function triggerReading(h: Book["holdings"][number], field: string): number | null {
  if (field === "price") return h.price;
  const v = (h.fundamentals as Record<string, number | null | undefined> | undefined)?.[field];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * Every trigger and kill signal on a holding's record that its reading now
 * meets: a kill signal is a breach, a trigger a watch. One alert per trigger,
 * keyed by its id and level. A trigger with no reading is not met.
 */
export function triggerNotices(book: Book, today: string): Notice[] {
  const out: Notice[] = [];
  const seen = new Set<string>();
  for (const h of book.holdings) {
    const sym = h.symbol.toUpperCase();
    if (seen.has(sym)) continue;
    seen.add(sym);
    for (const t of h.record?.triggers ?? []) {
      const v = triggerReading(h, t.field);
      if (v === null || !(t.is === "lte" ? v <= t.value : v >= t.value)) continue;
      const label = triggerFieldLabel(t.field);
      out.push({
        key: `trigger:${sym}:${t.id}`,
        date: today,
        tone: t.kind === "kill" ? "danger" : "warn",
        title: `${sym}: ${t.kind === "kill" ? "kill signal" : "trigger"} met, ${label.toLowerCase()} ${t.field === "price" ? fmt(v) : fmtFigure(v)} ${t.is === "lte" ? "at or below" : "at or above"} ${fmt(t.value)}`,
        detail: t.note ? `Your ${t.kind === "kill" ? "kill signal" : "trigger"}: ${t.note}` : `The ${t.kind === "kill" ? "kill signal" : "trigger"} on ${sym}'s record.`,
        href: `/holdings/${encodeURIComponent(sym)}`,
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Checked by the person's own Claude against their broker (Hamza, 9 Nov 2026)

/**
 * The person's own Claude reads their broker's prices (through its own
 * connector, on its own schedule) and says which of their price levels and
 * price triggers are met now; the app keeps the verdict, never a price
 * (report_price_checks). Each met one is an alert keyed `broker:`, cleared
 * when a later check says it no longer holds.
 */
export const BROKER_PREFIX = "broker:";

export type BrokerCheck = { symbol: string; level?: "below" | "above"; trigger?: string; met: boolean };

/** What one check names that the records do not hold: a symbol with no record, a level not set, a trigger not on file or not on the price. */
export function unknownChecks(records: Record<string, HoldingRecord>, checks: readonly BrokerCheck[]): string[] {
  const bySym = new Map(Object.entries(records).map(([k, r]) => [k.toUpperCase(), r]));
  const out: string[] = [];
  for (const c of checks) {
    const sym = c.symbol.toUpperCase();
    const r = bySym.get(sym);
    if (!r) out.push(`${sym}: no record`);
    else if (c.level && (r.levels?.[c.level] ?? null) === null) out.push(`${sym}: no level ${c.level === "below" ? "below" : "above"}`);
    else if (c.trigger && !r.triggers.some((t) => t.id === c.trigger && t.field === "price")) out.push(`${sym}: no price trigger ${c.trigger}`);
    else if (!c.level && !c.trigger) out.push(`${sym}: names no level or trigger`);
  }
  return out;
}

/** The notices one check makes: each level or price trigger it says is met, in the person's own numbers, with no price. */
export function brokerNotices(records: Record<string, HoldingRecord>, held: ReadonlySet<string>, checks: readonly BrokerCheck[], today: string, at: string): Notice[] {
  const bySym = new Map(Object.entries(records).map(([k, r]) => [k.toUpperCase(), r]));
  const when = at.slice(11, 16);
  const out: Notice[] = [];
  for (const c of checks) {
    if (!c.met) continue;
    const sym = c.symbol.toUpperCase();
    const r = bySym.get(sym);
    if (!r) continue;
    const href = held.has(sym) ? `/holdings/${encodeURIComponent(sym)}` : "/watchlist";
    if (c.level) {
      const level = r.levels?.[c.level] ?? null;
      if (level === null) continue;
      out.push({ key: `${BROKER_PREFIX}${sym}:${c.level}:${level}`, date: today, tone: "warn", title: `${sym} at or ${c.level} your ${fmt(level)}, as your broker showed it`, detail: `Your Claude checked it against your broker at ${when} UTC.${r.note ? ` Your note: ${r.note}` : ""}`, href });
    } else if (c.trigger) {
      const t = r.triggers.find((x) => x.id === c.trigger && x.field === "price");
      if (!t) continue;
      out.push({ key: `${BROKER_PREFIX}${sym}:trigger:${t.id}`, date: today, tone: t.kind === "kill" ? "danger" : "warn", title: `${sym}: ${t.kind === "kill" ? "kill signal" : "trigger"} met, price ${t.is === "lte" ? "at or below" : "at or above"} ${fmt(t.value)}, as your broker showed it`, detail: `${t.note ? `Your ${t.kind === "kill" ? "kill signal" : "trigger"}: ${t.note}. ` : ""}Your Claude checked it against your broker at ${when} UTC.`, href });
    }
  }
  return out;
}

/** The alerts file after one check: what it says is met fires or holds, what it says is not met clears, and what it did not look at stays as it was. */
export function withBrokerChecks(prev: AlertsFile | null, records: Record<string, HoldingRecord>, held: ReadonlySet<string>, checks: readonly BrokerCheck[], today: string, now: string): { file: AlertsFile; fired: AlertItem[] } {
  const base = (c: BrokerCheck) => `${BROKER_PREFIX}${c.symbol.toUpperCase()}:${c.level ?? `trigger:${c.trigger}`}`;
  const looked = checks.map(base);
  const untouched: Notice[] = (prev?.items ?? [])
    .filter((i) => i.key.startsWith(BROKER_PREFIX) && i.clearedAt === null && !looked.some((b) => i.key === b || i.key.startsWith(`${b}:`)))
    .map((i) => ({ key: i.key, date: i.firedAt.slice(0, 10), tone: i.tone, title: i.title, detail: i.detail, href: i.href }));
  return reconcilePrefix(prev, BROKER_PREFIX, [...brokerNotices(records, held, checks, today, now), ...untouched], now);
}

// ---------------------------------------------------------------------------
// New trades

/** The keys of a new trade's question: only the person's answer or the window closing clears one. */
export const TRADE_PREFIX = "trade:";
/** A trade is new for this many days after its date, counted to the day the book was read. */
export const NEW_TRADE_DAYS = 14;
const TRADE_KINDS: readonly Transaction["kind"][] = ["buy", "sell", "option_open", "option_close"];

export type NewTrade = {
  key: string;
  date: string;
  kind: Transaction["kind"];
  /** As the broker names it; an option's full contract. */
  symbol: string;
  /** The company: the symbol, or an option's underlying. A Decision Log entry names this. */
  underlying: string;
  /** Summed over the day's fills; signed as the broker gives it. */
  quantity: number;
  account: string;
};

const tradeVerb = (t: Pick<NewTrade, "kind" | "quantity">) =>
  t.kind === "buy" ? "bought" : t.kind === "sell" ? "sold" : t.kind === "option_open" ? (t.quantity < 0 ? "sold to open" : "bought to open") : t.quantity < 0 ? "sold to close" : "bought to close";
const qty = (n: number) => String(Number(Math.abs(n).toFixed(4)));

/** "Bought 2.54 UBER": what a trade did, in words. */
export function tradeWords(t: Pick<NewTrade, "kind" | "quantity" | "symbol">): string {
  const v = tradeVerb(t);
  const unit = t.kind === "option_open" || t.kind === "option_close" ? ` contract${Math.abs(t.quantity) === 1 ? "" : "s"} of` : "";
  return `${v[0].toUpperCase()}${v.slice(1)} ${qty(t.quantity)}${unit} ${t.symbol}`;
}

/**
 * The trades of the last fortnight the person has given no reason for: each
 * day's fills of one symbol on one side, from the broker's own ledger, within
 * NEW_TRADE_DAYS of the day the book was read. A trade has its reason when a
 * Decision Log entry answers it (`action.on` is its key) or a trade entry
 * names its company within a week either side. Nothing here judges the trade.
 */
export function newTrades(book: Book, decisions: DecisionsFile | null): NewTrade[] {
  const by = new Map<string, NewTrade>();
  // A sale of shares that came in a spin-off asks for no reason: `tradeNotices` says what it was instead.
  const spunOff = spinoffSales(book.transactions);
  for (const t of book.transactions) {
    if (!TRADE_KINDS.includes(t.kind) || t.quantity === 0) continue;
    if (t.kind === "sell" && spunOff.has(`${t.symbol.trim().toUpperCase()}:${t.date}`)) continue;
    const age = daysBetween(t.date, book.asOf);
    if (age < 0 || age > NEW_TRADE_DAYS) continue;
    const symbol = t.symbol.trim();
    const key = `${TRADE_PREFIX}${symbol.toUpperCase()}:${t.date}:${t.kind}`;
    const got = by.get(key);
    if (got) {
      got.quantity += t.quantity;
      continue;
    }
    by.set(key, { key, date: t.date, kind: t.kind, symbol, underlying: (t.option?.underlying ?? symbol.split(/\s+/)[0]).toUpperCase(), quantity: t.quantity, account: t.account });
  }
  const entries = decisions?.entries ?? [];
  const answered = (n: NewTrade) =>
    entries.some((d) => d.action?.on === n.key || (d.kind === "trade" && d.symbol?.toUpperCase() === n.underlying && Math.abs(daysBetween(d.date, n.date)) <= 7));
  return [...by.values()].filter((n) => !answered(n)).sort((a, b) => b.date.localeCompare(a.date) || a.symbol.localeCompare(b.symbol));
}

/** The keys of shares received in a spin-off and of their sale: told, never asked about. */
export const SPINOFF_PREFIX = "spinoff:";

/**
 * Shares that came in a spin-off within NEW_TRADE_DAYS, and a sale of them:
 * each said for what it is (not bought, and so no reason asked for its
 * sale). Hamza, 27 Dec 2026: the MBGL shares SPGI spun off were sold the
 * next day and read as an ordinary sale owed a reason.
 */
export function spinoffNotices(book: Book, decisions: DecisionsFile | null = null): Notice[] {
  const spunOff = spinoffSales(book.transactions);
  const by = new Map<string, Notice>();
  const quantities = new Map<string, number>();
  const fresh = (date: string) => {
    const age = daysBetween(date, book.asOf);
    return age >= 0 && age <= NEW_TRADE_DAYS;
  };
  for (const t of book.transactions) {
    const symbol = t.symbol.trim().toUpperCase();
    const sale = t.kind === "sell" ? spunOff.get(`${symbol}:${t.date}`) : undefined;
    if ((t.kind !== "spinoff" && sale === undefined) || t.quantity === 0 || !fresh(t.date)) continue;
    const key = `${SPINOFF_PREFIX}${symbol}:${t.date}:${t.kind === "spinoff" ? "received" : "sold"}`;
    const quantity = (quantities.get(key) ?? 0) + Math.abs(t.quantity);
    quantities.set(key, quantity);
    const parent = t.kind === "spinoff" ? (t.parent ?? "") : sale!;
    const from = spinoffWords(parent);
    by.set(key, {
      key,
      date: book.asOf > t.date ? book.asOf : t.date,
      tone: "info",
      title: t.kind === "spinoff" ? `Received ${qty(quantity)} ${symbol} in ${from}` : `Sold ${qty(quantity)} ${symbol} from ${from}`,
      detail: t.kind === "spinoff" ? `On ${longDate(t.date)} in ${t.account}. Not a purchase: they came with your ${parent ? `${parent} ` : ""}shares. A sale of them within ${SPINOFF_DISPOSAL_DAYS} days asks for no reason.` : `On ${longDate(t.date)} in ${t.account}. The shares came in ${from}, not from a purchase, so no reason is asked.${disposalFiled(decisions, symbol, t.date) ? " Logged on the Decision Log as a spin-off disposal." : ""}`,
      href: "/trades",
    });
  }
  return [...by.values()];
}

/** The marker on a Decision Log entry the app filed for a spin-off disposal: `spinoff-disposal:SYMBOL:DATE`. */
export const SPINOFF_DISPOSAL_PREFIX = "spinoff-disposal:";

/** How long after the distribution a sale of spin-off shares asks for no reason and is logged by the app as a spin-off disposal (set in `lib/trades.ts`). */
export { SPINOFF_DISPOSAL_DAYS };

export type SpinoffDisposal = { key: string; symbol: string; date: string; received: string; parent: string; quantity: number; account: string };

/**
 * The sales the app logs by itself as a spin-off disposal (Hamza, 27 Dec
 * 2026: "Yes, log them itself"): shares that came in a spin-off, sold within
 * SPINOFF_DISPOSAL_DAYS of arriving. Only a sale still new (NEW_TRADE_DAYS),
 * so an old one is never filed over the person's own record of it; and none
 * that already has an entry naming the company within a week of it, the
 * app's or anyone's, so a sale is never logged twice.
 */
export function spinoffDisposals(book: Book, decisions: DecisionsFile | null): SpinoffDisposal[] {
  const sales = spinoffSaleDetails(book.transactions);
  const by = new Map<string, SpinoffDisposal>();
  for (const t of book.transactions) {
    if (t.kind !== "sell" || t.quantity === 0) continue;
    const symbol = t.symbol.trim().toUpperCase();
    const sale = sales.get(`${symbol}:${t.date}`);
    if (!sale) continue;
    const age = daysBetween(t.date, book.asOf);
    if (age < 0 || age > NEW_TRADE_DAYS || !sale.exempt) continue;
    const key = `${SPINOFF_DISPOSAL_PREFIX}${symbol}:${t.date}`;
    const got = by.get(key);
    if (got) got.quantity += Math.abs(t.quantity);
    else by.set(key, { key, symbol, date: t.date, received: sale.received, parent: sale.parent, quantity: Math.abs(t.quantity), account: t.account });
  }
  return [...by.values()].filter((d) => !disposalFiled(decisions, d.symbol, d.date));
}

/** Whether a spin-off sale already has an entry: the app's own, or any naming the company within a week of the sale. */
function disposalFiled(decisions: DecisionsFile | null, symbol: string, date: string): boolean {
  const key = `${SPINOFF_DISPOSAL_PREFIX}${symbol}:${date}`;
  return (decisions?.entries ?? []).some((d) => d.action?.on === key) || saleLogged(decisions, symbol, date);
}

/** The title and words of the app's entry for a spin-off disposal. */
export function spinoffDisposalTitle(d: SpinoffDisposal): string {
  return `Spin-off disposal: sold ${qty(d.quantity)} ${d.symbol} from ${spinoffWords(d.parent)}`;
}

export function spinoffDisposalText(d: SpinoffDisposal): string {
  const days = daysBetween(d.received, d.date);
  return [
    `Spin-off disposal. ${qty(d.quantity)} ${d.symbol} came ${d.parent ? `with the ${d.parent} shares` : "in a spin-off"} on ${longDate(d.received)} and were sold on ${longDate(d.date)} in ${d.account}, ${days === 0 ? "the same day" : `${days} day${days === 1 ? "" : "s"} later`}.`,
    `Shares received in a spin-off were not bought, so their sale within ${SPINOFF_DISPOSAL_DAYS} days of the distribution needs no other reason.`,
    "Filed by the app. Edit it to add your own words.",
  ].join("\n\n");
}

/** The keys of a corporate action that changed a holding's shares: told, never asked about. */
export const CORP_ACTION_PREFIX = "corp-action:";

const fraction = (f: number) => (f === 2 ? "half" : f === 3 ? "a third" : f === 4 ? "a quarter" : f === 5 ? "a fifth" : f === 10 ? "a tenth" : `1/${String(Number(f.toFixed(4)))}`);

/**
 * Each corporate action that changed a holding's shares within
 * NEW_TRADE_DAYS of the statement (Hamza, 28 Dec 2026: "it should inform the
 * user on these corporate actions"): a split, a reverse split, a stock
 * dividend, a merger in shares, cash or both, a symbol change or a
 * write-off, said for what it did to the shares, their cost and the trades
 * before it, and what the app did with them (lib/corporate-actions.ts,
 * `matchLots`). Older ones are read the same way but not told, so a first
 * statement with a year of actions does not flood Notifications. Where
 * IBKR's cost for the shares received and the app's lots differ, both are
 * given; Holdings shows IBKR's. A spin-off is `spinoffNotices`'.
 */
export function corporateActionNotices(book: Book): Notice[] {
  const events = actionEventsOf(book).filter((e) => {
    const age = daysBetween(e.date, book.asOf);
    return age >= 0 && age <= NEW_TRADE_DAYS;
  });
  if (!events.length) return [];
  const base = book.fx.base;
  const cash = (n: number) => money(n, base, 2);
  const lots = matchLots(book);
  const by = new Map<string, Notice>();
  for (const e of events) {
    const key = `${CORP_ACTION_PREFIX}${e.from}:${e.date}:${e.code}`;
    if (by.has(key)) continue;
    const closedHere = lots.closed.filter((l) => l.action && l.closed === e.date && l.symbol.toUpperCase() === e.from);
    const closedCost = closedHere.reduce((a, l) => a + l.cost, 0);
    const closedPnl = closedHere.reduce((a, l) => a + l.pnl, 0);
    const gain = (n: number) => (n >= 0 ? `a gain of ${cash(n)}` : `a loss of ${cash(-n)}`);
    const on = `On ${longDate(e.date)} in ${e.account}.`;
    // IBKR's cost for the shares received against the app's lots, when the lots cover every share held.
    const costCheck = (symbol: string) => {
      const holding = book.holdings.find((h) => h.symbol.toUpperCase() === symbol);
      const mine = lots.open.filter((l) => l.symbol.toUpperCase() === symbol);
      const held = mine.reduce((a, l) => a + l.quantity, 0);
      if (!holding || !mine.length || Math.abs(held - holding.quantity) > 1e-4) return "";
      const theirs = costInBase(holding, book.fx);
      const ours = mine.reduce((a, l) => a + l.cost, 0);
      return theirs !== null && Math.abs(theirs - ours) > 0.5 ? ` IBKR's cost for ${symbol} is ${cash(theirs)}; the app's lots make it ${cash(ours)}. Holdings shows IBKR's.` : "";
    };
    let title: string;
    let detail: string;
    if (e.kind === "split") {
      const f = e.factor;
      const record = book.holdings.find((h) => h.symbol.toUpperCase() === e.to)?.record;
      const levels = f && record?.levels ? [record.levels.below ? `below ${cash(record.levels.below)} reads ${cash(record.levels.below / f)}` : "", record.levels.above ? `above ${cash(record.levels.above)} reads ${cash(record.levels.above / f)}` : ""].filter(Boolean) : [];
      const priceTriggers = (record?.triggers ?? []).filter((t) => t.field === "price").length;
      const words = f ? splitWords(f) : null;
      const [newer, older] = words ? words.split(" for ") : ["", ""];
      title = e.code === "SD" ? `${e.from} paid a stock dividend in shares${words ? `, ${words}` : ""}` : `${e.from} ${f !== null && f < 1 ? "reverse " : ""}split${words ? ` ${words}` : ""}${e.to !== e.from ? `, now ${e.to}` : ""}`;
      detail = !f
        ? `${on} IBKR's words do not give the ratio, so earlier trades are left as they were traded. Holdings shows IBKR's count.`
        : [
            on,
            f > 1 ? `${older === "1" ? "Each share" : `Every ${older} shares`} became ${newer}, so you hold ${words === `${Math.round(f)} for 1` ? `${Math.round(f)} times as many` : "more"} at ${words === `${Math.round(f)} for 1` ? fraction(Math.round(f)) : "less"} of the price; what they cost and what they are worth did not change.` : `Every ${older} shares became ${newer}, so you hold fewer at a higher price; what they cost and what they are worth did not change.`,
            closedHere.length ? `The fraction left over, ${qty(closedHere.reduce((a, l) => a + l.quantity, 0))} shares, was paid in cash: ${cash(closedHere.reduce((a, l) => a + l.proceeds, 0))}, ${gain(closedPnl)}. Not your sale, so no reason is asked.` : "",
            "Trades before it show in today's shares, each with how it was traded.",
            record?.ownValuation ? "Your own valuation is put in today's shares." : "",
            levels.length ? `Your price levels were left as you wrote them; if you set them before the split, ${levels.join(" and ")} in today's shares.` : "",
            priceTriggers ? `Check your ${priceTriggers === 1 ? "price trigger" : "price triggers"} on ${e.to} the same way.` : "",
          ].filter(Boolean).join(" ");
    } else if (e.kind === "exchange") {
      const moved = lots.open.filter((l) => l.symbol.toUpperCase() === e.to && l.from === e.from).reduce((a, l) => a + l.cost, 0);
      title = `${e.from} merged into ${e.to}`;
      detail = `${on} Your ${qty(e.out)} ${e.from} became ${qty(e.in)} ${e.to}.${moved ? ` Their cost, ${cash(moved)}, carries over,` : " Their cost carries over,"} and the lots keep the days you bought them. Not your sale, so no reason is asked.${costCheck(e.to)}`;
    } else if (e.kind === "cash") {
      title = `${e.from} bought out for cash`;
      const each = e.out > 0 ? e.cash / e.out : 0;
      detail = `${on} Your ${qty(e.out)} ${e.from} were taken for ${cash(e.cash)}${each ? `, ${cash(each)} a share` : ""}.${closedHere.length ? ` Against what they cost, ${cash(closedCost)}, that is ${gain(closedPnl)}.` : ""} Not your sale, so no reason is asked.`;
    } else if (e.kind === "mixed") {
      const moved = lots.open.filter((l) => l.symbol.toUpperCase() === e.to && l.from === e.from).reduce((a, l) => a + l.cost, 0);
      const how = e.realized !== null ? "as IBKR's realised P&L splits it" : e.value !== null ? "by the value of each part" : `with the cash read as a return of cost first, since IBKR gives no value for the ${e.to} shares`;
      title = `${e.from} merged into ${e.to} for shares and cash`;
      detail = `${on} Your ${qty(e.out)} ${e.from} became ${qty(e.in)} ${e.to} and ${cash(e.cash)} in cash. Their cost, ${cash(moved + closedCost)}, is split ${how}: ${cash(moved)} carries to ${e.to} and ${cash(closedCost)} went with the cash, ${gain(closedPnl)}. Not your sale, so no reason is asked.${costCheck(e.to)}`;
    } else if (e.kind === "rename") {
      title = `${e.from} is now ${e.to}`;
      detail = `${on} Your ${qty(e.out)} shares keep their cost and the days you bought them, and your record follows to ${e.to}. Trades lists the earlier ones under ${e.from}, and a thesis on ${e.from} stays under ${e.from} until you move it.${costCheck(e.to)}`;
    } else if (e.kind === "writeoff") {
      title = `${e.from} written off`;
      detail = `${on} Your ${qty(e.out)} ${e.from} were removed at no value${closedHere.length ? `: ${gain(closedPnl)} against their cost` : ""}. Not your sale, so no reason is asked.`;
    } else {
      title = `${e.from}: a corporate action`;
      detail = `${on} IBKR lists "${e.description || e.code}". The app could not read what it did to the shares; Holdings shows IBKR's count.`;
    }
    by.set(key, { key, date: book.asOf > e.date ? book.asOf : e.date, tone: "info", title, detail, href: "/trades" });
  }
  return [...by.values()];
}

/** Each new trade as a question on Notifications: the trade, and whether there was a reason; and what came by spin-off, said. */
export function tradeNotices(book: Book, decisions: DecisionsFile | null): Notice[] {
  // A sale of spin-off shares after SPINOFF_DISPOSAL_DAYS asks like any other, and still says where the shares came from.
  const spun = spinoffSaleDetails(book.transactions);
  return [...spinoffNotices(book, decisions), ...corporateActionNotices(book), ...newTrades(book, decisions).map((t) => {
    const late = t.kind === "sell" ? spun.get(`${t.symbol.toUpperCase()}:${t.date}`) : undefined;
    const from = late ? ` The shares came in ${spinoffWords(late.parent)} on ${longDate(late.received)}, ${daysBetween(late.received, t.date)} days before, past the ${SPINOFF_DISPOSAL_DAYS} days a spin-off sale needs no reason.` : "";
    return {
      key: t.key,
      // Dated the day the broker's ledger showed it, so a Friday trade read on Monday is still news for the email.
      date: book.asOf > t.date ? book.asOf : t.date,
      tone: "info" as const,
      title: `New trade: ${tradeWords(t).replace(/^./, (c) => c.toLowerCase())}${late ? ` from ${spinoffWords(late.parent)}` : ""}`,
      detail: `On ${longDate(t.date)} in ${t.account}.${from} Is there a reason? Write it on Notifications and it is kept with ${t.underlying}.`,
      href: "/notifications",
    };
  })];
}

// ---------------------------------------------------------------------------
// A trade made on a trigger (Hamza, 11 Dec 2026: "does it automatically
// realise reason was trigger hit ... no manual reason needed?")

/** A trigger or level that fired up to this many days before a trade (or on its day) can be the trade's reason. */
export const TRIGGER_TRADE_DAYS = 7;

/** One of the person's own triggers or levels whose alert fired before a trade, read from the kept alerts file. */
export type TradeTrigger = {
  /** The alert's key without its symbol's side: `trigger:<id>`, `below:<level>`, `above:<level>`, `value-low:<level>`; one trigger checked by the app and by the broker is one. */
  id: string;
  /** The day it fired. */
  day: string;
  /** The alert's own title, which carries the reading and the level as they were then. */
  title: string;
  /** The person's own note on the trigger, when the record still has it. */
  note: string | null;
};

/** The side a trigger or level points to: a buy for a price at or below a level, a sell for a kill signal or a price at or above one; null when it says nothing about a side. */
function triggerSide(key: string, record: HoldingRecord | undefined, title: string): "buy" | "sell" | null {
  const parts = key.split(":");
  // watch:SYM:below:L, broker:SYM:below:L, and the value-low of a watchlist record.
  if (parts.includes("below") || parts.includes("value-low")) return "buy";
  if (parts.includes("above")) return "sell";
  const id = parts[0] === "broker" ? parts[3] : parts[2];
  const t = record?.triggers.find((x) => x.id === id);
  // A trigger taken off the record after the trade is read from its alert's own words.
  const kill = t ? t.kind === "kill" : /kill signal met/.test(title);
  if (kill) return "sell";
  const onPrice = t ? t.field === "price" : /trigger met, price /.test(title);
  const below = t ? t.is === "lte" : / at or below /.test(title);
  // A trigger on a figure other than the price (a P/E at or below a level) is read as a reason to buy only.
  if (!onPrice) return "buy";
  return below ? "buy" : "sell";
}

/**
 * The person's own triggers and levels on a trade's company whose alert
 * fired within TRIGGER_TRADE_DAYS before the trade, on the trade's side: a
 * buy after a trigger or a level below, a sale after a kill signal or a
 * level above. The same trigger fired twice, or checked by the app and by
 * the broker, is one. An option trade has none.
 */
export function triggersBefore(trade: NewTrade, alerts: AlertsFile | null, records: Record<string, HoldingRecord>): TradeTrigger[] {
  if (trade.kind !== "buy" && trade.kind !== "sell") return [];
  const sym = trade.underlying;
  const record = Object.entries(records).find(([k]) => k.toUpperCase() === sym)?.[1];
  const out = new Map<string, TradeTrigger>();
  for (const i of alerts?.items ?? []) {
    const key = i.key.includes("|") ? i.key.slice(i.key.indexOf("|") + 1) : i.key;
    const prefix = ["trigger:", WATCH_PREFIX, BROKER_PREFIX].find((p) => key.startsWith(`${p}${sym}:`));
    if (!prefix) continue;
    const day = i.firedAt.slice(0, 10);
    const age = daysBetween(day, trade.date);
    if (age < 0 || age > TRIGGER_TRADE_DAYS) continue;
    if (triggerSide(key, record, i.title) !== trade.kind) continue;
    const rest = key.slice(prefix.length + sym.length + 1);
    const id = prefix === "trigger:" ? `trigger:${rest}` : rest;
    const t = id.startsWith("trigger:") ? record?.triggers.find((x) => x.id === id.slice(8)) : undefined;
    const got = out.get(id);
    // The firing nearest the trade stands for the trigger.
    if (!got || got.day < day) out.set(id, { id, day, title: i.title, note: t?.note ?? (id.startsWith("below") || id.startsWith("above") ? (record?.note ?? null) : null) });
  }
  return [...out.values()].sort((a, b) => b.day.localeCompare(a.day));
}

/** The words of a trade's reason when exactly one trigger stands behind it. */
export function triggerReasonText(trade: NewTrade, t: TradeTrigger): string {
  return [
    `Trigger hit: ${t.title} (alert fired ${longDate(t.day)}).`,
    t.note ? `Your note on it: ${t.note}` : null,
    `Filed by the app from your trigger, since the ${trade.kind === "buy" ? "purchase" : "sale"} came ${t.day === trade.date ? "the same day" : `${daysBetween(t.day, trade.date)} day${daysBetween(t.day, trade.date) === 1 ? "" : "s"} after it`}. Edit it to put the reason in your own words.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * The reasons the app files by itself: each new trade (still asking for its
 * reason) behind which exactly one of the person's triggers or levels fired.
 * None when no trigger fired, or when two or more did, since then the app
 * cannot tell which one was the reason; the question stays for the person.
 */
export function triggerReasons(book: Book, decisions: DecisionsFile | null, alerts: AlertsFile | null, records: Record<string, HoldingRecord>): { trade: NewTrade; trigger: TradeTrigger }[] {
  return newTrades(book, decisions).flatMap((trade) => {
    const found = triggersBefore(trade, alerts, records);
    return found.length === 1 ? [{ trade, trigger: found[0] }] : [];
  });
}

/** The marker on a Decision Log entry the app filed from a trigger, so Notifications can say so until it is edited. */
export const TRIGGER_REASON_PREFIX = "trigger-reason:";

/** Each reason the app filed from a trigger in the last fortnight, as a notice: what it said, and that it can be edited. Edited into the person's own words, it says nothing more. */
export function triggerReasonNotices(book: Book, decisions: DecisionsFile | null): Notice[] {
  return (decisions?.entries ?? [])
    .filter((d) => d.via === "app" && d.action?.on.startsWith(TRADE_PREFIX) && d.kind === "trade")
    .filter((d) => {
      const age = daysBetween(d.date, book.asOf);
      return age >= 0 && age <= NEW_TRADE_DAYS;
    })
    .map((d) => ({
      key: `${TRIGGER_REASON_PREFIX}${d.action!.on.slice(TRADE_PREFIX.length)}`,
      date: book.asOf > d.date ? book.asOf : d.date,
      tone: "info" as const,
      title: `${d.title}: reason kept from your trigger`,
      detail: `${d.text.split("\n\n")[0]} Edit it on the Decision Log to give your own reason.`.slice(0, 500),
      href: "/decisions",
    }));
}

// ---------------------------------------------------------------------------
// The email

const TONE_WORD: Record<AlertItem["tone"], string> = { danger: "Breach", warn: "Watch", info: "Note", ok: "Done" };
const TONE_COLOUR: Record<AlertItem["tone"], string> = { danger: "#b4232c", warn: "#a86200", info: "#1f5f8b", ok: "#1d7a4f" };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type AlertsEmail = { subject: string; text: string; html: string };

/**
 * One email for the alerts a check found new: worst first, each with its
 * detail (which names the methodology's section) and a link into the app
 * when the deployment's address is known. Plain, inline-styled, like the
 * reports.
 */
export function alertsEmail(items: readonly AlertItem[], appUrl: string | null, checkedAt: string): AlertsEmail {
  const sorted = [...items].sort((a, b) => ALERT_TONES.indexOf(a.tone) - ALERT_TONES.indexOf(b.tone));
  const n = sorted.length;
  const subject = `${n} new alert${n === 1 ? "" : "s"}: ${sorted[0]?.title ?? ""}`.slice(0, 160);
  const base = appUrl && /^https:\/\/[^/\s]+$/.test(appUrl.replace(/\/$/, "")) ? appUrl.replace(/\/$/, "") : null;
  const link = (href: string) => (base && href.startsWith("/") ? `${base}${href}` : null);
  const when = `${localMoment(checkedAt)} your time`;
  const text = [
    `${n} new alert${n === 1 ? "" : "s"} at the check of ${when}.`,
    "",
    ...sorted.flatMap((i) => [`${TONE_WORD[i.tone]}: ${i.title}`, `  ${i.detail}`, ...(link(i.href) ? [`  ${link(i.href)}`] : []), ""]),
    base ? `Every alert: ${base}/notifications` : "Every alert is on the Notifications screen.",
    "Each alert is emailed once, when it fires. Not investment advice.",
  ].join("\n");
  const rows = sorted
    .map((i) => {
      const href = link(i.href);
      const title = href ? `<a href="${esc(href)}" style="color:#15171d;text-decoration:underline">${esc(i.title)}</a>` : esc(i.title);
      return (
        `<tr><td style="padding:10px 14px;border-bottom:1px solid #ece9e0;vertical-align:top;white-space:nowrap;font:600 12px/20px Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:${TONE_COLOUR[i.tone]}">${TONE_WORD[i.tone]}</td>` +
        `<td style="padding:10px 14px;border-bottom:1px solid #ece9e0;font:15px/20px Arial,sans-serif;color:#15171d">${title}<div style="font:13px/18px Arial,sans-serif;color:#5a5e68">${esc(i.detail)}</div></td></tr>`
      );
    })
    .join("");
  const html =
    `<div style="background:#f4f1ea;padding:24px 16px"><div style="max-width:640px;margin:0 auto">` +
    `<p style="margin:0 0 4px;font:600 12px/16px Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#0f7b75">Invariant · Alerts</p>` +
    `<h1 style="margin:0 0 16px;font:700 22px/28px Arial,sans-serif;color:#15171d">${n} new alert${n === 1 ? "" : "s"}</h1>` +
    `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#fff;border-radius:12px">${rows}</table>` +
    `<p style="margin:16px 0 0;font:13px/18px Arial,sans-serif;color:#5a5e68">Checked ${esc(when)}. ${base ? `<a href="${esc(`${base}/notifications`)}" style="color:#0f7b75">Every alert</a> is on Notifications.` : "Every alert is on the Notifications screen."} Each alert is emailed once, when it fires. Not investment advice.</p>` +
    `</div></div>`;
  return { subject, text, html };
}

// ---------------------------------------------------------------------------
// Five-year valuation lows

/**
 * A holding or watchlist company whose multiple on the valuation metric the
 * person chose (its trailing twin for the market size or a DCF) is within
 * NEAR_LOW_PCT of its five-year low, with two years of history at least
 * (Hamza, 20 Oct 2026), and its forward P/E from the filings beside it
 * (`beside`; Hamza, 23 Oct 2026). The metric is in the key, so choosing
 * another is a new alert; it clears when the multiple rises off the low.
 */
export function valuationLowNotices(subjects: readonly { symbol: string; held: boolean; chosen: boolean; beside?: boolean; history: ValuationHistory | null }[], today: string): Notice[] {
  const out: Notice[] = [];
  for (const { symbol, held, chosen, beside, history: h } of subjects) {
    if (!h?.nearLow || !h.now || !h.low) continue;
    const label = HISTORY_LABEL[h.metric];
    out.push({
      key: `${VALUATION_LOW_PREFIX}${symbol}:${h.metric}`,
      date: today,
      tone: "info",
      title: `${symbol} near its five-year low ${label}: ${h.now.value.toFixed(1)}x`,
      detail: `${held ? "Held" : "On the watchlist"}. ${historyWords(h)} ${beside ? "The forward P/E is watched beside the method chosen in the Valuation calculator." : chosen ? "The metric follows the method chosen in the Valuation calculator." : `No method is chosen in the Valuation calculator, so ${label}.`}`,
      href: `/theses/${encodeURIComponent(symbol)}#valuation`,
    });
  }
  return out;
}
