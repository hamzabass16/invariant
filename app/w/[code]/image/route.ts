/** An old Wrapped link's picture, from before the rename to Recap (19 Dec 2026), is the same picture at /r. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const url = new URL(req.url);
  return Response.redirect(new URL(`/r/${encodeURIComponent(code)}/image${url.search}`, url), 308);
}
