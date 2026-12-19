"use client";

import { Play } from "lucide-react";
import * as React from "react";

import { StoryPlayer } from "@/components/wrapped/story-player";
import { buttonStyles } from "@/components/ui/button";
import type { WrappedCard } from "@/lib/wrapped";

/** The button that opens the year as a story, full screen; open from the start when the page was asked for it (`?play=1`). */
export function StoryLauncher({ steps, whole, hue, open: openAtStart = false }: { steps: WrappedCard[][]; whole: string; hue: string | null; open?: boolean }) {
  const [open, setOpen] = React.useState(openAtStart);
  const close = React.useCallback(() => setOpen(false), []);
  if (!steps.length) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonStyles({ variant: "secondary", size: "sm" })}>
        <Play className="size-4" aria-hidden />
        Play your year
      </button>
      {open ? <StoryPlayer steps={steps} whole={whole} hue={hue} onClose={close} /> : null}
    </>
  );
}
