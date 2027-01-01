# Platform: modules, models, jobs, the morning refresh, alerts and time

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **The software fixes itself; the operator merges** (Hamza, 4 Nov 2026).
  What the app learns from everyone is counted in the registry
  (`lib/improvements.ts` pure, `lib/improvements-run.ts` server-only):
  `improvement_signals` (a key from the kind and the normalised words, the
  kind `gap` or `rating`, the words at most `MAX_SIGNAL_WORDS`, the number
  of people, first and last seen) and `improvement_votes` (the signal and the
  keyed fingerprint `meterKey`, never the address). A confirmed methodology's
  gaps are signals (`gapSignals`: what is missing and what was asked,
  `scrubWords` masking money and taking out runs of five digits or more), and
  a finding rated not useful is one per reason (`ratingSignals`: the agent,
  `ratedStep` and the `WRONG_REASONS` reason, never the finding, the note or
  the company), and a figure the filings reader missed although the filings
  carry its line under a concept it does not read (`readerSignals`, kind
  `reader`, from the report's `fundamentalsNotes` when `withDecks` reads it
  through: the field and the standard concept names alone). Recording never fails the action it rides on. Help improve
  Invariant on Account settings (`improve` in the preferences, on by
  default, `recordsSignals`) switched off records nothing and deletes the
  person's votes (`forgetSignals`); the demo records nothing. A weekly
  Claude Code routine (`docs/SELF_FIX.md`, its prompt) reads the commonest
  through the Neon connector, makes at most two ontology, recipe or agent
  changes with a check case, runs every check and opens each as a pull
  request labelled `self-fix` (`SELF_FIX_LABEL`); it never merges and never
  reads a person's data. `/ops` lists the signals (`topSignals`,
  `rankSignals`: people, then the most recent) and the open self-fix pull
  requests with their checks (`checksWord`), each merged (squash, at the
  head shown) or closed there by an operator, each confirmed
  (`app/ops/actions.ts`); `lib/github-ops.ts` alone calls GitHub, on
  `OPS_GITHUB_TOKEN` and `OPS_GITHUB_REPO`, which the guard holds; without
  the token the page links GitHub. `npm run check:agents`.

