/**
 * "Did you know?" tips (Hamza, 29 Dec 2026: "like within, let's say 5 days
 * after the user first signs in ... this pop-up happens, like, oh, did you
 * know that you could add widgets?"). A tip is a feature the first setup does
 * not walk through, offered once on the Dashboard some days after the person
 * first used the app. They answer it either way, Show me how or Not now, and
 * it does not come back. Pure: no server import.
 *
 * Hamza picked all eight on 29 Dec 2026: "Add all the tips, but make sure the
 * tips don't show if the user has already done them". Whether each is done is
 * read by lib/tips-run.ts (`DONE_BY`); one a person has done is never offered.
 * At most one tip every TIP_GAP_DAYS, so a person who has used the app a
 * month is not handed eight on eight mornings.
 */

export type Tip = {
  id: string;
  /** Days after the person first used the app before it is offered. */
  afterDays: number;
  title: string;
  words: string;
  /** The button that takes them through it. */
  yes: string;
  /** Where Show me how goes; null when it opens something on the page instead (`opens`). */
  href: string | null;
  /** Opened on the page by Show me how in place of a link: the search palette. */
  opens?: "search";
  /** A note this device keeps once the person has used the feature (localStorage), read in the browser: the server cannot see it. */
  deviceDone?: string;
};

/** Kept in this device's localStorage the first time the search palette opens, so the search tip knows it was used. */
export const SEARCHED_NOTE = "pos:searched";

export const TIPS: readonly Tip[] = [
  {
    id: "connector",
    afterDays: 3,
    title: "Did you know? Your own Claude can read Invariant",
    words: "Add Invariant to Claude as a connector and ask about your book, your rules and your theses in plain words. Every number comes from the app, and Claude changes nothing without your yes.",
    yes: "Show me how",
    href: "/setup#claude",
  },
  {
    id: "phone_widgets",
    afterDays: 5,
    title: "Did you know? Invariant can sit on your phone's Home Screen",
    words: "Your day against the S&P 500, your holdings, your news and Resonance as widgets on an iPhone's Home Screen and Lock Screen, through Scriptable, a free app. Or ask Claude for a markets widget. It takes about five minutes.",
    yes: "Show me how",
    href: "/widgets",
  },
  {
    id: "push",
    afterDays: 7,
    title: "Did you know? Invariant can tell you how the close went",
    words: "One notification on this device after each US close: how many alerts fired and the three that matter most, every amount hidden. On an iPhone it works once Invariant is on the Home Screen.",
    yes: "Turn it on",
    href: "/notifications",
  },
  {
    id: "newsletters",
    afterDays: 10,
    title: "Did you know? Invariant can read your newsletters",
    words: "Forward the investing newsletters you already get to your own Invariant address with one Gmail filter. Each becomes a short digest tied to your holdings, and a daily recap opens At the Close.",
    yes: "Show me how",
    href: "/setup#newsletters",
  },
  {
    id: "search_stealth",
    afterDays: 12,
    title: "Did you know? ⌘K finds anything, and the eye hides your money",
    words: "Press ⌘K, or Ctrl+K, to jump to any ticker, screen or rule. The eye beside Settings hides every amount on this device, for when someone can see your screen.",
    yes: "Try the search",
    href: null,
    opens: "search",
    deviceDone: SEARCHED_NOTE,
  },
  {
    id: "agent_key",
    afterDays: 14,
    title: "Did you know? Your own agents can reach Invariant",
    words: "Give an agent you run, on WhatsApp or elsewhere, a key with only the permissions you tick. It can read your book and alerts, and alerts can reach you through it as well as by email. You can revoke it at any time.",
    yes: "Show me how",
    href: "/account#agents",
  },
  {
    id: "thesis_pdf",
    afterDays: 18,
    title: "Did you know? A research PDF can go straight onto a thesis",
    words: "Drop a PDF onto a thesis. Invariant keeps it under Research, lays it out in the app's own style and proposes changes to the thesis, which you approve, amend or deny.",
    yes: "Open Theses",
    href: "/theses",
  },
  {
    id: "practices",
    afterDays: 21,
    title: "Did you know? Invariant can check a trade before you make it",
    words: "Trade check sets a trade against your caps and rules first, the Decision Log keeps why you made each one, and the to-do lists what your rules ask of you. Switch them on in Customise.",
    yes: "Open Customise",
    href: "/customise",
  },
  {
    id: "community",
    afterDays: 30,
    title: "Did you know? You can share your theses on Community",
    words: "Share a card with your theses and your weights in percent, never an amount, and follow other people's. Stop sharing at any time and the card is deleted.",
    yes: "Open Community",
    href: "/community",
  },
];

export const TIP_IDS = TIPS.map((t) => t.id);

/** Days between one tip answered and the next offered. */
export const TIP_GAP_DAYS = 3;

/** At most this many answered tips are kept in the preferences. */
export const MAX_TIPS_SEEN = 40;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The day the person first used the app: the day kept on their first open,
 * else the day they finished Welcome, which was kept before it. Null until
 * either is known.
 */
export function firstUsedOf(prefs: { firstUsed?: string | null; welcomed?: string | null }): string | null {
  if (prefs.firstUsed && DAY.test(prefs.firstUsed)) return prefs.firstUsed;
  const w = prefs.welcomed?.slice(0, 10) ?? null;
  return w && DAY.test(w) ? w : null;
}

/** Whole days from one ISO day to another. */
export function daysFrom(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

type TipPrefs = { firstUsed?: string | null; welcomed?: string | null; tipsSeen?: readonly string[]; tipAnsweredOn?: string | null };

/**
 * The tips that may be offered today, in order: those whose days have passed
 * since the person first used the app and that they have not answered, none
 * within TIP_GAP_DAYS of the last answered. Whether each is already done is
 * asked after (`tipDue`), so a costly test runs only when it could matter.
 */
export function tipsDue(today: string, prefs: TipPrefs): Tip[] {
  const first = firstUsedOf(prefs);
  if (!first) return [];
  const last = prefs.tipAnsweredOn && DAY.test(prefs.tipAnsweredOn) ? prefs.tipAnsweredOn : null;
  if (last && daysFrom(last, today) < TIP_GAP_DAYS) return [];
  const seen = new Set(prefs.tipsSeen ?? []);
  const age = daysFrom(first, today);
  return TIPS.filter((t) => age >= t.afterDays && !seen.has(t.id));
}

/** The tip to offer today, or null: the first of `tipsDue` that `done` does not say the person already did (a widget key made, say). */
export function tipDue(today: string, prefs: TipPrefs, done: (id: string) => boolean = () => false): Tip | null {
  return tipsDue(today, prefs).find((t) => !done(t.id)) ?? null;
}

/** The answered tips with this one added, once, the newest kept. */
export function withTipSeen(seen: readonly string[], id: string): string[] {
  return [...seen.filter((s) => s !== id), id].slice(-MAX_TIPS_SEEN);
}
