# Newsletters and podcasts

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **A newsletter becomes a digest on the person's key.** Each person also
  has a newsletters address on the same inbox (their tag plus `-news`,
  `newslettersAddressFor` in `lib/newsletters.ts`, pure), which a Gmail
  filter forwards to; the Newsletters card on Setup (`NewslettersCard`; the
  screen is gone and `/newsletters` opens it, Hamza, 19 Oct 2026) guides it in Gmail's own words
  and shows the forwarding code. `readNewslettersInto` (`lib/inbox-run.ts`)
  reads each one the person's own account forwarded, once, as text, on
  their own provider (any provider; `newsletterRequestBody`, one
  `record_newsletter` call) into a topic, a two-line summary and up to six
  points with the holdings each touches (a symbol outside the book is
  dropped). Only the digest is kept, in the vault's `newsletters` file,
  never the email; a failed read keeps a sentence and is tried again, a
  stranger's mail is set aside unread. The morning refresh reads them for
  everyone the inbox holds newsletters for; a review lays the period's
  digests on itself (`withNewsletters`: by sender, then the points that
  touch the most holdings) with no call of its own, and the deck draws them
  as HCMP's newsletters slide. The demo reads `data/samples/newsletters.json`,
  fictional. A newsletter's own pictures (Hamza, 18 Oct 2026: the
  StockMKTNewz recap is its screenshots of the day) are read from its HTML
  as it arrives (`newsletterImages`: https alone, each once, at most
  `MAX_IMAGES`, trackers, icons and logos left out) and kept on the digest
  by address and alt text alone (`images`), drawn from the newsletter's
  host with no referrer (`components/newsletters/newsletter-images.tsx`).
  The person's model places them (Hamza, 19 Oct 2026): it is shown each
  picture's number, alt text and the words before it, puts each under the
  one point it shows (`images` on a point) and leaves out advertisements,
  logos, promotions and what no point is about; the reading is marked
  `placed` and the screens draw only the placed ones, under their points. A
  shared recap read before placing is read again once on a model
  (`issuesToLay`). The SEC EDGAR contact is typed on Setup's Company filings
  card alone. Trades draws Realised by holding as a heat map across the
  page under both columns (`components/trades/realised-map.tsx`: sized by what the sales made or
  lost, coloured by `pct` from `realisedBySymbol`, the return on the cost
  of the lots that carry one).
  Each digest is dated by the newsletter's own date (`date`, from
  `newsletterDate`: the forwarded header's Date line for a hand forward,
  else the email's Date header, else its arrival), and every picture
  carries the newsletter's words before it (`section`); `MAX_IMAGES` is 40,
  a daily recap's worth. What happened on At the Close
  (`components/markets/what-happened.tsx`; Hamza, 18 Oct 2026) is two
  sections: "What happened today" opens with the day's recap newsletter
  (`isRecapDigest`: StockMKTNewz, or any newsletter calling itself a recap),
  open from the start, its screenshots of the day's stories first and the
  opening performance pictures folded away (`recapParts`, split where the
  newsletter's own words say the stories begin, and cut where its own
  videos to watch begin, since that part closes the issue; Hamza, 19 Oct
  2026; `NewsletterPictures`), the
  week's earlier recaps under a row, then the Claude recap and the sources;
  "Newsletters" (`ThemedNewsletters` in
  `components/markets/newsletter-cards.tsx`, client) holds the week's other
  digests (`digestsOfWeek`, seven days by their own date) by theme
  (`byTheme`), the day's on a switch, each theme ranked by how close it is
  to the theses (`rankDigests`: the holdings its points name, their share of
  the book, the theses among them) then the newest, each a closed row, the
  first newsletter open inside it. A newsletter not opened yet is marked
  unread: the opened ids are `newslettersRead` in the preferences
  (`markNewsletterReadAction`, `withRead`, `unreadOf`), the demo's in the
  page alone. A review counts newsletters by their own date (`digestsIn`),
  and says on Sources and method when some are on file but none is dated in
  its period. The
  StockMKTNewz Daily Recap is each person's own subscription (Hamza, 20 Oct
  2026, after a legal read: no pooled copy for everyone), and it comes
  through the same forwarding as the other newsletters (Hamza, 20 Oct 2026):
  they subscribe with their Gmail, and while the recap newsletter is on the
  one Gmail filter on Setup's Newsletters card carries its sender first
  (`filterSenders` in `lib/newsletters.ts`, the recap shown in the filter's
  list as always in it; the backfill prompt forwards its last week too), so
  it is forwarded to their newsletters address with the rest and
  `isRecapDigest` opens it under What happened today, apart from the
  Newsletters. Subscribing with the newsletters address itself also works:
  an issue from a known recap sender (`RECAP_NEWSLETTERS`) proven by the
  receiving server (`subscribedRecapSender` in `lib/inbox.ts`) is read as
  theirs, `via: "subscribed"`. A known recap names its writer and sign-up
  page however it came. The shared copy below is the
  operator's alone: `sharedRecapOn(email)` holds it to the addresses in
  `SHARED_RECAP_TO` (`sharedRecapFor` in `lib/newsletters.ts`). There the
  operator subscribes the app's own inbox (`INBOX_ADDRESS`) to it once;
  `lib/shared-recap-run.ts` reads the issues its known sender
  (`RECAP_NEWSLETTERS[].sender`) sent to the inbox itself, proven by the
  receiving server (`sharedRecapSender` in `lib/inbox.ts`: DMARC, DKIM or
  SPF for the From domain, never to a tagged address), as text and pictures
  (`readSharedIssues` in `lib/inbox-run.ts`, no model) and keeps the week's
  issues in the shared data cache under the session they were read for
  (`unstable_cache`, kept only once the session's own issue is in it);
  `laySharedRecapsInto` lays each issue a vault lacks as a digest `via:
  "shared"` read on the person's own key (with no model, the pictures and a
  sentence, read again once a model is added), the person's own forward of
  the same issue winning (`sameIssue`, `issuesToLay`, `withoutSharedTwins`),
  from the evening run, the morning refresh and `catchUpOnOpen`. The recap
  shown is the newest written on a trading weekday in New York
  (`recapToShow`, `isWeekendIssue`): a weekend shows Friday's, the weekend
  issues under it. A shared digest is drawn with its writer and sign-up page;
  the demo has none. `npm run check:statements`, `npm run check:screens` and
  `npm run check:report`.

