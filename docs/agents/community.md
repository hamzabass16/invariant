# Community, clubs and the moat

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **Community: follow others' theses and see their portfolios** (Hamza,
  18 Oct 2026; laid out after Blossom, 6 Nov 2026: a feed, `communityFeed`,
  of each shared thesis, a card's weight moves, `moves` on `changed` in
  percent before and after, or the card itself, For you or Following, a
  search by person or ticker as a typeahead (Hamza, 4 Dec 2026: "the closest match to what im typing"; `PeopleSearch` in `components/community/people-search.tsx`, client, on `suggestionsFor` and `searchEntries`, handles, names and tickers alone, matched in the browser; `searchScore`, `wordScore` and `tickerScore` rank a handle or name by exact, start, a word's start, inside, letters in order, then a typo by `editDistance`, a ticker only exactly or by its start, and the submitted search, `matchesSearch`, reads the same, closest first); Most held from the index and
  People with avatars and their largest holdings, `topHoldings`, beside it;
  `components/community/feed.tsx`; no post, like or comment is kept). The Community screen (`/community`; `lib/community.ts`,
  pure; the screen after Theses) lists everyone sharing on the deployment
  under a handle, the people the person follows first (`following` in the
  preferences, `withFollowing`, `splitFollowing`), and the person's own card:
  Share builds `communityProfileSchema` from their own files through
  `profileFrom` (their theses' words: text, pillars with their tests,
  pathway, watch, `sharedTheses`; each listed holding's weight in percent
  with its class, from `deriveScreens().weights`; a name, a line about them,
  the methodology's name) and keeps it in the registry's
  `community_profiles` (`shareProfile`, handle unique; `stopSharing`
  deletes the row). Never an amount, an account, a net worth, a valuation, a
  DCF, a decision, an alert, a statement or a thesis's evidence
  (`FORBIDDEN_KEYS`, held by `npm run check:community`); the address behind
  a handle is never read back. A profile page (`/community/[handle]`) draws
  the weights as a donut and a list and the theses as cards. The demo reads
  `data/samples/community.json`, fictional, and shares nothing; following
  in the demo lives in the cookie. The privacy and terms pages say so. The
  card follows the person's files by itself (Hamza, 19 Oct 2026: "updated in
  real time in sync"): `lib/community-run.ts` (server-only) rebuilds it from
  the vault through the same `profileFrom` (`cardFor`, `republishCard`) and
  replaces it in the registry only when it differs (`refreshedCard`,
  `sameCard`), from every save that can change it (`republishAfter` in
  `lib/workspace.ts` after a theses, book or setup write, run with `after`),
  the connector's `write_thesis` (`writeThesisInto` with the email), the
  morning refresh, the evening Flex fetch and opening the app
  (`catchUpOnOpen`); a book that cannot be read keeps the weights last
  shared, and the handle, name, line and choice stay as set. A difference
  worth telling of (`cardChanges`: a thesis added, removed or reworded, by
  symbol or title; a holding come or gone, or a weight moved by
  `WEIGHT_CHANGE_PTS`; a day's drift is not) is kept on the card as
  `changed` and is an alert for each follower for `CHANGE_NOTICE_DAYS`
  (`communityNotices`, keys `community:<handle>:<day>`): laid on
  Notifications when it is read (`followedNotices`), into the alerts file on
  opening the app (`catchUpCommunity`, `reconcilePrefix`) and at the
  twice-daily check, which emails it; a registry that cannot be read keeps
  them as they were (`COMMUNITY_PREFIX` kept). `npm run check:community`
  holds it.

- **Clubs: the club's own Drive folder, its members and virtual
  competitions** (Hamza, 9 Nov 2026, a university investment club the first
  use case: "... view the material synced to their club's google drive folder and
  ... hold virtual portfolio competitions among club members"). The Clubs
  screen (`/clubs`, `/clubs/[id]`, `/clubs/[id]/c/[cid]`; `lib/clubs.ts`
  pure, `lib/clubs-run.ts` server-only, actions in `app/(app)/clubs/actions.ts`;
  slots `club_list`, `club_material`, `club_competitions`, `club_members`,
  `competition_board`, `competition_book`) keeps a club in the registry
  (`clubs`, `club_members`, `club_competitions`, `club_entries`): its name,
  a line, the Drive folder its material is in (`driveFolderId` reads a
  pasted address), its join code (hashed to find it, sealed with
  `REPORT_KEY` to show it), each member's sign-in, chosen name and role
  (`CLUB_ROLES`; `runsClub`: the owner and officers link the folder, start
  competitions, hand out the code and see the addresses, `shareList`, to
  paste into Drive's Share box; everyone else sees names alone), and each
  member's virtual trades. The material is Google's own view of the folder
  in an iframe (`folderEmbedUrl`, `embeddedfolderview`) with Open in Drive:
  each member sees it with their own Google sign-in and the access the
  folder's owner gave, so it is always in sync, and the app never reads,
  lists or writes the folder (no Drive call outside `lib/user-drive.ts`).
  A competition (`competitionSchema`: days, virtual cash, `maxWeightPct`, a
  note) is virtual money, never the person's own: `withTrade` fills a buy
  or sale at the last close (`lastClose` through `loadCloses`), no short,
  no margin, no holding past the limit at the prices known, a reason kept
  with each trade; `leaderboard` ranks each entry at the last close (the
  last day's once ended) by return on the cash, SPY from the close before
  the first day beside it in points. Joining is rate-limited
  (`club-join`). Leaving deletes the member's row and entries; an owner
  deletes the club with all of it. The demo reads `data/samples/clubs.json`,
  fictional, and changes nothing. `npm run check:community`.

- **The moat, in the app** (Hamza, 9 Nov 2026). A Community card can carry
  the person's track record (`trackRecordFrom` in `lib/community.ts`,
  `recordFor` in `lib/community-run.ts`: the time-weighted return from
  `navIndex` since the first day with money, SPY's over the same days and
  `resonanceOf`'s rules kept today, percent alone, at least
  `RECORD_MIN_DAYS`), shared only when ticked (`sharing.record`) and kept
  in step with the statement like the rest of the card. The methodology's
  rule language is public as a JSON Schema (`/api/methodology/schema`,
  `openRulesDocument` in the pure `lib/open-rules.ts`, with the ontology's
  fields, measures and windows); the engine stays the app's. The Invariant
  skill for a person's own Claude (`skillMarkdown` in the pure
  `lib/invariant-skill.ts`, served as a zip by `/api/skill` through the pure
  `storedZip` in `lib/zip-store.ts`) tells Claude to call `get_overview`
  first, take every number from a tool, cite each rule's section, and never
  trade or advise; Setup's connector card links both. `npm run check:mcp`,
  `check:community`.

- **More of the moat** (Hamza, 9 Nov 2026: "implement them"). A club keeps
  a research library (`pitchSchema`, `libraryByTicker`; `club_pitches`, the
  author's club name, staying with the club), investment committee meetings
  (`meetingSchema`, `agendaFrom`: a "TICKER:" line tied to the newest pitch;
  `club_meetings`, `club_votes`: one vote a member and item until the
  minutes are written, read back only as tallies, `outcomeOf`). Each board
  read is kept as the league reads it (`boardRecords`, `keepBoard`: the
  competition's `summary` and each entry's `result`, percent, ranks and
  counts, never an amount); the league (`/clubs/league`, `leagueTable`) is
  the clubs an officer put on it (`league`), by their newest competition
  with `LEAGUE_MIN_ENTRIES` entries, the median member against SPY. A
  member's results are kept in `club_records` when they leave or the club
  is deleted (`keepRecords`), shown on Clubs as Your record
  (`recordSummary`) and forgotten on request. A card's track record carries
  its streak (`withStreak`, `streakWeeks`: `breaches` today and
  `cleanSince`, seeded from the breach alerts, `lastBreachEnd`), the
  methodology's `lineage` when adopted from the library (`adoptMethodology`,
  the card's `methodologyFrom`) and its `family` (`familyOf`), which
  `pooledBenchmarks` pools once `POOL_MIN_PEOPLE` share a record in it.
  Thesis receipts (`lib/receipts.ts`, pure: SHA-256 of `RECEIPT_VERSION`
  and `canonicalThesis`) are sealed in `thesis_receipts` (the hash and the
  time, never the words or whose) when a thesis page is drawn
  (`ThesisReceipt`) and when a card is shared (`sealedCard`), and checked at
  `/receipt/[hash]`, public. A card may be unlisted (`sharing.listed`) and
  read by a private link (`/card/[code]`, `link_hash` and `link_sealed`,
  noindex), the mentor view. The demo's are fictional, its receipts the
  real fingerprints of its words. `npm run check:community`.

- **Twenty more ways** (Hamza, 9 Nov 2026: "i like the twenty more ways ...
  implement them"; the marketplace "Listing now, royalties later"). Clubs:
  challenges between clubs (`challengeSchema`, `club_challenges`: accepted,
  each club runs its own copy, `challengeId` on the competition,
  `challengeResult` sets the medians against SPY side by side); a faculty
  `adviser` role that `runsClub`; course mode (`course` on a competition,
  `gradeOf`: reasons, holdings, the limit, out of 100, never the return);
  thesis bounties (`club_bounties`, `bounty_votes`, `bountyWinner`, a
  pitch's `bountyId`); peer review (`pitch_reviews`, 1 to 5 on the
  evidence, `reviewSummary`); the club's watchlist (`club_watch`,
  `clubWatchNotices` under `CLUB_WATCH_PREFIX`, laid by `clubWatchAlerts`
  in the alerts check and on Notifications); earnings nights (a meeting's
  `kind` and `symbol`); how the picks did (`picksScorecard`); alumni
  (`club_alumni`, chosen on leaving, `alumniByYear`); a competition's
  reasons judged against SPY (`judgedTrades`); and Your path
  (`graduationSteps`). The person: the reasoned-trade score on Trades
  (`reasonedTrades` in the pure `lib/judgement.ts`, slot `trades_reasoned`),
  the calibration of their own valuations on Theses (`calibrationOf`,
  `CALIBRATION_DAYS`, slot `thesis_calibration`), the sealed decision
  journal (`/decisions/pdf`, `JournalPdf`, `journalFingerprint` in
  `lib/receipts.ts`, sealed in `thesis_receipts`, amounts masked), the
  Verified analyst mark (`badgeOf`), the rules on a card for an adviser
  (`sharing.rules`, `sharedRulesOf`), rule packs (`RULE_PACKS`, `withPack`
  in the pure `lib/rule-packs.ts`: a draft to confirm, a rule held kept).
  The marketplace (`lib/marketplace.ts`, `methodology_listings`,
  `listing_adopters` under a keyed fingerprint; `listingProblem` refuses a
  draft and a class or figure on a ticker, name or account; `adoptListing`
  is a draft with `lineage.source` "market"; `/methodology/market`; no
  money yet). Open data (`lib/open-data.ts`: `donate` in the preferences,
  off by default, `donateQuietly` on opening the app, `research_donations`
  under a keyed fingerprint and the ISO week, `openData` pooled with
  `OPEN_MIN_PEOPLE` a row) on the public `/open-data`, and the annual report
  (`annualReport`, `yearCounts`, a count under five said as fewer than
  five) on the public `/annual/[year]`. Family accounts (`lib/households.ts`,
  `households`, `household_members`, a code like a club's; `householdView`
  draws only the members' shared cards, slot `community_family`). The demo
  reads `data/samples/clubs.json` and `data/samples/open-data.json`,
  fictional, and lists, adopts, donates and joins nothing.
  `npm run check:community`, `check:theses`, `check:setup`.

- **Twenty further ways** (Hamza, 9 Nov 2026: "now implement the Twenty
  further ways"). The person: cooling-off trades (Trade check's Plan it,
  trade tomorrow, slot `trade_plan`, files a Decision Log entry of kind
  `plan`; `plannedTrades` in `lib/judgement.ts` sets the trades planned
  `PLAN_MIN_DAYS` or more ahead against the rest, slot `trades_planned`);
  sale post-mortems (`postMortems`, each sale `POSTMORTEM_DAYS` on against
  SPY with its reason, slot `trades_postmortems`); the monthly letter on
  how they decided (`decidingLetter`, `letterFor` in the server-only
  `lib/judgement-run.ts`, `withDecidingLetter` in `lib/report.ts`, slot
  `review_letter` on the monthly review and `decision_letter` on the
  Decision Log); sealed methodology versions (`lib/methodology-versions.ts`:
  `methodologyFingerprint` sealed in `thesis_receipts` on confirming,
  `methodologyDiff` kept as a Decision Log entry answering `VERSION_ON`,
  slot `methodology_versions`); a shadow methodology (`shadow` in the
  preferences, `shadowCompare` in the pure `lib/shadow.ts`: a library or
  market methodology run beside theirs on the same book, slot
  `methodology_shadow`, never applied); public sealed calls
  (`lib/public-calls.ts`, `public_calls`: a thesis's words, its bear, base
  and bull and the price on the day, published by the person and checked
  at `/calls`, `callHolds` against the price since; slot `public_calls`);
  the verified record badge for a CV (`lib/badge.ts`, `/badge/[code]`, the
  card's percent alone, slot `community_badge`); the recruiter view (a
  card's `judgement`, `sharing.judgement`: the reasoned and planned shares
  and the calibration, percent and counts, slot `community_judgement`);
  mentor sessions, free for now (`lib/mentors.ts`, `mentor_offers`,
  `mentor_asks`, `/community/mentors`, slot `community_mentors`: a verified
  analyst offers, a member asks with a note, the review kept
  with the ask); packs from verified analysts (`packListingSchema`,
  `packListingProblem`, `pack_listings`, `pack_adopters`, slot
  `pack_listings` on `/methodology/market`, at most `PACK_MAX_RULES`
  rules); the public frameworks in the library (Graham, Greenblatt, Lynch
  and dividend growth, `data/library/`, credited "After" their author, each
  with its `gaps`, slot `methodology_frameworks`); family rules (a
  household's `pack`, `familyRules` and `familyGrid` in
  `lib/households.ts`, each member's result in percent kept by
  `publishClubAndFamily` in `lib/community-run.ts`, slot `family_rules`).
  Clubs: the course pack for universities (`COURSE_PACK`, `courseGrades`,
  slot `club_course`); the inter-university season with a final round
  (`seasonOf`, `seasonTable`, `FINALISTS` from `FINAL_FROM_MONTH`, slot
  `club_season` on the league); the club calibration board (a pitch's
  `valuation`, `pitchValuationSchema`, `clubCalibration` after
  `CLUB_CALIBRATION_DAYS`, slot `club_calibration`); the club pick fund
  (`pickFund`: each first pitch held in equal parts from its day against
  SPY, slot `club_fund`); treasury mode (`club_treasury`, `treasuryFrom`:
  the treasurer's linked book as weights in percent and the side and day of
  each trade within `TREASURY_TRADE_DAYS`, never a quantity or an amount;
  `votesAndTrades` sets the committee's votes against them, slot
  `club_treasury`); alumni mentoring (the `alumnus` role, `mentorsOnly`:
  reviews and notes, no competition or vote; a note on a review, slot
  `club_mentors`). Everyone: open data for researchers (`/open-data/research`,
  the CSV at `/open-data/download`, `openDataCsv`, `OPEN_LICENCE`, slot
  `open_research`) and the annual awards (`awardsOf`, `awardCardOf`: only
  what a card or the league already shares, `AWARD_MIN_JUDGED`,
  `AWARD_MIN_TRADES`, slot `annual_awards` on `/annual/[year]`). The demo
  reads `data/samples/clubs.json`, `community.json`, `mentors.json` and
  `public-calls.json`, fictional, and publishes, lists and asks nothing.
  `npm run check:community`, `check:theses`, `check:library`.
