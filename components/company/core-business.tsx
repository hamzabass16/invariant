import type { Route } from "next";
import Link from "next/link";

import { RefreshWhilePending } from "@/components/live/refresh";
import { CORE_QUESTIONS, type CompanyCore, type CoreAnswer } from "@/lib/company-core";

/** One answer: the words, and the report's own sentence behind it folded under them. */
function Answer({ a, form }: { a: CoreAnswer; form: string }) {
  return (
    <>
      <p className="mt-1 text-subhead">{a.words}</p>
      <details className="mt-1 text-footnote text-text-tertiary">
        <summary className="cursor-pointer select-none">{`In the ${form}'s words`}</summary>
        <blockquote className="mt-1 border-l border-hairline pl-3 italic">{a.quote}</blockquote>
      </details>
    </>
  );
}

function Question({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 border-t border-hairline pt-3 first:border-t-0 first:pt-0">
      <h3 className="section-header">{title}</h3>
      {children}
    </div>
  );
}

const missing = (what: string) => <p className="mt-1 text-subhead text-text-secondary">{`The annual report does not say ${what}.`}</p>;

/**
 * The first part of a company page's brief (Hamza, 4 Dec 2026): what the
 * company does, in the order of the stock template's first section, The
 * Core Business, before any figure. The answers are the company's own annual
 * report read once for everyone (lib/company-core.ts); the investment thesis
 * is the person's own, from Theses. Two columns from 1024px, so neither side
 * stands empty.
 */
export function CoreBusiness({ symbol, core, waiting, reading, thesis, canWrite, filedOn }: { symbol: string; core: CompanyCore | null; waiting: string; reading: boolean; thesis: { text: string; on: string | null } | null; canWrite: boolean; filedOn: string | null }) {
  const read = core && !core.error && core.summary ? core : null;
  const thesisPart = (
    <Question title={CORE_QUESTIONS.thesis}>
      {thesis ? (
        <>
          <p className="mt-1 text-subhead">{thesis.text}</p>
          <Link href={`/theses/${encodeURIComponent(symbol)}` as Route} className="mt-1 inline-block text-footnote text-accent-text">
            {`Your thesis${thesis.on ? `, ${thesis.on}` : ""}`}
          </Link>
        </>
      ) : canWrite ? (
        <p className="mt-1 text-subhead text-text-secondary">
          None on file.{" "}
          <Link href={`/theses/${encodeURIComponent(symbol)}` as Route} className="text-accent-text">
            Write yours
          </Link>
        </p>
      ) : (
        <p className="mt-1 text-subhead text-text-secondary">None on file. Add it to your watchlist above and the thesis you type is kept on Theses.</p>
      )}
    </Question>
  );

  if (!read) {
    return (
      <div className="card px-4 py-4 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:px-6">
        <div className="min-w-0">
          <p className="section-header text-accent-text">The core business</p>
          <p className="mt-2 text-subhead text-text-secondary">{waiting}</p>
          {reading ? <RefreshWhilePending every={20} times={9} /> : null}
        </div>
        <div className="mt-4 min-w-0 lg:mt-0">{thesisPart}</div>
      </div>
    );
  }

  return (
    <div className="card px-4 py-4 lg:px-6">
      <p className="section-header text-accent-text">The core business</p>
      <div className="mt-3 grid grid-cols-1 gap-y-3 lg:grid-cols-2 lg:gap-x-10">
        <div className="min-w-0 space-y-3">
          <Question title={CORE_QUESTIONS.summary}>
            <Answer a={read.summary!} form={read.form} />
          </Question>
          <Question title={CORE_QUESTIONS.customers}>{read.customers ? <Answer a={read.customers} form={read.form} /> : missing("who its customers are")}</Question>
          <Question title={CORE_QUESTIONS.different}>{read.different ? <Answer a={read.different} form={read.form} /> : missing("what sets it apart from its competitors")}</Question>
        </div>
        <div className="min-w-0 space-y-3 border-t border-hairline pt-3 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <Question title={CORE_QUESTIONS.market}>
            {read.market ? <Answer a={read.market} form={read.form} /> : <p className="mt-1 text-subhead text-text-secondary">The annual report states no size for the market it serves.</p>}
            {read.segments.length ? (
              <ul className="mt-2 space-y-2">
                {read.segments.map((s) => (
                  <li key={s.name} className="text-subhead">
                    <span className="font-semibold">{s.name}.</span> {s.words}
                  </li>
                ))}
              </ul>
            ) : null}
          </Question>
          {thesisPart}
        </div>
      </div>
      <p className="mt-3 text-caption text-text-tertiary">
        {`From its ${read.form}${filedOn ? ` filed ${filedOn}` : ""}, read by the app's AI once for everyone. An answer is kept only when the report prints the sentence behind it, and every figure in it. `}
        {read.url ? (
          <a href={read.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            {`Read the ${read.form} at the SEC`}
          </a>
        ) : null}
        {read.note ? `${read.url ? "." : ""} ${read.note}` : ""}
      </p>
    </div>
  );
}