- **Pure logic in pure modules:** `lib/setup.ts`, `lib/ontology.ts`,
  `lib/recipes.ts`, `lib/methodology.ts`, `lib/screens.ts`,
  `lib/screen-data.ts`, `lib/decisions.ts`, `lib/trade-check.ts`,
  `lib/performance.ts`, `lib/trades.ts`, `lib/todo.ts`, `lib/library.ts`, `lib/holdings.ts`, `lib/positions.ts`, `lib/options.ts`,
  `lib/exposure.ts`, `lib/flex.ts`, `lib/adapters/*`, `lib/markets.ts`, `lib/property-watch.ts`,
  `lib/preferences.ts`, `lib/report.ts`, `lib/review.ts`, `lib/class-register.ts`, `lib/ontology-graph.ts`, `lib/parity.ts`, `lib/synthetic.ts`,
  `lib/draft-prompt.ts`, `lib/research.ts`, `lib/edgar-facts.ts`,
  `lib/research-prompt.ts`, `lib/analyst.ts`, `lib/model-provider.ts`, `lib/connections.ts`,
  `lib/statements.ts`, `lib/inbox.ts`, `lib/correlation.ts`, `lib/market-day.ts`, `lib/treemap.ts`, `lib/macro-sources.ts`, `lib/economies.ts`, `lib/donut-layout.ts`, `lib/compose-book.ts`, `lib/nport.ts`, `lib/look-through.ts`, `lib/alerts.ts`, `lib/review-pdf.ts`, `lib/review-html.ts`, `lib/newsletters.ts`, `lib/market-recap.ts`, `lib/custom-data.ts`, `lib/earnings.ts`, `lib/earnings-call.ts`, `lib/deck-brief.ts`, `lib/earnings-deck.ts`, `lib/portfolios.ts`, `lib/brokers.ts`, `lib/live.ts`, `lib/return-chart.ts`, `lib/freshness.ts`, `lib/mcp.ts`, `lib/mcp-tools.ts`, `lib/mcp-auth.ts`, `lib/greeting.ts`, `lib/dcf.ts`, `lib/theses.ts`, `lib/community.ts`, `lib/thesis-review.ts`, `lib/figure-range.ts`, `lib/company-news.ts`, `lib/portfolio-pe.ts`, `lib/holding-made.ts`, `lib/dividends.ts`, `lib/valuation-history.ts`, `lib/company.ts`, `lib/stealth.ts`, `lib/podcasts.ts`, `lib/thesis-hunter.ts`, `lib/thesis-pdf.ts`, `lib/push.ts`, `lib/reach.ts`, `lib/investigate.ts`, `lib/reaction-history.ts`, `lib/bull-bear.ts`, `lib/thesis-scorecard.ts`, `lib/watchers.ts`, `lib/screen-words.ts`, `lib/mcp-research.ts`, `lib/screener-table.ts`, `lib/forward.ts`, `lib/peers.ts`, `lib/watch-reference.ts`, `lib/earnings-email.ts`, `lib/agents.ts`, `lib/research-agent.ts`, `lib/methodology-evaluation.ts`, `lib/value-map.ts`, `lib/perf-insights.ts`, `lib/econ-exposure.ts`, `lib/event-history.ts`, `lib/event-sensitivity.ts`, `lib/calendar-agent.ts`, `lib/macro-report.ts`, `lib/macro-deck.ts`, `lib/metric-info.ts`, `lib/models.ts`, `lib/deployment.ts`, `lib/time.ts`, `lib/jobs.ts`, `lib/log.ts`, `lib/planner.ts`, `lib/lens-agents.ts`, `lib/custom-agents.ts`, `lib/printed-figures.ts`, `lib/extended-hours.ts`, `lib/resonance.ts`, `lib/palette.ts`, `lib/cite.ts`, `lib/licences.ts`, `lib/improvements.ts`, `lib/credit-stress.ts`, `lib/flow-notes.ts`, `lib/calendar-links.ts`, `lib/plans.ts`, `lib/clubs.ts`, `lib/open-rules.ts`, `lib/invariant-skill.ts`, `lib/zip-store.ts`, `lib/receipts.ts`, `lib/fund-creeds.ts`, `lib/methodology-versions.ts`, `lib/shadow.ts`, `lib/public-calls.ts`, `lib/badge.ts`, `lib/mentors.ts`, `lib/ask-claude.ts`, `lib/etf-flows.ts`, `lib/flows.ts`, `lib/portfolio-grid.ts`, `lib/ecosystem.ts`, `lib/company-core.ts`, `lib/db-usage.ts`, `lib/wake.ts`, `lib/fund-prices.ts`, `lib/yahoo-fundamentals.ts`, `lib/wrapped.ts`, `lib/agent-keys.ts`, `lib/agent-notify.ts`, `lib/notify-setting.ts`, `lib/agent-guides.ts`, `lib/corporate-actions.ts`, `lib/widget.ts`, `lib/widget-script.ts`, `lib/tips.ts`, `lib/widget-gallery.ts` import nothing server-only. `lib/analyst-graph.ts`, `lib/judgement.ts`, `lib/rule-packs.ts`, `lib/marketplace.ts`, `lib/open-data.ts`, `lib/households.ts` hold no key and make no network call of their own;
  `lib/analyst-graph.ts` is the analyst's tool loop over a `send` the caller
  injects, not for client components.
  `lib/workspace.ts`, `lib/vault.ts`, `lib/review-page-run.ts`, `lib/review-pdf-run.ts`, `lib/agent-ledger.ts`, `lib/agents-run.ts`, `lib/model-catalog.ts`, `lib/user-drive.ts`,
  `lib/google-user.ts`, `lib/methodology-draft.ts`, `lib/analyst-agent.ts`,
  `lib/edgar.ts`, `lib/markets-feed.ts`, `lib/property-watch-run.ts`,
  `lib/ibkr-flex.ts`, `lib/snaptrade-api.ts`, `lib/etoro-api.ts`, `lib/filings-run.ts`, `lib/daily-sync.ts`, `lib/report-run.ts`, `lib/report-mail.ts`, `lib/registry.ts`,
  `lib/pdf-text.ts`, `lib/statements-run.ts`, `lib/inbox-mail.ts`, `lib/inbox-run.ts`, `lib/benchmarks-run.ts`, `lib/alerts-run.ts`, `lib/market-recap-run.ts`, `lib/custom-data-run.ts`, `lib/podcast-feed.ts`, `lib/podcasts-run.ts`, `lib/thesis-hunter-run.ts`, `lib/thesis-pdf-run.ts`, `lib/push-send.ts`, `lib/notifications-run.ts`,
  `lib/inbox-tag.ts`, `lib/mcp-run.ts`, `lib/earnings-run.ts`, `lib/earnings-call-run.ts`, `lib/theses-run.ts`, `lib/thesis-review-run.ts`, `lib/company-news-run.ts`, `lib/company-run.ts`, `lib/words-run.ts`, `lib/mcp-research-run.ts`, `lib/research-agent-run.ts`, `lib/methodology-evaluation-run.ts`, `lib/perf-insights-run.ts`, `lib/study-run.ts`, `lib/calendar-run.ts`, `lib/calendar-agent-run.ts`, `lib/macro-report-run.ts`, `lib/catch-up.ts`, `lib/jobs-run.ts`, `lib/rate-limit.ts`, `lib/hosted-model.ts`, `lib/model-meter.ts`, `lib/improvements-run.ts`, `lib/github-ops.ts`, `lib/clubs-run.ts`, `lib/beta-run.ts`, `lib/fund-creeds-run.ts`, `lib/open-data-run.ts`, `lib/public-calls-run.ts`, `lib/judgement-run.ts`, `lib/ask-claude-run.ts`, `lib/etf-flows-run.ts`, `lib/flows-run.ts`, `lib/zip-read.ts`, `lib/ecosystem-run.ts`, `lib/company-core-run.ts`, `lib/neon-usage.ts`, `lib/wake-run.ts`, `lib/yahoo-fundamentals-run.ts`, `lib/wrapped-run.ts`, `lib/agent-keys-run.ts`, `lib/widget-run.ts`, `lib/tips-run.ts` and `lib/auth.ts` are server-only.

