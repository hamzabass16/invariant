"use client";

import { Download, Link2, Share2 } from "lucide-react";
import * as React from "react";

import { dropWrappedLinkAction, makeWrappedLinkAction, saveShareChoicesAction } from "@/app/(app)/wrapped/actions";
import { ActionButton } from "@/components/app/action-button";
import { DoneMark } from "@/components/app/done-mark";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ALWAYS_SHARED, whatsappHref, type CardId, type ShareChoice } from "@/lib/wrapped";

/** A card as the panel lists it: its name, whether it has money behind it, and the person's choice as kept. */
export type ShareRow = { id: CardId; kicker: string; hasAmount: boolean; choice: ShareChoice };

type Props = {
  year: number;
  rows: ShareRow[];
  hideTickers: boolean;
  /** False in the demo: the switches move the picture, nothing is kept or linked. */
  canKeep: boolean;
  /** False when the deployment has no registry to hold a public link. */
  canLink: boolean;
  /** The year's public page, when the person made one. */
  linkUrl: string | null;
};

const imageHref = (year: number, card: string, hide: boolean, amounts: boolean) => `/api/wrapped/image?year=${year}&card=${card}&t=${hide ? 1 : 0}&a=${amounts ? 1 : 0}`;

/**
 * Share choices and the pictures (spec section 4): Hide tickers for the whole
 * set, and for each card whether it is shared and, where it has money behind
 * it, whether the picture shows the amount (off until turned on). The
 * preview is the picture itself, as it would leave; Share opens the system
 * share sheet with it where the browser can, else Save image keeps it. The
 * public link carries the shared cards in percent alone, never an amount.
 */