- **A podcast becomes a write-up on the person's key, with a perspective on
  their book** (Hamza, 20 Oct 2026). The vault's `podcasts` file
  (`lib/podcasts.ts`, pure) keeps the shows a person follows on
  podscripts.co, All-In (`DEFAULT_SHOWS`) to begin with, at most
  `MAX_SHOWS`, and each episode's write-up, never its transcript. Setup's
  Podcasts card (`PodcastsCard`; `addPodcastAction` checks a show by reading
  its page once, `showSlugOf` takes its address or slug) adds and removes
  shows. `lib/podcast-feed.ts` alone reads podscripts.co (a show's page,
  `parseShowPage`, and an episode's, `parseEpisodePage`: the text between
  the Transcript heading and the discussion, the "Starting point is" markers
  dropped; the show's and the episode's names alone in the URL, cached an
  hour; a page that cannot be read is a sentence); the guard holds that.
  `readPodcastsInto` (`lib/podcasts-run.ts`) writes up the episodes of the
  past `PODCAST_DAYS` not yet read (`episodesToRead`, the shows in turn, at
  most `EPISODES_PER_RUN` in the morning refresh and one on opening the
  app, `catchUpOnOpen`) on the person's own provider (any provider;
  `podcastRequestBody`, one `record_episode` call, the transcript cut at
  `PODCAST_MAX_CHARS` and said so) into a summary, up to eight points with
  the holdings each touches, and a perspective: what it means for their
  holdings, watchlist, theses and methodology, naming the sections it
  touches (`contextFor`: weights in percent, classes, the watchlist's
  symbols, the theses' words, the classes' tests and the rules; never an
  amount). `parsePodcastResponse` drops a symbol outside the book and the
  watchlist and a section the methodology lacks; the verdict on a holding
  stays the methodology's. A failed read keeps a sentence and is tried
  again; a run with nothing to write up says on Setup what podscripts.co
  lists, its newest episode and date, or that it lists none with a date
  (`listingNotes`, `STALE_SHOW_DAYS`; Hamza, 4 Nov 2026). At the Close
  shows the fortnight's episodes after What happened
  (slot `podcasts`, `PodcastEpisodes` in
  `components/markets/podcast-episodes.tsx`), the newest open. The demo
  reads `data/samples/podcasts.json`, fictional. `npm run check:statements`.
