import type { Route } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import { NoFigures } from "@/components/app/no-figures";
import { SampleNote } from "@/components/app/sample-note";
import { ScreenFreshness } from "@/components/app/screen-freshness";
import { SharePanel, type ShareRow } from "@/components/wrapped/share-panel";
import { MarkRecapOpened } from "@/components/wrapped/mark-opened";
import { StoryLauncher } from "@/components/wrapped/story-launcher";
import { WrappedCardCell } from "@/components/wrapped/wrapped-card";
import { PageBody } from "@/components/ui/page-body";
import { PageHeader } from "@/components/ui/page-header";
import { slotsOn } from "@/lib/screens";
import { localDay, longDate } from "@/lib/time";
import { cn } from "@/lib/utils";
import { screen } from "@/lib/workspace";
import { ARCHETYPES, choiceFor, NOT_ADVICE, spanWords, storySteps, wholeLine, type CardId, type WrappedYear } from "@/lib/wrapped";
import { wrappedFor } from "@/lib/wrapped-run";

export const metadata = { title: "Recap · Invariant" };

/** The cards a picture can be made of, in the story's order, with the person's kept choices. */
function shareRows(y: WrappedYear): ShareRow[] {
  return y.cards.filter((c) => !c.needs).map((c) => ({ id: c.id, kicker: c.kicker, hasAmount: c.amount !== null, choice: choiceFor(y, c.id) }));
}

