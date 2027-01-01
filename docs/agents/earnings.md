# Earnings: the calendar, the report and the income flow

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **No Quartr in the app** (Hamza, 4 Nov 2026: "remove it just in
  general"). No Setup card, prompt, address or tool names it, which
  `npm run check:mcp` holds. The call is the app's own read
  (`withCalls` in `lib/earnings-call-run.ts`), tried again every
  `TRANSCRIPT_RETRY_HOURS` while it has no analysts' Q&A, until
  `TRANSCRIPT_RETRY_DAYS` after the results (`callDue`); a retry that still
  finds none keeps the reading it had. No transcript service is read
  (Hamza, 9 Nov 2026: API Ninjas removed for the beta): the model reads
  the release's filed documents and, on a Claude key, the transcript's page
  it finds on the web. The person's own Claude may still
  write a thesis through `write_thesis`, and `get_results_to_read` says what
  it could read.

- **Earnings: a calendar, an alert the day before, a report after.** The
  Earnings screen (`/earnings`; `lib/earnings.ts`, pure) follows each listed
  equity held, each watchlist symbol and each company the person adds
  (`earnings` in their preferences). The dates come from the Nasdaq earnings
  calendar, one public page per weekday from three weeks back to ten ahead,
  the date alone in the URL, read by `loadEarnings` in `lib/markets-feed.ts`
  (every company's row kept in the shared data cache, the person's picked
  out on the page; a day that cannot be read is named, never a quiet day).
  Nasdaq publishes some weeks ahead: a day answered with no data past the
  last day it answered for is not yet published (`calendarReach`; the page
  says to which day), never a quiet day; inside that range it is a gap,
  named.
  A report tomorrow is an alert (`earningsNotices`, keyed `earnings:`) the
  day before and through the day, checked and emailed by the twice-daily
  check. After the results, `lib/earnings-run.ts` (the evening read the same
  day and the morning refresh, before the filings are read again) reads what
  the company filed from its SEC submissions (an 8-K with item 2.02 or a
  6-K is the release, a 6-K only once its text reads as the quarter's results:
  `resultsSixK` tests the window's `sixKs`, a buyback or dividend notice kept in
  `earlierTried`, Hamza, 5 Nov 2026; the 10-Q, 10-K, 20-F or 40-F brings the figures, waited
  for up to 50 days), the quarter against a year before from its XBRL facts,
  and, before the 10-Q lands and always for a 6-K filer, the quarter's own
  figures from the release itself (Hamza, 16 Oct 2026): its documents
  fetched from the SEC as HTML (`releaseDocuments` in `lib/edgar.ts`),
  stripped to text (`htmlToText`), read on the person's own provider through
  one tool (`releaseRequestBody`, any provider), then every figure checked
  against the printed text (`checkReleaseRead`, the statements' check); a
  figure the text does not print is dropped and named, never used, and the
  10-Q's facts replace them when it lands. The report says where its figures
  came from (`figuresFrom`), keeps the read (`releaseFigures`: the quarter,
  the quarter before and a year before per line, the company's own KPIs),
  and the detail's quarterly series (`quartersOf`) lays the releases' quarters
  where the facts have none, the facts winning. A 6-K filer's earlier
  quarters come from their own releases (`readEarlierReleases` in
  `lib/earnings-run.ts`; the pure `releaseCoverage`, `missingQuarters`,
  `candidateReleases` and `looksLikeResults`): for each quarter within
  `QUARTERS_BACK` no release covers, the 6-Ks filed in the results window
  after its end are fetched and tested as text, the first that reads as
  results is read on the provider and kept on the report (`earlierReleases`)
  when the model's period is that quarter, at most
  `EARLIER_RELEASES_PER_RUN` reads per run; a 6-K that is not results is
  remembered (`earlierTried`), and `earlierNote` says what still waits. An
  annual filer's study table carries its years alone, since its trailing
  period is the last year itself (`studyTable`), and the deck drops a kept
  column that repeats the year (`withoutRepeatedYear`). Then
  the methodology's class test and rules on the new figures (`checkCompany`),
  the record's triggers and kill signals and the person's valuation; the
  headline (kill signals, the class, whether a decision is owed) is the
  app's, never a model's. On a Claude key their Claude reads the release and
  the call (eight searches at most, every point with its page, the app's
  figures given); another provider leaves a sentence. Every reading that
  searches the web is investigative (Hamza, 23 Oct 2026; `INVESTIGATIVE` in
  the pure `lib/investigate.ts`, set into the commentary, the reaction's
  why, the Thesis Hunter and the recap): when the company did something
  investors did not expect, it asks why, from who left and who was hired,
  the executives' records and what the company did before, never a motive
  the pages do not support, and it reads between the lines (Hamza, 4 Nov
  2026: "What's behind the news? ... for all the agents, researching";
  `READ_BEHIND`, in `INVESTIGATIVE` and on its own in the event reports,
  the reviews' news, studies, podcasts, the lens agents, Add to thesis and
  the property watch, the deck brief carrying `INVESTIGATIVE`): what changed
  from before, who gains, what the timing or wording shows, what is left
  unsaid, whether a move had another cause; the commentary keeps up to `MAX_UNEXPECTED` such
  findings (`unexpected`: what, why and its pages), drawn on the report as
  What investors did not expect, and why, and on both decks. How the stock took the
  results (Hamza, 20 Oct 2026; `reaction` on the report, `reactionMove`,
  `reactionWords`, `ReactionBlock` in `components/earnings/report.tsx`): the
  move from the last close before them to the close of the first session
  that traded on them (the report day before the open, the next session
  after the close, both for a time not given), beside SPY's, read by
  `withReaction` in `lib/earnings-run.ts` once that session has closed
  (16:20 New York) within `REACTION_DAYS`, the filings not read again for it
  (`contentDue`); on a Claude key, why, from that day's pages
  (`reactionRequestBody`, every point with its page; the move is the
  app's). Each stage (release,
  figures) is an alert (`reportNotices`, keyed `earnings-report:`). Each
  report is also a deck on the HCMP deep-dive skeleton (`lib/earnings-deck.ts`,
  pure, pptxgenjs from the kept report alone; Hamza, 15 Oct 2026: the
  HCMP ASML deck is the model, slide for slide): dark cover with the four
  tiles, how the deck follows the template, the case in four points, then
  the template's sections in order (core business, how it makes money,
  five-year record, the growth engine, profitability, profit and cash,
  segments and the engine marking, competition, moats, valuation, the
  earnings record, capital allocation, the owner's valuation, SWOT, the
  key question with the beta test against the methodology's first
  benchmark, investment questions, the classification test, the thesis,
  the engine and triggers, kill signals, where the evidence pushes back,
  conclusion), the position with a year of weekly closes, the verdict and
  the sources; Arial, the HCMP palette, cards, takeaway boxes and green
  tables. The run keeps what the slides need in the report's `detail`
  (`buildDetail` in `lib/earnings.ts`: the position and its cap, the
  filings' five years and eight quarters, the segment and geography lines,
  the engine, every criterion and rule, the latest finished study on
  Research, a year of weekly closes of the holding and the benchmark with
  `betaStats`); a slide whose data is missing says what it needs, and a
  slide that needs prose (competition, moats, SWOT, the questions) reads
  the study on file. A complete report kept before the detail is read once
  more. At the release stage the deck is the full deep dive on the last
  filed figures, the quarter's slide saying what it waits for, and a report
  read again that says the same (`sameReport`, both read as the file keeps
  them) keeps its deck (Hamza, 16 Oct 2026); a release is asked of the SEC
  again at most every `RELEASE_RECHECK_HOURS` (`checkedAt`), and a report
  with no deck is kept before one whose deck is remade. With no detail at all, the short deck (cover, record, kill signals,
  position, verdict, sources). The screen lists every followed company's latest deck, the
  watchlist's too, newest first (`decksBy`; Hamza, 23 Oct 2026), and,
  on All decks, every report's deck by company; pressing one embeds
  its latest deck as Google Slides, like Reviews, with the earlier ones
  under it (`withDecks` in `lib/earnings-run.ts` keeps each new report's
  deck in the vault, `saveEarningsDeck`, a few per run, and the report
  carries its `deck`); a deck Drive answers 5xx to converting twice is
  kept as the .pptx (`file` on the kept deck) and embedded through Drive's
  preview; `/api/earnings/deck` builds one on request. The
  demo's calendar and reports are a fictional sample whose days stay around
  today (`data/samples/earnings.json`). `npm run check:earnings`.

- **A release's quarter moves the trailing figures before the 10-Q**
  (Hamza, 4 Dec 2026: NVDA's P/E read on trailing EPS a quarter old two
  weeks after its release). The filings read lays the quarter the newest
  checked release printed (`releasedQuarter` in `lib/earnings.ts`) on the
  facts (`withReleasedQuarter` in `lib/edgar-facts.ts`): only the quarter
  right after the facts' latest, in their currency; each flow the release
  prints runs to it, each it does not keeps the facts' twelve months and is
  named in the notes; the facts win once the 10-Q or 10-K carries it. The
  fundamentals, the EPS and per-share histories read it; the flows, the
  years and the quarters stay the facts'. The earnings report itself still
  tests the last filing until it lands. `npm run check:earnings`.

- **How revenue became profit, as a flow** (Hamza, 5 Nov 2026: "Have it show
  like this in the earnings reports, the companies pages in the app,
  everywhere where it can replace a table that includes these metrics, and
  also a portfolio look-through version of this in the holdings page").
  `lib/income-flow.ts` (pure) holds one model (`incomeFlowSchema`,
  `buildFlow`: the sources, revenue, gross profit and the cost of revenue,
  operating income and the operating expenses in their filed lines,
  `sellingMarketing` and `generalAdmin` among the facts' flows, tax and the
  rest, net income; a loss ends the flow in words; a level that does not
  add up is not drawn) and one layout (`flowLayout`, no two words meeting;
  narrower than `FLOW_MIN_WIDTH`, down to `FLOW_COMPACT_WIDTH`, a phone's
  card, it is drawn compact, names wrapped and values alone) that the report's page (`flowSvg`), its PDF,
  the app's `IncomeFlowChart` (`components/charts/income-flow.tsx`, the
  `--flow-*` tokens, a folded Table row) all draw. A company's quarter and twelve
  months come from the facts (`flowFromFacts`, kept on the filings entry's
  `flows` by the filings read and `publicCompanyEntry`), else the series it
  keeps (`flowFromSeries`), with the segments of the period
  (`segmentSources`); the report's quarter from the release as printed
  (`flowFromRelease`, the release's opex and tax lines) until the facts
  carry it (`detail.flow`), drawn as the `flow` page of `EARNINGS_DOC`
  after the results, whose tiles then leave revenue, margins and profits to
  it, and on the Earnings card in place of those rows. Holdings' `book_flow`
  slot, after What each made: `lookThroughFlow`, each listed holding's
  value over its `ps_ratio` as its share of its company's twelve months,
  the lines scaled and summed, the holdings as the sources, a holding
  without either named. What lies behind the lines (Hamza, 5 Nov 2026:
  "justify anything that needs justification ... for the expenses showing
  what the company said about why they are spending this much and where is
  it all going"; `lib/flow-notes.ts` pure, `withFlowNotes` in
  `lib/earnings-call-run.ts`, the results reader's `flow` step): `flowAsks`
  picks the report flow's expenses, then a cost of revenue, a segment
  `SOURCE_GAP_PTS` apart from the whole, interest and other items, a tax
  rate outside `TAX_RANGE` and an operating margin that moved, at most
  `MAX_FLOW_NOTES`, never a look-through; one call reads them against the
  release's documents at the SEC, the call's transcript and the call as
  read, with `FLOW_SEARCHES` searches, investigative; `parseFlowNotes` keeps
  a note per line asked, why and where the money goes, a quote only when the
  release prints it word for word (the call never quoted), and drops one
  stating a figure no source prints. Kept on `detail.flowNotes`
  (`flowKey`, written again when the flow or the call moves on,
  `flowNotesDue`), a `DECK_NEEDS` the report waits for, drawn as the
  `flow_notes` page after the flow, under the flow on the Earnings card and
  on the company page's quarter when it is the report's. `npm run
  check:earnings`.

- **One earnings report per results, a document drawn as a page and a PDF,
  kept in the ontology** (Hamza, 4 Nov 2026: "one deck called the earnings
  deck", then the same day an HTML page embedded in the app and a PDF, no
  n/a, held until complete). `EARNINGS_DOC` (26 pages, each with what it
  shows, its template section and what it reads, `DECK_SOURCES`) in
  `lib/ontology.ts` is what `lib/earnings-doc.ts` lays out
  (`earningsDoc`, `EARNINGS_DOC_PAGES`) from the kept report alone, as a
  `ReportDoc` (`lib/report-doc.ts`: `cleanDoc` drops an empty value, a
  missing-words line or an unfinished one; `checkDoc` is the app's first
  pass), drawn by `reportHtml` (`lib/report-html.ts`) for the page the app
  embeds and `ReportDocPdf` (`components/reports/report-doc-pdf.tsx`,
  react-pdf, `DOC_FONTS`) for the PDF, both from the same chart geometry
  (`lib/report-charts.ts`); `/api/earnings/deck` serves `format=html` and
  `format=pdf` (`docViewHref`, `deckHref`). A figure the company does not
  report is left out and the last page says so; a gap of the app's is read.
  The review note (`review` on `detail.brief`, written with the brief,
  `BRIEF_VERSION`) reads the study through this quarter: what is new, what
  it bore out, what it changes, never the study's own words; the study
  itself stays a PDF beside the report. A report is drawn only once it is
  whole (`DECK_NEEDS` and `deckReadiness` in `lib/earnings.ts`: the
  figures, the call, a study finished since the results and its review
  note; on a person with no SEC contact only the figures; a study not
  written within `RESULTS_STUDY_DAYS` is not waited for; after
  `DECK_WAIT_DAYS` it is made with what is on file), then read by a
  reviewer (`lib/doc-review.ts` on the fast model, `docReviewRequestBody`,
  `parseDocReview`: a quote the report does not contain is dropped), whose
  drops are taken out (`reviewedDoc`) and whose holds keep it back until a
  later read mends it or the wait is over (`reviewVerdict`); the verdict is
  kept on the report (`doc`: `at`, `sig` from `docSig`, `ready`, `drop`,
  `held`), read again only when the words change (`withDecks` in
  `lib/earnings-run.ts`). `deckWaiting` says what it waits for on Earnings
  and Theses. From 4 Nov 2026 the release and figures stages are alerts
  but no email; the one email is the report's alert
  (`earnings-report:<key>:deck`) once `doc.ready`, with the PDF attached
  (`ReportFile`) and the move since the release beside SPY's
  (`sinceRelease` in `lib/alerts-run.ts`, from `loadExtended` at the SEC's
  acceptance time). No deck is made or kept in Drive.
  `npm run check:earnings` holds the page counts and the titles. The four
  call pages (Hamza, 29 Oct 2026): beats and misses (`beatsOf` in the pure
  `lib/earnings-call.ts`: the call's `beats` against the consensus or the
  company's guidance, `INLINE_PCT` in line, and the app's own row of the
  filed diluted EPS against Nasdaq's consensus, `consensusEps` on the
  report, when the reading has no EPS row and the figures are in dollars),
  the guidance (each item with what it was before and `change`), the
  guidance against the thesis (`bearsOn` matched to a pillar, watch item or
  the pathway, `matchTarget`) and the call (remarks and the analysts' `qa`).
  The call (`r.call`, `reportCallSchema`) is the one the person's own
  Claude writes on an evidence entry through `write_thesis` (`call`,
  `callFromNotes`, from "notes"), else read once on their model
  (`withCalls` in `lib/earnings-call-run.ts`, `callReadRequestBody`,
  `parseCallResponse` item by item, a page for each item; an empty read
  tried again after `CALL_RETRY_HOURS`), with no Quartr in the app (Hamza,
  4 Nov 2026): the release's own documents from the SEC (`releaseMaterial`,
  the press release and its exhibits, the CFO commentary, prepared remarks
  or letter many companies file, `CALL_DOCUMENT_CHARS` at most) and, on a
  Claude key with an app model, the transcript's page read whole after a
  search (`web_fetch`, `CALL_FETCHES`); `resultsToRead` counts a company
  read only when an entry since its results carries the call (`callRead`).
  The study's pages (competition, voices, moats, capital, SWOT, the
  questions, the outlook) carry the report's own words (`detail.brief`,
  `lib/deck-brief.ts`, written once per study and call by `withBriefs`,
  `briefDue`), never a pointer to the study. No text is cut with an
  ellipsis: a cut line ends at a whole sentence (`sentenceCut`,
  `wholeSentences`).
