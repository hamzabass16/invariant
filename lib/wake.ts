import { z } from "zod";

import { POST_FROM, PRE_FROM } from "@/lib/earnings";
import type { EconEvent } from "@/lib/econ-calendar";
import { EARLY_RETRY_HOURS, readFrom, reportable } from "@/lib/macro-report";
import type { ResultsFiling } from "@/lib/reaction-history";
import { isDue, slotKey, staleClaim, type Schedule } from "@/lib/report";
import { daysBetween } from "@/lib/time";

/**
 * When a scheduled run has something to do, worked out without the database
 * (Hamza, 2 Dec 2026: "so that we can remain on the free plan"). The free
 * database sleeps after five idle minutes and every wake costs at least that
 * much compute, so the quarter-hourly results watch, the hourly reviews and
 * the hourly dispatcher each ask a hint kept in the shared data cache first
 * (lib/wake-run.ts) and wake the database only when the hint says a run is
 * due. Pure.
 */

/** A followed company's results as kept for the gate (company_figures kind "results"): its day and when in it, or none where no calendar is read (SOURCES=licensed) and the SEC's filings are the calendar. */
export const watchEntrySchema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), time: z.enum(["pre", "post", "unknown"]).nullable() });
export type WatchEntry = z.infer<typeof watchEntrySchema>;
export type WatchRow = { symbol: string; entry: WatchEntry; readAt: string };

/** A row no earnings read has kept for this many days is a company no one follows any more. */
export const WATCH_KEEP_DAYS = 7;

/** The followed companies' rows as the registry keeps them; one that does not parse, or is older than WATCH_KEEP_DAYS, is left out. */
export function watchRows(rows: readonly { symbol: string; entry: unknown; readAt: string }[], now: Date): WatchRow[] {
  const out: WatchRow[] = [];
  for (const r of rows) {
    const entry = watchEntrySchema.safeParse(r.entry);
    if (!entry.success) continue;
    if (now.getTime() - Date.parse(r.readAt) > WATCH_KEEP_DAYS * 86_400_000) continue;
    out.push({ symbol: r.symbol, entry: entry.data, readAt: r.readAt });
  }
  return out;
}

/** The minute of New York's day from which a report of that time is looked for, as the results watch reads it (`resultsWatchDue`). */
const fromMinutes = (time: string | null) => (time === "post" ? POST_FROM : PRE_FROM);

/** Whether a results day's hour has come: the day itself from its hour, or the day after. */
function hourCome(date: string, time: string | null, ny: { date: string; minutes: number }): boolean {
  if (date === ny.date) return ny.minutes >= fromMinutes(time);
  return date < ny.date && daysBetween(date, ny.date) <= 1;
}

/**
 * The companies whose filings the gate asks the SEC for now: those with
 * results today whose hour has come, or yesterday, and, where no calendar is
 * read, every company followed.
 */
export function symbolsToAsk(rows: readonly WatchRow[], ny: { date: string; minutes: number }): string[] {
  return rows.filter((r) => (r.entry.date === null ? true : hourCome(r.entry.date, r.entry.time, ny))).map((r) => r.symbol);
}

/**
 * The wakes the results watch owes for what the SEC lists: one per filing
 * that may carry the results (`resultsFilings`) on or after the company's
 * results day, once its hour has come; where no calendar is read, one per
 * such filing today or yesterday. A company the SEC could not be asked about
 * (none in its list, or a failed read) gets one wake when its hour comes, as
 * the watch did before. Keys alone: the caller wakes for a key it has not
 * seen before.
 */
export function resultsWakes(rows: readonly WatchRow[], found: ReadonlyMap<string, readonly ResultsFiling[] | null>, ny: { date: string; minutes: number }): string[] {
  const keys: string[] = [];
  for (const r of rows) {
    if (!found.has(r.symbol)) continue;
    const filings = found.get(r.symbol) ?? null;
    if (filings === null) {
      if (r.entry.date !== null) keys.push(`results:${r.symbol}:${r.entry.date}`);
      continue;
    }
    for (const f of filings) {
      const day = r.entry.date;
      // A release the day before the calendar's date is the same results, filed early.
      if (day !== null && f.date < day && daysBetween(f.date, day) > 1) continue;
      if (!hourCome(f.date, day !== null && f.date === day ? r.entry.time : f.time, ny)) continue;
      keys.push(`filing:${r.symbol}:${f.accession}`);
    }
  }
  return keys;
}

/** Hours after an event's report can be read in which the gate wakes the watch: as it comes out and once more, an early retry later. Later retries ride the evening read, the morning refresh, the 18:00 check and opening the app. */
export const EVENT_WAKE_HOURS = 3;
const EVENT_TRIES = 2;

/** The wakes the calendar's events owe now: each event as its report can be read, and once more EARLY_RETRY_HOURS later, each within EVENT_WAKE_HOURS. */
export function eventWakes(events: readonly EconEvent[], now: Date): string[] {
  const at = now.getTime();
  const keys: string[] = [];
  for (const e of reportable(events)) {
    for (let k = 0; k < EVENT_TRIES; k++) {
      const point = readFrom(e) + k * EARLY_RETRY_HOURS * 3_600_000;
      if (at >= point && at - point <= EVENT_WAKE_HOURS * 3_600_000) keys.push(`event:${e.date}:${e.kind}:${e.name}:${k}`);
    }
  }
  return keys;
}

/** How far ahead the next review is looked for: a week and a day covers every weekly slot and a clock change. */
const REVIEW_LOOK_HOURS = 8 * 24;

type ReviewRow = { schedule: Schedule; lastSlot: string | null; lastOutcome: string | null };

/**
 * The first hour at which any enrolment's review is due, mirroring what the
 * hourly run queues (`isDue`): now when one is due already; the start of the
 * hour in which a slot opens; and, for a claim still running, the next hour,
 * when it is taken back if it went stale. Null with no enrolment. Each
 * schedule's next slot is found once, however many people share it.
 */
export function nextReviewAt(rows: readonly ReviewRow[], now: Date): Date | null {
  const hour = Math.floor(now.getTime() / 3_600_000) * 3_600_000;
  const opens = new Map<string, number | null>();
  let next: number | null = null;
  const take = (t: number) => {
    next = next === null ? t : Math.min(next, t);
  };
  for (const r of rows) {
    if (isDue(r.schedule, now, r.lastSlot, r.lastOutcome)) return now;
    if (r.lastOutcome?.startsWith("running") && !staleClaim(r.lastOutcome, now)) take(hour + 3_600_000);
    const key = `${r.schedule.day}|${r.schedule.hour}|${r.schedule.zone}`;
    if (!opens.has(key)) {
      const current = slotKey(r.schedule, now);
      let found: number | null = null;
      // The run fires five minutes past each hour, so each hour is read as the run would read it.
      for (let h = 1; h <= REVIEW_LOOK_HOURS && found === null; h++) {
        const start = hour + h * 3_600_000;
        if (slotKey(r.schedule, new Date(start + 5 * 60_000)) !== current) found = start;
      }
      opens.set(key, found);
    }
    const at = opens.get(key);
    if (at !== null && at !== undefined) take(at);
  }
  return next === null ? null : new Date(next);
}

/**
 * Whether an hourly run should wake the database on its kept hint: with no
 * hint (none kept, or it could not be read) always, with a hint that nothing
 * is coming never, else once its time has come.
 */
export function hintDue(hint: string | null | undefined, now: Date): boolean {
  if (hint === undefined) return true;
  if (hint === null) return false;
  return now.getTime() >= Date.parse(hint);
}