- **One request shape, any provider.** Every prompt module writes the
  Anthropic Messages shape; `lib/model-provider.ts` (pure) translates it to
  and from an OpenAI-compatible endpoint, so every parser reads one shape.
  The calls are made in `lib/methodology-draft.ts` (`callModel`) and, for
  the analyst, `lib/analyst-agent.ts` alone; the guard holds that. What
  only Claude can do here (read a PDF, search the web) is refused on another
  provider with a sentence saying what to do instead, never attempted.
  `npm run check:model` holds the translation. A turn Claude pauses mid-search (`pause_turn`) is sent back as its own turn and the parts read as one answer (`continuedRequest`, `joinedResponses`, `PAUSE_TURNS`, in `callModel`; Hamza, 29 Oct 2026). A web search's citation markup written into an answer (`<cite index="...">`) is dropped with its words kept, from every answer `callModel` returns, every vault read and every shared figure read (`withoutCiteTags` and `withoutCiteTagsDeep` in the pure `lib/cite.ts`; Hamza, 3 Dec 2026: a notification showed it). On a Claude key every call is
  sent with its prompt cached (`withPromptCache`, applied in `callModel`: a
  breakpoint on the system prompt, the automatic one on a conversation, the
  analyst's turns included; Hamza, 24 Oct 2026), and the agents' cost counts cache writes and reads. The synthetic loop reads the
  same two provider kinds from `.env.local`, so an open model is scored
  against Claude on the same personas before anyone is told it is enough.

- **One notification after each close** (Hamza, 20 Oct 2026). Notifications
  carries On this device (`PushCard`, `components/notifications/push-card.tsx`):
  Turn on registers `public/sw.js`, asks the browser and keeps the push
  address and keys in the vault's `push` file (`lib/push.ts`, pure, at most
  `MAX_DEVICES`); Send a test and Turn off. An iPhone sends them only to the
  app added to its Home Screen (`app/manifest.ts`), and the card says so.
  The evening run (`runEveningRead`) checks the alerts and sends one
  notification per session, on the close's own day in New York, to each
  device (`sendCloseRecapInto` in `lib/push-send.ts`, Web Push signed with
  `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`): the count and the three most
  pressing titles of what fired in the last `RECAP_DAYS` and was not told
  before (`recapItems`, `closeRecap`), every amount masked (`maskMoney`);
  nothing new, nothing sent. A device the push service says is gone is
  removed. The demo sends nothing. `npm run check:screens`.

