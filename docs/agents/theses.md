# Theses, research on a thesis, the Thesis Hunter and the thesis PDF

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **Theses: market theses and stock theses, the latter as holdings and
  watchlist** (Hamza, 18 Oct 2026), **one folder per holding, as HCMP keeps
  them in Drive** (Hamza, 16 Oct 2026). The Theses screen (`/theses`;
  `lib/theses.ts`, pure; the vault's `theses` file: `bySymbol` and
  `markets`) opens with the market theses (`/theses/market/[id]`: what the
  person believes about rates, a cycle or a theme, `marketThesisSchema`, its
  pillars tested on a market indicator's level, `marketReadings` from
  `book.markets.rows`, the id from the title, `marketThesisId`, at most
  `MAX_MARKET_THESES`), then the stock theses: the listed equities held, the
  watchlist (the records not held, `thesesSubjects(holdings, file,
  watchlist)`), each opened as a folder: the thesis in the person's words with its pillars (each with the
  ontology field and level that tests it, scored on today's figures as
  supported, mixed within a tenth of the level, at risk or unread,
  `pillarReadings`), the pathway and the watch items; the record's kill
  signals and triggers with today's reading; the Valuation calculator
  (Hamza, 16 Oct 2026; `lib/valuation.ts`, pure, after Brian Feroldi's
  "Valuation by Stage"): the stage the filings place the company in,
  decided by the ontology's `STAGE_TESTS` on the fundamental fields in
  order, first match wins, the rule and the figures named (`stageOf`:
  decline when revenue shrinks; hyper growth at 30%+ growth with free cash
  flow under a tenth of revenue; startup when loss-making below that
  growth; break even when free cash flow is positive but under a tenth;
  capital return when half or more of it goes back, `capital_returned_pct`,
  a field derived from buybacks and dividends over free cash flow; operating
  leverage when the margin held or widened with most cash kept; nothing is
  guessed when a field is unread, the reading says what it needs), the
  person's own stage when they set one, said to be theirs; the nine metrics
  (`VALUATION_METRICS`, `METRIC_USE`: the chart's matrix of useful, somewhat
  and not useful by stage) in the order of their use at that stage, each
  valued in the browser on the person's bear, base and bull estimate times
  the per-share figure the filings supply (sales, gross profit, trailing
  EPS and free cash flow; the person's own forward EPS and free cash flow;
  the addressable market times share times margin times a multiple over the
  shares), seeded at today's multiples (`valuationDefaults`); and inside it
  the DCF model (`lib/dcf.ts`, pure: by free cash flow less stock-based
  compensation or by earnings, a revenue path and an end margin per case,
  WACC and terminal growth, the balance sheet bridge, mid-year discounting,
  the WACC by terminal-growth grid, the reverse DCF; HCMP's ASML Q3 2026
  model is the reference, `npm run check:theses` holds it within 3%),
  seeded from the latest report's filings (`dcfDefaults`)
  (`components/theses/valuation-calculator.tsx`, `dcf-calculator.tsx`;
  the metrics folded under one row, the DCF under the calculator at full
  width; Hamza, 20 Oct 2026); beside it the chosen metric over five years
  (`lib/valuation-history.ts`, pure: each week's close over the trailing
  per-share figure known that week, a quarter counting from
  `EPS_KNOWN_AFTER_DAYS` after it ends, from the filings' `perShareTtm`,
  `ttmPerShareHistory` in `lib/edgar-facts.ts`, at the day's rate from
  `perShareCurrency`; a forward metric or a DCF shows its trailing twin,
  `historyMetricFor`; `components/theses/valuation-history.tsx`, the median
  as a flat line, now, low, median and high); a holding or watchlist company
  within `NEAR_LOW_PCT` of its five-year low on that metric, with
  `MIN_HISTORY_WEEKS` of history, is an alert (`valuationLowNotices`, keyed
  `valuation-low:`, checked by the twice-daily check, kept as it was when
  its closes cannot be read). The filings read takes the watchlist's records
  too, `MAX_WATCHED` at most;
  Keep writes the estimates and the DCF on the thesis (`valuation`, `dcf`)
  and the chosen method's bear, base and bull as the record's own valuation
  (`ownValuationFrom`, the method and stage in its basis); the latest
  post-earnings report with both decks
  embedded; the study on the stock template, or the form to queue one; and
  the archive. The earnings run reads the thesis (`thesisDetail`) into the
  report's detail (`thesis`, `pathway`, `watch`, `pillars`, `dcf`,
  `valuation` with the stage read on the new figures even with no thesis, `before`
  for the quarter before, `balance`, `prices.yearEnds`), and every trigger
  carries its `reading`. The demo's theses (`data/samples/theses.json`,
  fictional) are read-only.

