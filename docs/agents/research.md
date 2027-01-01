# Companies, the Screener, Top funds and the filings

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **Every company has a page, opened from its ticker** (Hamza, 20 Oct 2026,
  after Qualtrim's Insights): `/company/[symbol]` (`companyHref` and the
  pure helpers in `lib/company.ts`, `historiesFor` in `lib/company-run.ts`)
  for a holding, a watchlist record, a company with a report or one traded:
  the price and the next results; the brief, the company now in parts
  (Hamza, 20 Oct 2026: the report after the results is one part, never the
  whole): the week's headlines and filings, the last and next results and
  the thesis on file, and for `BRIEF_DAYS` after the results the report
  after them with how the stock took it (`briefReport`) beside them; key figures from the filings'
  fields in four groups (`statGroups`: a field not read is left out, never a
  zero); the price over a year and the valuation metric over five years; the
  report's quarters and years, else the filings' own (`years` and
  `quarters` on the filings entry, `studyTable` and `quartersOf` at each
  read; Hamza, 23 Oct 2026: never waiting for the next results), and the
  filings' per-share figures as columns (`companyCharts`,
  `components/company/company-charts.tsx`); revenue by segment over time
  as stacked columns (Hamza, 4 Nov 2026, after Qualtrim: `SegmentRevenue`
  on `StackedColumns` in `components/charts/stacked-columns.tsx`, by
  segment or product, quarterly or annually, a hover with each part's
  amount, share of the column and growth on a year; `segmentChart` in
  `lib/company.ts`, the first `SEGMENT_HUES` lines and the rest as Other),
  read from the three latest 10-Qs and the latest annual report
  (`segmentHistory` in `lib/edgar.ts`, `segmentSeriesOf`,
  `mergeSegmentSeries` and `segmentHistoryFilings` in
  `lib/edgar-segments.ts`; a fourth quarter is the year less its first
  three, `derived`, said so) into the filings entry's `segmentHistory` by
  the filings read, read again only when the filings change or the history
  was kept under an earlier `SEGMENT_HISTORY_VERSION`; places never mixed
  with what the company sells (Hamza, 5 Nov 2026: `SEGMENT_FAMILIES`
  segment, product and geography; `lineKinds`: an axis whose members are
  all places is geography, one mixing places with businesses is no split,
  `mixed` and `mixedNote`; a geography period reconciled by
  `reconcileGeography`; a history kept before, `separateHistory`; the
  report's one business split, `businessLines`; each `SegmentLine` carries
  its `kind`); what it sells and where each its own chart over time, never
  a donut (Hamza, 7 Nov 2026: `segmentFamilies`, `SegmentRevenue` with
  `only`, the segments and products on one switch, the geography beside);
  insiders over the past year, year to date, six or three months
  (`INSIDER_PERIODS`, `InsiderPeriods`), no read date; any company the
  filings file does not keep, traded before or not, read on opening; the thesis and the record, linked; the week's news.
  Nothing is forecast by the app. The one analyst estimate read is Nasdaq's
  consensus EPS (Hamza's ruling of 23 Oct 2026, "both", overriding the rule
  that none is read): labelled as the analysts', read now only, never a
  verdict, a test or a line on a chart (below, Forward multiples), save
  the one card that draws them by year (Hamza, 21 Nov 2026, after
  Qualtrim's estimates: `estimateBars` in `lib/forward.ts`, the filed years'
  diluted EPS solid, `FILED_YEARS_SHOWN`, then Nasdaq's years hatched with
  their `low` and `high` as a whisker, each bar's growth on the one before,
  `EstimatesCard` in `components/company/estimates.tsx`, said to be theirs).
  The financials are one ruled grid of small charts, each with its latest
  figure and its change on a year before (`chartHeadline` in
  `lib/company.ts`), right after the key figures, themselves one grid of
  four groups. Its ecosystem (Hamza, 21 Nov 2026: "intrgrate these", with
  Qualtrim's ecosystem page; `lib/ecosystem.ts` pure, `lib/ecosystem-run.ts`
  server-only, `components/company/ecosystem.tsx`, the agent `ecosystem`,
  `shared`): the suppliers, customers, partners and competitors the latest
  10-K, 20-F or 40-F names (`latestAnnualOf`, `annualReport` in
  `lib/edgar.ts`), from its business section through the risk factors and
  the paragraphs elsewhere that give a customer's share of revenue
  (`businessSections`, `ECO_MAX_CHARS`), one Haiku call with no web search
  (`ecoRequestBody`, `record_ecosystem`); `parseEcoResponse` keeps a
  relation only when its quote is printed word for word in that text and
  names it, a ticker only on the SEC's list (`knownTickers`), a share only
  when its quote prints it. Kept in the registry's `company_figures` under
  kind `eco`, read again only for a newer report (`ecoCandidate`,
  `ecoNeedsRead`: from `ECO_RECHECK_DAYS` after the last, the SEC asked
  weekly), a failed read keeping the last good one; `ECO_PER_RUN` of the
  index the largest first at the 05:00 UTC run on the operator's meter
  (`readEcosystems`), and on opening the app the first held or watched
  company with none on the person's (`ecosystemOnOpen`). The demo reads
  none. The brief opens with the core business (Hamza, 4 Dec 2026: what the
  company does, in the order of his stock template's first section, before
  any figure; `lib/company-core.ts` pure, `lib/company-core-run.ts`
  server-only, `components/company/core-business.tsx`, the agent
  `core_business`, `shared`): the template's questions (`CORE_QUESTIONS`:
  the business summary, who its customer is, the market it serves and its
  segments, what makes it different) answered from the latest annual report's
  business section alone (`coreSection`: Item 1 of a 10-K to its risk
  factors, Item 4 of a 20-F, a heading found across a table cell's bar or a
  stray space, the running heads a report repeats on every page dropped,
  `CORE_MAX_CHARS`), one Haiku call with no web search (`coreRequestBody`,
  `record_core_business`); `parseCoreResponse` keeps an answer only when its
  quote is printed in that text (`squeezed`) and every figure its words state
  is printed in the quote, and a reading with no summary is none; the
  investment thesis is the person's own from Theses, never the model's. Kept
  in `company_figures` under kind `core`, read again only for a newer report
  (`coreCandidate`, `coreNeedsRead`), a failed read keeping the last good
  one; `CORE_PER_RUN` of the index at the 05:00 UTC run on the operator's
  meter (`readCores`), on opening the app the first held or watched company
  with none (`coreOnOpen`), and on opening any company's page that has none,
  after the page is sent, on the person's meter (`coreDueOnPage`,
  `coreOnPage`, once in ten minutes across instances), the page saying it is
  being read and drawing itself again until it lands. The demo reads none. The page carries Against its peers and its sector after the valuation chart
  (`PeerValuation`). The ticker links to it
  on Holdings (the donut list through `Slice.href`, the positions, the class
  groups), the heat maps, the watchlist, Earnings, Theses and Trades; the
  record (`/holdings/[symbol]`) stays where the rules, triggers and decisions
  on a holding are, linked from the page. Any public company has one too
  (Hamza, 21 Oct 2026): Companies (`/companies`, under Research, shown
  always) searches the SEC's list by ticker or name (`searchCompanies` in
  `lib/edgar-facts.ts`, matched in the app, `SEARCH_MAX` at most) above the
  holdings, the watchlist and the companies traded before; a company
  neither held, watched, reported nor traded is read when its page opens
  (`publicCompanyEntry` in `lib/company-run.ts`: facts, profile, Form 4s and
  short interest, no segment note or geography, shared for the day in the
  data cache under the ticker alone, kept in no vault), and Add to
  watchlist on the page puts it on the morning read. The demo opens only
  the companies it carries. A foreign private issuer (`foreignFiler`: a
  20-F, 40-F or 6-K, or figures in another currency) files no Form 4, and
  the insiders card says so.

