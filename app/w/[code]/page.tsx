import type { Route } from "next";
import { redirect } from "next/navigation";

/** A public Wrapped link made before the rename to Recap (19 Dec 2026) opens the same card page at /r. */
export default async function OldWrappedLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  redirect(`/r/${encodeURIComponent(code)}` as Route);
}
