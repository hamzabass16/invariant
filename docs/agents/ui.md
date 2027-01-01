# Look, layout and interaction

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **Design:** see DESIGN.md. Obsidian and platinum (Hamza, 11 Nov 2026):
  near-black with platinum type, platinum the only action colour, one flat
  surface with no cards or layers, Newsreader for titles and labels, Plex
  Mono for every figure.

- **Two layouts:** iOS patterns below 1024px (tab bar: Dashboard, Holdings,
  Performance, At the Close, More; the first three `tab` screens in the order
  `screensOn` gives, so Dividends takes Performance's place when a
  methodology puts it first, then At the Close, `LAST_TAB` in
  `components/app/nav-items.ts`, in Earnings' place; Hamza, 23 Oct 2026), a menu at the top of the page at 1024px and
  up (`components/app/top-bar.tsx`; Hamza, 19 Oct 2026: not a sidebar): the
  brand, then every screen under one of six places, always in this order,
  each a menu opened on hover or focus (`NAV_GROUPS` and `groupNav` in
  `components/app/nav-items.ts`; Hamza, 4 Nov 2026, replacing the 19 Oct
  Portfolio, Markets, Research, Rules and reviews): Today (Dashboard,
  Notifications, At the Close), Book (Holdings, Performance, Dividends,
  Trades, Options, Fixed income, Private funds, Real estate, Statements),
  Research (Companies, Watchlist, Theses, Earnings, Research, Analyst,
  Agents), Markets (Macro, Calendar, Screener, Top funds, Community; split
  from Research, Hamza, 6 Nov 2026: "too many pages to choose from"), Rules
  (Methodology with its Evaluation view, `extras`, Triggers and kill
  signals, Trade check, Decision Log, Methodology to-do) and Reviews (Reviews
  and Recap, Hamza, 16 Dec 2026, named Recap 19 Dec 2026); the
  person's order holds within a place, a place with one screen on draws it
  alone (Reviews), no More, and a screen no place names stays alone after
  them; then the search (`SearchButton`, below), the portfolio selector
  (`PortfolioMenu` in `components/app/top-menus.tsx`: one portfolio is
  named and offers no choice, `portfolioLabel` in `lib/portfolios.ts`,
  "Hamza's IBKR" for a default-named single account; several offer all
  together, one alone, or the ones ticked put together, `lensFor` saving
  their ids joined by `LENS_JOIN`, `lensIds` reading them back, `lensView`
  laying the union of their accounts under the setup's methodology), Settings, a menu
  opened on hover or focus with Setup and Customise as its tabs, and any
  screen set up once (`under: "more"`; none since Newsletters and the SEC
  contact moved onto Setup's cards, Hamza, 19 Oct 2026) (`SETTINGS`
  and `settingsHrefsFor` in `components/app/nav-items.ts`). The bar
  sits on the page's own ground with one hairline under it (`.top-menu` in
  globals.css; Hamza, 11 Nov 2026). The screen `more` is named Settings: on a phone the More
  tab opens it (`/more`, the same tabs and the boundaries, no Sources
  section); a laptop never links it. Stealth mode (Hamza, 19 Oct 2026) is
  the eye left of Settings and in a phone's title bar (`StealthToggle` in
  `components/app/stealth.tsx`): the `pos_stealth` cookie, read in the root
  layout into `data-stealth` on `<html>`, so the first paint is already
  hidden (globals.css hides the body until masked, two seconds at most);
  `StealthMask` walks the page and every change to it and puts
  `STEALTH_MASK` over each amount `maskMoney` finds (`lib/stealth.ts`,
  pure: a currency sign or code beside a number), text and titles alike,
  the person's own money only (Hamza, 7 Nov 2026): a screen under
  `PUBLIC_PATHS` (`publicPath`) keeps its amounts but those inside
  `data-private` (a holding's value on a company page); any other hides all
  but those inside `data-public` (the S&P 500 heat map, extended hours,
  company news),
  and puts them back when it is switched off. Percentages, counts and
  prices quoted without a currency stay; nothing is sent. What each source holds and since when
  is on Setup, where the IBKR card's state reads Current or Stale (a week).
  At the far right the account menu, the person's initials in a chip
  (`AccountMenu`, `initialsOf`): Account settings (`/account`: the sign-in,
  a password change for an email account, `changePassword` in
  `lib/users.ts`, the theme, sign out), Profile (Setup's Your account),
  Help and support (`/help`), Privacy, Cookies (`/cookies`, public, every
  cookie and local note) and a Dark, Light or System switch; on a phone the
  same links are on the More tab and the selector sits over the page
  (`LensBar`). Navigation shows only the screens `screensOn()` and
  `modulesFor()` switch on.

- **"Did you know?" tips, and the widgets picked and made** (Hamza, 29 Dec
  2026: "within, let's say 5 days after the user first signs in ... this
  pop-up happens, like, oh, did you know that you could add widgets?"). A
  tip (`TIPS` in the pure `lib/tips.ts`) is a feature the first setup does
  not walk through, offered once on the Dashboard `afterDays` after the
  person first used the app (`firstUsed` in the preferences, kept on the
  first Dashboard open by `NoteFirstUse`, else `welcomed`; `firstUsedOf`,
  `tipDue`), never over the Recap card, drawn by `TipDialog`
  (`components/tips/tip-dialog.tsx`: a sheet on a phone, a card from 640px)
  with Show me how and Not now, either answer kept in `tipsSeen`
  (`answerTipAction`, `withTipSeen`) so it does not come back; `tipFor` in
  `lib/tips-run.ts` leaves the phone widgets tip out once a widget key is
  live, and offers nothing when the registry cannot be read. The demo shows
  one only at `/?tip=<id>` and keeps nothing. Hamza picked all eight (29 Dec
  2026: "Add all the tips, but make sure the tips don't show if the user has
  already done them"): `connector`, `phone_widgets`, `push`, `newsletters`,
  `search_stealth`, `agent_key`, `thesis_pdf`, `practices`, `community`, by
  their days; one at most every `TIP_GAP_DAYS` after the last answered
  (`tipAnsweredOn`); each with its test in `DONE_BY` in `lib/tips-run.ts`
  (the connector's consent counted, else anything the person's Claude wrote;
  a live key of each kind; a device turned on; a digest or forwarding
  confirmed; a research document kept; a practice on; a card shared), a
  deployment that cannot do it counting as done, a test that fails skipping
  the tip that day. The search tip is the browser's to drop (`deviceDone`,
  `SEARCHED_NOTE` kept by the palette, with the stealth cookie seen). It opens `/widgets`: every widget to pick from
  (`widgetGallery` in the pure `lib/widget-gallery.ts`, drawn from made-up
  figures and said so), then how to make them: Scriptable for the
  portfolio (the script, the key, `ScriptableSteps`, shared with Account
  settings), or Claude's own widgets for public figures alone, since they
  cannot use a connector for a person's money and hold no key
  (`claudeWidgetPrompt`: the indices, and the day's move of the tickers held
  and watched, no amount; words the person pastes into the Claude app,
  nothing sent). `npm run check:screens`.

- **A chart is drawn alone, with no Chart / Table switch** (Hamza, 25 Dec
  2026: "just stick with the chart ... remove those toggles, those
  options ... throughout the app"). `ChartFrame` in
  `components/charts/frame.tsx` draws the title, the legend and the chart;
  its `table` is kept in a clipped `sr-only` box for a screen reader and
  never drawn. A table that holds figures its chart does not show keeps a
  folded Table row under the chart, never a switch (Hamza, 25 Dec 2026:
  "Keep rows"): the income flow (`foldTable` on `ChartFrame`: the margins
  and growth its compact phone drawing leaves out), the value map (the PEG
  and both growth bases), credit stress (interest cover) and the
  Evaluation's bars. The Screener's Table is one of its views, not a
  chart's table, and stays.
  `npm run check:screens`.

- **Lists of things are grids** (Hamza, 19 Oct 2026; drawn as one ruled grid,
  not cards, since 11 Nov 2026: "no cards ... no layers"): `ListSection
  grid` lays its rows out as cells, one to a row on a phone, two from 640px,
  three from 1024px; the rows keep their markup (`ListRow`, `ListLinkRow`, a
  block link) and `.grid-cards` in globals.css turns each into a cell of one
  hairline grid on the page's ground (the label on top, wrapping; the figure
  large at the foot; the chevron gone).
  Holdings, the watchlist, fills, lots, rotations, companies traded, people,
  decks, studies, Decision Log entries, notices, reviews, newsletters,
  senders, options, comparables, fixed-income
  lines, accounts and documents are grids; settings rows, forms and
  label-and-value rows (fundamentals, dates, caps, aggregates) stay rows,
  and so do a holding's triggers and its rules (Hamza, 23 Oct 2026).
  A page in two columns is `.flow-cols` with each column's sections in a
  `.flow-col` (globals.css): the sections flow down the first column and
  on into the second, each kept whole, so no column ends long before the
  other, and a card grid inside keeps two to a row (Hamza, 23 Oct 2026:
  never a long card beside empty space).
  The Theses screen's own grid is `components/theses/thesis-grid.tsx`.
  A card left alone on a grid's last row sits centred (Hamza, 19 Oct 2026):
  `.pair-grid` (two from 1024px), `.pair-grid-md`, `.pair-grid-sm` and
  `.trio-grid` in globals.css split each column in two so the lone card
  starts half a column in; a card that spans the row keeps it. A grid's
  only card fills the row, and two cards on a three-column row share it
  (Hamza, 19 Oct 2026).
  No screen leaves a side empty beside its content from 1024px (Hamza,
  3 Dec 2026: "there should never be black space like this ... one text
  is on one side and it's black on the other side"): a section that runs
  long goes under both columns, across the page, rather than in one of
  them; a long report reads in two columns (`.report-cols`); small groups
  sit side by side. `emptySides` in `scripts/fill-audit.ts` cuts the main
  column into twelve and fails the smoke run on five or more empty
  columns at a side for 320px or more; `SMOKE_WIDE=1` adds 1920px.

- **A card that states a market figure places it on a range** (Hamza, 19 Oct
  2026, after Pebble's risk cards): `MarketDef.scale` in `lib/markets.ts`
  gives an indicator a theoretical scale (the VIX 10 to 50, lower better;
  the yields 0 to 6; the curves −2 to 3 or 4, with no better end, since a steeper curve is not better by itself; the recession
  probability 0 to 100, lower better; ...), `rangeOf` falls back to the
  indicator's own year's low and high, and `marketRangeOf` reads a figure's
  recipe (a level, a change on a symmetric scale, better in the
  indicator's own direction or in none, the range position 0 to 100). `RangeBar` (`components/dashboard/range-bar.tsx`) draws the gradient
  track, the marker, the ends, which way is better and the rule's limit as a
  tick; `FigureTile` and `FigureView` take `markets` and `signal`, so the
  tone follows the rule's reading. Status colours never become a series.

- **A greeting when the person comes back, never while they use the app**
  (Hamza, 4 Nov 2026: "it should greet the user back").
  `components/app/greeting.tsx` covers the screen only when the app opens or
  comes back into view, never on a timer, and never within `AWAY_MS` (a
  quarter hour) of the last tap, key or scroll on the device
  (`pos:last-active`, written as they happen and when the page is left);
  past that, on the first open on a device, on a launch after the app was
  quit (a load that is not a reload and finds no note of this window in
  sessionStorage, `isLaunch`; Hamza, 15 Oct 2026), or once `GREETING_GAP_MS`
  (an hour) has passed since the last greeting (`shouldGreet` in the pure
  `lib/greeting.ts`). Good morning, afternoon or evening by the device's own
  clock, happy earnings season from the 10th of the month after a quarter
  ends to the 20th of the next, and the person's next quote (`nextQuote`:
  one never shown first, in a fixed walk through the list Hamza approved on
  15 Oct 2026, else the one shown longest ago, so none comes round before
  every other has shown). The record is theirs, not the device's: the
  preferences' `quotesShown` (`withShown`, written by
  `noteQuoteShownAction` in `app/(app)/greeting-actions.ts` behind the
  greeting, never over a vault that could not be read), laid with the
  device's own `pos:quotes-shown` (`mergedShown`), so every device takes
  the next one. A quote shows its words and who said it, never a source; a
  line no one can be shown to have said shows its words alone; a satirical
  line carries the moment it came from. The demo greets no one by name and
  keeps its record on the device. A new quote is added only with Hamza's
  approval.

- **Customisation never touches a methodology.** Screens are put in order by
  dragging a grip on Customise (arrow keys too; `reorderNav` saves a
  permutation of what is shown, else refuses); by default Triggers and kill
  signals sit last, before Settings (Hamza, 15 Oct 2026). A screen
  the saved order does not name (added to the app, or switched on, after the
  save) sits right after the screen the skeleton puts before it (`orderNav`
  in `lib/preferences.ts`; Hamza, 18 Oct 2026), never at the bottom. Theme,
  screen order, headline
  tiles, a person's own figures and their records live in `preferences` and
  `records` in their vault (`lib/preferences.ts`); a custom figure is a recipe
  like any other, shown in its own section.

- **Every action says it worked.** A form or button runs through
  `ActionForm`, `ActionButton` or, for a file, `FileAction` (one button that
  opens the picker and reads the file; the file's name shows only while it
  is read): on success each draws a check with a word (`DoneMark`,
  `components/app/done-mark.tsx`), and a result that lives on another screen
  opens it after the mark (`doneHref`). An error is a sentence beside it.
  A trip to the server that fails (the network not back after sleep, a
  deployment since the page opened, a function past its time) is a sentence
  too, never thrown into the page (Hamza, 23 Oct 2026): every action goes
  through `reach` (`components/app/reach.ts`; `reached` for
  `useActionState`, `stamped` uses it, `quietly` for a background look tried
  again later), the kinds and words in the pure `lib/reach.ts`. A screen
  that fails anyway draws `PageFailed` (`app/(app)/error.tsx`,
  `app/global-error.tsx`), never Next's page: it reloads by itself, once a
  minute at most, when a reload mends it, and otherwise says what failed.
  `npm run check:screens`.

- **Every screen says how fresh it is.** Under each title a badge
  (`components/ui/freshness.tsx`; kinds and rhythms in the pure
  `lib/freshness.ts`): Live, green and pulsing, while the US market is open
  on a screen that lays live prices; At the close; Daily for a book fetched
  every morning, amber with the reason when the last fetch failed and never
  Uploaded for that (`bookFreshness`; a failed morning Flex fetch is asked
  again on opening, `retryFlexOnOpen`; Hamza, 27 Oct 2026); Uploaded; Weekly; the demo's Snapshot. Past its rhythm it
  turns amber. `ScreenFreshness` reads the workspace's `fresh`. Each card
  carries its own badge (`FreshBadge compact`: a chart's `badge`, a tile's,
  a list's trailing), Live only where its own figures are live (Hamza,
  15 Oct 2026). Everything that can be live is live (Hamza, 16 Oct 2026):
  a live card's badge never changes kind at the bell; shut, it stays Live
  with "Markets have closed" and the date beside it (`asClosed` in
  `lib/freshness.ts`), never Daily or At the close. The headline tiles a
  price moves (`readsPrices` in `lib/screens.ts`) are recomputed in the
  browser on the person's own book repriced with the quotes already read
  (`repriceHoldings`, then the same `contextFor` and `computeFigure`; the
  live path never reads the vault, the guard holds it), and the positions
  table on Holdings by `livePositions` (`lib/live.ts`), both every 30
  seconds in market hours.
