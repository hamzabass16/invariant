import { thesisPdfName } from "@/lib/thesis-pdf";
import { marketThesisPdf, pdfResponse, renderThesisPdf } from "@/lib/thesis-pdf-run";
import { getWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";
// The pictures are read once each, ten seconds at most, in parallel; the earnings report is drawn and the research PDFs read from the vault to be bound in.
export const maxDuration = 300;

/** A market thesis as a PDF to keep or send, marked Invariant, from the signed-in person's own vault (Hamza, 20 Oct 2026). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await ctx.params).id);
  const ws = await getWorkspace();
  if (!ws.setup || !ws.modules.includes("overview")) return new Response("Not found", { status: 404 });
  const job = await marketThesisPdf(ws, id);
  if (!job) return new Response("Not found", { status: 404 });
  return pdfResponse(await renderThesisPdf(job, ws.mode === "demo"), thesisPdfName(job.d));
}
