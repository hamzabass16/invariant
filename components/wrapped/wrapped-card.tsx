import { RETURN_CARDS, type WrappedCard } from "@/lib/wrapped";

const TONE: Record<"up" | "down" | "flat", string> = { up: "var(--move-up)", down: "var(--move-down)", flat: "var(--text)" };

/**
 * One Wrapped card as a cell of the page's ruled grid: the kicker, the one
 * large figure, the line, a small chart of its percentages and how it was
 * worked out. Money is never drawn here (lib/wrapped.ts keeps it apart); a
 * return card carries the whole book's line under it.
 */
export function WrappedCardCell({ card, whole }: { card: WrappedCard; whole: string }) {
  return (
    <article id={`card-${card.id}`} className="term-cell flex flex-col gap-2">
      <h3 className="term-label">{card.kicker}</h3>
      {card.needs ? (
        <p className="text-subhead text-text-secondary">{card.needs}</p>
      ) : (
        <>
          {card.figure ? (
            <p className="data figure-in text-title-1" style={{ color: card.tone ? TONE[card.tone] : undefined }}>
              {card.figure}
            </p>
          ) : null}
          <p className="text-subhead">{card.line}</p>
          {card.bars.length ? <Bars bars={card.bars} /> : null}
          {card.detail ? <p className="text-footnote text-text-secondary">{card.detail}</p> : null}
        </>
      )}
      {RETURN_CARDS.has(card.id) && !card.needs ? <p className="data mt-auto pt-1 text-caption text-text-tertiary">{whole}</p> : null}
    </article>
  );
}

/** Horizontal bars of percentages: from zero to the right, or either side of a middle line when any is below zero. */
function Bars({ bars }: { bars: WrappedCard["bars"] }) {
  const max = Math.max(...bars.map((b) => Math.abs(b.value)), 0.01);
  const twoSided = bars.some((b) => b.value < 0);
  return (
    <ul className="flex flex-col gap-1" aria-label="Chart, with each value written beside its bar">
      {bars.map((b) => {
        const share = (Math.abs(b.value) / max) * (twoSided ? 50 : 100);
        const left = twoSided ? (b.value < 0 ? 50 - share : 50) : 0;
        return (
          <li key={b.label} className="grid grid-cols-[8rem_1fr_3.75rem] items-center gap-2 text-caption">
            <span className="truncate text-text-secondary">{b.label}</span>
            <span className="relative h-2">
              {twoSided ? <span className="absolute inset-y-0 left-1/2 w-px bg-hairline-strong" /> : null}
              <span className="absolute inset-y-0" style={{ left: `${left}%`, width: `${Math.max(share, 0.5)}%`, background: b.value < 0 ? "var(--move-down)" : "var(--viz)" }} />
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