/** Whether a link can be kept here, and the year's link when the person made one, on this deployment's own address. */
async function linkFor(email: string, year: number): Promise<{ can: boolean; url: string | null }> {
  const { registryAvailable, wrappedLinkOf } = await import("@/lib/registry");
  if (!registryAvailable()) return { can: false, url: null };
  const code = await wrappedLinkOf(email, year).catch(() => null);
  if (!code) return { can: true, url: null };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return { can: true, url: host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}/r/${code}` : `/r/${code}` };
}

/** The cards the head of the page tells; the grid draws the rest, in the story's order. */
const IN_HEAD: ReadonlySet<CardId> = new Set(["cover", "title", "archetype", "outro"]);

/**
 * Invariant Wrapped (Hamza, 16 Dec 2026, the spec "Invariant Wrapped: Year
 * in Review"): the investing year as cards, in percent and points, made once
 * from the whole book and kept in the vault (lib/wrapped-run.ts). The story
 * player and the share pictures draw the same cards.
 */
export default async function WrappedPage({ searchParams }: { searchParams: Promise<{ year?: string; play?: string }> }) {
  const ws = await screen("overview");
  if (!ws.screens.includes("wrapped")) notFound();
  const sp = await searchParams;
  const asked = sp.year && /^\d{4}$/.test(sp.year) ? +sp.year : null;
  const today = localDay();
  const read = await wrappedFor(ws, asked, today, new Date());
  const y = read.wrapped;
  const slots = slotsOn("wrapped", ws.shown);

  if (!y)
    return (
      <>
        <PageHeader fresh={<ScreenFreshness />} title="Recap" />
        <PageBody>
          {read.error ? <p className="mb-6 px-1 text-footnote text-danger">{read.error}</p> : null}
          {ws.fullBook ? <p className="px-1 text-subhead text-text-secondary">The book&apos;s value series does not reach into {asked ?? "this year"} yet, so there is no year to tell. Recap needs the account&apos;s value by day, which the IBKR Flex statement brings.</p> : <NoFigures what="Your year in review" />}
        </PageBody>
      </>
    );

  const arch = y.archetype ? ARCHETYPES[y.archetype.id] : null;
  const cover = y.cards.find((c) => c.id === "cover") ?? null;
  const whole = wholeLine(y);
  const years = read.years.includes(y.year) ? read.years : [y.year, ...read.years].sort((a, b) => b - a);
  const link = slots.includes("wrapped_share") && ws.mode === "drive" ? await linkFor(ws.operator.email, y.year) : { can: false, url: null };

  return (
    <>
      <PageHeader
        fresh={<ScreenFreshness />}
        title="Recap"
        subtitle={`${y.kind === "first_months" ? "Your first months" : `Your ${y.year}`}, ${spanWords(y.from, y.to)}, as cards. Every figure in percent or points; no amount of money is shown. ${NOT_ADVICE}`}
      />
      <PageBody>
        {ws.sample ? <SampleNote sample showcase={ws.showcase} asOf={y.to} /> : null}
        <MarkRecapOpened year={y.year} opened={ws.preferences.recapsOpened.includes(y.year)} />
        {read.error ? <p className="mb-6 px-1 text-footnote text-danger">{read.error} The year is shown, but it was not kept, so it is worked out again next time.</p> : null}
        {read.revised ? <p className="mb-6 px-1 text-footnote text-warn">Made again after the year&apos;s last close, {longDate(y.to)}: these are the final figures and they replace the ones you saw before.</p> : null}

        {years.length > 1 ? (
          <nav aria-label="Years" className="mb-6">
            <ul className="inline-flex gap-1 rounded-xl bg-surface-2 p-1">
              {years.map((n) => (
                <li key={n}>
                  <Link href={`/recap?year=${n}` as Route} aria-current={n === y.year ? "page" : undefined} className={cn("inline-flex h-8 items-center rounded-lg px-3 text-subhead", n === y.year ? "bg-surface font-medium text-text" : "text-text-secondary hover:text-text")}>
                    {n}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        {slots.includes("wrapped_story") ? (
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <StoryLauncher steps={storySteps(y)} whole={whole} hue={arch?.hue ?? null} open={sp.play === "1"} />
            <span className="text-footnote text-text-secondary">The year one screen at a time: tap the right for the next, the left for the one before, hold to pause.</span>
          </div>
        ) : null}

        <section className="term-grid mb-8 grid grid-cols-1 lg:grid-cols-2" aria-label="Your year">
          <div className="term-cell flex flex-col gap-2">
            <h2 className="term-label">{cover?.kicker ?? `Your ${y.year}`}</h2>
            <p className="font-display text-large-title">{y.title ?? `Your ${y.year}`}</p>
            {cover ? <p className="text-subhead">{cover.line}</p> : null}
            <p className="data text-footnote text-text-secondary">{whole}</p>
            <p className="mt-auto text-footnote text-text-tertiary">
              {y.final ? `Final: made after the year's last close.` : `Made ${longDate(y.madeAt.slice(0, 10))} from the book as of ${longDate(y.to)}. Made once more after the year's last close, then fixed.`}
              {y.methodology ? ` Rules from ${y.methodology}.` : ""}
            </p>
          </div>
          <div className="term-cell flex flex-col gap-2" style={arch ? { boxShadow: `inset 3px 0 0 ${arch.hue}` } : undefined}>
            <h2 className="term-label">Your investor type</h2>
            {arch && y.archetype ? (
              <>
                <p className="font-display text-title-1" style={{ color: arch.hue }}>
                  {arch.name}
                </p>
                <p className="text-subhead">{arch.line}</p>
                <p className="text-footnote text-text-secondary">
                  {y.archetype.nearest ? "No type's rule held this year; this is the one it came closest to. " : ""}
                  {y.archetype.because}
                </p>
                <p className="text-footnote text-text-secondary">{arch.watch}</p>
                <p className="mt-auto text-caption text-text-tertiary">The rule: {arch.rule} Fixed rules on the year&apos;s figures, never a model.</p>
              </>
            ) : (
              <p className="text-subhead text-text-secondary">The year&apos;s figures do not read far enough to place it: turnover, holding periods, concentration and buys all need the fills and the closes.</p>
            )}
          </div>
        </section>

        {slots.includes("wrapped_share") ? <SharePanel year={y.year} rows={shareRows(y)} hideTickers={y.hideTickers} canKeep={ws.mode === "drive" && !read.error} canLink={link.can} linkUrl={link.url} /> : null}

        {slots.includes("wrapped_cards") ? (
          <section className="term-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" aria-label="The cards">
            {y.cards
              .filter((c) => !IN_HEAD.has(c.id))
              .map((c) => (
                <WrappedCardCell key={c.id} card={c} whole={whole} />
              ))}
          </section>
        ) : null}
        <p className="mt-6 px-1 text-footnote text-text-tertiary">Returns are time-weighted, deposits and withdrawals taken out, against SPY and QQQ over the same dates. Weights through the year are rebuilt from today&apos;s shares less the fills since, at each date&apos;s close and today&apos;s exchange rate. {NOT_ADVICE}</p>
      </PageBody>
    </>
  );
}
