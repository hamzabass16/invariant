import { shareImageResponse } from "@/components/wrapped/share-image";
import { storageMode } from "@/lib/storage";
import { CARD_IDS, LINK_CODE, shareView, yearOfPublic } from "@/lib/wrapped";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * One card of a Wrapped someone shared by its link, as a picture: the
 * preview a chat app draws under the link and each card on the public page.
 * Percent and points alone; the link keeps no amount and this draws none.
 * Without `card`, the first card the person shared.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (storageMode() === "demo" || !LINK_CODE.test(code)) return new Response("No such card.", { status: 404 });
  const { registryAvailable, wrappedByLink } = await import("@/lib/registry");
  if (!registryAvailable()) return new Response("No such card.", { status: 404 });
  const p = await wrappedByLink(code).catch(() => null);
  if (!p || !p.cards.length) return new Response("No such card.", { status: 404 });
  const id = new URL(req.url).searchParams.get("card");
  const c = id && (CARD_IDS as readonly string[]).includes(id) ? p.cards.find((k) => k.id === id) : p.cards.find((k) => k.id === "vs_market") ?? p.cards[0];
  if (!c) return new Response("No such card.", { status: 404 });
  const v = shareView(yearOfPublic(p), c, { hideTickers: false, amounts: false, allowAmounts: false, wholeLine: p.wholeLine });
  return shareImageResponse(v, { download: null, cache: "public, max-age=300" });
}
