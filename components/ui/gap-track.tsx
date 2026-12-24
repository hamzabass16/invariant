import { cn } from "@/lib/utils";

/** The price against a fair value in the move colours turned round: blue while the price is under it, red while over, with the sign, so colour is never alone. */
export const gapTone = (n: number | null, d = 1) => (n === null || Number(n.toFixed(d)) === 0 ? "text-text-secondary" : n < 0 ? "text-[color:var(--move-up)]" : "text-[color:var(--move-down)]");

/** How far the gap line reaches each way, in percent; a gap past it is drawn at the end. */
const GAP_TRACK_PCT = 40;

/**
 * Today's price as a dot and the fair value as a tick, with an arrow from the
 * one to the other (Hamza, 1 Dec 2026: "a line or an arrow"): blue while the
 * price is under the fair value, red while over; with `overIsGain` (an average
 * price paid) blue while over and red while under. Decoration; the words
 * beside it say the same.
 */
export function GapTrack({ pct, overIsGain = false, className }: { pct: number; overIsGain?: boolean; className?: string }) {
  const tick = 62;
  const reach = 36;
  const x = tick + (Math.max(-GAP_TRACK_PCT, Math.min(GAP_TRACK_PCT, pct)) / GAP_TRACK_PCT) * reach;
  const under = pct < 0;
  // Against an average price paid, over it is a gain, so the move colours read the usual way round.
  const colour = under !== overIsGain ? "var(--move-up)" : "var(--move-down)";
  const head = under ? tick - 4 : tick + 4;
  const near = Math.abs(x - tick) < 7;
  return (
    <svg viewBox="0 0 100 12" className={cn("h-3 w-24", className)} aria-hidden="true">
      <line x1={0} y1={6} x2={100} y2={6} stroke="var(--hairline-strong)" strokeWidth={1} />
      {near ? null : (
        <>
          <line x1={x} y1={6} x2={head} y2={6} stroke={colour} strokeWidth={1.5} />
          <path d={`M${head} 6 l${under ? -3.5 : 3.5} -3 v6 z`} fill={colour} />
        </>
      )}
      <line x1={tick} y1={1} x2={tick} y2={11} stroke="var(--text)" strokeWidth={1.25} />
      <circle cx={x} cy={6} r={2.75} fill="var(--bg)" stroke="var(--text-secondary)" strokeWidth={1.25} />
    </svg>
  );
}
