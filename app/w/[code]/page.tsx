import type { Metadata, Route } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import { WrappedCardCell } from "@/components/wrapped/wrapped-card";
import { demoBase } from "@/lib/deployment";
import { storageMode } from "@/lib/storage";
import { ARCHETYPES, LINK_CODE, NOT_ADVICE, type PublicWrapped } from "@/lib/wrapped";

export const dynamic = "force-dynamic";

/** The cards behind a link; null for an unknown link, the demo, or a deployment with no registry. */
async function linked(code: string): Promise<PublicWrapped | null> {
  if (storageMode() === "demo" || !LINK_CODE.test(code)) return null;
  const { registryAvailable, wrappedByLink } = await import("@/lib/registry");
  if (!registryAvailable()) return null;
  return wrappedByLink(code).catch(() => null);
}

/** The preview a chat app draws under the link: the first card the person shared, as a picture, from this deployment's own address. */
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const p = await linked(code);
  const robots = { index: false, follow: false };
  if (!p) return { title: "Invariant Wrapped", robots };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const image = host ? `${proto}://${host}/w/${code}/image` : null;
  const title = `${p.year} investing year · Invariant Wrapped`;
  const description = `${p.wholeLine}. In percent and points, never an amount. ${NOT_ADVICE}`;
  return { title, description, robots, openGraph: { title, description, images: image ? [{ url: image, width: 1080, height: 1920 }] : [] }, twitter: { card: "summary_large_image", title, description, images: image ? [image] : [] } };
}

/**
 * A year of Invariant Wrapped someone shared by its link (Hamza, 16 Dec
 * 2026, the spec's public card page): the cards they left in the shared set,
 * in percent and points, never an amount, tickers out when they asked. Read
 * only, not indexed, with a way to make one's own. They turn the link off on
 * Wrapped, and it stops working at once.
 */
export default async function WrappedByLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const p = await linked(code);
  if (!p) notFound();
  const arch = p.archetype ? ARCHETYPES[p.archetype.id] : null;
  const shown = p.cards.filter((c) => !["cover", "title", "archetype", "outro"].includes(c.id));
  const base = demoBase();
  const own = base === null ? "/sign-in" : `${base}/try`;
  return (
    <main className="reveal-stack mx-auto min-h-dvh max-w-6xl px-4 py-10 sm:px-6">
      <p className="brand-mark">Invariant</p>
      <h1 className="mt-2 text-large-title font-bold tracking-[-0.02em]">{p.title ?? `${p.kind === "first_months" ? "First months" : `${p.year}`}, wrapped`}</h1>
      <p className="mt-1 text-footnote text-text-tertiary">
        An investing year someone shared with you, {p.span}: read-only, in percent and points, never an amount. {NOT_ADVICE}
      </p>
      <p className="data mt-3 mb-8 text-subhead text-text-secondary">{p.wholeLine}</p>

      {arch ? (
        <section className="term-grid mb-8 grid grid-cols-1" aria-label="Investor type">
          <div className="term-cell flex flex-col gap-2" style={{ boxShadow: `inset 3px 0 0 ${arch.hue}` }}>
            <h2 className="term-label">Investor type</h2>
            <p className="font-display text-title-1" style={{ color: arch.hue }}>
              {arch.name}
            </p>
            <p className="text-subhead">{arch.line}</p>
            <p className="text-caption text-text-tertiary">The rule: {arch.rule} Fixed rules on the year&apos;s figures, never a model.</p>
          </div>
        </section>
      ) : null}

      {shown.length ? (
        <section className="term-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" aria-label="The cards">
          {shown.map((c) => (
            <WrappedCardCell key={c.id} card={c} whole={p.wholeLine} />
          ))}
        </section>
      ) : null}

      <p className="mt-6 text-footnote text-text-tertiary">Returns are time-weighted, deposits and withdrawals taken out, against SPY and QQQ over the same dates. {NOT_ADVICE}</p>
      <nav aria-label="Invariant" className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-hairline pt-6 text-footnote text-text-tertiary">
        <a href={own} className="underline-offset-4 hover:underline">
          Make your own
        </a>
        <Link href={"/privacy" as Route} className="underline-offset-4 hover:underline">
          Privacy
        </Link>
      </nav>
    </main>
  );
}