export function SharePanel({ year, rows, hideTickers: hiddenAtStart, canKeep, canLink, linkUrl }: Props) {
  const [hide, setHide] = React.useState(hiddenAtStart);
  const [choices, setChoices] = React.useState<Record<string, ShareChoice>>(() => Object.fromEntries(rows.map((r) => [r.id, r.choice])));
  const [picked, setPicked] = React.useState<CardId | null>(rows.find((r) => r.id === "vs_market")?.id ?? rows[0]?.id ?? null);
  const [shareNote, setShareNote] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const preview = React.useRef<HTMLDivElement>(null);

  // On a phone the preview sits above the list; picking a card brings it back into view.
  function pick(id: CardId) {
    setPicked(id);
    if (window.innerWidth < 1024) preview.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const choice = (picked && choices[picked]) || { share: false, amounts: false };
  const src = picked ? imageHref(year, picked, hide, choice.amounts) : null;
  const file = `invariant-wrapped-${year}-${picked}.png`;
  const kept = rows.every((r) => (choices[r.id]?.share ?? false) === r.choice.share && (choices[r.id]?.amounts ?? false) === r.choice.amounts) && hide === hiddenAtStart;

  const set = (id: string, next: Partial<ShareChoice>) => setChoices((c) => ({ ...c, [id]: { ...(c[id] ?? { share: false, amounts: false }), ...next } }));

  async function share() {
    if (!src) return;
    setShareNote(null);
    try {
      const blob = await (await fetch(src)).blob();
      const f = new File([blob], file, { type: "image/png" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [f] })) {
        await navigator.share({ files: [f], title: `My ${year} investing year` });
        return;
      }
      setShareNote("This browser cannot hand a picture to other apps. Save the image and send it from there.");
    } catch (e) {
      // Closing the share sheet is not a failure.
      if (e instanceof DOMException && e.name === "AbortError") return;
      setShareNote("The picture could not be made just now. Try again in a moment.");
    }
  }

  async function copy() {
    if (!linkUrl) return;
    try {
      await navigator.clipboard.writeText(linkUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setShareNote("The link could not be copied; select it and copy it by hand.");
    }
  }

  return (
    <section className="term-grid mb-8 grid grid-cols-1 lg:grid-cols-3" aria-label="Share your year">
      <div className="term-cell flex flex-col gap-3 lg:col-span-2">
        <h2 className="term-label">Share your year</h2>
        <p className="text-footnote text-text-secondary">Pictures in percent and points. A card with money behind it shows the amount only when you turn it on, and the link never does. Dates go no finer than the month.</p>
        <label className="flex items-center gap-2 text-subhead">
          <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} className="size-4 accent-[var(--text)]" />
          Hide tickers: each holding is named &quot;a holding&quot;
        </label>
        <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2" aria-label="Cards">
          {rows.map((r) => {
            const c = choices[r.id] ?? { share: false, amounts: false };
            const locked = ALWAYS_SHARED.has(r.id);
            return (
              <li key={r.id} className={cn("flex flex-col gap-1 border-b border-hairline py-2", picked === r.id && "bg-surface-2")}>
                <button type="button" onClick={() => pick(r.id)} aria-pressed={picked === r.id} className="text-left text-subhead hover:underline">
                  {r.kicker}
                </button>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-footnote text-text-secondary">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={locked || c.share} disabled={locked} onChange={(e) => set(r.id, { share: e.target.checked })} className="size-4 accent-[var(--text)]" />
                    {locked ? "Shared, always" : "Share"}
                  </label>
                  {r.hasAmount ? (
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={c.amounts} onChange={(e) => set(r.id, { amounts: e.target.checked })} className="size-4 accent-[var(--text)]" />
                      Show the amount
                    </label>
                  ) : null}
                </div>
                {r.hasAmount && c.amounts ? <p className="text-caption text-warn">This picture will show money. The link stays in percent.</p> : null}
              </li>
            );
          })}
        </ul>
        {canKeep ? (
          <div className="flex flex-wrap items-center gap-3">
            <ActionButton action={() => saveShareChoicesAction(year, choices, hide)} label="Keep these choices" variant="secondary" size="sm" doneLabel="Kept" />
            {!kept ? <span className="text-footnote text-text-tertiary">Not kept yet.</span> : null}
          </div>
        ) : (
          <p className="text-footnote text-text-tertiary">The demo keeps nothing: the switches change the picture, but nothing is saved or shared.</p>
        )}
        <div className="mt-2 flex flex-col gap-2 border-t border-hairline pt-3">
          <h3 className="term-label">Public link</h3>
          {!canKeep ? (
            <p className="text-footnote text-text-secondary">A signed-in person can make a link to their shared cards, in percent alone.</p>
          ) : !canLink ? (
            <p className="text-footnote text-text-secondary">This deployment has no registry, so it cannot hold a link. The pictures still work.</p>
          ) : linkUrl ? (
            <>
              <p className="data break-all text-footnote">{linkUrl}</p>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={copy} className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  <Link2 className="size-4" aria-hidden />
                  Copy the link
                </button>
                {copied ? <DoneMark label="Copied" /> : null}
                <a href={whatsappHref(linkUrl, year)} target="_blank" rel="noopener noreferrer" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  Send on WhatsApp
                </a>
                <ActionButton action={() => makeWrappedLinkAction(year, choices, hide)} label="Make a new link" variant="ghost" size="sm" doneLabel="New link made" />
                <ActionButton action={() => dropWrappedLinkAction(year)} label="Turn the link off" variant="danger" size="sm" doneLabel="Off" />
              </div>
              <p className="text-caption text-text-tertiary">Anyone with the link sees the shared cards; it is not listed or indexed. A new link stops the old one.</p>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <ActionButton action={() => makeWrappedLinkAction(year, choices, hide)} label="Make a link" variant="secondary" size="sm" doneLabel="Link made" />
              <span className="text-footnote text-text-tertiary">Keeps these choices and opens a page with the shared cards, in percent.</span>
            </div>
          )}
        </div>
      </div>
      <div ref={preview} className="term-cell order-first flex scroll-mt-16 flex-col gap-3 lg:order-none">
        <h2 className="term-label">Preview</h2>
        {src ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- the picture as it would leave, drawn by the app's own route */}
            <img key={src} src={src} alt={`The ${rows.find((r) => r.id === picked)?.kicker ?? ""} card as a picture`} width={1080} height={1920} className="block h-auto w-full max-w-[240px] self-center border border-hairline lg:max-w-[360px]" />
            {choice.share || (picked !== null && ALWAYS_SHARED.has(picked)) ? (
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={share} className={buttonStyles({ variant: "primary", size: "sm" })}>
                  <Share2 className="size-4" aria-hidden />
                  Share
                </button>
                <a href={src} download={file} className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  <Download className="size-4" aria-hidden />
                  Save image
                </a>
              </div>
            ) : (
              <p className="text-footnote text-text-secondary">Not in your shared set. Tick Share for this card to share or save it.</p>
            )}
            {shareNote ? <p className="text-footnote text-text-secondary">{shareNote}</p> : null}
          </>
        ) : (
          <p className="text-footnote text-text-secondary">No card the year could tell yet.</p>
        )}
      </div>
    </section>
  );
}