- **A document that cannot be read never looks empty.** A Drive file that
  fails its schema throws a sentence (`SyncError`); a screen with no figures
  says what it is waiting for.

- **The figures refresh every morning.** The cron (`/api/cron/reports`, 06:00
  UTC) first runs the morning refresh (`lib/daily-sync.ts`) for every
  enrolment: the IBKR Flex statement through the Flex Web Service
  (`lib/ibkr-flex.ts`, the only file that names it) with the person's own
  token and query id from their vault (`connections`), then the brokers on
  their own SnapTrade and eToro keys, then the statements
  inbox for anyone who sends statements by email, then every listed
  holding's filings (`lib/filings-run.ts`), then, every morning
  (`REFRESH_HOURS`; Hamza, 24 Oct 2026: no button), SPY's and
  QQQ's look-through (`lib/benchmarks-run.ts`: each fund's latest N-PORT
  report from EDGAR, `lib/nport.ts`, and the largest companies' filings,
  averaged by `lib/look-through.ts` over the fields the methodology's
  classes and figures read; a company's figures come from the person's
  filings, else the registry's shared `company_figures`, else one SEC read). A source that fails keeps its
  last good copy and writes a sentence to the vault's `sync` file, which
  Setup shows; the token is never shown, logged or echoed. IBKR's Flex codes
  are read as IBKR lists them (`describeFlexError` in `lib/flex.ts`; Hamza,
  29 Dec 2026: an expired token, 1012, read as "mistyped or revoked" for nine
  days): a statement not ready or a busy server (`FLEX_WAIT_CODES`, 1018) is
  asked again in the run; a refusal (`FLEX_REFUSED_CODES`: expired, invalid,
  address, query, account, inactive, too many failures) is kept with its
  `code` on the sync line, holds the evening and on-open fetches until a new
  token is kept (`flexHeld`; the morning still asks once a day), and is an
  alert keyed `flex:` (`flexNotices`), as is any other failed fetch that day
  (`flexFailure`), each saying where IBKR shows the expiry and how to replace
  the token (`FLEX_CHECK_WORDS`). IBKR does not say when a token expires, so
  the app keeps `expiresOn` beside it: one year from the day kept
  (`flexYearOn`, the form's default and the guide's choice), else the day
  typed from IBKR; `FLEX_EXPIRY_WARN_DAYS` (5) before it is an alert, a token
  with none kept asks once (`flex:no-expiry`), and Keep the token's expiry
  (`saveFlexExpiryAction`) records it without the token (Hamza, 29 Dec 2026:
  "5 days before it expires ... please extend it"). The reviews are
  built after it. The evening run asks IBKR again for anyone whose book is
  older than the session that closed (`fetchFlexEvening`, `flexEveningDue`
  in the pure `lib/connections.ts`) and keeps the statement only when it is
  newer, so a trade made today shows tonight when IBKR has made the
  statement, else at the morning refresh (Hamza, 17 Oct 2026). Every fetch
  and upload goes through `keepHistory` (`lib/holdings.ts`, pure): a Flex
  query covers a year at most, so the kept book's account values and ledger
  rows before the new statement's first day carry over, same source and
  accounts only, and an older statement uploaded later only lends its
  history (Hamza, 19 Oct 2026). The statement just read wins over the dates
  it covers, so a year uploaded again replaces what was kept for it, and the
  value series starts on the first day with money in it (`fromFirstValue`).
  Transfers (the Flex query's Transfers section, `transfersOf` in
  `lib/adapters/ibkr-flex.ts`) are deposits and withdrawals at their value in
  base; a statement whose Change in NAV counts flows its rows do not list
  keeps the gap on `series.unlisted` (`unlistedFlowOf`), and the upload and
  Performance say so (`unlistedSentence` in `lib/holdings.ts`). A series
  figure over `nav` reads the time-weighted index (`navIndex`), never the raw
  value. SPY and QQQ keep five years of closes (`years: 5`). Someone with no review schedule enrols with the cadence
  `none`. `npm run check:import` holds the shapes.

