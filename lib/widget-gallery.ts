import { WIDGET_VIEWS } from "@/lib/widget-script";

/**
 * The phone widgets a person can pick from on /widgets (Hamza, 29 Dec 2026:
 * "the user is presented with the options of widgets ... and then he chooses
 * using either Claude or Scriptable"). Pure: no server import.
 *
 * Scriptable draws the person's own portfolio through the widget key
 * (lib/widget-script.ts, one view per Parameter). Claude's own widgets
 * cannot use a connector for a person's money and hold no key, so through
 * Claude the app offers only what is public: the indices, and the day's move
 * of tickers the person names. Each Claude widget is a prompt they paste into
 * the Claude app on their phone; Invariant sends nothing.
 *
 * The examples are made up, and the page says so.
 */

export type WidgetRoute = "scriptable" | "claude";

export type GalleryWidget = {
  id: string;
  route: WidgetRoute;
  name: string;
  shows: string;
  /** Where it can go. */
  where: string;
  /** Example rows for the drawing: a label and a figure, signed for colour. */
  example: { title: string; hero?: string; rows: [string, string][] };
};

const SCRIPTABLE: Record<(typeof WIDGET_VIEWS)[number], Omit<GalleryWidget, "id" | "route">> = {
  today: {
    name: "Today",
    shows: "Your book's day against the S&P 500 and the Nasdaq-100, in percent, and in large your holdings and the top headline.",
    where: "Home Screen, every size, and the Lock Screen",
    example: { title: "Today", hero: "+0.84%", rows: [["S&P 500", "+0.41%"], ["Ahead", "0.43 pts"]] },
  },
  holdings: {
    name: "Holdings",
    shows: "Each holding's move today and its weight, then what rose and fell most.",
    where: "Home Screen, every size",
    example: { title: "Holdings today", rows: [["AAA", "+2.10%"], ["BBB", "-0.62%"], ["CCC", "+0.35%"]] },
  },
  moved: {
    name: "Your day by holding",
    shows: "What each holding added to your book's day, in percentage points, the rest on one line, so the parts add up to the day.",
    where: "Home Screen, every size, and the Lock Screen",
    example: { title: "Your day", hero: "+0.84%", rows: [["AAA", "+0.52 pts"], ["BBB", "-0.11 pts"], ["Others", "+0.43 pts"]] },
  },
  sp500: {
    name: "What moved the S&P 500",
    shows: "What each company added to the S&P 500's day, in percentage points, weighted by its market value, beside the index's own move.",
    where: "Home Screen, every size, and the Lock Screen",
    example: { title: "S&P 500", hero: "+0.41%", rows: [["AAA", "+0.18 pts"], ["CCC", "-0.07 pts"], ["Rest", "+0.30 pts"]] },
  },
  news: {
    name: "Your news",
    shows: "The latest headlines and filings on your holdings and watchlist, newest first.",
    where: "Home Screen, every size",
    example: { title: "Your news", rows: [["AAA", "Results beat on cloud revenue"], ["BBB", "Files its 10-Q"]] },
  },
  resonance: {
    name: "Resonance",
    shows: "The share of your methodology's rules kept today, the decisions owed and the first to answer.",
    where: "Home Screen, every size, and the Lock Screen",
    example: { title: "Resonance", hero: "88", rows: [["Rules kept", "7 of 8"], ["Owed", "2 decisions"]] },
  },
};

const CLAUDE: GalleryWidget[] = [
  {
    id: "markets",
    route: "claude",
    name: "Markets today",
    shows: "How the S&P 500 and the Nasdaq-100 are doing today, in percent, with the day's line.",
    where: "Home Screen and Lock Screen, in the Claude app's widgets",
    example: { title: "Markets", rows: [["S&P 500", "+0.41%"], ["Nasdaq-100", "+0.66%"]] },
  },
  {
    id: "tickers",
    route: "claude",
    name: "Your tickers",
    shows: "Today's move of the tickers you hold and watch, largest first. The tickers alone: no amount, no weight.",
    where: "Home Screen, in the Claude app's widgets",
    example: { title: "Tickers", rows: [["AAA", "+2.10%"], ["BBB", "-0.62%"], ["DDD", "+1.04%"]] },
  },
];

/** Every widget on offer, Scriptable's first, in the script's own order. */
export function widgetGallery(): GalleryWidget[] {
  return [...WIDGET_VIEWS.map((id) => ({ id, route: "scriptable" as const, ...SCRIPTABLE[id] })), ...CLAUDE];
}

/** At most this many tickers go into the tickers prompt. */
export const MAX_PROMPT_TICKERS = 20;

/**
 * The words to paste into the Claude app for one of its widgets. They name
 * public figures alone and ask for a free source with no key, which is what
 * Claude's widgets can read. The tickers widget names the person's tickers,
 * nothing else of their book.
 */
export function claudeWidgetPrompt(id: string, tickers: readonly string[]): string | null {
  if (id === "markets") {
    return [
      "Make me a phone widget that shows how the S&P 500 and the Nasdaq-100 are doing today.",
      "For each index: its move in percent since the last close, green when up and red when down, and the time of the last price.",
      "Small: both moves. Medium and large: add each index's line for the day. Lock Screen: the S&P 500's move alone.",
      "Use a free public source that needs no key. While the US market is shut, show the last close and say so.",
    ].join(" ");
  }
  if (id === "tickers") {
    const list = [...new Set(tickers.map((t) => t.trim().toUpperCase()).filter(Boolean))].slice(0, MAX_PROMPT_TICKERS);
    if (!list.length) return null;
    return [
      `Make me a phone widget with today's move in percent for these tickers: ${list.join(", ")}.`,
      "List them largest move first, green when up and red when down, with the time of the last price.",
      "Small: the three that moved most. Medium and large: as many as fit.",
      "Use a free public source that needs no key. Show no amount and no number of shares. While the US market is shut, show the last close and say so.",
    ].join(" ");
  }
  return null;
}
