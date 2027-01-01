# Markets, the calendar, events, flows and data sources

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **Insiders, short interest, the options' move and what the markets bet on**
  (Hamza, 21 Oct 2026, after Unusual Whales). Insider trades come from the
  SEC's Form 4 (`lib/insiders.ts`, pure; `insiderForms` in `lib/edgar.ts`):
  each form on the issuer's submissions list since `INSIDER_READ_DAYS`, read
  once by its accession (`FORMS_PER_RUN` a company a run, newest first), the
  open-market purchases and sales alone (codes P and S; awards, exercises,
  tax withholding and gifts counted and left out), a 10b5-1 plan marked from
  the form's box or a footnote. Kept on the filings entry (`insiders`) by
  `readFilingsInto`; two fundamentals come from them over `INSIDER_DAYS`,
  `insider_net_buying` (US dollars) and `insider_buyers`, and each purchase
  filed within `INSIDER_NOTICE_DAYS` is an alert (`insiderNotices`, keyed
  `insider:`). The company page draws them under Peter Lynch's line
  (`LYNCH_QUOTE`, words and name exactly; `components/company/insiders.tsx`).
  Short interest is FINRA's twice-monthly file (`lib/short-interest.ts`,
  pure; `loadShortInterest` in `lib/markets-feed.ts`): the newest published
  settlement date (`settlementDates`, the 15th and the month's end moved back
  over weekends and `MARKET_HOLIDAYS`), the file read whole and the person's
  symbols picked out, either delimiter and either header naming; kept as
  `shortInterest` on the filings entry with `short_interest_pct` (over the
  filings' shares outstanding, none for a filer in another currency) and
  `days_to_cover`. The expected move (`lib/expected-move.ts`, pure;
  `loadExpectedMove`): the at-the-money straddle of the first expiry that
  trades on the results over the price, from Cboe's delayed quotes, read by
  the earnings run in the `EXPECTED_DAYS` before each report until the
  session that trades on it opens (`readExpected`, kept in the earnings
  file's `expected`), drawn on Earnings and the company page and set beside
  the move made on the report (`expectedMove`, `againstPriced`). The economic
  calendar is a table from the publishers' schedules (`lib/econ-calendar.ts`,
  `ECON_EVENTS`, extended each year like `MARKET_HOLIDAYS`; `econTableNote`
  says when it runs out), drawn as a month grid, Monday to Friday, a day's
  releases under it (`EconMonth`, `components/markets/econ-month.tsx`;
  Hamza, 23 Oct 2026; a week by default, the month on a switch, Hamza,
  6 Nov 2026), slots `market_calendar` on Macro and
  `economic_calendar` on Calendar, no consensus or forecast. Since 27 Oct
  2026 (Hamza) it also holds the ECB's, the Bank of England's, the Bank of
  Japan's, the Bank of Canada's and the SNB's decisions, OPEC+ meetings,
  the major summits and the national elections whose dates are set, each
  from its own official page, the whole week drawn in a month with a weekend
  event; `ECON_LAST` keeps each kind of release's last date and
  `ECON_THROUGH` is the earliest of them, so one kind running out (JOLTS,
  until the BLS sets 2027) is named by `econTableNote` even while the others
  reach further; elections, summits, deadlines and OPEC+ count for none. Each event says what it
  touches in the book (`eventReach` and `reachWords` in the pure
  `lib/econ-exposure.ts`: the revenue the holdings report in that economy, a
  wider region's line apart, the share held in its currency, and the
  methodology's figures and rules on the indicators it moves,
  `EVENT_READS`), and each day with events is an alert the day before and
  on the day (`econNotices`, keyed `econ:`), carrying that reach. One
  calendar holds every date (Hamza, 27 Oct 2026): the Calendar screen
  (shown always, `economic_calendar` first) draws the table, what the
  Calendar agent found and the followed companies' results
  (`resultsEvent`) in one `EconMonth`, built by `calendarView` in
  `lib/calendar-run.ts` (server-only); a past result with a kept report
  (`reportEvent`, `REPORTS_BACK_DAYS`) and a macro event with its report
  are drawn with a chip that opens it (`eventLinks` in the pure
  `lib/calendar-links.ts`, by `linkKey`: the earnings report, the event's
  report on the Calendar; Hamza, 6 Nov 2026); Macro's `market_calendar` is the
  next two weeks and a link (`NextOnCalendar`), and Earnings'
  `earnings_calendar` the next result and a link. Each event carries its
  history (`lib/event-sensitivity.ts`, pure, on the past dates and outcomes
  in `lib/event-history.ts`, a table extended as events pass): today's
  weights times each listed holding's close-to-close move on the session
  that traded each past occurrence, beside SPY's, by outcome (cut, hold or
  hike; inflation higher or not; unemployment up or not; a US election),
  each with its mean and Student's t interval, range and share of falls; a
  session with under half the book's closes is no reading. The prediction
  markets weigh an event's outcomes into one expected move where their
  question lines up with the history's (below, Each event's market); a company's results take
  its `reactionHistory` moves and the options' price. History at today's
  weights, labelled so, never a forecast. The Calendar agent
  (`lib/calendar-agent.ts`, pure; `lib/calendar-agent-run.ts`; the vault's
  `calendar_events`) looks `CALENDAR_AHEAD_DAYS` ahead once a month on the
  person's Claude key (web search, `CALENDAR_SEARCHES`) for the elections,
  summits, OPEC+ meetings and deadlines the table lacks, each with its
  official https page, read item by item and dropped when already held
  (`alreadyHeld`); its days are alerts under `FOUND_PREFIX`. The weekly and
  monthly review lay the next seven days' events with their reach and
  history (`withWeekAhead`, slot `review_week_ahead`, after Coming up; a
  page of the review). After each event
  (Hamza, 27 Oct 2026; `lib/macro-report.ts` pure,
  `lib/macro-report-run.ts` server-only, the vault's `macro_reports`, slot
  `event_reports` on Calendar): once the session that traded an event
  (`tradedOn`: its day, the next session for an election or a deadline, after
  a summit's last day) has closed (`closedBy`), within `MACRO_DAYS`, the
  report sets the session's close-to-close moves of SPY, QQQ, IWM, TLT, UUP,
  GLD, USO and the economy's fund (`gaugesFor`) and the book's at today's
  weights (`macroFigures`, the holdings that moved it most; under half the
  book's closes is no reading) beside its history on the outcome
  (`eventSensitivity`), what the deeper market priced the day before
  (`pricedSoon`, `stillPriced`, `withPriced` with `by`, kept in the file's
  `priced`; the report's `pricedBy`) and the reach; each reading of an
  outcome is kept (`readings`, `readingsOf`), and the Calendar opens with
  Being read now (`macroInProgress`, `BeingRead`: waiting for the close at
  the person's own time, due at the next run, or not final with each reading and
  the next), the same pill on the event's day (Hamza, 28 Oct 2026); on a Claude key
  the outcome, what was expected, what differed and why the markets moved
  come from the web (`macroRequestBody`, `record_outcome`, `MACRO_SEARCHES`,
  parsed item by item, `parseMacroResponse`; the moves are the app's), behind
  the agent `macro_reports` (`mayRun`). An outcome not out yet (a count
  going on, talks still sitting; `final: false`) is kept as not final, said
  so on the report, the deck and the email, and read again every
  `MACRO_RETRY_HOURS` (`retryDue`, `triedAt`, the last reading given back)
  within `MACRO_RETRY_DAYS` of the session, by the evening read, the morning
  refresh, the 18:00 UTC alert check and `catchUpOnOpen`; each reading
  again that brings news is an alert and an email of its own, saying when it
  was read and what is known (`isUpdate`, `newsReadings`, keyed with
  `UPDATE_MARK` and the time); one that says what the last said, by the
  model's `news` or in the same words (`sameWords`), is kept on the report
  and told to no one (Hamza, 29 Oct 2026: only an actual update), and once read final the outcome is
  one too (`outcomeAt`, keyed with `OUTCOME_SUFFIX`), each counted in the
  push (Hamza, 28 Oct 2026). An event is told in one step (Hamza, 7 Nov
  2026, replacing the two steps of 4 Nov: "investors will react
  momentarily"): the outcome and how investors took it are read together
  from `readFrom`, `REACTION_MINUTES` after `releaseAt` (the event's time on
  its calendar line, New York, Frankfurt or London, as an instant); with no
  clock, from midnight UTC after an election or a deadline, `BOJ_FROM_UTC_HOUR`
  for the Bank of Japan, else `EARLY_FROM_UTC_HOUR` on its last day; never
  waiting for the US close. Not final, it is read again every
  `EARLY_RETRY_HOURS` for `EARLY_RETRY_SPAN_HOURS`, then every
  `MACRO_RETRY_HOURS` (`retryHours`). Every report is `stage: "reaction"`;
  one kept with `"outcome"` before 7 Nov is read once more. The session's
  moves are kept only when its closes are in. The results watch reads them
  too (`macroReadDue`). No
  report is a deck, a page or a PDF (Hamza, 29 Oct and 4 Nov 2026: "just
  as emails or notifications ... much shorter"): three parts, what happened
  (`decided`), the outcome against what was expected (`againstExpected`)
  and how investors took it (`markets`: the model's reading of the day's
  reporting, rotations and the groups bought and sold, a move tied to the
  event only where the reporting does, no index figures), then the pages.
  The model is given no move and nothing of the book (`macroFacts`); the
  session's moves and the book's are still computed and kept
  (`macroFigures`) but drawn nowhere, since a day's index move cannot be
  told apart from the rest of the day's news. The Calendar draws the three
  parts (`components/markets/event-reports.tsx`), and it is an alert for
  `MACRO_NOTICE_DAYS` (`macroNotices`, keyed `macro-report:`, no figures),
  counted in the close's push and sent as its own short email, no
  attachment (`macroReportEmail` through `sendEarningsReport`). Run by the evening read, the morning refresh and
  `catchUpOnOpen`. The demo reads `data/samples/macro_reports.json`,
  fictional. `npm run check:exposure`. The prediction
  markets (`lib/odds.ts`, pure; `loadOdds`): Kalshi's KXFED markets read at
  the range's two bounds (the range from the effective rate) for the next
  meeting's cut, hold and hike, the meeting's own event first
  (`kalshiEvent`: 2026-10-28 is KXFED-26OCT, from `nextFomc`), else the
  series a page at a time by its cursor (`KALSHI_MAX_PAGES`), since its
  first page lists the meetings furthest out; no reading says which meeting
  and levels (`fedOddsGap`), and Polymarket's open US recession market;
  slot `market_odds`, the markets' prices, never the app's forecast. The
  Fed's reading is the deeper of Kalshi's and Polymarket's decision event
  (`parsePolymarketFed`, `deeperFed`, `fedSourceWords`: `source`, `traded`,
  `open`, the other's as `other`; Hamza, 28 Oct 2026). Each event's market
  (`lib/event-odds.ts`, pure; `loadEventBets`, Hamza, 28 Oct 2026): every
  non-results event within `ODDS_DAYS` is asked of both by its own
  question (`oddsQuery`: a bank's decision in its month, CPI's annual
  buckets, KXU3, KXGDP, an election by its country and day, a summit or a
  deadline by its name), each answer read by `polymarketBet` or
  `kalshiBet` into outcomes and, where they map onto the history's labels
  (cut, hold, hike; above the last reading or not, `lastReading`), its
  `prices`; `chooseBet` keeps the deeper with `MIN_TRADED` traded, the
  history-shaped first, and `noBetWords` says why none; the Calendar draws
  it under each event (What the markets bet on, `betView`) within
  `ODDS_BUDGET_MS`. The
  guard holds FINRA, Cboe, Kalshi and Polymarket to `lib/markets-feed.ts`
  and the pure `lib/event-odds.ts`.
  The demo reads `data/samples/odds.json` and the earnings sample's
  `expected`, fictional, and no insider form or short interest.
  `npm run check:research`, `check:markets`, `check:earnings`.

- **Lawful sources on the beta** (Hamza, 9 Nov 2026: "Lawful only"). A
  deployment with `SOURCES=licensed` (`licensedOnly` in the pure
  `lib/licences.ts`) asks only the sources whose terms let an app run for
  others show them (`FEEDS`, each with its `why` and `credit`; FRED only
  for `FRED_PUBLIC`, its US government series); terms read 9 Nov 2026 in
  /mnt/project-files/app/invariant-data-without-licences-2026-11-09.md.
  Every feed asks `feedShut(url)` before it fetches (`lib/markets-feed.ts`,
  `lib/podcast-feed.ts`, `lib/sectors-feed.ts`; the guard holds it), and a
  host on no list is shut, so a new source is never shown by default. The
  switch is the deployment's, never a person's, so nothing a shut source
  holds reaches a shared cache. A shut source leaves its card a sentence
  (`shutWords`, "is not shown in the beta", read by `isShut`; many folded
  into one by `foldShut`); closes, live prices, the session, extended
  hours, headlines, odds, the expected move and short interest say so and
  stop. Treasury yields come from the Treasury's daily par yield curve
  (`parseTreasuryPar`, a `treasury` source on US3M to US30Y), currency
  rates from the ECB's daily reference rates through the euro
  (`parseEcbDaily`, `ecbCross` in `loadFxRates`), and Macro's indicators
  name their sources by `creditsForNames`. Results come from the SEC
  (`secCalendar` and `secResultsDue` in `lib/earnings.ts`; `secResultsOut`
  in `lib/earnings-run.ts` on the earnings file's `followed`, each
  company's submissions shared `SEC_POLL_MINUTES` under the deployment's
  contact, `operatorContact`): an 8-K with item 2.02 is the release, read
  by the results watch as soon as it is filed; no date ahead is known, so
  no alert the day before, and the report's alert and email stay. The main
  deployment has no such setting and reads as before. `npm run
  check:markets`.

- **Markets come from one feed, read-only.** The markets object
  (`lib/markets.ts`, pure: catalogue, parsers, rows, the merge into a book)
  is filled by `lib/markets-feed.ts` alone (Yahoo Finance first, FRED and stooq behind it, S&P 500 earnings from multpl, market values from the Nasdaq screener, the macro publishers below, no key, the
  indicator and a date range alone in the URL, cached an hour); the guard
  holds that. A methodology reads it with a measure over `markets` filtered
  on `market_symbol`; its series are lent to the benchmarks a series figure
  names. An indicator that cannot be read is a sentence in `problems`, never
  a zero; the demo reads `data/samples/markets.json`, fictional. The same
  feed reads the daily closes of the listed holdings (`loadCloses`, the
  ticker and a date range alone in the URL, a count and never a ticker in a
  log), which `withCloses` lays on the book as `series.holdings` for the
  correlation matrix on Holdings (`lib/correlation.ts`) and the review's
  contribution; the demo reads `data/samples/closes.json`, fictional.
  The last closed US session (`loadMarketDay`; the clock, schemas, parsers
  and views in the pure `lib/market-day.ts`, the layout in the pure
  `lib/treemap.ts`) is read once after 16:20 New York time and kept until
  the next close (a complete read in the shared data cache, so every
  instance and the next deployment open it at once): the S&P 500 list and sectors from Wikipedia, each
  company's daily close from Yahoo, market values from the Nasdaq screener,
  else (Hamza, 30 Dec 2026: it has refused the app's servers since 17 Dec)
  each company's shares on its latest filing from the screener's shared
  rows times its close (`sharesByListing`, `capsFrom`: "filings"), equal
  tiles when neither can be read, and said so (`driversMissingWhy`, the
  widget's `spxWhy`); the operators are told when the S&P 500's split is
  missing 60 minutes into a session or at 17:30 New York after a close
  (`driversNotices` in `lib/alerts.ts`, keyed `market-drivers:`), the four US indices'
  five-minute session. The session is whatever ^GSPC last closed, so a
  holiday needs no table. The same read takes the Nasdaq-100 list's members
  outside the S&P 500 (kept apart from the map) and QQQ's own close, so
  `indexDrivers` can say what moved the S&P 500 and QQQ (each company's
  weight at the close before by market value, times its move), and
  `bookDay` lays the session on the person's listed holdings (their own
  closes for any the read does not carry; computed per request, never kept).
  It draws the index cards, the drivers, the heat map and the movers on
  the Dashboard (live in market hours: `/api/live/session` every minute,
  `loadLiveSession` reads the kept session's companies from Yahoo's spark
  in batches and `liveSession` lays them on the kept day; too few priced
  today and the close stays), and the book's day on Holdings under the
  positions; After the close and "What happened" are on After-Market Close
  Analysis (`/markets-today` only redirects there); Macro (the `markets` screen) keeps the indicators, cycle, liquidity, economy,
  world and major economies. "What happened" comes from what the person chose (`recap` in their
  preferences): the recap newsletters they forward, digested since the
  close (the app guides them to the free StockMKTNewz Daily Recap and a
  Gmail filter on its sender), and a recap their own Claude writes from the
  web after the close (`lib/market-recap.ts`, pure; `lib/market-recap-run.ts`,
  every point with its page, the session's figures from the app's own read,
  kept in the vault's `recaps` file), both run by the evening cron
  (`/api/cron/evening`, weekdays 20:35 and 21:35 UTC, 16:35 New York in
  summer and in winter, right after the close's read lands at 16:20, then
  22:30 and 23:45 UTC when the newsletters arrive, and 00:30 and 01:30 UTC for a recap that lands after midnight; Hamza, 17 and 23 Oct 2026); the
  Claude recap is also written by `catchUpOnOpen` when the app is opened
  after a close that has none yet, and until it is written After the close
  says the session's is being written and folds the close before away
  (`briefSession` on At the Close: the last closed session
  during market hours, today's from the bell). The same recap explains why each listed holding rose, fell or
  held flat (`holdingMoves`: the move is the app's read of the close, the
  reason the model's, a symbol not held dropped) and opens After-Market
  Close Analysis as "After the close" (`close_brief`, which opens with the
  recap's summary and every point with its page, "Your Claude, from the
  web", no longer under What happened; Hamza, 19 Oct 2026); a move of the person's own alert or more
  (`moveAlertPct` in their preferences, set on Notifications at
  `MOVE_ALERT_MIN` or more, no upper limit, `MOVE_ALERT_PCT` 2% unless set) is
  explained from a page of that day or said to have none, and is an alert
  (`moveNotices`, keyed `move:`) that the evening run checks and emails at once. Nothing is read from X or any paid feed. A
  page waits a short budget and the read finishes behind it; the morning
  cron warms it. The demo reads `data/samples/market-day.json`, fictional.
  The NY Fed's recession probability is computed from its published probit
  on the 10y less 3m spread, never fetched. The macro series come from their
  publishers, keyless (the NY Fed's rates and SOMA holdings, Freddie Mac's
  mortgage survey, the BLS, Michigan, CNN's fear and greed, the Treasury's
  monthly statement; parsers in the pure `lib/macro-sources.ts`); a weekly or
  monthly indicator carries its `cadence`, changes by the calendar and keeps
  five years. The major-economies map (`lib/economies.ts`, pure;
  `loadEconomies`) reads the OECD Economic Outlook (debt, current account,
  real and nominal growth, inflation, gross interest paid, with this year's
  projection), the BIS's policy rates and the OECD's broad money every twelve
  hours; the IMF is asked only for a figure the OECD did not give, since it
  answers 403 to Vercel. A
  series with no free current feed is left out, not shown with a placeholder
  (ISM, NFIB and NAAIM are licensed). While the US market is open
  (09:30 to 16:00 New York on a weekday) a page asks `/api/live` every 30
  seconds, only while it is in view: the symbols in the body, never the URL;
  `loadLive` reads each one's chart of the day from Yahoo (the ticker alone
  in the URL, kept 30 seconds in the shared data cache, so the load grows
  with distinct tickers, not people) and the four indices. The page lays the
  prices on the book it already has (`liveBook` in the pure `lib/live.ts`):
  a holding moves by its price against the book's own price, a quote in
  another currency, from before the last session or far from the book's
  price is named and not used, and nothing is kept or logged; the rules,
  alerts and reviews still read the close, so a cap crossed at today's
  prices is a warning, not a breach. After the bell the same read holds the
  last session's closes (`lastSession` in `lib/live.ts`: today from the
  open, else the trading day before), so no card falls back to the
  statement; the routes answer out of hours with `open: false`, the page
  asks once on opening, once after the bell and then every
  `LIVE_CLOSED_POLL_SECONDS`, and every card drawn from the read is badged
  "Live · Markets have closed" on the session's date (`closedOn` in
  `lib/freshness.ts`), with "at the close" wording (Hamza, 17 Oct 2026). A
  quote for a session a series already carries is not laid on it twice. The
  demo has none. The top right of every page (`MarketCountdownBadge` in
  `PageHeader`; Hamza, 19 Oct 2026) says "Market is live" in green with a
  blinking dot through the session; within two hours of the open or the close
  it counts down to it (`marketCountdown` in
  `lib/live.ts`, to 13:00 on an early close, none on a weekend or a day in
  `MARKET_HOLIDAYS`, NYSE's published list, extended each year; Hamza,
  15 Oct 2026); for two hours after the close it says how long ago the
  market closed (`sinceClose`), then that the markets have closed and when
  they open (`nextOpen`), and a live card outside the session is badged
  "Markets have closed" on the close's date (`asClosed` in
  `lib/freshness.ts`), never "At the close" (Hamza, 15 Oct 2026).
  `npm run check:markets`.

- **Before the open, after the close and since the results** (Hamza,
  4 Nov 2026). `lib/extended-hours.ts` (pure) reads Yahoo's five-minute
  chart with the extended sessions (`parseExtendedChart`; `loadExtended`
  in `lib/markets-feed.ts`, the ticker alone in the URL, kept
  `EXTENDED_POLL_SECONDS`), by New York's clock (`sessionAt`: pre-market
  04:00 to 09:30, the session to 16:00 or the early close, after hours to
  20:00). `extendedMove` sets the last pre-market price against the last
  session's close and the last after-hours price against that day's
  close; `sinceResults` sets the price now, in any session, against the
  last trade before the SEC accepted the release (`accepted` on the
  release, from the submissions' `acceptanceDateTime`, New York's wall
  clock, `acceptedUnix`), else the close before the results. A signed-in
  page posts its symbols to `/api/live/extended` (the body, never the
  URL; nothing kept or logged) every minute in those sessions
  (`useExtended` in `components/live/extended-hours.tsx`). At the Close
  draws `ExtendedHours` (slot `extended_hours`, after `close_brief`;
  `extendedSubjects`: the listed holdings, then the watchlist, a company
  with results today or yesterday first), and Earnings draws
  `SinceResults` above the report for each report of the past
  `SINCE_RESULTS_DAYS`. The demo answers `/api/live/extended` once from
  `data/samples/extended-hours.json`, fictional, through the pure
  `lib/demo-markets.ts`, which also reads the demo's closes, odds and event
  bets. `npm run check:markets`.

- **Credit stress on Macro, from the filings** (Hamza, 5 Nov 2026: the
  highest CDS of the S&P 500 and Nasdaq-100, holdings and watchlist first;
  no free source lets a market spread be shown, DTCC's tape and FINRA's
  TRACE both bar it, and the tape's corporate prints cannot be read as a
  spread). Slot `market_credit` (`lib/credit-stress.ts`, pure;
  `components/markets/credit-stress.tsx`): `creditStress` lays the
  `altman_z` field (Altman's 1968 weights, derived in `fundamentalsOf`
  from current assets, current liabilities, retained earnings, total
  assets, equity, operating income, revenue and the price) with interest
  cover and net debt to EBITDA, the person's own filings over the
  screener's, held and watched first, then the lowest `CREDIT_SHOWN`,
  drawn only once `CREDIT_READY_SHARE` of the judged index is scored
  (`ready`; Hamza, 6 Nov 2026: else they are mostly the person's own, read
  first; the screener reads again first a company read before
  `SCREEN_FIELDS_SINCE`); `NOT_JUDGED_SECTORS` are not scored, and a
  company with no score is left out (Hamza, 6 Nov 2026). Drawn like the
  value map (`creditPoints`: the score up, net debt to EBITDA across,
  Altman's lines dashed, a dot past an edge on it with its arrow, one with
  no EBITDA named), the table folded under it. Altman's zones, never a
  forecast. `npm run check:markets`,
  `check:research`.

- **Flows: where money is moving, a screen of its own** (Hamza, 21 Nov
  2026: "not really macro ... what's happening in the markets right now,
  the flows"; "All six"). `/flows` (screen `flows`, under Markets after
  Macro, `Shuffle`; shown always, public for stealth) draws six slots, each
  badged with the day it was last checked and a sentence when it cannot be
  read: `flow_etfs` and `flow_funds` (below), `flow_positioning`,
  `flow_foreign`, `flow_cash` and `flow_insiders` (`lib/flows.ts` pure,
  `lib/flows-run.ts` server-only, `components/markets/flow-cards.tsx`).
  Those four are read for everyone at the 05:00 UTC run (`readFlowSources`,
  `SOURCES_BUDGET_MS`), each when due (`flowSourcesDue`,
  `FLOW_SOURCE_DAYS`, a failure again after `FLOW_SOURCE_RETRY_DAYS`), kept
  as one row in `company_figures` (kind `flow`, `sources`, with `tried`
  per source: the last try and its sentence), a failed source keeping its
  last good copy. Positioning is the CFTC's Commitments of Traders
  (`COT_MARKETS` by contract code, `cotUrl` on the Socrata API,
  `parseCot`: asset managers' and leveraged funds' net on the S&P 500,
  the Nasdaq-100, the 10-year note and the dollar, managed money's on gold
  and crude), each as a share of open interest against its own
  `COT_WEEKS` (`positionRows`, `rankWords`). Foreign buying is the
  Treasury's TIC table 1 (`TIC_URL`, `parseTicTable1`: the all-countries
  row alone, `TIC_TOTAL_CODE` or Grand Total, by the file's field-code row;
  no total throws, the countries are never summed, since regional totals
  sit beside them; `foreignYear`). Cash is the OFR's Money Market Fund
  Monitor (`MMF_SERIES`, `mmfUrl`, `parseOfrSeries`, `cashNow`: the total
  and its instruments at month ends). Insiders is the SEC's quarterly
  insider transactions data set (`quartersBefore`, read by `secFile` at
  `insiderZipUrls` in `lib/edgar.ts` with the deployment's contact and opened
  by `unzip` in `lib/zip-read.ts`, server-only, stored and deflated
  alone): `insidersOf` sums each Form 4's P and S trades by the sector the
  screener keeps for the S&P 500 and Nasdaq-100 (`sectorsOfIndex`, a
  ticker matched without punctuation), `MAX_TRADE_USD` a row at most, the
  `TOP_BUYS` largest purchases. CFTC and OFR are licensed feeds (`cftc`,
  `ofr` in `lib/licences.ts`), TIC is the `treasury` feed, read through
  `getText` in `lib/markets-feed.ts` (`loadCot`, `loadTic`, `loadMmf`). The
  demo reads `data/samples/flow_sources.json`, fictional. Macro draws no
  flows. `npm run check:markets`.

- **Where the money in ETFs went, from the SEC** (Hamza, 20 Nov 2026, after
  The ETF Tracker's chart; "SEC filings" over the issuers' files). Slot
  `flow_etfs` on Flows, and the funds money moved most, `flow_funds`
  (`fundsMoved`, `FUNDS_PER_SIDE`, `FundsMovedCard`) (`lib/etf-flows.ts`
  pure, `lib/etf-flows-run.ts`
  server-only, `components/markets/etf-flows.tsx`): `FLOW_FUNDS`, the
  largest US ETFs by bucket (`BUCKETS`), each fund's monthly flows from its
  NPORT-P (Item B.6, `mon1Flow` to `mon3Flow` under fundInfo, `sales`,
  `reinvestment`, `redemption`; `parseNportFlows`, month 3 the report's
  own), its two latest reports (`REPORTS_PER_FUND`), read only to the end
  of fundInfo (`nportStart` in `lib/edgar.ts`, `FUND_INFO_END`). A fund's
  trust and series come from the SEC's fund list (`fundTickers`,
  `fundTickersOf`); a trust that files for many series is indexed once, each
  new filing's genInfo read for its series (`nportSeriesOf`, kept by CIK in
  `company_figures` kind `nport_index`); a unit trust (SPY, QQQ, DIA) carries
  its CIK and the words its filing's name must hold. Read weekly for
  everyone at the 05:00 UTC run with the deployment's own SEC contact
  (`readEtfFlows`, `fundsDue`, kept as kind `etf_flow` by ticker).
  `etfFlows` takes the latest `WINDOW_MONTHS` months that funds holding
  `MIN_COVERED_SHARE` of the read assets report, counts a fund only when it
  covers all of them and names the rest; `sankeySides` and `sankeyLayout`
  spread each outflow and the new money over the inflows in proportion,
  since money is not labelled. The public N-PORT is quarterly, about sixty
  days late, so the chart names its months (`windowWords`, `flowsNote`).
  Gold, silver and bitcoin trusts file no N-PORT. The demo reads
  `data/samples/etf_flows.json`, fictional. `npm run check:markets`.