- **Research on a thesis is kept whole and laid out in the app's own style**
  (Hamza, 2 Dec 2026: "embed it within the app, so it looks like it's part
  of the app rather than an attachment"; "in general for any research").
  Slot `thesis_research` on a stock and a market thesis
  (`components/theses/research-docs.tsx`; `lib/thesis-research.ts` pure,
  `lib/thesis-research-run.ts` server-only; the vault's `thesis_research`
  file by `researchKey`, at most `MAX_RESEARCH` a thesis, the oldest binned).
  A PDF up to `MAX_RESEARCH_BYTES` (`addToThesisAction`, below) is kept as it is
  with its charts as PNGs (`extractImages` from unpdf, `isFigurePicture`
  leaving out icons and soft glows, `pngOf`) through the vault's research
  files (`saveResearchFile`, `readResearchFile`, `removeResearchFile` on
  all three adapters, named by `RESEARCH_FILE_NAME` in `lib/vault-keys.ts`
  alone, Drive's tagged `research_file` and kept out of the listing), and
  its text page by page (`pagedText`) and links; `/api/theses/research`
  serves the original or a picture by number, only a file the document
  keeps. The layout (`researchLayoutSchema`: sections of text, tiles,
  table, points, a picture by number, a chart from printed values) is
  written by the person's own Claude through `get_research_to_lay_out` and
  `write_research` (the Ask your Claude card `lay_out_research`), or on the
  app's key for the operator and the allowlist (`layOutResearchAction`,
  reader step `research_layout`), and `checkLayout` keeps only what holds:
  a block stating a figure the text does not print is left out and named,
  a chart only from printed values (`replaces` its picture), a picture once
  by a number the document has, a source's address only when the document
  links it. The demo keeps none. `npm run check:theses`.

- **Add to the thesis is one upload, and everything added is research**
  (Hamza, 3 Dec 2026: "Anything I add to the thesis ... is a research
  document"). `addToThesisAction` takes a PDF, text, Markdown, CSV or JSON
  file from the one `FileAction` on `AddToThesis` (`drop`: it can be dragged
  onto the box too); a PDF is kept under Research (`keepResearchInto`), then
  laid out (`layOutResearchInto`) and read against the thesis
  (`proposeFromDocument`) side by side, each half's failure a sentence after
  what landed; another file is read and not kept. On `askClaude` the PDF is
  kept and the cards ask the person's Claude. The Research section has no
  upload of its own. Every `FileAction` is its file input's own label, so the
  browser opens the picker from the press with no script, and a picker shut
  within `PICKER_CLOSED_MS` (a tab an automation drives) is said in words.
  `npm run check:theses`.

- **The person's Claude can add research it wrote** (Hamza, 4 Dec 2026:
  "If it cannot take research, make it so that it can"). The connector's
  `add_research` keeps a report written in Markdown on a stock or market
  thesis under Research (`keepWrittenResearchInto` in
  `lib/thesis-research-run.ts`: `format: "markdown"` on the document, the
  text kept as `research_<id>.md` through `saveResearchFile`, its links
  from `linksIn`, at most `MAX_RESEARCH_TEXT`), a stock only when held,
  recorded or with a thesis; a layout sent with it goes through the same
  `checkLayout` as `write_research`, else the answer says to call
  `write_research`. The original opens as text from
  `/api/theses/research`. `npm run check:mcp`, `check:theses`.

- **Evidence is corrected, proposals amended, watch items watched**
  (Hamza, 4 Dec 2026: "Make it so evidence notes can be edited", "delete or
  edit or amend that thesis proposal", "add it to the research agent for it
  to always be monitoring those triggers"). An evidence entry is edited or
  removed on the thesis's page (`withEvidenceEdited`, `withoutEvidence` in
  `lib/theses.ts`; `editEvidenceAction`, `removeEvidenceAction`; `EditEntry`
  in `components/theses/evidence-list.tsx`), keeping its day, kind and
  author; the thesis is not changed. A newer `write_thesis` proposal for the
  same thesis carries over what the older one proposed and it does not
  restate (`mergedWrite`, `replaces` in `lib/thesis-writes.ts`); every part
  is amended before it is kept (`WriteAmendments`, `amendmentsFrom`: the
  words, pathway, title, watch items, evidence and levels as typed; pillars,
  triggers and figures kept item by item, `keptAt`), and Delete the
  proposal drops it. The Research Agent reads each stock thesis's watch
  items against the news (`watchItemOf`), and the headlines of a company a
  watch item names as `$TICKER` (`watchTickers`, `WATCH_TICKERS_MAX`); a
  finding that bears on one is an alert keyed `thesis-watch:`
  (`thesisWatchNotices`, `THESIS_WATCH_PREFIX`, `WATCH_NOTICE_DAYS`), laid
  after each research run and at the alerts check, and emailed.
  `npm run check:theses`, `check:mcp`, `check:agents`.

- **Add to thesis runs in the app, on the person's own key, and nothing moves
  until they approve** (Hamza, 19 Oct 2026). On a stock or market thesis's
  page, one button (`AddToThesis`, `components/theses/add-to-thesis.tsx`, on
  `FileAction`) takes a PDF or a text, Markdown, CSV or JSON file;
  `proposeFromDocument` in `lib/thesis-review-run.ts` (server-only) reads it
  on the person's provider (the PDF's text layer, else the PDF itself on a
  Claude key alone; a text file as is; 4 MB at most) against the thesis as
  kept and the methodology it lives under (Hamza, 19 Oct 2026: "it should";
  `methodologyView` in `lib/thesis-review.ts`, built in the action by
  `methodologyFor`: the name and summary, every class's test in words,
  every rule with its section, its kind and how the app tests it, and for a
  stock where it stands today, `standingOf` from `checkCompany` on a
  one-holding book and `weightsFor`: the class its tests give it with each
  class's count, the weight against its cap, the rules on its figures, the
  figures; a stock not held and not read has no standing, said so; the
  proposal keeps the methodology's name as `against`), through one tool
  (`reviewRequestBody` in the pure `lib/thesis-review.ts`,
  `propose_changes`): a summary of what the document says that bears on the
  thesis and on the methodology's classes and rules as they apply, naming
  the section a figure bears on, and up to `MAX_CHANGES` changes, each
  naming a paragraph (copied exactly), the pathway, a watch item or a
  pillar, the words before and after, and why, with the class or rule it
  answers; the verdict (a class, a breach, a pass) stays the app's. `checkProposal` places each on the thesis
  (a paragraph, item or pillar the thesis does not have is dropped and named;
  a new pillar's test on a figure the subject cannot read loses its test; an
  unchanged or over-the-limit change is dropped) and lists every figure in
  the proposal the document's text does not print (`uncheckedFiguresIn`,
  the statements' check); the proposal is kept pending in the vault's
  `thesis_proposals` file (one per thesis, `proposalKey`), never the
  document. The page shows it (`ProposalReview`, client): each change
  highlighted by `wordDiff` (removed words struck, added words marked) with
  Approve, Deny or Amend (Amend opens the words); Apply
  (`applyProposalAction`, `decisionsFrom`, the pure `applyProposal`) writes
  the kept changes and an evidence entry (`via: "claude"`, the source, its
  date, the summary, what changed or that nothing did) and clears the
  proposal; Dismiss drops it. The demo reads nothing and proposes nothing.
  `npm run check:theses` holds it.

- **The Thesis Hunter looks for what bears on each thesis, weekly** (Hamza,
  20 Oct 2026). `lib/thesis-hunter.ts` (pure) and `lib/thesis-hunter-run.ts`
  (server-only; the vault's `thesis_hunter` file, one hunt per thesis key,
  `huntKey`) hunt each stock and market thesis with words once a week
  (`subjectsDue`, `HUNT_EVERY_DAYS`, the longest unhunted first; Hamza,
  20 Oct 2026, for the cost on the person's key): `HUNTS_PER_RUN` at 04:00 UTC
  (`/api/cron/hunter`, enrolments in batches) and one on opening the app
  (`catchUpOnOpen`), on the person's own provider. One call
  (`hunterRequestBody`, `record_finds`) gets the thesis, its pillars, watch
  items and kill signals, what was already found, and the person's own
  newsletter points and podcast write-ups of the past `HUNTER_DAYS` that
  speak to it (`materialFor`, each with a ref, a newsletter point's pictures
  by ref), and on a Claude key the web (at most `HUNTER_SEARCHES` searches);
  another provider hunts the newsletters and podcasts alone and says so.
  `parseHunterResponse` keeps up to `FINDS_PER_HUNT` finds, each backing,
  challenging or updating the thesis with its pillar: a web find needs a
  public https page, a newsletter or podcast find a listed ref (its source,
  date and page are the app's), a repeat is dropped, and a chart (figures
  the source prints) or picture that does not fit costs the figure, never
  the find. The thesis page draws them as Added by Thesis Hunter (slot
  `thesis_hunter`, `HunterFinds` in `components/theses/hunter-finds.tsx`,
  Hunt now and Dismiss). A find is no alert (Hamza, 5 Nov 2026: "that
  should only show in the weekly report"): not on Notifications, in the push
  or in an email, and a `hunter:` alert kept before is dropped at every read
  and check (`retiredAlert` in `lib/alerts.ts`); the weekly and monthly
  review carry the period's finds summarised (Hamza, 5 Nov 2026: "not 3
  pages"; `withHunterFinds` in `lib/report.ts`, slot `review_hunter` after
  Holdings and theses, a table in the report's methodology chapter): a line
  a thesis with its counts backing, challenging and updating, the one to
  read first (a challenge first) with its source and the next one's title,
  at most `MAX_HUNTER_LINES` theses and the rest counted.
  Nothing is written on the thesis itself. The demo reads
  `data/samples/thesis_hunter.json`, fictional, and hunts nothing.
  `npm run check:theses`.

- **A thesis exports as a PDF to keep or share** (Hamza, 20 Oct 2026). Export
  as PDF on a stock or market thesis (`/theses/[symbol]/pdf`,
  `/theses/market/[id]/pdf`) draws everything on the page in one document
  marked PortfolioOS on every page (`lib/thesis-pdf.ts` pure, the charts'
  geometry; `components/theses/thesis-pdf.tsx`, react-pdf;
  `lib/thesis-pdf-run.ts`): the thesis, pillars read today, watch items,
  kill signals and triggers, the valuation per share, the latest results,
  the charts and pictures, Added to the thesis and Added by Thesis Hunter,
  and where to try the app. It is made to be sent, so it holds no amount
  of money (`factsHoldMoney`): a weight in percent, a price and a valuation
  per share. Its pictures are read once from their public addresses
  (`publicPicture` in `lib/custom-data-run.ts`, PNG or JPEG, the same
  checks as Add data); one that cannot be read is named with its page.
  Since 4 Dec 2026 (Hamza: "everything in the whole page should show ...
  except obviously the DCF thing ... all research should show ... The
  earnings report as an embedded PDF, everything") it follows the page's
  slots (`stockThesisPdf`, `marketThesisPdf`): what is still owed, every
  research document laid out as the page draws it (`researchPdf`; a written
  report not laid out yet from its Markdown, `markdownSections`, each web
  address a numbered reference under Sources), what the price assumes
  (`pricedInSection`), the peers (`peersSection`, `thesisPeers` in
  `lib/peers.ts`, shared with the page), the latest results
  (`resultsSection`), the study and the archive, a market thesis's
  indicators and basket; the calculator, the DCF and every control are left
  out. The ready earnings report (`renderReportDocPdf`) and every research
  PDF as filed (`readResearchFile`) are bound in whole after the thesis with
  pdf-lib (`renderThesisPdf`, `MAX_BOUND_BYTES`, the thesis listing each
  with its first page), and the response is streamed past Vercel's 4.5 MB
  limit (`pdfResponse`). The footer is a fixed View whose text is new on
  each page: a fixed Text's line height is resolved again on every page and
  grew until react-pdf threw. A word longer than a line is split where a
  line may break (`pdfWordParts`, the hyphenation callback for every PDF).
  `npm run check:pdf`.
