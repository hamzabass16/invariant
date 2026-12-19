import { Gift, Play } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";

/**
 * The year's Recap waiting at the top of the Dashboard (Hamza, 19 Dec 2026),
 * from 1 December until the person opens it (lib/wrapped.ts `recapDue`).
 * Opening the Recap page marks the year opened, and the card goes.
 */
export function RecapReady({ year }: { year: number }) {
  return (
    <section className="term-grid mb-6 grid grid-cols-1" aria-label={`Your ${year} Recap`}>
      <div className="term-cell flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Gift className="mt-1 size-5 shrink-0 text-text-secondary" aria-hidden />
          <div>
            <h2 className="font-display text-title-3">Your {year} Recap is ready</h2>
            <p className="text-subhead text-text-secondary">Your investing year as cards, in percent and points. This card goes once you open it; every year stays on Account settings.</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link href={`/recap?year=${year}&play=1` as Route} className={buttonStyles({ size: "sm" })}>
            <Play className="size-4" aria-hidden />
            Play your year
          </Link>
          <Link href={`/recap?year=${year}` as Route} className={buttonStyles({ variant: "secondary", size: "sm" })}>
            See the cards
          </Link>
        </div>
      </div>
    </section>
  );
}
