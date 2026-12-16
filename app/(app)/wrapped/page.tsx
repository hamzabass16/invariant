import Link from "next/link";
import { Sparkles } from "lucide-react";
import { ScreenFreshness } from "@/components/app/screen-freshness";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageBody } from "@/components/ui/page-body";
import { PageHeader } from "@/components/ui/page-header";
import { withCloses } from "@/lib/markets";
import { loadCloses } from "@/lib/markets-feed";
import { slotsOn } from "@/lib/screens";
import { daysBetween, localDay, longDate } from "@/lib/time";
import { keepWrappedAfter, screen, wrappedFor } from "@/lib/workspace";
import { defaultYear, isFinal, METHOD_LINE, wrappedOf, wrappedSymbols, wrappedYears, type WrappedStory } from "@/lib/wrapped";

export const metadata = { title: "Invariant Wrapped · Invariant" };
export const maxDuration = 300;

/** At least this many days of closes, so the close before 1 January is always in. */
const MIN_CLOSE_DAYS = 400;

/**
 * Invariant Wrapped (Hamza, 16 Dec 2026, phase 1 of 3): the year in review,
 * in percent, points, counts and months, never an amount. A plain page of
 * cards here; the story player and the share images follow.
 */
export default async function WrappedPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const ws = await screen("overview");
  const demo = ws.mode === "demo";
  const today = localDay();
  const slots = slotsOn("wrapped", ws.shown);
  const on = (id: string) => slots.includes(id as (typeof slots)[number]);
  const book = ws.book;
  const years = book ? wrappedYears(book) : [];

  if (!book || !years.length) {
    return (
      <>
        <PageHeader title="Invariant Wrapped" subtitle="Your year in review" fresh={<ScreenFreshness />} />
        <PageBody>
          <EmptyState
            icon={Sparkles}
            title="No year to tell yet"
            instruction="It is written from your account's value by day. Bring in a statement that carries it, such as the IBKR Flex statement."
            action={
              <Link href="/setup" className={buttonStyles({ variant: "secondary" })}>
                See what to connect
              </Link>
            }
          />
        </PageBody>
      </>
    );
  }

  const asked = Number((await searchParams).year);
  const opening = defaultYear(book.asOf);
  const year = years.includes(asked) ? asked : years.includes(opening) ? opening : years[0];

  // A year already told in full is read as kept; any other is made again from the book.
  const { file } = await wrappedFor(ws);
  const kept = file.years[String(year)];
  let story: WrappedStory | null = kept && isFinal(kept) ? kept : null;
  let closesMissing = false;
  if (!story) {
    const days = Math.max(MIN_CLOSE_DAYS, daysBetween(`${year - 1}-12-20`, today) + 10);
    const closes = await loadCloses(wrappedSymbols(book, year).join(","), today, "full", days);
    closesMissing = closes.problems.length > 0;
    const sectors: Record<string, string | null> = {};
    for (const [symbol, entry] of Object.entries(ws.filings?.bySymbol ?? {})) sectors[symbol] = entry.sector ?? null;
    story = wrappedOf({ book: withCloses(book, closes), year, made: new Date().toISOString(), decisions: ws.decisions, sectors });
    // Kept only when every close was read, so a page that read half the prices never becomes the record.
    if (story && !closesMissing) keepWrappedAfter(ws, story);
  }

  const title = story?.firstMonths ? "Your first months" : `${year}, wrapped`;

  return (
    <>
      <PageHeader title="Invariant Wrapped" subtitle={title} fresh={<ScreenFreshness />} />
      <PageBody>
        <p className="mb-6 px-1 text-footnote text-text-secondary">
          {demo ? "Fictional figures, for the demo. " : ""}Your year in percent, points, counts and months. No amount of money is shown. The story player and the cards to share come next.
        </p>

        {years.length > 1 ? (
          <nav aria-label="Year" className="mb-6 flex flex-wrap gap-2 px-1">
            {years.map((y) => (
              <Link key={y} href={`/wrapped?year=${y}`} aria-current={y === year ? "page" : undefined} className={buttonStyles({ variant: y === year ? "primary" : "secondary", size: "sm" })}>
                {y}
              </Link>
            ))}
          </nav>
        ) : null}

        {!story ? (
          <EmptyState icon={Sparkles} title={`${year} cannot be told yet`} instruction="The account's value by day has fewer than two closes in it. It appears after the next statement." action={null} />
        ) : (
          <div className="space-y-8">
            {on("wrapped_archetype") ? (
              <section aria-labelledby="wrapped-archetype">
                <h2 id="wrapped-archetype" className="section-header px-1">Your kind of investor</h2>
                <div className="card mt-3 grid grid-cols-1 gap-x-10 gap-y-4 px-5 py-5 lg:grid-cols-2">
                  <div>
                    <p className="text-title-2 font-semibold">{story.archetype.name}</p>
                    <p className="mt-1 text-body text-text-secondary">{story.archetype.line}</p>
                  </div>
                  <div>
                    {story.archetype.why.length ? (
                      <ul className="space-y-1 text-subhead">
                        {story.archetype.why.map((w) => (
                          <li key={w} className="data">{w}</li>
                        ))}
                      </ul>
                    ) : null}
                    <p className="mt-3 text-footnote text-text-secondary">{story.archetype.watch}</p>
                  </div>
                </div>
              </section>
            ) : null}

            {on("wrapped_cards") ? (
              <section aria-labelledby="wrapped-cards">
                <h2 id="wrapped-cards" className="section-header px-1">The year, card by card</h2>
                <div className="grid-cards pair-grid-sm trio-grid mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {story.cards.filter((c) => !(c.id === "archetype" && on("wrapped_archetype"))).map((c) => (
                    <article key={c.id} className="flex flex-col px-4 py-4">
                      <p className="text-caption uppercase tracking-wide text-text-tertiary">{c.kicker}</p>
                      <p className="mt-1 text-title-3 font-semibold">{c.headline}</p>
                      <ul className="mt-2 space-y-1 text-subhead text-text-secondary">
                        {c.lines.map((l) => (
                          <li key={l}>{l}</li>
                        ))}
                      </ul>
                      {c.method ? <p className="mt-auto pt-3 text-caption text-text-tertiary">{c.method}</p> : null}
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {on("wrapped_method") ? (
              <section aria-labelledby="wrapped-method" className="px-1">
                <h2 id="wrapped-method" className="section-header">How it is read</h2>
                <p className="mt-2 text-footnote text-text-secondary">
                  {`From the close on ${longDate(story.from)} to the close on ${longDate(story.to)}. ${METHOD_LINE}`}
                  {isFinal(story) ? " This year is told in full and kept as it is." : " Until the year ends it is made again from your latest statement."}
                </p>
                {story.notRead.length || closesMissing ? (
                  <ul className="mt-2 space-y-1 text-footnote text-text-secondary">
                    {story.notRead.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                    {closesMissing ? <li>Some daily prices could not be read, so this telling is not kept. Open the page again later.</li> : null}
                  </ul>
                ) : null}
              </section>
            ) : null}
          </div>
        )}
      </PageBody>
    </>
  );
}
