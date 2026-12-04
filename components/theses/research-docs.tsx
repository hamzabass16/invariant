import type * as React from "react";

import { ActionForm } from "@/components/app/action-form";
import { ColumnGroups } from "@/components/charts/column-groups";
import { LineChart } from "@/components/charts/line-chart";
import { StatusPill } from "@/components/ui/status";
import { picturesShown, researchKey, researchLine, type ResearchBlock, type ResearchDoc, type ResearchPicture, type ResearchSubject } from "@/lib/thesis-research";
import { longDate } from "@/lib/time";

import { layOutResearchAction, removeResearchAction } from "@/app/(app)/theses/actions";

/** One hue per series, in a fixed order, as the thesis's own charts take them; never a status colour. */
const SERIES_HUES = ["var(--series-hcmp)", "var(--series-spy)", "var(--series-qqq)", "var(--arch-cm)"] as const;

/** Where one of a document's files is read from the person's own vault. */
function fileHref(subject: ResearchSubject, doc: ResearchDoc, file: "pdf" | number, download = false): string {
  const q = new URLSearchParams({ key: researchKey(subject), doc: doc.id, file: String(file) });
  if (download) q.set("download", "1");
  return `/api/theses/research?${q}`;
}

/**
 * Research on a thesis (Hamza, 2 Dec 2026: "embed it within the app, so it
 * looks like it's part of the app rather than an attachment"): each PDF the
 * person added, laid out in the app's own type and colours, its words,
 * tiles, tables and charts as the document prints them, the original one
 * press away. Before it is laid out, its charts are shown as they are. The
 * newest document is open; the others fold.
 */
export function ResearchDocs({ subject, docs, editable, ask, error }: { subject: ResearchSubject; docs: readonly ResearchDoc[]; editable: boolean; ask?: (doc: ResearchDoc) => React.ReactNode; error?: string | null }) {
  const hidden = (
    <>
      <input type="hidden" name="kind" value={subject.kind} />
      <input type="hidden" name="subject" value={subject.kind === "stock" ? subject.symbol : subject.id} />
    </>
  );
  const newestFirst = [...docs].reverse();
  return (
    <section id="research" className="mb-8 scroll-mt-20">
      <h2 className="section-header mb-2 px-4">Research{docs.length ? ` · ${docs.length}` : ""}</h2>
      {error ? <p className="mb-2 px-4 text-footnote text-danger">{error}</p> : null}
      {newestFirst.map((doc, i) => (
        <ResearchArticle key={doc.id} subject={subject} doc={doc} open={i === 0} editable={editable} hidden={hidden} ask={ask?.(doc)} />
      ))}
      {docs.length ? null : (
        <p className="px-4 text-footnote text-text-tertiary">
          {editable ? (
            <>
              None yet. A PDF added under <a href="#add" className="text-accent-text underline">Add to the thesis</a>, or a report your Claude writes for it through the connector, is kept here whole, with its charts and its text, and laid out in the app&apos;s own style; every figure is checked against the document, and the original is one press away.
            </>
          ) : (
            "The demo's theses are fictional and read-only. In your own copy the research you add is kept here."
          )}
        </p>
      )}
    </section>
  );
}

