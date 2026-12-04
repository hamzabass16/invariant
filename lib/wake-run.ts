import "server-only";

import { unstable_cache } from "next/cache";

import { ECON_EVENTS } from "@/lib/econ-calendar";
import { logEvent } from "@/lib/log";
import { newYorkClock } from "@/lib/market-day";
import { addDaysTo } from "@/lib/time";
import { eventWakes, hintDue, nextReviewAt, resultsWakes, symbolsToAsk, watchRows, type WatchEntry } from "@/lib/wake";

/**
 * The hints the hourly and quarter-hourly runs read before they wake the
 * database (Hamza, 2 Dec 2026: the free plan's 100 compute hours a month).
 * Each is kept in the shared data cache, read again from the database only
 * when a write clears it (`forgetHint`), when the run that woke it is over
 * (`primeReviews`, `primeQueue`, while the database is still awake), or at
 * most once a day behind the run. A hint that cannot be read wakes the
 * database, so a broken cache costs compute and never a review or a report.
 * The pure rules are lib/wake.ts.
 */

const WATCH_TAG = "wake:results-watch";
const REVIEWS_TAG = "wake:reviews";
const QUEUE_TAG = "wake:jobs";
/** A kept hint is read again from the database at most this often when nothing clears it. */
const HINT_SECONDS = 86_400;
/** How long a wake's key is remembered, longer than a results day and its morning after. */
const SEEN_SECONDS = 4 * 86_400;

/** Clears a hint, so the next run reads the database again. Outside a request (a script or a check) there is no cache to clear. */
async function forgetHint(tag: string): Promise<void> {
  try {
    const { revalidateTag } = await import("next/cache");
    revalidateTag(tag, { expire: 0 });
  } catch {
    logEvent("warn", "wake.not_cleared", { tag });
  }
}

/**
 * True for the first run that sees a key, false for every run after: the
 * first call keeps its own time under the key, and a later call gets that
 * time back, not its own. So one filing or one event wakes the database once.
 */
async function firstSeen(key: string, now: Date): Promise<boolean> {
  const at = now.toISOString();
  const kept = await unstable_cache(async () => at, ["wake-seen", key], { revalidate: SEEN_SECONDS })();
  return kept === at;
}

/**
 * True for the first call in each window of `windowMs`, across every
 * instance, with no database: what opening the app asks before it catches up
 * (lib/catch-up.ts), so a page drawn again does not wake the database only to
 * learn another page already caught up (Hamza, 4 Dec 2026).
 */
export async function firstInWindow(key: string, windowMs: number, now: Date): Promise<boolean> {
  return firstSeen(`${key}:${Math.floor(now.getTime() / windowMs)}`, now);
}

// ---------------------------------------------------------------------------
// The results watch: wake for a filing, not for the clock.

const watchOf = (day: string) => unstable_cache(async () => (await import("@/lib/registry")).sharedFigures("results"), ["wake-results-watch", day], { tags: [WATCH_TAG], revalidate: HINT_SECONDS });

/**
 * Keeps the companies a person follows, with their results day, for the
 * gate: public dates under the company alone, never who follows it
 * (company_figures kind "results"), then clears the kept list. A registry
 * that cannot be reached costs the gate's precision, never the read.
 */
export async function keepWatch(rows: readonly { symbol: string; entry: WatchEntry }[], now: Date): Promise<void> {
  if (!rows.length) return;
  try {
    const { keepSharedFigures, registryAvailable } = await import("@/lib/registry");
    if (!registryAvailable()) return;
    await keepSharedFigures("results", rows.map((r) => ({ symbol: r.symbol.toUpperCase(), entry: r.entry, readAt: now.toISOString() })));
    await forgetHint(WATCH_TAG);
  } catch {
    logEvent("warn", "wake.watch_not_kept", { count: rows.length });
  }
}

/** Reads the followed list into the cache while the database is awake (after the morning run), so the day's first watch need not wake it. */
export async function primeWatch(now: Date): Promise<void> {
  await watchOf(now.toISOString().slice(0, 10))().catch(() => undefined);
}

/**
 * How many new reasons the results watch has to run now: a filing that may
 * carry a followed company's results, from the SEC's list shared for ten
 * minutes, once its hour has come; a company the SEC cannot be asked about,
 * when its hour comes; a calendar event as its report can be read and once
 * more later. Each counts once. Read with no database once the followed list
 * is kept for the day; a gate that fails says to run, as the watch did before.
 */
export async function resultsWake(now: Date): Promise<number> {
  try {
    const ny = newYorkClock(now);
    const rows = watchRows(await watchOf(now.toISOString().slice(0, 10))(), now);
    const ask = symbolsToAsk(rows, ny);
    const found = ask.length ? await (await import("@/lib/earnings-run")).secFilingsOf(ask, addDaysTo(ny.date, -2), now) : new Map();
    const keys = [...eventWakes(ECON_EVENTS, now), ...resultsWakes(rows, found, ny)];
    let fresh = 0;
    for (const key of keys) if (await firstSeen(key, now)) fresh += 1;
    return fresh;
  } catch {
    logEvent("warn", "wake.results_gate_failed", {});
    return 1;
  }
}

// ---------------------------------------------------------------------------
// The reviews: wake in the hour a slot opens.

const reviewsHint = unstable_cache(
  async () => {
    const { enrolments } = await import("@/lib/registry");
    const at = nextReviewAt((await enrolments()).rows, new Date());
    return at ? at.toISOString() : null;
  },
  ["wake-reviews"],
  { tags: [REVIEWS_TAG], revalidate: HINT_SECONDS },
);

/** Whether a review may be due this hour; true when the hint cannot be read. */
export async function reviewsDue(now: Date): Promise<boolean> {
  return hintDue(await reviewsHint().catch(() => undefined), now);
}

/** Clears the reviews' hint: a schedule changed. */
export const forgetReviews = () => forgetHint(REVIEWS_TAG);

/** Reads the next review's hour again while the database is awake, after a run. */
export async function primeReviews(): Promise<void> {
  await forgetHint(REVIEWS_TAG);
  await reviewsHint().catch(() => undefined);
}

// ---------------------------------------------------------------------------
// The dispatcher: wake when a job left in the queue comes due.

const queueHint = unstable_cache(async () => (await import("@/lib/jobs-run")).queueNextAt(), ["wake-jobs"], { tags: [QUEUE_TAG], revalidate: HINT_SECONDS });

/** Whether a job may be due; true when the hint cannot be read. */
export async function queueDue(now: Date): Promise<boolean> {
  return hintDue(await queueHint().catch(() => undefined), now);
}

/** Clears the queue's hint as a run starts, so a run killed before its end leaves the dispatcher to look. */
export const forgetQueue = () => forgetHint(QUEUE_TAG);

/** Reads when the queue next holds a due job, while the database is awake, after a run. */
export async function primeQueue(): Promise<void> {
  await forgetHint(QUEUE_TAG);
  await queueHint().catch(() => undefined);
}