- **Scheduled runs are jobs, one per person** (Hamza, 2 Nov 2026, after the
  plan in `docs/ARCHITECTURE.md` and ADR 0002). Each cron reads what is the
  same for everyone first (the session, the economies, the screener's
  shared companies), then `runAsJobs` in `lib/jobs-run.ts` (server-only)
  enqueues one row per enrolment in the `jobs` table (`dedupeKey`: the kind,
  `who` of the address, `runSlot`; a second cron in the same run enqueues
  nothing) and starts `WORKERS` workers, each a POST to `/api/jobs/run`
  with `CRON_SECRET`, its own function, which takes due jobs with `for
  update skip locked` until its start window is up (`drain`). A job runs the
  same steps the run loops take for one person (`morningSyncFor`,
  `reportsFor`, `alertsFor`, `eveningFor`, `huntThesesInto`, the screener's
  and funds' share), in the person's zone; a sentence a step returns is the
  person's, a throw is retried after `BACKOFF_MINUTES` up to
  `MAX_ATTEMPTS`, a job past `EXPIRE_HOURS` is expired, a lock past
  `LOCK_MINUTES` is claimed again. On Vercel Pro (Hamza, 4 Nov 2026; ADR
  0008) the crons and workers take 800 seconds and the dispatcher
  (`/api/cron/dispatch`, at six past every hour since 25 Nov 2026, a
  minute after the reviews' run so the database wakes once, Hamza: the
  minute's dispatcher kept the free database awake and ran its month's
  compute out on 22 Nov; `dispatch` and `queueState` in
  `lib/jobs-run.ts`) starts `workersToStart(due, busy, DISPATCH_CAP)`
  workers for the jobs due and not being run, so a job a run left behind
  waits an hour at most; a retry is taken by the worker that set it, which
  waits for it while it falls inside its start window (`retryWait`). The
  results watch and the other crons keep their own times, so what is timed
  to the market is as quick as before. The database's month is drawn on
  /ops (The database this month) and logged once a day by the 05:00 UTC run
  as `db.usage` (`lib/db-usage.ts` pure: `parseNeonProject`, `paceOf`
  against `FREE_CU_HOURS`, `usageWords`; `lib/neon-usage.ts` alone calls
  Neon's API, on `NEON_API_KEY` and `NEON_PROJECT_ID`, which the guard
  holds; without them /ops says what to set). A page no longer asks the
  registry which vault a Google sign-in chose on every request: the kind
  is kept a day in the data cache (`vaultChoiceKind`, `vaultKindTag`,
  cleared by `chooseDrive`, `chooseBucket` and `dropBucket`), and when the
  registry cannot be reached a sign-in with its own folder opens it
  read-only (`READ_ONLY_SENTENCE` on every write), never Welcome. The results watch (`/api/cron/results`,
  every quarter hour, queuing anyone only in `resultsHours`, weekdays
  10:00 to 14:45 and 20:00 to 23:45 UTC, or while `eventWindowOpen`, the
  three hours after a calendar event can be read; kind `results`) reads each person's earnings file alone and, when
  `resultsWatchDue` says a followed company's results are out with no
  release read (the file's `upcoming`, kept by every earnings read through
  `upcomingOf`), reads them and emails the report at once, the app closed
  (Hamza, 4 Nov 2026). No one is queued until something is due (Hamza,
  2 Dec 2026: "remain on the free plan"; `lib/wake.ts` pure,
  `lib/wake-run.ts` server-only): the results watch first asks, with no
  database, the followed companies' results days (company_figures kind
  `results`, under the company alone, kept by every earnings read when they
  change and once a day, `keepWatch`, a row older than `WATCH_KEEP_DAYS`
  dropped by `watchRows`, read into the data cache after the morning run,
  `primeWatch`) and the SEC's filings of those whose hour has come
  (`symbolsToAsk`, `secFilingsOf` on `resultsFilings`: an 8-K with item
  2.02 or any 6-K), and wakes for a filing it has not woken for
  (`resultsWakes`, `firstSeen` keeping each key in the data cache), a
  company the SEC cannot be asked about at its hour, and an event as its
  report can be read and once more `EARLY_RETRY_HOURS` later
  (`eventWakes`, `EVENT_WAKE_HOURS`); the reviews run reads the hour the
  next slot opens (`nextReviewAt`, `reviewsDue`, kept again after each run
  by `primeReviews` and cleared by `enrol` and `keepZone`) and the
  dispatcher when the queue next holds a due job (`queueNextAt`,
  `queueDue`, cleared as a run starts, `forgetQueue`, and kept as it ends,
  `primeQueue`); a hint not kept or not readable wakes the database
  (`hintDue`). The reviews are their own kind, `reviews`
  (`/api/cron/reviews`, five past every hour): only the people whose slot is
  due are queued (`isDue`), so a review goes out at the person's own hour,
  not at the next morning run; a slot claimed by a run that was killed
  (`staleClaim`, `STALE_CLAIM_MINUTES`) is taken back at the next hour
  (4 Nov 2026: the 1 Nov review was claimed, cut off by a timeout and never
  sent). A claim keeps the kinds it has sent (`claimOutcome`, `sentKinds`),
  so a claim taken back, or a run that sent part and failed
  (`partlyOutcome`), sends only the rest (`reclaimable`); Send me one now
  and Send the monthly now mark the slot the schedule would send the same
  review in (`handSlot`, `markHandSent`), so no review goes out twice. The pure rules are `lib/jobs.ts`. Job
  rows keep the address, the kind, the times and the failing sentence,
  never a figure; `KEEP_DAYS` then deleted, and withdrawing deletes them.
  Logs from jobs are JSON lines (`logEvent` in `lib/log.ts`) with `who`, a
  keyed fingerprint, never the address. `/ops` (the addresses in
  `OPERATOR_EMAILS`, else `SHARED_RECAP_TO`; `operatorEmails` in
  `lib/deployment.ts`) and `/api/health/deep` read the last day's jobs,
  never a person. Sign-up codes are limited per address and per network
  (`codeLimit` in `app/sign-up/actions.ts` on `rate_limits`), and a sealed
  value opens with `REPORT_KEY` or `REPORT_KEY_PREVIOUS`, so the key can
  rotate. CI (`.github/workflows/ci.yml`) runs lint, typecheck, every
  check and the build in demo mode on each pull request.

