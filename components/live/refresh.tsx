"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { openPageRefreshDue } from "@/lib/live";

/**
 * While a page says a read is still running behind it (the last session's
 * five hundred companies after a close), asks the server for the page again
 * every `every` seconds until it comes back without this component, so the
 * cards appear by themselves instead of on the next visit (Hamza, 16 Oct
 * 2026). Gives up after `times` tries; nothing is read from the browser.
 */
export function RefreshWhilePending({ every = 15, times = 20 }: { every?: number; times?: number }) {
  const router = useRouter();
  React.useEffect(() => {
    let n = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      n += 1;
      if (n > times) {
        window.clearInterval(timer);
        return;
      }
      router.refresh();
    }, every * 1000);
    return () => window.clearInterval(timer);
  }, [router, every, times]);
  return null;
}

/** What counts as the person using the page. */
const ACTIVITY = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;

/**
 * A page left open keeps up by itself: every `OPEN_PAGE_REFRESH_MINUTES`
 * while it is in view, and the moment it comes back into view after at
 * least that long away, it asks the server for the page again, so the
 * evening statement, a recap written after the close, a new alert or a
 * report read in the background appear without a reload (Hamza, 17 Oct
 * 2026). A page no one has touched for `OPEN_PAGE_IDLE_MINUTES` stops
 * asking, and their next tap, key or scroll asks at once (Hamza, 4 Dec
 * 2026: a screen left on overnight kept the database awake;
 * `openPageRefreshDue`). The refresh re-renders the server's part and
 * keeps what the person is doing on the page; the live prices keep their
 * own rhythm.
 */
export function RefreshWhileOpen() {
  const router = useRouter();
  React.useEffect(() => {
    let lastRefresh = Date.now();
    let lastActive = Date.now();
    const tick = () => {
      const now = Date.now();
      if (!openPageRefreshDue({ now, lastRefresh, lastActive, visible: document.visibilityState === "visible" })) return;
      lastRefresh = now;
      router.refresh();
    };
    const used = () => {
      lastActive = Date.now();
      tick();
    };
    const timer = window.setInterval(tick, 30 * 1000);
    // Coming back into view is the person looking again.
    document.addEventListener("visibilitychange", used);
    // Captured, since a scroll inside a panel does not bubble to the window.
    for (const kind of ACTIVITY) window.addEventListener(kind, used, { passive: true, capture: true });
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", used);
      for (const kind of ACTIVITY) window.removeEventListener(kind, used, { capture: true });
    };
  }, [router]);
  return null;
}
