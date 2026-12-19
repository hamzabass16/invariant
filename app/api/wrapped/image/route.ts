import { shareImageResponse } from "@/components/wrapped/share-image";
import { localDay } from "@/lib/time";
import { getWorkspace } from "@/lib/workspace";
import { CARD_IDS, shareView, type CardId } from "@/lib/wrapped";
import { wrappedFor } from "@/lib/wrapped-run";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * One card of the signed-in person's own Wrapped as a 9:16 picture, for the
 * preview, the share sheet and Save image: `card` the card, `year` the year,
 * `t=1` Hide tickers, `a=1` this card's amounts as the switches stand on the
 * page. Theirs alone and never cached past their browser; money only when
 * they turned it on. The public link's picture is /w/[code]/image.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("card") ?? "";
  const yearText = url.searchParams.get("year") ?? "";
  if (!(CARD_IDS as readonly string[]).includes(id) || !/^\d{4}$/.test(yearText)) return new Response("No such card.", { status: 404 });
  const ws = await getWorkspace();
  if (!ws.screens.includes("wrapped")) return new Response("No such card.", { status: 404 });
  const read = await wrappedFor(ws, +yearText, localDay(), new Date());
  const y = read.wrapped;
  const c = y?.cards.find((k) => k.id === (id as CardId));
  if (!y || !c || c.needs) return new Response("No such card.", { status: 404 });
  const v = shareView(y, c, { hideTickers: url.searchParams.get("t") === "1", amounts: url.searchParams.get("a") === "1", allowAmounts: true });
  return shareImageResponse(v, { download: `invariant-wrapped-${y.year}-${c.id}.png`, cache: "private, no-store" });
}