- **Opening the app catches up.** The scheduled runs need the enrolment
  registry; so nothing waits on a button or a cron, opening the app
  (`lib/catch-up.ts`, from the app layout, at most every half hour per
  person across every instance, `firstInWindow` in `lib/wake-run.ts`, asked of the data cache and never the database) reads, after the page is sent and with the
  signed-in person's own vault, the reports after any followed company's
  results (`readEarningsInto`, only what is due; a report written is checked
  for alerts at once) and the filings when they are a day old or a new
  holding has none (`filingsStale` in `lib/filings.ts`), and every three minutes at most the newsletters that reached the inbox, forwarded or the shared recap's (`newslettersOnOpen`; Hamza, 23 Oct 2026), so an open app, which draws itself again every five minutes, shows a recap within minutes of its arrival. A page no one has tapped, typed in or scrolled for `OPEN_PAGE_IDLE_MINUTES` stops drawing itself again until they do (`openPageRefreshDue` in `lib/live.ts`, `RefreshWhileOpen`; Hamza, 4 Dec 2026: a screen left on overnight woke the database every half hour). A reading a little over a limit is clipped to fit (`fitReading` in `lib/newsletters.ts`), never thrown away. A sign-in whose refresh token differs from the one the
  enrolment keeps renews it (`renewAccess` in `lib/registry.ts`, the schedule
  left as it is; Hamza, 22 Oct 2026), so a token Google ended stops the
  scheduled runs only until the person signs in again. "Read results now"
  and "Read filings" stay for an immediate read.

