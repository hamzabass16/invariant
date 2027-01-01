# Reviews and Recap

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **Reviews are the methodology's slots, in HCMP's order.** The weekly and
  monthly review (`lib/review.ts`, pure; composed in `lib/report.ts`) follow
  the Reviews screen's slots in `lib/ontology.ts`: verdict (the worse of two
  pillars, Behaviour and Holdings and theses; returns are context and never
  decide it), alarms, returns against the benchmarks the methodology names,
  what moved the book (contribution and correlation from the closes per
  holding, `series.holdings`), insights, caps and capital, trades with their
  Decision Log entry and vote, the rulebook (every rule followed, partly, not
  followed or the person's to check), holdings and theses, markets this
  period (shown when the methodology reads markets), news, coming up, the
  month in numbers, sources and method. A slot the data cannot fill says
  what it needs. Each kept section carries its `slot` (and the news its
  `part`: holdings, macro, tech, geopolitics, upcoming), and the report
  keeps the figures its charts draw (`charts`: the period and year-to-date
  paths, contribution, caps, mix, the correlation matrix, market moves). The
  news comes from a web search on the person's own Claude provider
  (`newsRequestBody`, room for the whole answer in `NEWS_MAX_TOKENS`), each
  item with its source and topic, read item by item (`parseNewsResponse`: a
  date in any shape, a long line clipped, an item without a date or a page
  dropped and counted in a note, never the whole week's news; Hamza, 18 Oct
  2026); an open model skips it with a sentence. The commentary
  (`narrateReport`) counts every text block and is asked once more when it
  comes back empty; a second empty answer is a note saying what came back. The weekly goes out every scheduled day, the
  monthly in the first week of a month (`kindsDue`). Each review is a PDF
  report, with no PowerPoint and no Slides (Hamza, 4 Nov 2026), in its own
  look (Hamza, 18 Oct 2026, and again 5 Nov 2026: "keep this layout"; the
  HCMP 2026 YTD review is the model, page for page): `lib/review-pdf.ts`
  (pure) plans it from the kept report alone (`reviewPdfPlan`: the cover's
  tiles and bottom line, then numbered chapters that close up when a slot is
  off: performance, attribution, trades, methodology adherence, risk, news
  and newsletters, your questions, the action plan, the appendix; line, bar,
  donut and heat charts as geometry; `slotOfSection` reads a review kept
  before the tags by heading) and `components/reports/review-pdf.tsx` draws
  it with react-pdf (`lib/review-pdf-run.ts`, server-only): Inter from
  `public/fonts` (`registerPdfFonts` in `lib/pdf-fonts.ts`), black on
  white, blue kickers, the palette, status dots, callouts, the black
  verdict box, one page per chapter with the footer on each (one text; a
  second text for the page count beside the name breaks react-pdf past
  about ten pages). The page in the app is the same plan drawn as HTML
  (`reviewHtml` in the pure `lib/review-html.ts`): white A4 sheets, the
  cover and one per chapter, the same tables, chart geometry, colours and
  face, sized in the PDF's points (`--u`, larger on a phone, where the
  cover's tiles go two to a row), every chart with a table behind it.
  `lib/review-page-run.ts` (server-only) serves the page at
  `/api/reports/deck` and the PDF at `/api/reports/pdf` (or `format=pdf`).
  `withPdf` in `lib/report-run.ts` makes the PDF, a Drive vault keeps the
  last per kind (`savePdf`, keys `report_weekly` and `report_monthly`), and
  the email attaches it (`ReviewPdf`). Reviews embeds the page
  (`ReviewEmbed` in `components/reports/review-embed.tsx`, in
  `StableEmbed`, which puts the page back where it stood when the embed's
  focus scroll moves it; Hamza, 18 Oct 2026) with Open and the PDF, beside
  the last weekly and monthly as sent (`sentAt`), and draws nothing under it
  that repeats it (`embedsItself` in `lib/report.ts`; Hamza, 19 Oct 2026):
  the sections (`ReportView`) are drawn only for a daily report. A deck a
  review kept before 4 Nov 2026 still parses and is never linked. The person keeps up to `MAX_QUESTIONS`
  questions about their own portfolio (`reviewQuestions` in the
  preferences, the form on Reviews), each answered from the review's own
  figures on their key (`answerQuestion`, `questionRequestBody`) and laid
  on the review as the `review_questions` slot (`withQuestions`), a
  chapter; the commentary (`proseRequestBody`) asks for three
  paragraphs within `PROSE_MAX_TOKENS`, and a cut answer is kept and noted
  (`answerCut`). A digest dated by its arrival alone is dated again at the
  next inbox read (`redateInto` in `lib/inbox-run.ts`, `undatedDigests`,
  `redateDigest`, `newsletterDated`: the forwarded Date line, else the date
  printed at the top, `printedDate`, else the header, else the arrival,
  `dateFrom` saying which). `npm run check:report` and
  `npm run check:pdf` hold the shape; `npm run check:review-parity` reads
  a review against a week file from another system, on files kept outside
  this repository.

- **Recap: the investing year as cards** (Hamza, 16 Dec 2026, the spec
  "Invariant Wrapped: Year in Review", task T-20261216-1332; renamed Recap
  wherever a person sees it, Hamza, 19 Dec 2026, while the code, the
  screen and slot ids, the vault's `wrapped` file and the registry's
  `wrapped_links` keep the old name, and `/wrapped` and `/w/[code]` only
  redirect). `/recap`
  (screen `wrapped` under Reviews, `Gift`, shown `series`, slot
  `wrapped_cards`; `lib/wrapped.ts` pure, `lib/wrapped-run.ts` server-only,
  `components/wrapped/wrapped-card.tsx`): `wrappedOf` tells the year from
  the last close of the year before (or the series' first day) to the last
  close in it, on the whole book (`ws.fullBook`), in `CARD_IDS` order:
  against SPY and QQQ over the same days (`againstWords`: ahead or behind by
  points, never "beat"), the number one by average weight, what carried and
  what hurt in points of the average value, the biggest buy and sale as a
  share of the book that day and its month alone, the rotation
  (`rotationsOf`, `rotationOutcomes`), the best and worst exit by the closes
  since, the deepest fall held through (`DIAMOND_MIN_FALL`), the months
  (`monthlyGrid`), dividends, turnover and holding days (`matchLots`),
  concentration, sectors, the rules kept (`resonanceOf`) and reasoned trades
  (`reasonedTrades`), the clean streak (`lastBreachEnd`), a title
  (`titleOf`) and the archetype (`archetypeOf`: `ARCHETYPES`' fixed rules,
  the widest margin past its line, else the nearest, said so; never a
  model). Weights through the year are today's shares less the fills since,
  at each month end's close and today's rate. Percent and points only: a
  card's money is `amount`, drawn nowhere until the share switches turn it
  on, and a Decision Log reason naming an amount stays off the card. Every
  return card (`RETURN_CARDS`) carries `wholeLine`. A book under
  `FIRST_MONTHS_DAYS` is "Your first months". It opens on this year in
  December, else the year before (`defaultYear`), is kept in the vault's
  `wrapped` file once made (`withYear`, at most `MAX_WRAPPED_YEARS`) and
  made again only once the book holds the year's last close
  (`needsMaking`, `revisedAt`, the page says it changed); the closes are
  read with the morning run's wait. The demo makes it from the showcase each
  time and keeps nothing. Share choices (`share`, `hideTickers`,
  `PRIVATE_BY_DEFAULT`, `ALWAYS_SHARED` keeps the headline in, `sharedCard`,
  `withoutTickers`) are kept in the file. Share your year (slot
  `wrapped_share`, `SharePanel` in `components/wrapped/share-panel.tsx`,
  client, the actions in `app/(app)/wrapped/actions.ts`): Hide tickers,
  each card's Share and Show the amount switches, the preview the picture
  itself from `/api/wrapped/image` (`shareView`: every text through
  `shareText`, `monthsOnly` then `maskMoney` last; the amount only when
  turned on, `amountText`), drawn by `shareImageResponse` in
  `components/wrapped/share-image.tsx` (next/og, flexbox alone, `SHARE_SIZE`
  9:16, Inter and Plex Mono read from `public/fonts`); Share hands the PNG
  to `navigator.share` when `canShare` takes files, Save image downloads
  it. The public link (`/r/[code]`, noindex, nothing in the demo or without
  the registry, `/r/[code]/image` for its pictures and the chat preview) is
  the registry's `wrapped_links` (`setWrappedLink`, `refreshWrappedLink`
  when the choices are kept, `wrappedByLink`, `forgetWrappedLinks` in
  `deleteAccount`): `publicWrapped`, the shared set in percent with every
  amount null whatever was chosen, `whatsappHref` beside it. Play your year
  (`StoryLauncher` in `components/wrapped/story-launcher.tsx`, slot
  `wrapped_story`, `?play=1` opens it) draws `StoryPlayer`
  (`components/wrapped/story-player.tsx`, client): `storySteps` (the
  cards the year could tell, in `STORY_STEPS`), full screen at 9:16 in a
  portal over the page, a bar per screen, `STEP_MS` each, a tap on the
  left third back and elsewhere on, held to pause, the arrow keys, Space
  and Escape; one number counts up (`figureAt`) and one chart draws per
  screen, and under reduced motion they only fade (`.story-fade`). No
  confetti and nothing for trading more. It comes to the person (Hamza,
  19 Dec 2026: "the pop-up on notifications or the pop-up on the dashboard
  ... disappear ... once it's been opened", "saved ... somewhere in
  settings"): from 1 December to the end of January (`recapDue`, the year
  `defaultYear` gives) the Dashboard opens with `RecapReady`
  (`components/wrapped/recap-ready.tsx`, slot `recap_ready`, first on
  `today`) and Notifications with a notice (`recapNotices`, keyed
  `RECAP_NOTICE_PREFIX` and the year, which `emailWorthy` leaves out),
  both while the screen is on and until that year's page is opened:
  `MarkRecapOpened` (`components/wrapped/mark-opened.tsx`) calls
  `markRecapOpenedAction` once, which lays the year on the preferences'
  `recapsOpened` (`withRecapOpened`), never over a vault that could not be
  read. Account settings lists every year the vault's `wrapped` file keeps
  as Your recaps (`keptRecapYears` in `lib/wrapped-run.ts`, read and never
  made), each to `/recap?year=`.
  `npm run check:wrapped`.
