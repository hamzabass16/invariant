# The screen skeleton, the Dashboard, Performance and Dividends

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **One skeleton, filled by the methodology.** The screens are HCMP OS's, in
  its order, for everyone: Dashboard (the first screen, at `/`; its id is
  `today`), Notifications, Holdings, Performance, Markets, Earnings, Trades,
  Triggers & kill signals, Watchlist, Research, Analyst, Trade check,
  Decision Log, Methodology to-do, Calendar, Reviews, Methodology, the input
  screens, Settings. Today and the Dashboard are one screen, called
  Dashboard (Hamza's ruling of 15 Oct 2026; `/dashboard` only redirects): the
  year strip (SPY, the book, QQQ, each its return this year, the book's lead
  on the arrows between; `yearStrip` in `lib/live.ts`, live in market
  hours), net worth and the day (live, else the statement's and the last
  session's, each badged; the day is `DayTile` in
  `components/live/day-tile.tsx`, two columns or more by `tileGrid` so no
  row has a gap, washed in the map's colour for the move, with the split of
  the book up and down and the holdings that made and cost the most; Hamza,
  19 Oct 2026), the headline tiles (`dashboardHeadline` in
  `lib/screens.ts`: the methodology's, less the book's total and, while
  Holdings is on, the weights by class and the largest holding's share;
  SPY's and QQQ's return beside the book's, the methodology's own figure
  when it has one; never the VIX, Markets carries it; Hamza, 19 Oct 2026),
  each tile and net worth on the Markets range bar (`figureRangeOf` and
  `yearRange` in the pure `lib/figure-range.ts`: a market figure on its
  scale, a series figure on `RETURN_SPANS` or `RISK_SCALES`, a figure a
  rule tests on a track from zero with the limit as a tick, net worth on
  its year's low and high; `movedTo` moves the marker with a live value;
  Performance's tiles and risk cells alike), the return chart (`lib/return-chart.ts`, pure: the time-weighted
  return or the value against SPY, QQQ and the methodology's benchmarks
  over YTD, 3M, 6M, 1Y, 2Y, 5Y or two dates, switched on the chart; while
  the market is open the last point is today at the live prices, from the
  same read as the tiles; Hamza, 15 Oct 2026), the session (live in market
  hours), then the book holding by
  holding (live with prices, else at the close); why each moved (After the
  close; while the market is open it says today's is written after the
  close, offers to write the last close's when it is missing and folds the
  last close's away, `MarketHoursGate`; Hamza, 15 Oct 2026), What happened
  and the Newsletters are on At the Close (`after_close`,
  `/after-close`, the sidebar screen right after Notifications, slots
  `close_brief`, `extended_hours`, `market_today` and then `company_news`, below What happened
  today since 27 Oct 2026; Hamza, 18 Oct 2026;
  After the close draws each holding as a card in a grid, the largest move
  first, 19 Oct 2026). Company news and reports (`company_news`, Hamza,
  19 Oct 2026; `lib/company-news.ts` pure, `lib/company-news-run.ts`
  server-only, `components/markets/company-news.tsx`) is a grid of the
  past `NEWS_DAYS` days' headlines and filings for every listed holding
  and watchlist company, newest first, at most `MAX_PER_COMPANY` each: the
  headlines from Yahoo Finance's RSS per ticker, Google News's behind it
  (`loadCompanyHeadlines` in `lib/markets-feed.ts`, the ticker alone in the
  URL, cached an hour, a count and never a ticker in a log), the 8-K,
  10-Q, 10-K, 6-K, 20-F and 40-F from SEC submissions (`filingsOfWeek`
  through `lib/edgar.ts`), and the post-earnings reports the app wrote;
  each card opens the article or the filing, the newest `NEWS_SHOWN` (twelve,
  so the last row is full at two, three or four across) with
  Show all for the rest, and a feed that cannot be read is a sentence. The demo reads `data/samples/company-news.json`,
  fictional. Performance carries the IRR card after its tiles (slot `irr`,
  `moneyWeighted` and `timingWords` in `lib/performance.ts`,
  `components/performance/irr-card.tsx`; Hamza, 19 Oct 2026): the
  money-weighted return since the start or over the period chosen on the
  card (`?irr=`), yearly from a year on, beside the
  time-weighted return, the deposits and withdrawals at their own dates,
  and what it means in two lines; then Alpha (slot `alpha`, `alphaStats`
  in `lib/performance.ts`, `components/performance/alpha-card.tsx`; Hamza,
  19 Oct 2026): Jensen's alpha a year against the methodology's first
  benchmark with prices, else SPY, over `?alpha=`, by least squares on the
  excess returns, with its 95% interval, the t statistic, the two-sided
  p-value (Student's t, `twoSidedP`), beta, R², the equation and the returns
  as dots under the fitted line, at least `ALPHA_MIN_RETURNS`. No card on
  Performance repeats another (Hamza, 20 Oct 2026): the section that holds
  the drawdown carries a Sortino ratio tile (`sortino` in `SERIES_STATS`)
  unless the methodology already reads it, never an alpha tile beside the
  Alpha card; the risk grid leaves out a cell another card draws (Return
  beside Returns by period, Volatility and Beta beside the methodology's own
  tiles, Worst fall beside Good and bad days, Max drawdown beside the
  drawdown) and names where it is; the look-through is a table without a
  chart. On Holdings the Cash group holds only cash and No class yet only
  listed holdings; Where the money is has no currencies tile (the
  Currencies tab) and lists accounts only when there are several. On Trades
  the statistics row leaves the average win and loss to When you win and
  when you lose while that section is on. Every series card
  on Performance is live (`components/performance/performance-live.tsx`,
  client, `PerformanceLive`; Hamza, 19 Oct 2026): `liveSeriesBook` in
  `lib/live.ts` lays the session's prices on the value series and the
  benchmarks, so every figure is computed again with today in it, badged
  Live, and after the bell on the session's date. A row of figure tiles is
  always full (`tileSpans` in `components/dashboard/sections.tsx`). Then Good and bad days (slot
  `day_stats`, `dayStats` in `lib/performance.ts`,
  `components/performance/day-stats.tsx`: the share of up days, the best
  and worst, the longest runs, and the book's days against SPY's, how often
  it beat SPY and its capture on SPY's up and down days); the
  methodology's checks and the weights against caps are on Methodology and
  Holdings, not the Dashboard (Hamza, 15 Oct 2026); what is on watch, the latest
  review, then the methodology's own sections in its order. A section whose figures all read the value series
  (returns, volatility, beta, drawdown; `readsSeriesOnly` in
  `lib/screens.ts`) leads Performance instead, as tiles, when that screen
  is on; one that lists the holdings one by one or class by class (the
  holdings panel, or a figure grouped by holding, symbol or class;
  `readsByHolding`) is left to Holdings, whose positions, class donuts and
  Classification Register show them, and so is one that only measures what
  the book is made of (`readsComposition`); the Dashboard draws no holdings
  list of its own (Hamza, 15 Oct 2026) but the portfolio grid's table
  (Hamza, 21 Nov 2026: "a bloomberg terminal grid layout like that qualtrim
  portfolio page", overriding that rule for this one table): slot
  `portfolio_grid` right after the year strip (`PortfolioGrid` in
  `components/dashboard/portfolio-grid.tsx`, client, drawn inside
  `BookNow` on its live quotes; the pure `lib/portfolio-grid.ts`:
  `gridRows`, `GRID_TABS` Overview, Performance, Valuation, Fundamentals
  with `GRID_COLUMNS` and `cellOf`, `dayMovers`, `gridFair`,
  `foldAllocation` to `ALLOCATION_TOP` and Other and Cash), one ruled grid
  (`.term-grid`, `.term-cell`, `.term-label` in globals.css) of the value
  on its year's range, the allocation ring, every holding in a table with
  a sticky company column and `GRID_ROWS_SHOWN` before Show all, the day's
  contributors and detractors and the book against the person's bases (Hamza,
  1 Dec 2026: Your fair value, the base per share, and Price against it,
  `fair`, `fairGapPct` and `fairGapMoney` on the row, the price over the base,
  negative while under it, with `GapTrack`'s line from the price to the
  fair value, blue under and red over; `gridFair`'s `gapPct` the same;
  Hamza, 24 Dec 2026: Overview reads Holding, Price, Day, Market value, Avg
  price, Your fair value, Weight, the largest weight first, no Total return,
  each gap in its own cell, the average's `avg` and `avgGapPct` with the
  unrealized money, its line `overIsGain`, blue over and red under;
  `avgGapPct` is that money over the cost in the base, `avgGap`, so a
  share in another currency counts the currency's move as its money does,
  the price against `avg` only with no cost in the base, and
  `livePositions` keeps `sinceBoughtPct` on the same basis; Hamza, 24 Dec
  2026, "Fix it first"); net
  worth and the day tile are then not drawn again under it. One with a figure over the market
  indicators is Markets' own (`marketSections`; the screen is named Macro, Hamza,
  19 Oct 2026, the first section's name under its title), so the Dashboard leaves it out while Markets is on (Hamza,
  18 Oct 2026). Holdings opens with one composition card
  (`DonutTabs` in `components/charts/donut-tabs.tsx`, client: pill tabs
  inside the Donut, `before`, and the list with shares and bars beside it,
  `aside`, `SliceBars`; Hamza, 19 Oct 2026), whose tabs are the slots
  that are on, in order: Holdings (`by_holding`), Classes (`by_class`),
  Asset classes and Currencies (`allocation`), Sectors
  (`holdings_by_sector`) and Regions (`revenue_regions`; `revenueByRegion`
  in `lib/exposure.ts`: each reported line in the one region it names, so
  no slice overlaps), each a `DonutView` built by `holdingView`,
  `classView`, `assetClassView`, `currencyView` and `regionView`; then the
  positions, the class groups, the correlation matrix, concentration, the
  Classification Register and where the money is (no donut of its own). After
  the positions come Against your fair value (`fair_value`; `fairValueBook`
  in the pure `lib/fair-value.ts`, `components/holdings/fair-value.tsx`;
  Hamza, 4 Nov 2026): each listed holding's price against the base of its
  record's `ownValuation`, the bear and bull beside it, and the valued book
  by value, its fair value each holding's worth times base over price,
  under, at (`AT_VALUE_PCT`) or over, each gap the price over the fair value,
  negative while under it, in percent and money (`gapPct`, `gapMoney`; Hamza,
  1 Dec 2026, "change it to match" the grid, drawn with the grid's
  `GapTrack` and `gapTone` from `components/ui/gap-track.tsx`), the company
  page's `YourValueSection` the same for one company; then the portfolio's P/E (`portfolio_pe`; `portfolioPe` in
  the pure `lib/portfolio-pe.ts`: the harmonic mean of the listed
  holdings' `pe_ratio` by value, and the year's range from each holding's
  closes against its trailing EPS as known then, the filings' `epsTtm`
  from `ttmEpsHistory` in `lib/edgar-facts.ts`, a quarter known
  `EPS_KNOWN_AFTER_DAYS` after it ends, at today's shares and rate; a
  holding without them named; `components/holdings/portfolio-pe.tsx`) and
  what each holding made (`what_made`; `whatEachMade` in the pure
  `lib/holding-made.ts`, past year or since the start, `?made=`;
  `components/holdings/what-made.tsx`: a heat map, each holding sized by
  what it made or lost and coloured by its return, `moveFillAt` and
  `moveInkAt` in `lib/market-day.ts` at its own full scale; Hamza, 19 Oct
  2026). A composition
  section that only counts the holdings, takes the top few's share or
  weighs them by holding or sector repeats Concentration and Sectors and is
  not drawn (`repeatsConcentration` in `lib/screens.ts`); Sectors looks
  through funds (`sectorsLookingThrough` in `lib/exposure.ts`) and Where
  the money is has no net worth tile, asset-class list or themes list
  (Hamza, 19 Oct 2026). What needs a decision is on
  Notifications, not the Dashboard, and the Dashboard carries no
  unread-notifications link; the badge on Notifications does (Hamza, 18 Oct
  2026). The session's cards run in one piece
  under the chart (Hamza, 16 Oct 2026): the indices, the book's day right
  under them as a heat map (`BookDayCard`: each holding sized by weight,
  coloured by its move in the map's colours, `moveFill` and `moveInk` in
  `lib/market-day.ts`, every holding in view at a floor of its own,
  `inViewSize` in `lib/treemap.ts`, the list folded under it), the S&P 500 heat map
  with what drove the S&P 500 and QQQ inside its card as tiles (`HeatMap`
  takes `drivers`; on a phone the five that rose and fell most by their
  own move named over it, `PhoneMovers` on `movers`, each opening its
  sector; pressing a sector lays it alone across the map, `heatLayout` and
  `tileLabel` in `lib/market-day.ts`, All sectors back; Hamza, 25 Dec 2026; the drivers card stands alone only without the map;
  Hamza, 19 Oct 2026), the movers (`BookNow` in
  `components/live/live.tsx`; After the close and What happened left for
  At the Close on 18 Oct 2026). Each session card keeps
  one title open or shut (How the US indices are doing, How your book is
  doing, What is driving the S&P 500 and QQQ), since its badge says which,
  and the book and drivers cards open with a line saying what a point is;
  the caps at today's prices are not on the Dashboard (Hamza, 18 Oct 2026); until the session's
  read comes back the holdings' own closes name the last session, so the
  tile is never blank, and the page asks again by itself
  (`RefreshWhilePending`). Above On watch, CNN's fear and greed index on a
  gauge (`fear_greed` slot; `fearGreedView` in `lib/markets.ts`, the card
  in `components/dashboard/fear-greed.tsx`; Hamza, 16 Oct 2026). Trades opens with Where the profit came from (slot `trade_costs`; Hamza, 20 Oct 2026): `profitSources` in `lib/trades.ts`, a waterfall on its side (`components/trades/profit-waterfall.tsx`) from capital gain, realised P&L, dividends received, taxes, fees paid and other transactions to the total, the total being the account's change over the window less the flows and `series.unlisted`, capital gain the rest; then `tradeCosts`: the commission and tax each Flex fill carries (`ibCommission`, `taxes`, kept as costs on the transaction, `commission` and `tax`), the tax withheld on dividends (`tax` on the withholding row) and the cash ledger's fees, a field the statement lacks unread, never zero. Trades lists the latest seven fills
  with a link to all of them, what a win makes against what a loss costs
  (`winLoss` in `lib/trades.ts`), the rotations (`rotationsOf`: a sale's
  proceeds shared over the buys of other symbols within `ROTATION_DAYS`,
  each judged by the closes since the sale, `rotationOutcomes`) and every
  company traded, each with its own page (`/trades/[symbol]`): the daily
  closes over six months, a year or five years (`TRADE_SPANS`, read by
  `loadCloses` with that many days) and every buy and sale marked on the
  line with what was bought or sold (Hamza, 15 Oct 2026). Trades, Trade check, Decision Log and
  the to-do hang on a practice (`PRACTICES` in `lib/ontology.ts`). Trades is
  on for everyone (`DEFAULT_PRACTICES`); the other three are off by default
  and drawn only once the person adds them on Customise, which marks
  the ones the methodology names (`practices`, or its own words for a
  methodology recorded before the field, `practicesOf` in `lib/screens.ts`)
  as a suggestion, never a switch. A new trade in the broker's ledger
  asks for its reason on Notifications (`tradeNotices` in `lib/alerts.ts`,
  keyed `trade:`); the answer is a Decision Log entry, kept whether or not
  that page is on. Shares received in a spin-off (Hamza, 27 Dec 2026: "I
  didn't voluntarily own that company"; the Flex query's Corporate Actions,
  type SO, `spinoffsOf` in `lib/adapters/ibkr-flex.ts`, a `spinoff`
  transaction with its `parent`) are not bought: a sale of them before any
  buy of the symbol within `SPINOFF_DISPOSAL_DAYS` (30, fixed in
  `lib/trades.ts` for now) of arriving (`spinoffSales`, the fill's
  `spunOffExempt`) asks for no reason and no Decision Log entry, is told on
  Notifications (`spinoffNotices`, keyed `spinoff:`), marked Spin-off on
  Trades, and left out of the reasoned and planned trades and the
  post-mortems; one sold later asks for its reason and counts like any
  other sale (coordinator, 28 Dec 2026, on the exemption Hamza agreed),
  still naming the company it came with (`spinoffSaleDetails`, the fill's
  `spunOffFrom`, the trade notice's words). One sold within the 30 days is
  logged by the app itself as a "spin-off disposal" naming the parent
  (Hamza, 27 Dec 2026: "Yes, log them itself"; `spinoffDisposals` in
  `lib/alerts.ts`, filed by the alerts check, `via: "app"`, `action.on`
  under `SPINOFF_DISPOSAL_PREFIX`), only while the sale is new
  (`NEW_TRADE_DAYS`) and has no entry naming the company within a week, so
  it is never logged twice. The other share-changing corporate actions (Hamza,
  28 Dec 2026: "splits and mergers should be processed in a way that does not
  mess up share count, avg cost"; `SHARE_ACTION_TYPES` FS, FI, RS, SD, TC, IC,
  DW, TO, `corporateActionsOf` in `lib/adapters/ibkr-flex.ts`, a
  `corporate_action` transaction with IBKR's `action` code, `description`,
  `value` and `realized`) are read by the pure `lib/corporate-actions.ts`:
  `actionEventsOf` groups each event's legs into a split (`ratioOf` from
  IBKR's words, else in over out), a rename, an exchange, a cash or mixed
  merger, a write-off or other; `inTodaysShares` puts the buys and sales
  before a split in today's shares (`asTraded` keeps how each was traded),
  once, on read (`composeBook`, `fillsOf`, `matchLots`), the saved book and
  IBKR's holdings untouched; `matchLots` runs the events in their place (a
  merger moves the lots with their days, cash closes them as `action` lots,
  a mixed one splits the cost by IBKR's realised P&L, else by value, else
  the cash as cost first), and `tradeStats`, `winLoss` and the reviews leave
  `action` lots out; `actionRecords` puts the person's own valuation in
  today's shares and lays a record on its new symbol. Each event within
  `NEW_TRADE_DAYS` of the statement is told (`corporateActionNotices`, keyed
  `corp-action:`), never asked about, with IBKR's cost beside the lots' when
  they differ; levels and price triggers are only named. They and their slots are tables in `lib/ontology.ts` (`SCREENS`,
  `SLOTS`), each with the condition that draws it (`SHOWN_WHEN`);
  `lib/screens.ts` reads the methodology and the book and says what is on,
  and derives caps, weights, signals, clocks and notices from the
  methodology's own rules; `lib/screen-data.ts` hands every screen the same
  data. A slot the methodology asks for but the data cannot fill says what
  it needs; a slot it never asks for is not drawn. A new screen or slot goes
  in the tables with its condition, never in a page by hand, and
  `npm run check:screens` holds it.

- **The verdict first, cited in the margin, and one search** (Hamza, 4 Nov
  2026). The Dashboard opens, before the year strip, with one line:
  Resonance (`resonanceOf` in the pure `lib/resonance.ts`, from the
  methodology's own findings, `evaluate`, the same the Checks view and
  `run_checks` read): the rules kept (pass or near) out of the rules the app
  can measure, rounded, watches counted apart as tripped since a watch is a
  level and not a rule; the breaches, the guidelines outside, the rules
  yours to check and those waiting for data each counted apart, never as
  kept; with nothing measurable no score, never a zero; and the decisions
  owed (`decisionsOwed`: the to-do's Now items whose action is a decision,
  `DECISION_ACTS`, and the new trades still asking for a reason, a sale
  counted once), each part a link to where it is answered (Methodology's
  checks, the to-do when it is on, else Notifications); `RESONANCE_ABOUT`
  says what it means beside an (i). With no confirmed methodology it says
  what it waits for; under one methodology per portfolio it says each is
  read below (`components/dashboard/resonance-line.tsx`). The line is a
  count with links, not the checks: they stay on Methodology, the decisions
  on Notifications and the to-do, the unread count on the Notifications
  badge. From 1024px a
  verdict card cites its rule in a narrow margin at its right behind a
  hairline, Plex Mono, tertiary (`Cited` in `components/ui/cite.tsx`,
  `.cite-margin` in globals.css; `sectionMark` in the pure `lib/cite.ts`:
  "§3.1", a named section as written): Methodology's checks (each with the
  figure it tests), the Resonance line (the rules not kept) and Holdings'
  class groups (the caps their weights are read against); below 1024px the
  margin is not drawn and the card's own inline section stays
  (`cite-inline`). Every check broken or near says how far it is from
  its limit (`gap` on the finding and on each offender, `gapWords`) and
  how it clears (`clears`, `clearsWords`; none for a watch), on
  Methodology's checks, in `run_checks` and in each breach's notice; one on
  one number over the holdings names the holdings it is made of (`parts`,
  `partsOf` in `lib/methodology.ts`: the same recipe by symbol over the
  whole, largest first), each linked to its record, and one counting
  holdings by class says for each with no class why none places it
  (`whyNoClass` in `lib/class-register.ts`: a line per class, the nearest
  by gates then count, what it fell short on). Every rule yours to check
  says what its words name today, what the app would need to measure it
  (the methodology's own gaps for its section) and when it was last marked
  checked, with Mark checked (`manualContext` in `lib/todo.ts`, the
  Decision Log entry on `manual:<rule>`). Hamza, 1 Dec 2026: "it should
  show me more context to truly understand it and to actively resolve
  it", "make this a general rule as well for all checks", "and also for
  the Yours to check". The search palette (`Palette` and `SearchButton` in
  `components/app/palette.tsx`, client; `paletteResults` in the pure
  `lib/palette.ts`) opens on ⌘K or Ctrl+K, the top bar's Search and the
  phone title bar's magnifier: the tickers held, watched and traded
  (`tickerEntries`, each to `companyHref`), the person's own screens and
  Settings, the methodology's rules (`ruleEntries`, Methodology at
  `#rule-<id>` in Checks, else Rules), and anything else to the Companies
  search (`companiesSearchHref`, `/companies?q=`); matched in the browser,
  sent nowhere, no amount in an entry. `npm run check:screens`.

- **Dividends: a screen of its own, first for an income methodology**
  (Hamza, 19 Oct 2026, after Snowball's). `/dividends` (`lib/dividends.ts`,
  pure: `dividendsOf(book, today)`) reads the listed holdings and the
  ledger: projected income from the filings' `dividend_yield_pct` times the
  value (else what the ledger received in the last twelve months), the
  yield and the yield on cost, received in the last twelve months against
  the twelve before, by month and by year, the next twelve months' payments
  from each payer's months in the ledger (a payer with no history is named
  as undated), and a safety score per payer (`safetyOf`, `SAFETY_TESTS`:
  payout, years raised, five-year growth and a yield not stretched, 25
  points each, `SAFETY_MIN_TESTS` read or none; bands in `SAFETY_BANDS`
  with their word beside the colour; the app's own, from the filings). The
  slots are `dividend_*` in `lib/ontology.ts`, shown `dividends`
  (`paysDividends(book)` or a dividend methodology); `dividendFocused` in
  `lib/screens.ts` (a figure or class reading a dividend field, a
  transactions filter on `kind = dividend`, or the name or summary about
  dividends or income) moves the screen right after Holdings in
  `screensOn`, which the menu (`navFor` follows that order) and the phone
  tabs follow, and shows `dividend_glance`, its tiles on the Dashboard
  before the return chart, unless a headline figure already reads the
  dividends (`readsDividends`). The dividends come from the Flex statement's
  Cash Transactions (`cashTransactionsOf` in `lib/adapters/ibkr-flex.ts`:
  dividends and payments in lieu, the tax withheld on them, interest and
  fees in base at the row's rate, the detail rows over the summary;
  deposits and withdrawals by their sign, which `navIndex` and
  `moneyWeighted` in `lib/performance.ts` take out of the account's change,
  so money added is never a gain), which the Flex guide asks for; without them the
  projected figures stand and the page says what to tick. Grouped columns
  are `ColumnGroups` (`components/charts/column-groups.tsx`).
  `npm run check:exposure` and `npm run check:options` hold it.

- **Performance reads its figures through the methodology, on request**
  (Hamza, 23 Oct 2026: beside alpha, TWR and the rest, what each means in
  the context of the methodology, pressed for). Slot `perf_insights`
  (`lib/perf-insights.ts`, pure; `lib/perf-insights-run.ts`;
  `components/performance/insights.tsx`): `perfFacts` writes each card's
  figures as lines in percent and ratios (`INSIGHT_CARDS`: returns, irr,
  alpha, risk, drawdown, days, look_through, by_holding; the last two from
  `lookFacts` on the Look-through's groups and holdings, Hamza, 24 Oct
  2026), `methodologyLens` the methodology's name,
  classes, rules and tests, and one call on the person's own provider
  (`insightsRequestBody`, `record_insights`) returns an overall line and one
  reading per card with a tone (`INSIGHT_TONES`) and up to three sections.
  `parseInsights` drops a card not sent or read twice, a reading quoting a
  figure its card does not show (`figuresNotGiven`) and a section the
  methodology lacks, item by item, so one malformed reading (a fourth section, items sent as JSON text) costs that reading alone and a cut answer says so. The Look-through card carries `againstLines`: `againstFund` in `lib/look-through.ts` (pure) sets the book against the fund the methodology names (`comparisonFund`: its first benchmark the look-through reads, else SPY, else QQQ) on each figure, the figures being the fields its classes and figures read (`lookThroughFields`) in the ontology's units, which way the classes' own tests want it (`classFilters`: all upward, higher; all downward, lower), where the book stands, each class's average against its test, and the `MAX_PULLS` holdings pulling it the wrong way, each one's share of the book's reading times its distance from the fund, so the pulls add up to the gap; drawn as Against SPY, by your classes under the look-through (Hamza, 24 Oct 2026). Kept in the vault's `perf_insights` file with the
  windows read; `insightsCurrent` hides them when the page shows other
  windows or a later day. Each reading sits under its card (`InsightNote`),
  the overall and the button at the top (`InsightsBar`). No amount is
  sent; a holding goes only by symbol, class and weight in percent, at
  most `MAX_LOOK_HOLDINGS`. The demo shows `data/samples/perf_insights.json`, made by
  no model. `npm run check:performance`.
