import type { Route } from "next";
import Link from "next/link";
import type * as React from "react";

import { ChartFrame, ChartTable } from "@/components/charts/frame";
import { GapTrack, gapTone } from "@/components/ui/gap-track";
import { StatusPill } from "@/components/ui/status";
import { AT_VALUE_PCT, BAND_LABEL, fairSentence, STALE_VALUATION_DAYS, ZONE_LABEL, type FairBand, type FairBook, type FairCase, type FairRow } from "@/lib/fair-value";
import { money } from "@/lib/holdings";
import { longDate } from "@/lib/time";

const TONE: Record<FairBand, "ok" | "neutral" | "warn"> = { under: "ok", at: "neutral", over: "warn" };
const signed = (v: number) => `${Number(v.toFixed(1)) > 0 ? "+" : Number(v.toFixed(1)) < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`;
const signedMoney = (v: number, ccy: string) => `${Math.round(v) > 0 ? "+" : Math.round(v) < 0 ? "−" : ""}${money(Math.abs(v), ccy)}`;
const per = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: v >= 100 ? 0 : 2 });
const gapWords = (v: number, of: string) => (Number(v.toFixed(1)) === 0 ? `price at ${of}` : `price ${Math.abs(v).toFixed(1)}% ${v < 0 ? "under" : "over"} ${of}`);

function CaseTile({ label, c, words }: { label: string; c: FairCase | null; words: string }) {
  return (
    <div className="min-w-0 rounded-[10px] bg-surface px-2.5 py-2">
      <p className="text-caption text-text-tertiary">{label}</p>
      <p className={`data text-subhead font-semibold ${gapTone(c ? c.gapPct : null)}`}>{c ? signed(c.gapPct) : "n/a"}</p>
      <p className="truncate text-caption text-text-tertiary">{c && c.atBase ? `${c.atBase} at base` : words}</p>
    </div>
  );
}

function Row({ r, ccy }: { r: FairRow; ccy: string }) {
  return (
    <li className="min-w-0 py-2">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-footnote">
        <Link href={`/company/${encodeURIComponent(r.symbol)}#your-value` as Route} className="data font-semibold text-accent-text">
          {r.symbol}
        </Link>
        <span className="data text-text-secondary">
          {per(r.price)} · fair value {per(r.own.base)}
        </span>
        <span className={`data ml-auto font-semibold ${gapTone(r.gapPct)}`}>
          {signed(r.gapPct)} · {signedMoney(r.gapMoney, ccy)}
        </span>
      </div>
      <GapTrack pct={r.gapPct} className="mt-1.5 h-4 w-40" />
      <p className="mt-1 text-caption text-text-tertiary">
        {gapWords(r.gapPct, "it")}
        {r.zone ? `, ${ZONE_LABEL[r.zone]}` : ""} · {r.weightPct.toFixed(1)}% of the valued book · set {longDate(r.own.asOf)}
        {r.stale ? ", over a year ago" : ""}
      </p>
    </li>
  );
}

/**
 * The book against the person's own fair values (Hamza, 4 Nov 2026): today's
 * worth against the worth at their base cases, with the bear and the bull,
 * then each holding's price against its fair value as a line from the price
 * to it, the furthest under first, negative while under it as on the
 * Dashboard's grid (Hamza, 1 Dec 2026); the holdings with no valuation named, each a
 * link to its thesis's Valuation calculator.
 */