- **Alerts are kept, checked twice a day and emailed once.** Every notice
  the app derives (`noticesFor`: breaches, watches, clocks and dates within
  a week, studies, filings reads; `statementNotices`: a statement waiting or
  unread) and every watchlist level a price has
  reached (`levelNotices`; a level is the person's own, in their records)
  is an alert in the vault's `alerts` file (`lib/alerts.ts`, pure): it
  fires when its condition starts to hold, clears when it stops, and fires
  again only after clearing. `lib/alerts-run.ts` checks every enrolment at
  05:30 UTC (after the refresh and the reports) and 18:00 UTC
  (`/api/cron/alerts`), and "Check now" on Notifications runs the same
  check. What fired today or yesterday and was not emailed goes out in one
  email through `lib/report-mail.ts`; a routine filings read does not.
  Hamza, 1 Dec 2026 (the same reports two and three times): an alert whose
  key was emailed within `EMAIL_AGAIN_DAYS` is not emailed again
  (`toEmail`); a results report's alert is dated by the first day it was
  ready (`readyAt` on the report's `doc`) or the day its stage was reached
  (`stageDay`), never by a later rewrite; a report on a company not held is
  marked sent without an email ("Email held holdings only"); an event with
  no outcome read is no alert; a person's own Community card makes none.
  Each alert is claimed in the registry before the send (`claimMail`,
  `mail_claims`: a keyed fingerprint of the address and the alert, kept
  `MAIL_CLAIM_DAYS`), so checks side by side never send one twice, and a
  report after a company's results goes as its own email
  (`earningsReportEmail` in the pure `lib/earnings-email.ts`,
  `sendEarningsReport`): figures, classes, rules, signals, reaction and
  commentary, its decks linked in Slides and attached as PowerPoint, made
  from the kept report (Hamza, 23 Oct 2026). A
  screen lays today's notices on the kept file without writing it; Mark all
  read and Dismiss write it. A dismissed alert stays dismissed while it
  holds. Mark all read keeps each alert's id in the preferences
  (`notificationsRead`, `readIds`) beside the instant, so a marked alert
  reads quiet while it holds and one that fires later the same day is
  unread; the Notifications list is a client component
  (`components/notifications/notices.tsx`) that hides a dismissed row and
  marks every row read the moment the button is pressed, the vault written
  behind it (Hamza, 19 Oct 2026); Now holds the unread alerts alone and a
  read one that still holds folds under a closed Read row, still there to
  open or dismiss (`unreadNow`, `readNow`; Hamza, 4 Nov 2026). Both are sent to `/api/notifications`
  (`lib/notifications-run.ts`) by `sendNotice`
  (`components/notifications/send.ts`), one at a time and kept alive past
  leaving the page, never as a server action or inside a transition, since
  React holds the next screen until a pending transition ends (Hamza,
  23 Oct 2026); the menu's badge follows the count the page announces
  (`announceUnread`, `useBadges` in `components/app/unread.ts`) until the
  layout is drawn again. A Drive file this instance just wrote is
  read back as written until Drive's listing, a search that catches up a
  few seconds after a write, names the new time (`written` in
  `lib/user-drive.ts`). `npm run check:screens` holds the reconciling and
  the email.

- **The person's own time, never a city written in** (Hamza, 28 Oct 2026).
  Every day and clock time is read in the zone the person's device reports
  (`lib/time.ts`: `localDay`, `localTime`, `localMoment`, `atUtcHour`,
  `currentZone`; never `new Date().toISOString().slice(0, 10)`).
  `ZoneCookie` (`components/app/zone-cookie.tsx`) keeps the browser's zone
  in the `pos_tz` cookie and refreshes when it changes; on the server
  `lib/zone.ts` reads it from the request Next serves, else Vercel's
  `x-vercel-ip-timezone`, else `FALLBACK_ZONE` (UTC); `instrumentation.ts`
  and the root layout load it. A scheduled run holds each person's zone
  for their turn (`enterZone`, `withZone`) from their enrolment's
  `schedule.zone`, which opening the app keeps on the browser's zone
  (`keepZone` in `lib/registry.ts`, `keepZoneOnOpen` in `lib/catch-up.ts`);
  Reviews asks for no zone (`defaultSchedule`). A time a cron runs at is
  shown on the person's clock (`atUtcHour`), "your time".
