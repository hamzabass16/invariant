# PortfolioOS: instructions for coding assistants

The product is named Invariant everywhere a person sees it (Hamza, 4 Nov
2026, "Rename everywhere"; written PortfolioOS from 17 Oct 2026 until then,
and the repository and this file still call it that). The folder the app
makes in a person's Google Drive is still named "Portfolio OS"
(`lib/user-drive.ts`), and OneDrive's app folder Apps/Portfolio OS, so an
existing vault is found as before; copy that names the folder keeps it.
Signed out, `/` is the front page (`app/site/page.tsx`, rewritten there by
`proxy.ts` when no session cookie is sent), with Log in and Sign up.

PortfolioOS is one app for anyone's money. Every person starts from the same
app and is built for in two stages: first from their profile and inputs
(`lib/setup.ts`), then from their methodology (`lib/methodology.ts`), which is
a graph of recipes over the ontology (`lib/ontology.ts`, `lib/recipes.ts`).
There are no per-person code paths, files, deployments or dashboards: no
investing style gets a hard-coded view. It was built from HCMP OS
(`hamzabass16/hcmp-os`) and keeps its design and conventions, but none of
HCMP's data. The repository is open source under the MIT licence (Hamza,
26 Nov 2026: "open-source it on github"; nothing is sold, so no plan,
price or payment code is added), and the public face is the demo.

## Hard rules

A shorter version of each rule. The full text, with every function and file
it names, is [docs/agents/hard-rules.md](docs/agents/hard-rules.md); where
the two differ, the full text governs. A change to a hard rule changes both
in the same PR.

1. **Read-only, outside the person's own vault.** No code path places,
   changes or cancels an order, creates an alert at a broker, or writes to a
   bank or broker. The only writes are to the person's own vault
   (`lib/vault.ts`): today the "PortfolioOS" folder in their Drive, from
   `lib/user-drive.ts` alone, under the `drive.file` scope alone. The one
   outbound message is the scheduled report and the alerts a check found
   new (`lib/report-mail.ts`, the only mail path), sent to the person's own
   sign-in address and nobody else, and the sign-up code, sent to the
   address being verified. The one notification is the recap after each US
   close, by Web Push to the devices the person turned on
   (`lib/push-send.ts`, the only push path), every amount masked.
   `npm run check:guard` fails otherwise.