export function FairValueCard({ book, ccy, badge }: { book: FairBook; ccy: string; badge?: React.ReactNode }) {
  const table = (
    <ChartTable
      caption="Each holding's price against your own valuation"
      head={["Holding", "Price", "Bear", "Your fair value", "Bull", "Price against it", "Weight", "Set"]}
      rows={book.rows.map((r) => [r.symbol, per(r.price), r.own.low === null ? "–" : per(r.own.low), per(r.own.base), r.own.high === null ? "–" : per(r.own.high), `${signed(r.gapPct)} · ${signedMoney(r.gapMoney, ccy)}`, `${r.weightPct.toFixed(1)}%`, longDate(r.own.asOf)])}
    />
  );
  return (
    <ChartFrame
      className="mb-8"
      title="Against your fair value"
      badge={badge}
      subtitle={`Each listed holding's price against the base case of the valuation you set on its thesis, and the book over all of them, each weighted by what it is worth today. Negative while the price is under it. Within ${AT_VALUE_PCT}% either way is at it. Your own arithmetic, never a forecast.`}
      table={book.rows.length ? table : <p className="text-footnote text-text-secondary">{fairSentence(book)}</p>}
    >
      <div id="fair-value" className="scroll-mt-20" />
      {book.rows.length && book.band && book.gapPct !== null && book.gapMoney !== null ? (
        // The valued book runs across the top, its three cases beside its reading, and the holdings under it three to a
        // row, so neither side is left empty (Hamza, 3 Dec 2026).
        <div className="grid gap-4">
          <div className="min-w-0 rounded-[14px] bg-surface-2 p-4 lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-8" style={{ backgroundImage: "radial-gradient(120% 90% at 0% 0%, color-mix(in oklab, var(--viz) 22%, transparent), transparent 70%)" }}>
            <div className="min-w-0">
            <p className="flex items-center gap-2 text-caption uppercase tracking-wide text-text-tertiary">
              Your valued book <StatusPill tone={TONE[book.band]}>{BAND_LABEL[book.band]}</StatusPill>
            </p>
            <p className={`data mt-2 text-[2.6rem] font-semibold leading-none ${gapTone(book.gapPct)}`}>{signed(book.gapPct)}</p>
            <p className="mt-1.5 text-footnote text-text-secondary">
              {gapWords(book.gapPct, "your fair values")}, by value, over the {book.rows.length} holding{book.rows.length === 1 ? "" : "s"} you have valued.
            </p>
            <GapTrack pct={book.gapPct} className="mt-2 h-4 w-40" />
            <p className="mt-2 text-footnote text-text-secondary">
              Worth <span className="data text-text">{money(book.value, ccy)}</span> today against <span className="data text-text">{money(book.fair, ccy)}</span> at your fair values: <span className={`data ${gapTone(book.gapPct)}`}>{signedMoney(book.gapMoney, ccy)}</span>.
            </p>
            </div>
            <div className="min-w-0">
            <div className="mt-3 grid grid-cols-3 gap-2 lg:mt-0">
              <CaseTile label="Against your bears" c={book.bear} words="all set" />
              <CaseTile label="Against your bases" c={{ fair: book.fair, gapPct: book.gapPct, gapMoney: book.gapMoney, band: book.band, atBase: 0 }} words={`${book.rows.length} valued`} />
              <CaseTile label="Against your bulls" c={book.bull} words="all set" />
            </div>
            <p className="mt-3 text-caption text-text-tertiary">
              {book.counts.under} under, {book.counts.at} at, {book.counts.over} over your fair value. Covers {book.coveredPct.toFixed(0)}% of the listed holdings by value.
            </p>
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-caption uppercase tracking-wide text-text-tertiary">Each holding, price against your fair value</p>
            <ul className="mt-1 grid grid-cols-1 gap-x-5 divide-y divide-hairline sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
              {book.rows.map((r) => (
                <Row key={r.symbol} r={r} ccy={ccy} />
              ))}
            </ul>
            <p className="mt-2 text-caption text-text-tertiary">The line runs from today&apos;s price (the dot) to your fair value, the base case (the tick): blue while the price is under it, red while over.{book.rows.some((r) => r.stale) ? ` A valuation set over ${STALE_VALUATION_DAYS} days ago says so.` : ""}</p>
          </div>
        </div>
      ) : (
        <p className="text-subhead text-text-secondary">{fairSentence(book)} Set a bear, base and bull per share in the Valuation calculator on a holding&apos;s thesis and press Keep; it is read here at once.</p>
      )}
      {book.missing.length ? (
        <p className="mt-3 text-caption text-text-tertiary">
          Not valued:{" "}
          {book.missing.slice(0, 20).map((m, i) => (
            <span key={m.symbol}>
              {i ? ", " : ""}
              <Link href={`/theses/${encodeURIComponent(m.symbol)}#valuation` as Route} className="text-accent-text">
                {m.symbol}
              </Link>
              {m.why === "no valuation of yours yet" ? "" : ` (${m.why})`}
            </span>
          ))}
          {book.missing.length > 20 ? ` and ${book.missing.length - 20} more` : ""}.
        </p>
      ) : null}
    </ChartFrame>
  );
}