- **The screener runs the person's classes on the S&P 500 and the
  Nasdaq-100; the top funds are ranked by them** (Hamza, 21 Oct 2026,
  after Unusual Whales). The Screener (`/screener`; `lib/screener.ts` pure,
  `lib/screener-run.ts` server-only; shown `classes`, slots `screen_classes`
  and `screen_near`) reads the session's list (`universeOf` on
  `loadMarketDay`'s moves and others) into the vault's `screener` file a
  share at a time (`companiesToRead`: never read first, the largest first,
  then past `SCREEN_REFRESH_DAYS`, a failed read past `SCREEN_RETRY_DAYS`;
  `SCREEN_PER_RUN` at the 05:00 UTC cron, `/api/cron/screener`, and
  `SCREEN_ON_OPEN` in `catchUpOnOpen`), each company's fundamentals derived
  by `fundamentalsOf` at the close exactly as a holding's (`keptValues`: the
  ontology's fields alone, never a zero), shared for the week in the data
  cache (the symbol and the week alone in the key), short interest from
  FINRA's one file, and the engine from each company's own segment note
  (`segmentLines` and `engineOf`, as for a holding; until a company's note
  is read, `withEngineStandIn` lays company revenue growth in its place, as
  `engineOf` does for a filing with no segment line, and the screen counts
  them; Hamza, 23 Oct 2026). A company the person's filings read keeps that read.
  `screenOf` puts each in the first class whose `classTest` holds, the
  largest first, lists those one criterion short with what failed, and names
  the fields the screener reads for none (the engine, the insiders). The
  screen opens as a table, after TradingView's (Hamza, 23 Oct 2026;
  `lib/screener-table.ts` pure, slots `screen_table` and `screen_map`):
  every company of the session's lists a row (`tableRows`: price, move and
  market value from `loadMarketDay`, P/E, EPS and revenue growth, dividend
  yield and ROIC from the file, the class `screenOf` placed it in), filter
  pills of fixed choices in the address (`SCREEN_FILTERS`, `sectorFilter`,
  `classFilter`, `chosenFilters`; `FilterPills` in
  `components/screener/filter-pills.tsx`), every column sorting
  (`sortRows`, a figure not read last either way), `TABLE_SHOWN` rows before
  Show all, and a heat map of what the filters leave (`mapDay` into
  `HeatMap`); a filter on a figure leaves out a company not read, never
  passing it. No price band (Hamza, 24 Oct 2026: irrelevant to an
  investment screen); the methodology adds its own (`screenFilters`,
  `methodologyLevels`): each filings figure its classes compare with a
  number is a pill at that level both ways, and a level on a figure a fixed
  pill reads joins that pill's choices. Your classes is the third view (`ClassBoard` in
  `components/screener/class-board.tsx`; Hamza, 23 Oct 2026): one bar of the
  whole list by class in the classes' hues (`classColor`), each class a card
  in its hue with its test in words and its companies as tiles, the largest
  first, their criteria held as pips, then those one criterion short. The
  filter pills sit above the table (`relative z-30`), since each section of
  a page is its own layer while it rises in. Top
  funds (`/top-funds`; `lib/funds.ts` pure, `lib/funds-run.ts` server-only;
  slots `fund_ranking`, `fund_moves`) reads the latest two 13F-HRs of
  `FUNDS` (long-term managers, each CIK checked against its SEC record)
  through `thirteenFs` and `thirteenFTable` in `lib/edgar.ts` weekly
  (`fundsDue`): the information table by CUSIP, options left out
  (`parseInfoTable`), the `MAX_POSITIONS` largest kept, each matched to its
  company by `issuerCompany` in the SEC's list (the 13F's abbreviations
  written out, a cut name the start of exactly one company's; a table in
  thousands put in dollars, `inDollars`; a latest 13F `STALE_FILING_DAYS`
  old ranked last; `FUNDS_READ` reads a fund kept under an older reading (a company list the SEC does not answer throws, so a fund keeps its last good copy rather than none matched; a fund under `MIN_JUDGED_PCT` judged says Not ranked and why)
  again), the quarter's moves
  (`movesOf`). `closenessOf` runs the person's classes on the positions
  (the screener's `placed`) and `rankFunds` orders the funds by the share of
  what could be judged that the classes take, beside the overlap with the
  book. A 13F is US longs at the quarter's end, filed weeks later; the
  screen says so. Beside it, what each fund says it does (Hamza, 9 Nov
  2026: "fetch each fund's methodology and theses and use that to rank
  similarity to the user"; slot `fund_creeds`; `lib/fund-creeds.ts` pure,
  `lib/fund-creeds-run.ts` server-only; the agent `fund_creeds`, `shared`,
  so no one's switch or ceiling applies): once a quarter for everyone
  (`creedsDue`: `CREED_REFRESH_DAYS`, a failed read `CREED_RETRY_DAYS`, the
  last good one kept with `failedAt`), `CREEDS_PER_RUN` at the 05:00 UTC
  run after the shared companies, one Sonnet call with `CREED_SEARCHES`
  searches on the manager's own letters, site, filings and published words
  (`creedRequestBody`, `record_creed`, the fund's name alone in it),
  metered to the first of `OPERATOR_EMAILS`, kept in the registry's
  `company_figures` under kind `fund` (`keptCreeds`). `parseCreedResponse`
  lays it on fixed words item by item: `STYLES`, the figures it looks for
  and which way (`CREED_FIELDS`, the ontology's fields in groups) and its
  theses, each on a ticker or one of `THEMES` with its https page. The
  person's side has no model (`lensOf`: the tests their classes set, a
  figure tested both ways left out, the styles those imply, their stock
  theses, the market theses' baskets and the themes of their words,
  `themesOf`); `creedMatch` is the share of that approach the fund says it
  shares (a figure twice, a style once), less what it wants the other way,
  never below zero and none with nothing to lay it on, beside the companies
  and themes both hold a thesis on; `rankByCreed` orders them and
  `CreedView` draws each fund's words under it, in the app's words with
  every page. The demo's are fictional (`data/samples/fund_creeds.json`).
  Each creed is on the marketplace too (Hamza, 9 Nov 2026: "add the top
  fund's methodologies and theses to the methodology and theses
  marketplace"; `/methodology/market`, now named Marketplace, slots
  `market_funds` and `market_fund_theses`): `creedMethodology` makes a
  fund's approach a draft on the person's own figures and dashboard (the
  starter's when theirs names a class the draft lacks), each figure it
  looks for a guideline citing `STATED_SECTION`, test null, and one class
  on the levels it states alone (a test's `field` and `level`, kept by the
  parser only when `printedIn` finds the number in its words; never a level
  made up), credited through `lineage` with source "market"
  (`adoptFundAction`); a creed read before `CREED_VERSION` is read again.
  `takeFundThesis` takes a stated thesis in (`takeFundThesisAction`, found
  again by `creedThesis` from the kept creeds, never the form): on a company
  its folder, started with the fund's words and page when it has none, else
  an entry, and a company neither held nor watched joins the watchlist; on a
  theme a market thesis under its title, or an entry on the one by that
  title; each entry `via: "you"` naming the fund and its page
  (`fundThesisEntry`, `fundThesisTaken`).
  The demo's screener is the sample's fictional companies
  beside the showcase's holdings (`data/samples/screener.json`), its funds
  fictional (`data/samples/funds.json`), its studies beside the snapshot's
  in `data/samples/showcase.studies.json`. `npm run check:research`.

- **Each company is read once for everyone** (Hamza, 23 Oct 2026: "Shared
  figures only"). The registry's `company_figures` (`sharedFigures`,
  `keepSharedFigures` in `lib/registry.ts`; a company, a kind, its entry and
  when it was read, never an address or who asked; a failed read never
  replaces a good one) keeps the screener's rows (`screen`) and a company
  page's read (`page`). The 05:00 UTC run first reads `SHARED_PER_RUN`
  companies for everyone with the deployment's own SEC contact
  (`fillSharedCompanies` in `lib/screener-run.ts`, `operatorContact` in
  `lib/edgar.ts`: SEC_CONTACT, else the inbox address); a person's run lays
  the shared reads on their file first (`withShared` in `lib/screener.ts`),
  reads only what is still due and shares what it reads. A company page read
  on opening (`publicCompanyEntry`) is kept `PAGE_KEEP_DAYS` with its price.
  A read made at another price is laid at the latest close (`atPrice` in
  `lib/forward.ts`: the multiples with the price, the yield against it).
  Priced-in growth (`implied_growth_pct`, derived in `fundamentalsOf`) is
  the reverse DCF of `lib/dcf.ts` on the filings' trailing free cash flow at
  `dcfDefaults`' WACC and terminal growth, the base path scaled from
  mirrored to six times; a Screener column and filter and a company page
  figure, the app's arithmetic and never a forecast. Any prose stays on the
  person's own key. `npm run check:research`.

- **Forward multiples, peers and the watchlist's reference** (Hamza, 23 Oct
  2026: "use P/E and other relevant valuation metrics at NTM and compare
  valuations to other similar companies and the specific sector"; "both" on
  where the next twelve months come from). `lib/forward.ts` (pure): the
  filings' forward figure is the trailing per-share figure carried a year on
  at revenue growth, never its own (Hamza, 23 Oct 2026: AMZN's one-off gains
  doubled its EPS), held between `FORWARD_GROWTH_MIN` and
  `FORWARD_GROWTH_MAX`; a P/E or P/FCF week above `NOT_MEANINGFUL_ABOVE` is
  a gap on the five-year chart, counted and left out of the range (`grownForward`; `forwardRows` for the five-year
  history), the app's arithmetic and never a forecast; the fields
  `forward_pe`, `ps_ratio`, `forward_ps`, `pfcf_ratio` and `forward_pfcf`
  derived in `fundamentalsOf`, `consensus_forward_pe` from Nasdaq's
  analyst page (`parseNasdaqForecast`, `ntmConsensus`: the fiscal year in
  progress for its months left, the next for the rest; `consensusPe` for a
  price in dollars alone), read by `loadConsensus` in `lib/markets-feed.ts`
  with the filings for the companies held, watched or opened and kept on
  the filings entry (`consensus`). The valuation chart carries Fwd P/E, Fwd
  P/S and Fwd P/FCF (`HISTORY_METRICS`), the consensus as a sentence beside
  Fwd P/E, and the five-year-low alert watches the forward P/E beside the
  method chosen (`beside`, keyed `valuation-low:SYM:forward_pe`).
  `lib/peers.ts` (pure): the peers are the screener file's companies in the
  same GICS sub-industry (kept from the S&P 500's list, `subIndustry`), else
  the same SEC industry code at four, three, then two digits until
  `MIN_PEERS` (`sic`, from the profile), each multiple against the peers'
  median and the sector as a whole (its market value over the figure under
  it), slot `thesis_peers` on a thesis and the company page alike. The
  screener table carries a Fwd P/E column and pill (`forwardPeOf`, the P/E
  over its EPS growth for a read kept before the field). The watchlist
  starts the thesis (Hamza, 23 Oct 2026: "instead of note, it says
  thesis"): adding a symbol takes its thesis, kept on the Theses screen
  (`watchSymbolAction`; the demo keeps it as the note), and each card's
  `WatchEditor` (`components/watchlist/watch-editor.tsx`, client) draws a
  year of closes with the low, base, high and alerts as typed (`levels` on
  `LineChart`) beside a reference (`watchReference` in the pure
  `lib/watch-reference.ts`: the thesis's method, else the stage's useful
  metric, `referenceMetric`; its own five-year range, its peers' median, the
  sector whole and on Fwd P/E the analysts' EPS at its own median, each a
  price on today's per-share figure; Use these fills the five-year lower
  quartile, median and upper quartile, else the peers' median as the base,
  and the alerts at the low and the high) and the class the methodology
  places it in. `npm run check:theses`, `check:research`.

- **What Rallies.AI taught, built on the person's own rules** (Hamza, 23 Oct
  2026: "add them all, and agreed with what stays out"; no AI-run fund, no
  trading, no Plaid, no analyst target, no Reddit). Each thesis carries
  `since`, the day it first had words (`sinceFor`; `measuredFrom` falls back
  to its first evidence, marked approximate), and a market thesis a `basket`
  of up to `MAX_BASKET` tickers (`basketFrom`, `write_thesis` too); the
  Theses screen opens with the scorecard (slot `thesis_scorecard`,
  `thesisScorecard` in the pure `lib/thesis-scorecard.ts`: each stock thesis
  and each basket in equal parts against SPY from the close on or before
  that day, `returnSince`). Watchers (slot `watchers` on Notifications,
  `lib/watchers.ts`, pure) and screens asked in words (slot `screen_words`
  on the Screener, `lib/screen-words.ts`, pure) are words compiled once on
  the person's own provider (`lib/words-run.ts`, through `callModel`) into a
  test on the ontology's fields: one figure at one level for a company, any
  listed holding or a market indicator (`parseWatcherResponse`), or filters
  every one of which must hold (`screenClass`, run by `screenWith` on the
  screener's companies); the app says back how it reads them, runs them
  itself, and a watcher that holds is an alert (`watcherNotices`, keyed
  `watcher:`) the twice-daily check emails. The model never sees a figure
  of the book or a company. The company page carries How it took its
  results (`reactionHistory` in `lib/reaction-history.ts`: the kept reports,
  then the SEC's release days, `releaseDays`, an 8-K with item 2.02 timed by
  the acceptance clock, which is New York's, `releaseTime`; each move from
  `reactionMove` beside SPY's and the move priced) and Bull and bear
  (`bullBear` in `lib/bull-bear.ts`: the person's own cases against the
  price, the pillars as read today, the kill signals, the Thesis Hunter's
  finds; never a model's words). Community lists the community index (slot
  `community_index`, `communityIndex`: only companies `INDEX_MIN_HOLDERS`
  or more people sharing their weights hold, weights in percent, the rest
  only counted). The public research server (`/api/mcp/research`,
  `RESEARCH_TOOLS` in the pure `lib/mcp-research.ts`, read by
  `lib/mcp-research-run.ts`) takes no sign-in and offers a company's SEC
  figures, Form 4 trades, FINRA short interest and results dates, with the
  deployment's own SEC contact (`SEC_CONTACT`, else `INBOX_ADDRESS`), each
  read shared for the day in the data cache; it opens no vault, calls no
  model and reads no price, which the guard holds. `npm run check:theses`,
  `check:screens`, `check:earnings`, `check:community`, `check:mcp`.

- **The value map places each company by its forward P/E against its EPS
  growth** (Hamza, 24 Oct 2026, after Dividendology's Stock Value Map). Slot
  `value_map` on Holdings, after the portfolio's P/E (`lib/value-map.ts`,
  pure; `components/holdings/value-map.tsx`): every listed holding, filled,
  and every watchlist record, hollow, at the analysts' forward P/E
  (`consensus_forward_pe`), else the filings' (`forward_pe`, or `pe_ratio`
  carried a year at revenue growth by `grownForward`), against the EPS
  growth a year on a switch (`?vm=`): the analysts' projection from Nasdaq's
  yearly consensus, the fiscal year in progress to the furthest listed
  (`projectedGrowth`), or what the filings delivered over five years, else
  at least three (`deliveredGrowth`). The line is a PEG of 1, a reference
  and never a verdict; the axes reach 60% and 50x at least (`mapAxes`), a
  point past them grows them; labels are placed clear of each other
  (`placeLabels`); a folded Table row, and each company it cannot place named
  with what it lacks. `npm run check:theses`.

- **The engine comes from the filing itself.** SEC company facts carry no
  segment lines, so `lib/edgar-segments.ts` (pure) reads the segment note
  and the revenue disaggregation of the latest 10-Q, 10-K, 20-F or 40-F from
  its XBRL instance, which `lib/edgar.ts` fetches (submissions, the filing
  index, the instance; the CIK and the accession alone in the URL). Setup
  and Research lay `engine_growth_pct` and `engine_share_pct` on the
  fundamentals with a note naming the line; a filing that cannot be read
  costs the lines, never the figures, and says so. What the facts cannot
  carry (price against volume, C3(b)) is the reader's to check, in the note.
  The same reader takes revenue by geography from the latest 10-K, 20-F or
  40-F (else 10-Q): revenue facts with one member on a geographic axis
  (`geographyRead`), in the company's own grain, reconciled to its total
  (`reconcileGeography`: a total or an overlapping line is dropped, never
  counted twice; lines that do not add up leave the company partial). The
  filings file keeps it with the form, period and accession
  (`revenueGeography`), `applyFilings` lays it on the holding, and Holdings
  shows "Revenue by country" (`revenueByGeography` in `lib/exposure.ts`)
  instead of the issuer's address country; what no filing places is a
  named remainder, never "Unknown".

- **Listings abroad and funds named by ISIN** (Hamza, 4 Dec 2026, from
  the family office copy). A symbol with a known Yahoo exchange suffix
  (`YAHOO_EXCHANGE_SUFFIXES`, `isYahooListing` and `exchangeSuffix` in
  `lib/markets.ts`) goes to the price feed as it is (OPTIMA.AT, not
  OPTIMA-AT). A live quote carries its exchange's zone and the open of its
  session (`zone`, `opens` from Yahoo's `exchangeTimezoneName` and
  `currentTradingPeriod`), and `quoteIsCurrent` in `lib/live.ts` judges it by
  its own session: once that day's session has opened, only that day's trade;
  before it, the last session's within `ABROAD_STALE_DAYS`; a quote with no
  zone, or New York's, by New York's last session as before. The positions'
  day from the closes is the listing's own last session (`closeChanges` in
  `lib/positions.ts`), the year and six months at the book's date. A fund
  named only by its ISIN takes its day from its published price
  (`lib/fund-prices.ts` pure; `loadFundDay` and `withPublishedFundDays` in
  `lib/markets-feed.ts`, laid in `lib/workspace.ts`): Yahoo's fund id by its
  search, then its daily chart, and the FT's fund page by ISIN and currency
  (`ft` in `lib/licences.ts`, unlicensed), the later of the two
  (`fresher`), shown only within `FUND_STALE_WORKING_DAYS`, as the holding's
  `dayChange`; only the ISIN and the currency go out; a page waits
  `FUND_BUDGET_MS` at most. A company the SEC does not list (or any listing
  abroad, never matched to an SEC filer by name) is read from Yahoo
  Finance's public fundamentals timeseries (`lib/yahoo-fundamentals.ts`
  pure: `YAHOO_LINES` lays each line under its us-gaap concept so
  `factsTable` reads it as it reads the SEC's; the EPS is the net income
  over the shares outstanding at each period's end, said so; quarters only
  when `QUARTERS_IN_A_ROW` run without a gap, else the latest fiscal year;
  `loadYahooFundamentals` in `lib/markets-feed.ts`; `yahooFilingEntry` in
  `lib/yahoo-fundamentals-run.ts`), the entry marked `source: "yahoo"` with
  `YAHOO_SOURCE_NOTE`, and read by the filings run and a company page alike;
  when neither source has it the entry says so. Insiders, short interest,
  consensus, segments and geography stay SEC, FINRA and Nasdaq reads. On
  `SOURCES=licensed` Yahoo and the FT are shut, so none of this shows there.
  `npm run check:markets`, `check:research`.

- **Research: figures from filings, verdicts from recipes, prose from the
  model.** A study follows the canonical template of the methodology's family
  (fundamentals, options, quant, macro; `lib/research.ts`), amended by the
  methodology's classes and rules; a person's own template lives in their
  vault, never in this repository. Figures come from SEC EDGAR company facts
  (`lib/edgar-facts.ts`, nothing estimated), the methodology's own recipes
  judge the subject, and the model only writes, on the person's key, with
  every figure traceable. `npm run check:research` holds all three. A
  study is written at every post-earnings report too (Hamza, 27 Oct 2026;
  `resultsStudyDue`, `resultsStudyQuestion` and `withStudiesOnReports` in
  `lib/earnings.ts`, run by `resultsStudiesInto` in `lib/study-run.ts`,
  server-only, which also holds `queueStudy` and `runStudy` for the Research
  screen): for each newest report within `RESULTS_STUDY_DAYS` with no study
  of the symbol asked since its results day, one queued and one written per
  run (catch-up and the morning refresh), marked `forResults` with the
  results day; once finished it is laid on the report's `detail.study` and
  the decks are made again (`keepDecksInto`), so competition, moats, SWOT and
  the questions are filled. The deck's detail also keeps the valuation
  history (`history`, `deckHistory`) and the peers (`peers`, `deckPeers`,
  from the vault's screener file), drawn as two charts on Valuation: history
  and peers; a company not held is priced at its last close and carried into
  the filings' currency (`listingRate`). Under an embedded deck the study
  downloads as a PDF (`studyHref`). IFRS filers' segments are read on
  `ifrs-full:SegmentsAxis` and `ProductsAndServicesAxis`. Every derived
  figure carries an (i) that says how it is calculated (`InfoTip` in
  `components/ui/info-tip.tsx`, CSS alone, on hover and focus; the words from
  `metricInfo` in the pure `lib/metric-info.ts`: the ontology field's own
  description with field ids as labels and code references dropped, plainer
  words where needed, `EXTRA_INFO` for figures beside the fields). A
  finished study downloads as a PDF in the stock template's own face
  (`components/research/study-pdf.tsx`: Space Grotesk from `public/fonts`,
  navy on vellum, charts from the pure `lib/study-charts.ts`, status colours
  only in a result cell); `npm run check:pdf` holds it.