2. **Each person sees only their own data.** Google or Microsoft sign-in
   against `ALLOWED_EMAILS`, or an account in the app's own store
   (`lib/users.ts`: an address, a scrypt password hash, during sign-up the
   hash of the emailed code, and its plan; never a figure, a setup or a
   token of anyone's money), made only while `SIGN_UP=open`, or
   `SIGN_UP=invite` with an invitation the operator made on /ops. The
   allowlist and the store are re-read on every request. Delete my account
   (`deleteAccount` in `lib/beta-run.ts`) deletes everything the deployment
   keeps about an account made here; the vault stays in their Drive. Each
   person's figures are read with their own token from their own Drive; an
   email sign-in links a Google Drive once on Welcome and its refresh token
   is kept sealed in `vault_choices`. Money data never goes in a URL, a log
   line, an analytics event or this repository.
3. **Cite the rule.** Every check names the section of the person's
   methodology it comes from and the figure it tests. A rule the app cannot
   measure is shown as theirs to check, never as passing; a figure that
   reads data no input supplies says what it needs, never a zero; a
   methodology takes effect only once they confirm it.
4. **Our key, a cap per person.** Every model call runs on Claude under the
   deployment's one key, `ANTHROPIC_API_KEY`, read in `lib/hosted-model.ts`
   alone, never logged, echoed or written to a vault; the guard fails on
   that read anywhere else and on any `MODEL_API_KEY` or `OPENAI_API_KEY`.
   Each call is metered per person (`lib/model-meter.ts`: a keyed
   fingerprint, the month, the estimated cost, the number of calls; never a
   prompt, an answer or a figure) and refused with `CAP_REACHED` once the
   month reaches the person's cap. Past the cap the scheduled prose pauses
   and says so; the figures, checks and alerts never call the model and
   keep running. No call without the key, without a sign-in behind the
   vault, or in the demo. What a person asks for on demand runs on their
   own Claude through the connector ("Ask your Claude" cards, refused here
   with `ASK_CLAUDE_SENTENCE`), except for the operator and the allowlist;
   what runs by itself stays on this key, Haiku first and Sonnet once more
   when the app's check refuses the first reading. Wherever these files say
   the person's own provider, key or model, they mean this key.

## Working safely

- Never commit `.env.local`, a key, a token or a connection string. The
  operator puts every secret into Vercel.
- Sample data in `data/samples/` is fictional. Never commit a real person's
  statement, book, address or methodology. The one exception is the
  showcase (`data/samples/showcase.*`, `methodology.showcase.json`): the
  operator's own portfolio, committed at the operator's request, anonymized
  (no name, account, address or Drive file), as of 3 Nov 2026 (refreshed
  from 10 Oct at Hamza's request, 4 Nov 2026), every amount of money in it
  (quantities, values, costs, the ledger, net worth, and the same positions
  in `data/samples/earnings.json`) multiplied by one fixed factor so the real
  size is not shown, its prices, weights, returns and dates as they were
  (Hamza, 26 Nov 2026, "Scale the amounts"), and changed only when asked.
  `/try` opens it with the guided tour (`lib/tour.ts`); the sign-in page
  links to it. `npm run check:screens` holds that it names no one.
- `STORAGE=demo` must never read Drive or call a model; `DEMO_PUBLIC=1` works
  only in demo mode.
- Never set `PREVIEW_OPERATOR_EMAIL` in Vercel. It is a local shim.
- Ask before any deploy, any change to Vercel or Google Cloud settings, and any
  push to `main`.
- Run `npm run check:setup`, `npm run check:screens`, `npm run check:performance`,
  `npm run check:decisions`, `npm run check:library`, `npm run check:todo`,
  `npm run check:options`, `npm run check:exposure`, `npm run check:data`,
  `npm run check:synthetic`, `npm run check:report`, `npm run check:vault`,
  `npm run check:statements`,
  `npm run check:import`, `npm run check:research`, `npm run check:analyst`,
  `npm run check:markets`, `npm run check:earnings`, `npm run check:theses`, `npm run check:community`, `npm run check:agents`, `npm run check:model`, `npm run check:mcp`, `npm run check:pdf`, `npm run check:guard`, `npm run check:wrapped`,
  `npm run typecheck`, `npm run lint`, `npm run build` and `npm run smoke`
  before and after a change. Check 375px and 1440px, dark and light
  (`SMOKE_THEME=light`).
- The enrolment registry (`lib/registry.ts`) is the one thing the deployment
  keeps about a person. What it may hold, and the beta's counted steps, are
  in [docs/agents/data-kept.md](docs/agents/data-kept.md); read it before
  adding a table or a column.
- Every user-visible change adds a line to `docs/CHANGELOG.md`.

## Conventions that apply to every change

Short versions of the first four; the pages below have the full text.

- **One skeleton, filled by the methodology.** A new screen or slot goes in
  the tables in `lib/ontology.ts` (`SCREENS`, `SLOTS`, `SHOWN_WHEN`) with
  the condition that draws it, never in a page by hand; a slot the
  methodology never asks for is not drawn ([screens.md](docs/agents/screens.md)).
- **Figures come from the methodology.** To let methodologies say something
  new, add a field, measure, window, grouping or panel to `lib/ontology.ts`
  and a case to `npm run check:setup`; never a style-specific figure family
  ([methodology.md](docs/agents/methodology.md)).
- **Pure logic in pure modules.** The modules listed as pure import nothing
  server-only; a new module goes on the right list
  ([platform.md](docs/agents/platform.md)).
- **Every action says it worked, every screen says how fresh it is, and
  every connection setup guides the person step by step**
  ([ui.md](docs/agents/ui.md), [setup.md](docs/agents/setup.md)).
- **Nothing about one person or one deployment is written in the code**
  (Hamza, 29 Oct 2026, agreeing the hardcoded overview). A Claude model's
  name lives in `lib/models.ts` alone (`MODELS`: fast, standard, best; each
  call's constant names its tier). What a deployment says about itself comes
  from its settings (`lib/deployment.ts`): the contact address the privacy,
  terms, cookies and help pages and the push subject give (`CONTACT_EMAIL`,
  else `INBOX_ADDRESS`, else none), and the public demo the sign-in page and
  the thesis PDF link (`DEMO_URL`; a demo deployment links its own `/try`,
  any other none). No user-visible text names HCMP or Hamza; the library's
  methodology keeps its credit, and the decks' layout is named PortfolioOS.
- **Copy:** terse and plain. No encouragement, no exclamation marks. Not
  investment advice.

## The rest of the instructions, by area

The conventions for each part of the app are on their own pages under
`docs/agents/`. They are not loaded at the start of a session, so:

- Before changing a screen, a module or a feature, open the page that
  covers it below and follow it.
- To find the page for a function, a file, a slot or a screen id, search
  for it: `grep -rln "<name>" docs/agents/`. Every page names the functions
  and files it governs.
- A new convention goes on the page for its area in the same PR; a new page
  gets a line in this table. A new hard rule goes in this file and in
  `docs/agents/hard-rules.md`.

| Page | What it covers |
| :- | :- |
| [hard-rules.md](docs/agents/hard-rules.md) | The full text of the four hard rules above |
| [data-kept.md](docs/agents/data-kept.md) | What the enrolment registry may keep about a person; the beta's five counted steps |
| [ui.md](docs/agents/ui.md) | Design (DESIGN.md), the phone and laptop layouts and the top menu, stealth mode, tips and `/widgets`, charts without a table switch, grids, range bars, the greeting, Customise, action marks, freshness badges |
| [screens.md](docs/agents/screens.md) | The one skeleton (`SCREENS`, `SLOTS`, `SHOWN_WHEN`), the Dashboard and its grid, At the Close, Holdings, Performance and its cards, Trades, spin-offs and corporate actions, the Resonance line, cited margins, the search palette, Dividends, Performance insights |
| [research.md](docs/agents/research.md) | Company pages, Companies search, ecosystem, core business, the Screener, Top funds and fund creeds, shared company figures, forward multiples and peers, the watchlist reference, the Rallies features, the value map, segments and geography from filings, listings abroad and ISIN funds, studies |
| [markets.md](docs/agents/markets.md) | Insiders, short interest, expected move, the economic calendar and event reports, prediction markets, lawful sources (`SOURCES=licensed`), the one markets feed, the session and live prices, extended hours, credit stress, Flows and ETF flows |
| [connector.md](docs/agents/connector.md) | The MCP server and its tools, OAuth, ChatGPT, agent keys and alert delivery through an agent, iPhone widgets through Scriptable |
| [earnings.md](docs/agents/earnings.md) | No Quartr, the Earnings screen, results reading and alerts, the earnings report as page and PDF, the call pages, the release's quarter in trailing figures, the income flow and its notes |
| [book.md](docs/agents/book.md) | Portfolios and the lens, brokers through SnapTrade and eToro, the one holdings model and base-currency rates, statements and the inbox, the property watch, Add data |
| [theses.md](docs/agents/theses.md) | Market and stock theses, the valuation calculator and DCF, research documents on a thesis, Add to thesis and proposals, evidence edits, the Thesis Hunter, the thesis PDF |
| [community.md](docs/agents/community.md) | Community cards and feed, clubs, track records, receipts, the marketplace, open data, households and the other "ways" features |
| [agents.md](docs/agents/agents.md) | Agent contracts, the ledger and gates, the planner, lens agents, the Agent Builder, the Research Agent, the Analyst |
| [methodology.md](docs/agents/methodology.md) | The Evaluation view, how a class counts its passes, measurement bases as fields, gaps, recipes over the ontology, links between elements, the synthetic loop, the library, the to-do |
| [platform.md](docs/agents/platform.md) | Self-fix signals, the lists of pure and server-only modules, one request shape for any provider, the push after each close, unreadable documents, the morning refresh and Flex, jobs and the dispatcher, catch-up on opening, alerts and email, the person's own time zone |
| [reviews.md](docs/agents/reviews.md) | Weekly and monthly reviews, the review PDF and page, Recap |
| [newsletters.md](docs/agents/newsletters.md) | Newsletters, the recap newsletter, forwarding, podcasts |
| [setup.md](docs/agents/setup.md) | Sign-in, sign-up, Welcome and the tour, the privacy and terms pages, Setup as the one inputs page, guides for every connection |
| [MAP.md](docs/agents/MAP.md) | Where each section of the long AGENTS.md went on 30 Dec 2026 |

## Commands

`npm run dev` · `npm run build` · `npm run check:setup` · `npm run check:screens` ·
`npm run check:performance` · `npm run check:decisions` · `npm run check:library` · `npm run check:todo` · `npm run check:data` ·
`npm run check:options` · `npm run check:exposure` · `npm run check:synthetic` ·
`npm run check:report` · `npm run check:vault` · `npm run check:statements` · `npm run check:import` ·
`npm run library:hcmp -- <methodology.json>` · `npm run check:research` · `npm run check:analyst` · `npm run check:markets` · `npm run check:earnings` · `npm run check:theses` · `npm run check:community` · `npm run check:agents` · `npm run check:model` · `npm run check:mcp` · `npm run check:pdf` · `npm run check:guard` · `npm run check:wrapped` · `npm run synth:loop -- [--dry-run] [--persona <id>]` ·
`npm run check:parity -- <target> <methodology> [book]` ·
`npm run check:review-parity -- <book> <methodology> <week.json> [decisions.json] [--out report.md]` · `npm run smoke` ·
`npm run typecheck` · `npm run lint`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
