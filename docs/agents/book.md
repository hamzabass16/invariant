# The book: portfolios, brokers, holdings, statements and added data

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **Portfolios are filters on one book.** The vault's `portfolios` file
  (`lib/portfolios.ts`, pure) groups the book's accounts into named
  portfolios, each account in exactly one, and says whether one methodology
  applies to all (the setup's) or each portfolio keeps its own beside its
  accounts. The lens (`lens` in preferences, null for all) is applied once
  in `lib/workspace.ts` (`applyLens`): `ws.setup` and the book are the
  lens's, `ws.baseSetup` and `ws.fullBook` are as kept, and a save goes
  through `baseSetup` or the portfolio's own methodology, never the scoped
  setup. The combined view under one methodology per portfolio has none:
  the Dashboard and the alerts read each portfolio under its own, and the
  review is of the whole book without a verdict.
  Value series stay only where they are that portfolio's alone.

- **Brokers through the person's own keys, free and read-only.** Schwab,
  Wealthsimple, Questrade, Fidelity, Robinhood and the other brokers
  SnapTrade bridges are read with the person's own SnapTrade Personal key
  (free for their own accounts; nobody holds a deployment key), eToro with
  their own two keys made with Read permission. The keys sit in the vault's
  `connections` beside the Flex token, read only to fetch. `lib/snaptrade-api.ts`
  alone calls SnapTrade (accounts, positions, balances, and its own page to
  connect a broker, asked for read access) and `lib/etoro-api.ts` alone calls
  eToro (GET); the guard holds both. The morning refresh keeps each broker's
  last good copy in the vault's `brokers` file with the rates to the base
  currency read at the fetch (`loadFxRates`); `withBrokers` (`lib/brokers.ts`,
  pure) lays it beside the book wherever the book is read, after the
  statements, and a holding in a currency nothing converts is left out and
  said so. The Flex statement stays the book itself.

- **One holdings model:** `lib/holdings.ts`. Adapters in `lib/adapters/` turn
  each source into it; screens never read a source's own shape. Each holding
  is put into the base at its own rate (Hamza, 5 Dec 2026, for the family
  office copy, which sends both fields): `fxToBase`, the base per unit of its
  currency on its `asOf` date as its source states it (IBKR's position
  `fxRateToBase`; a statement's value in the base beside a position, else
  the rate it prints, `statedRate` in `lib/statements.ts`), else the book's
  table (`holdingRate`, `holdingToBase`); and `costBasisBase`, what was paid
  in the base at the rate of the day it was bought (IBKR's lots at Lot
  level, each at the `fxRateToBase` of the trade that opened it,
  `lotCostInBase`; left out when any lot has none), else the cost at the
  holding's rate (`costInBase`). Every value, day change and cost put into
  the base reads them (`ownerValueOf`, `ownerValue` in `lib/exposure.ts`,
  `fieldValue`, `positionsOf`, the yield on cost, `whatEachMade`, the
  holding's page); `gain_pct` stays in the holding's own currency. A live
  price is today's, so `repriceHoldings` drops `fxToBase` and `liveBook`
  converts at the table (`atTable` on `LiveSubject`). SnapTrade and eToro
  set neither.

- **A statement is read by the model and checked by the app.** A bank
  statement, portfolio report or fund report (PDF) is read on the person's
  own provider (`lib/statements-run.ts`): its text layer (`lib/pdf-text.ts`)
  when it has one, so any provider can read it, else the PDF itself, which
  only Claude can. The model records what the document holds through one
  tool (`lib/statements.ts`, pure); the app then looks for every figure and
  ISIN in the document's printed text and checks the positions against the
  printed total. A document that passes is in use; any other waits on the
  Statements screen for the person to confirm or remove it, and a failure is
  a sentence. Only what each document said is kept, in the vault's
  `statements` file, never the document. `withStatements` lays the latest
  statement per account and the latest report per fund on the book, beside
  the broker's holdings, on the screens and in the reports alike; a position
  in a currency nothing converts is left out and said so. Statements also
  arrive by email: one operator inbox (`INBOX_ADDRESS`, an app password in
  `INBOX_PASSWORD`) with a tag per person (a hash of their sign-in), read by
  IMAP in `lib/inbox-mail.ts` alone, read-only, in the morning refresh and
  by "Check the inbox now". An email is read only when the receiving
  server's own Authentication-Results line shows the person's account sent
  or forwarded it (`lib/inbox.ts`, pure); anything else is set aside unread.
  Gmail's forwarding request is confirmed by the app itself
  (`latestForwarding`, `confirmForwarding` in `lib/inbox-run.ts`: one GET
  to Google's link, then one POST of the Confirm form Google's page
  answers with, read by the pure `readConfirmPage`; Confirmed only on
  Google's own words, else the Confirm in Google button,
  `ForwardingFallback`; Hamza, 18 Oct 2026) at the morning refresh, on Check the inbox now, and
  every half minute while Statements or Newsletters is open
  (`ForwardingWatch`, `watchForwardingAction`, one look per person every
  twenty seconds at most; Hamza, 18 Oct 2026); the code and link are shown
  to the person it names only when Google would not take it. A
  confirmation Google gave is kept in the vault's `forwarding` file (one
  per address, when the request came and when Google agreed, how, never a
  link or a code; `confirmForwardingInto`, the one path the refresh, the
  checks and the watch share), shown from the first paint and never opened
  again; Newsletters opens with "Is it working" (`forwardingProof` in
  `lib/newsletters.ts`, pure: what Gmail's filter forwarded, what came by
  hand, each digest's `via`), and its watch reads a newsletter the minute
  it lands and refreshes the page, since a Gmail filter forwards only what
  arrives from then on; the last `BACKFILL_DAYS` days come through the
  person's own Claude, which the finder prompt (`finderPrompt(address)`)
  and step 3's `backfillPrompt` ask to forward them to the address, the
  app reading no Gmail itself (Hamza, 18 Oct 2026). The link
  (`vf-` on mail.google.com since Oct 2026, or mail-settings.google.com;
  `isForwardingConfirmLink`, the only link the app opens) is read from the
  email's text, its HTML links or its HTML (`forwardingLinks(text, html)`),
  since the parser gives an HTML-only multipart email no text; an email
  with no readable link says so. An email read to
  the end is remembered by a hash of its Message-ID; the mailbox is never
  changed. `npm run check:statements`.

- **The property watch runs in the app.** "Check now" on the Real estate
  screen (`lib/property-watch-run.ts`) makes one call per property on the
  person's Claude key, in which the model searches the web (the Anthropic
  server tool, at most six searches) and records nearby rents, the
  short-stay market and news that could move the price, every figure with
  the page it came from (`watchRequestBody` and `parseWatchResponse` in the
  pure `lib/property-watch.ts`). A property that could not be checked keeps
  a sentence; a suggested revaluation is never applied by itself.

- **Add data is the person's own shelf, read-only.** On Customise a person
  names a figure or series, its format (number, line, bar, pie, table), how
  often it is read (daily, weekly, monthly) and its screen (Dashboard, Holdings,
  Performance, Markets; a `your_data_*` slot on each), from a public API or
  their own Claude (`lib/custom-data.ts`, pure). `lib/custom-data-run.ts`
  alone reads it: one GET to a public https address, checked as written and
  again at the connection (a lookup that refuses private addresses), no
  redirect followed, ten seconds and a megabyte at most, the key in the
  header or parameter they named and nowhere else; or a call on their Claude
  key with a few web searches, every figure with its page. Definitions and
  readings live in the vault's `custom_data` file, keys in `data_keys`,
  never shown again. A failed reading keeps the last good one with a
  sentence; the morning refresh reads each on its schedule. A rule never
  reads it. The demo shows fictional samples and reads nothing.
  `npm run check:data`.
