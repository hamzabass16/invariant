import { SyncError } from "@/lib/sync-error";
import { subjectOfKey } from "@/lib/thesis-research";
import { getWorkspace } from "@/lib/workspace";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * A research file kept on one of the signed-in person's theses, from their
 * own vault: `file=pdf` for the original as it was added (opened in the
 * browser, or downloaded with `download=1`), `file=<n>` for the document's
 * picture n, drawn on the thesis page. Only a file the document keeps; never
 * cached beyond the person's own browser. The demo keeps none.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key") ?? "";
  const id = url.searchParams.get("doc") ?? "";
  const which = url.searchParams.get("file") ?? "";
  const pick = which === "pdf" ? "pdf" : /^[0-9]{1,2}$/.test(which) ? Number(which) : null;
  if (!subjectOfKey(key) || !/^[a-f0-9]{10}$/.test(id) || pick === null) return new Response("No such file.", { status: 404 });
  const ws = await getWorkspace();
  if (ws.mode !== "drive") return new Response("No such file.", { status: 404 });
  try {
    const { openVault } = await import("@/lib/vault");
    const { researchFileFor } = await import("@/lib/thesis-research-run");
    const file = await researchFileFor(await openVault(), key, id, pick);
    const name = file.name.replace(/[^\w .,()-]/g, "") || "research";
    const disposition = url.searchParams.get("download") === "1" ? "attachment" : "inline";
    return new Response(file.bytes as BodyInit, {
      headers: {
        "content-type": file.mime,
        "content-disposition": `${disposition}; filename="${name}"`,
        "cache-control": pick === "pdf" ? "private, no-store" : "private, max-age=86400, immutable",
        "x-content-type-options": "nosniff",
        "x-robots-tag": "noindex",
      },
    });
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[research] file: ${e.logDetail ?? "failed"}`);
      return new Response(e.message, { status: e.logDetail === "research file not kept" ? 404 : 503, headers: { "cache-control": "private, no-store" } });
    }
    throw e;
  }
}
