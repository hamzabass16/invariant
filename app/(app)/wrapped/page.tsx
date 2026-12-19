import type { Route } from "next";
import { redirect } from "next/navigation";

/** Wrapped was renamed Recap (Hamza, 19 Dec 2026); an old link lands there with its year and play. */
export default async function WrappedPage({ searchParams }: { searchParams: Promise<{ year?: string; play?: string }> }) {
  const { year, play } = await searchParams;
  const query = new URLSearchParams({ ...(year ? { year } : {}), ...(play ? { play } : {}) }).toString();
  redirect(`/recap${query ? `?${query}` : ""}` as Route);
}
