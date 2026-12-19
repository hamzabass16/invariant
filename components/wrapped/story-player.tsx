"use client";

import { Pause, Play, X } from "lucide-react";
import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";
import { figureAt, RETURN_CARDS, STEP_MS, type WrappedCard } from "@/lib/wrapped";

const TONE: Record<"up" | "down" | "flat", string> = { up: "var(--move-up)", down: "var(--move-down)", flat: "var(--text)" };
/** A press held this long pauses the story instead of moving it on. */
const HOLD_MS = 220;
/** How long the one figure takes to count up. */
const COUNT_MS = 900;

/**
 * The story player (the spec's section 5): the year one screen at a time,
 * full screen at 9:16, tap the right of the screen for the next, the left
 * for the one before, hold to pause, a bar per screen across the top, each
 * screen moving on by itself after `STEP_MS`. On each screen one number
 * counts up and one chart draws itself; with reduced motion the screens only
 * fade and the figures stand still. Arrow keys, Space and Escape work, and a
 * pause button stops the moving on for anyone who needs longer.
 */
export function StoryPlayer({ steps, whole, hue, onClose }: { steps: WrappedCard[][]; whole: string; hue: string | null; onClose: () => void }) {
  const [at, setAt] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [held, setHeld] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const reduced = useReducedMotion();
  // The page may ask for the story open from the start (?play=1); the body to put it on is the browser's alone.
  const onClient = React.useSyncExternalStore(noSubscribe, () => true, () => false);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const pressAt = React.useRef<number | null>(null);
  const elapsedRef = React.useRef(0);
  const last = steps.length - 1;

  const go = React.useCallback(
    (to: number) => {
      if (to > last) return onClose();
      setAt(Math.max(0, to));
      elapsedRef.current = 0;
      setElapsed(0);
    },
    [last, onClose],
  );

  // The clock: moves on after STEP_MS unless paused or held.
  React.useEffect(() => {
    if (paused || held) return;
    let frame = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      elapsedRef.current += now - prev;
      prev = now;
      if (elapsedRef.current >= STEP_MS) return go(at + 1);
      setElapsed(elapsedRef.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paused, held, at, go]);

  React.useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(at + 1);
      else if (e.key === "ArrowLeft") go(at - 1);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", keys);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", keys);
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, [at, go, onClose]);

  const down = () => {
    pressAt.current = performance.now();
    window.setTimeout(() => {
      if (pressAt.current !== null && performance.now() - pressAt.current >= HOLD_MS) setHeld(true);
    }, HOLD_MS);
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    const started = pressAt.current;
    pressAt.current = null;
    if (held) return setHeld(false);
    if (started === null || performance.now() - started >= HOLD_MS) return;
    const box = e.currentTarget.getBoundingClientRect();
    go(e.clientX - box.left < box.width / 3 ? at - 1 : at + 1);
  };

  const cards = steps[at] ?? [];
  if (!onClient) return null;
  // On the body, so no page transform can hold the full screen inside it.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Your year, as a story" className="fixed inset-0 z-[100] flex items-center justify-center" style={{ background: "var(--bg)" }}>
      <div className="relative flex h-[100dvh] max-h-[100dvh] w-full max-w-[calc(100dvh*9/16)] flex-col overflow-hidden" style={{ aspectRatio: "9 / 16" }}>
        <div className="flex gap-1 px-3 pt-3" aria-hidden>
          {steps.map((_, k) => (
            <span key={k} className="h-0.5 flex-1 overflow-hidden rounded-full bg-hairline-strong">
              <span className="block h-full bg-text" style={{ width: k < at ? "100%" : k > at ? "0%" : `${Math.min(100, (elapsed / STEP_MS) * 100)}%` }} />
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between px-3 pt-2">
          <span className="data text-caption text-text-tertiary">
            {at + 1} / {steps.length}
          </span>
          <span className="flex gap-1">
            <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"} className="inline-flex size-11 items-center justify-center rounded-control text-text-secondary hover:text-text">
              {paused ? <Play className="size-5" aria-hidden /> : <Pause className="size-5" aria-hidden />}
            </button>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Close the story" className="inline-flex size-11 items-center justify-center rounded-control text-text-secondary hover:text-text">
              <X className="size-5" aria-hidden />
            </button>
          </span>
        </div>
        <div
          className="flex flex-1 touch-none select-none flex-col justify-center gap-8 px-7 pb-10"
          onPointerDown={down}
          onPointerUp={up}
          onPointerLeave={() => {
            pressAt.current = null;
            setHeld(false);
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div key={at} className={reduced ? "story-fade" : "story-in"} aria-live="polite">
            {cards.map((c, k) => (
              <StoryCard key={c.id} card={c} lead={k === 0} reduced={reduced} whole={whole} hue={c.id === "archetype" || c.id === "title" ? hue : null} />
            ))}
          </div>
        </div>
        <p className="px-7 pb-4 text-caption text-text-tertiary">Tap the right side for the next, the left for the one before; hold to pause.</p>
      </div>
    </div>,
    document.body,
  );
}

function StoryCard({ card, lead, reduced, whole, hue }: { card: WrappedCard; lead: boolean; reduced: boolean; whole: string; hue: string | null }) {
  const shown = useCountUp(card, lead && !reduced && card.figureValue !== null);
  return (
    <section className="mb-8 last:mb-0">
      <h2 className="term-label text-subhead">{card.kicker}</h2>
      {card.figure ? (
        <p className={cn(card.unit === "text" ? "font-display" : "data", lead ? "mt-2 text-[3rem] leading-[1.05]" : "mt-2 text-title-1")} style={{ color: hue ?? (card.tone ? TONE[card.tone] : undefined) }}>
          {shown}
        </p>
      ) : null}
      {card.line !== card.figure ? <p className={lead ? "mt-3 text-title-3" : "mt-2 text-body"}>{card.line}</p> : null}
      {lead && card.bars.length ? <StoryBars bars={card.bars} draw={!reduced} /> : null}
      {RETURN_CARDS.has(card.id) ? <p className="data mt-3 text-caption text-text-tertiary">{whole}</p> : null}
    </section>
  );
}

/** The card's figure counting up from zero to itself, once, on the lead card; the figure as it is otherwise. */
function useCountUp(card: WrappedCard, run: boolean): string {
  const [share, setShare] = React.useState(run ? 0 : 1);
  React.useEffect(() => {
    if (!run) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      setShare(1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run]);
  return card.figure ? figureAt(card.figure, share) : "";
}

/** The lead card's chart, its bars growing from nothing once; standing still with reduced motion. */
function StoryBars({ bars, draw }: { bars: WrappedCard["bars"]; draw: boolean }) {
  const [grown, setGrown] = React.useState(!draw);
  React.useEffect(() => {
    if (!draw) return;
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, [draw]);
  const max = Math.max(...bars.map((b) => Math.abs(b.value)), 0.01);
  const twoSided = bars.some((b) => b.value < 0);
  return (
    <ul className="mt-5 flex flex-col gap-1.5">
      {bars.map((b, k) => {
        const share = (Math.abs(b.value) / max) * (twoSided ? 50 : 100);
        const left = twoSided ? (b.value < 0 ? 50 - share : 50) : 0;
        return (
          <li key={b.label} className="grid grid-cols-[6rem_1fr_3.5rem] items-center gap-2 text-footnote">
            <span className="truncate text-text-secondary">{b.label}</span>
            <span className="relative h-2.5">
              {twoSided ? <span className="absolute inset-y-0 left-1/2 w-px bg-hairline-strong" /> : null}
              <span
                className="absolute inset-y-0"
                style={{
                  left: grown ? `${left}%` : twoSided ? "50%" : "0%",
                  width: grown ? `${Math.max(share, 0.5)}%` : "0%",
                  background: b.value < 0 ? "var(--move-down)" : "var(--viz)",
                  transition: draw ? `left 700ms var(--ease-out-quint) ${k * 60}ms, width 700ms var(--ease-out-quint) ${k * 60}ms` : undefined,
                }}
              />
            </span>
            <span className="data text-right">
              {b.value > 0 && twoSided ? "+" : b.value < 0 ? "−" : ""}
              {Math.abs(b.value).toFixed(1)}%
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** The device's reduced motion setting, read as it changes. */
function useReducedMotion(): boolean {
  return React.useSyncExternalStore(
    (on) => {
      const q = window.matchMedia(REDUCED);
      q.addEventListener("change", on);
      return () => q.removeEventListener("change", on);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}
const REDUCED = "(prefers-reduced-motion: reduce)";
const noSubscribe = () => () => {};
