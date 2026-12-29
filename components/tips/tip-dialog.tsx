"use client";

import { Lightbulb, X } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";

import { answerTipAction, noteFirstUseAction } from "@/app/(app)/tips-actions";
import { openPalette } from "@/components/app/palette";
import { quietly } from "@/components/app/reach";
import { Button } from "@/components/ui/button";
import type { Tip } from "@/lib/tips";

const noSubscribe = () => () => {};

/** Whether this device keeps the note that the tip's feature was used (and, for the search tip, the eye was pressed). */
function doneOnDevice(tip: Tip & { stealthUsed?: boolean }): boolean {
  if (!tip.deviceDone) return false;
  try {
    return !!window.localStorage.getItem(tip.deviceDone) && (tip.id !== "search_stealth" || !!tip.stealthUsed);
  } catch {
    return false;
  }
}

/**
 * A "Did you know?" tip over the Dashboard (lib/tips.ts; Hamza, 29 Dec 2026),
 * once: a sheet from the bottom on a phone, a card in the middle from 640px.
 * Show me how opens its steps, Not now (or Escape, or the cross) puts it
 * away, and either answer is kept so it does not come back. A tip this device
 * shows was done already (`deviceDone`, with the eye pressed for the search
 * tip) is not drawn and is noted as done. The demo keeps nothing.
 */
export function TipDialog({ tip, demo }: { tip: Tip & { stealthUsed?: boolean }; demo: boolean }) {
  const router = useRouter();
  const [answered, setAnswered] = React.useState(false);
  const yes = React.useRef<HTMLButtonElement>(null);
  // Null while drawn on the server, then whether this device shows it was done already.
  const doneHere = React.useSyncExternalStore(noSubscribe, () => doneOnDevice(tip), () => null);
  React.useEffect(() => {
    if (doneHere && !demo) void quietly(() => answerTipAction(tip.id, false));
  }, [doneHere, demo, tip.id]);
  const open = doneHere === false && !answered;
  const answer = React.useCallback(
    (go: boolean) => {
      setAnswered(true);
      if (!demo) void quietly(() => answerTipAction(tip.id));
      if (!go) return;
      if (tip.opens === "search") openPalette();
      else if (tip.href) router.push(tip.href as Route);
    },
    [demo, router, tip],
  );
  React.useEffect(() => {
    if (!open) return;
    yes.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") answer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, answer]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:px-4" role="presentation">
      <div className="palette-scrim absolute inset-0" onClick={() => answer(false)} aria-hidden />
      <div role="dialog" aria-modal="true" aria-labelledby="tip-title" aria-describedby="tip-words" className="palette-panel relative w-full max-w-md border border-hairline p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5">
        <button type="button" onClick={() => answer(false)} aria-label="Not now" className="absolute top-3 right-3 grid size-9 place-items-center rounded-full text-text-tertiary hover:text-text">
          <X className="size-4" aria-hidden />
        </button>
        <Lightbulb className="mb-3 size-6 text-text-secondary" aria-hidden />
        <h2 id="tip-title" className="pr-8 font-display text-title-3">
          {tip.title}
        </h2>
        <p id="tip-words" className="mt-2 text-subhead text-text-secondary">
          {tip.words}
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          <Button ref={yes} type="button" onClick={() => answer(true)} className="sm:flex-1">
            {tip.yes}
          </Button>
          <Button type="button" variant="secondary" onClick={() => answer(false)} className="sm:flex-1">
            Not now
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Keeps the day the person first opened the app, once, so a tip comes some days after (lib/tips.ts). Draws nothing. */
export function NoteFirstUse({ known }: { known: boolean }) {
  React.useEffect(() => {
    if (!known) void quietly(() => noteFirstUseAction());
  }, [known]);
  return null;
}