function ResearchArticle({ subject, doc, open, editable, hidden, ask }: { subject: ResearchSubject; doc: ResearchDoc; open: boolean; editable: boolean; hidden: React.ReactNode; ask?: React.ReactNode }) {
  const pictures = new Map(doc.pictures.map((p) => [p.n, p]));
  return (
    <article className="border-t border-hairline px-4 py-4">
      <details open={open} className="group">
        <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block font-display text-title-3">{doc.layout?.title ?? doc.title}</span>
            <span className="mt-1 block text-footnote text-text-tertiary">
              {researchLine(doc)} · added <span className="data">{longDate(doc.addedAt)}</span>
            </span>
          </span>
          <span aria-hidden className="mt-1 text-text-tertiary transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-subhead">
          <a href={fileHref(subject, doc, "pdf")} target="_blank" rel="noopener" className="text-accent-text underline">
            Open the original
          </a>
          <a href={fileHref(subject, doc, "pdf", true)} className="text-accent-text underline">
            Download
          </a>
          {doc.laidOut ? <StatusPill tone={doc.laidOut.by === "claude" ? "info" : "neutral"}>{doc.laidOut.by === "claude" ? "Laid out by your Claude" : "Laid out by the app"}</StatusPill> : null}
          {editable ? (
            <ActionForm action={removeResearchAction} label="Remove" variant="ghost" size="sm" className="ml-auto" pendingLabel="Removing">
              {hidden}
              <input type="hidden" name="doc" value={doc.id} />
            </ActionForm>
          ) : null}
        </div>
        {doc.problem ? <p className="mt-3 text-footnote text-warn">{doc.problem}</p> : null}
        {doc.layout ? (
          <div className="mt-4">
            {doc.layout.subtitle ? <p className="mb-2 max-w-[70ch] text-subhead text-text-secondary">{doc.layout.subtitle}</p> : null}
            {doc.layout.sections.map((s, i) => (
              <section key={i} className="border-t border-hairline pt-5 first:border-t-0 first:pt-2 [&+section]:mt-6">
                {s.kicker ? <p className="term-label mb-1">{s.kicker}</p> : null}
                <h3 className="mb-3 font-display text-title-3">{s.title}</h3>
                <div className="space-y-4">
                  {s.blocks.map((b, j) => (
                    <Block key={j} b={b} picture={(n) => pictures.get(n) ?? null} subject={subject} doc={doc} />
                  ))}
                </div>
              </section>
            ))}
            {doc.layout.sources.length ? (
              <section className="mt-6 border-t border-hairline pt-5">
                <p className="term-label mb-2">Sources</p>
                <ol className="list-decimal space-y-1 pl-5 text-footnote text-text-secondary">
                  {doc.layout.sources.map((x, i) => (
                    <li key={i}>
                      {x.url ? (
                        <a href={x.url} target="_blank" rel="noreferrer noopener" className="text-accent-text underline">
                          {x.title}
                        </a>
                      ) : (
                        x.title
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
            {doc.laidOut?.dropped.length ? (
              <details className="mt-4">
                <summary className="cursor-pointer text-footnote text-text-tertiary">What the check left out · {doc.laidOut.dropped.length}</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-footnote text-text-tertiary">
                  {doc.laidOut.dropped.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </details>
            ) : null}
            <p className="mt-4 text-footnote text-text-tertiary">Laid out {doc.laidOut ? <span className="data">{longDate(doc.laidOut.at)}</span> : null} from the document&apos;s own words; every figure is in the original.</p>
          </div>
        ) : (
          <div className="mt-4">
            {ask ??
              (editable && !doc.problem ? (
                <ActionForm action={layOutResearchAction} label="Lay it out in the app" pendingLabel="Laying it out" doneLabel="Laid out" note="The AI lays the document out in sections, word for word, and the app checks every figure against it. This takes a minute or two.">
                  {hidden}
                  <input type="hidden" name="doc" value={doc.id} />
                </ActionForm>
              ) : null)}
            {doc.pictures.length ? (
              <div className={`mt-4 grid grid-cols-1 gap-4 ${doc.pictures.length > 1 ? "lg:grid-cols-2" : ""}`}>
                {picturesShown(doc).map((p) => (
                  <Picture key={p.n} p={p} subject={subject} doc={doc} caption={`Page ${p.page}`} />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </details>
    </article>
  );
}

function Picture({ p, subject, doc, caption }: { p: ResearchPicture; subject: ResearchSubject; doc: ResearchDoc; caption?: string }) {
  return (
    <figure className="min-w-0">
      <a href={fileHref(subject, doc, p.n)} target="_blank" rel="noopener" aria-label={`Open chart ${p.n} at full size`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the document's own chart, from the person's vault, at its own size */}
        <img src={fileHref(subject, doc, p.n)} alt={caption ?? `Chart ${p.n} from ${doc.title}`} width={p.width} height={p.height} loading="lazy" decoding="async" className="block h-auto w-full" style={{ maxWidth: Math.round(p.width / PRINT_SCALE) }} />
      </a>
      {caption ? <figcaption className="mt-2 text-footnote text-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}

/** A document's charts are drawn at about twice their printed size; shown at their print size, their type matches the page's. */
const PRINT_SCALE = 1.6;

const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

function Block({ b, picture, subject, doc }: { b: ResearchBlock; picture: (n: number) => ResearchPicture | null; subject: ResearchSubject; doc: ResearchDoc }) {
  switch (b.kind) {
    case "text":
      return <p className="max-w-[70ch] whitespace-pre-line text-body text-text-secondary">{b.text}</p>;
    case "points":
      return (
        <ul className="max-w-[70ch] list-disc space-y-1.5 pl-5 text-body text-text-secondary">
          {b.items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      );
    case "tiles":
      return (
        <div className={`term-grid grid grid-cols-1 sm:grid-cols-2 ${b.tiles.length >= 4 ? "lg:grid-cols-4" : b.tiles.length === 3 ? "lg:grid-cols-3" : ""}`}>
          {b.tiles.map((t, i) => (
            <div key={i} className="term-cell">
              <p className="term-label mb-1">{t.label}</p>
              <p className="data text-title-2">{t.value}</p>
              {t.detail ? <p className="mt-1 text-footnote text-text-tertiary">{t.detail}</p> : null}
            </div>
          ))}
        </div>
      );
    case "table":
      return (
        <div>
          {b.title ? <p className="term-label mb-2">{b.title}</p> : null}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-footnote">
              <thead>
                <tr className="text-left text-text-tertiary">
                  {b.columns.map((c, i) => (
                    <th key={i} className="py-1.5 pr-3 font-normal">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((r, i) => (
                  <tr key={i} className="border-t border-hairline align-top">
                    {r.map((c, j) => (
                      <td key={j} className={`py-1.5 pr-3 ${j === 0 ? "text-text" : "data text-text-secondary"}`}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {b.note ? <p className="mt-2 text-footnote text-text-tertiary">{b.note}</p> : null}
        </div>
      );
    case "picture": {
      const p = picture(b.picture);
      return p ? <Picture p={p} subject={subject} doc={doc} caption={b.caption} /> : null;
    }
    case "chart": {
      const c = b.chart;
      const format = `unit:${c.unit}` as const;
      const caption = `${b.title}, from ${doc.title}`;
      // A line on dates is drawn as one; any other axis (a utilisation, a product) as grouped columns, since the line chart reads its axis as days.
      if (c.type === "line" && c.labels.every(isDay)) {
        return <LineChart title={b.title} dates={c.labels} series={c.series.map((s, i) => ({ key: `s${i}`, label: s.name, color: SERIES_HUES[i % SERIES_HUES.length], values: s.values }))} subtitle={b.caption} format={format} tableCaption={caption} />;
      }
      return <ColumnGroups title={b.title} labels={c.labels} series={c.series.map((s, i) => ({ label: s.name, color: SERIES_HUES[i % SERIES_HUES.length], values: s.values }))} subtitle={b.caption} format={format} tableCaption={caption} slanted={c.labels.length > 8} />;
    }
  }
}
