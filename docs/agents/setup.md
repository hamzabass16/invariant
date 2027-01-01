# Sign-in, Welcome, Setup and the guides

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **A first visit offers sign in, sign up or the demo; a first sign-in
  lands on Welcome, then the tour** (Hamza, 16 Oct 2026). `/sign-in` is the
  first page for anyone without a session: Google, Microsoft when
  configured, email and password (`components/sign-in/password-form.tsx`,
  the credentials provider in `lib/auth.ts`), Create an account while
  sign-up is open, and Try the demo free. `/sign-up` makes the account
  (`app/sign-up/actions.ts`: the address and a password, then the code, then
  signed in straight to Welcome). `/welcome` (`app/welcome/page.tsx`,
  `components/welcome/first-setup.tsx`, outside the app shell) is where a
  person with no setup lands from every screen (`screen()` in
  `lib/workspace.ts`): a rail of stages on the left, one card on the right;
  for an email sign-in the first stage links their Google Drive; then who
  it is for, where the money is reported (each input with how it connects,
  what it brings in, what the app reads by itself), a few details, and the
  app built from the answers with what to do next, once. It says to pick
  what applies today, since every input is added on Setup afterwards.
  Building the app opens Welcome's second part (`/welcome?step=rules`,
  `components/welcome/second-setup.tsx`, steps in the pure `lib/welcome.ts`):
  what to give the app, in Setup's own cards, one group per step with why
  it matters: the rules (methodology, model), the money (one card per place
  chosen), the holdings (the Theses and valuations card: a few lines and
  the person's bear, base and bull per share for each listed holding,
  `saveFirstThesisAction`, kept on the thesis and as the record's own
  valuation; Hamza, 16 Oct 2026), what it reads (filings, the morning
  refresh, the Newsletters card with the address, the Gmail steps and the
  daily recap), then everything at a glance. Any step can be skipped; the
  cards read the same `setupData` (`components/setup/setup-data.ts`) as
  Setup, so the first telling and the place it is changed never disagree.
  Finishing (`finishWelcomeAction`) notes `welcomed` in the preferences and
  opens `/setup?built=1&tour=1` in drive mode, the tour of the person's own
  app (`TOUR_APP` in `lib/tour.ts`, drawn by the same `Tour` component as
  the showcase's `TOUR`): Setup first, where each input goes, ending on
  the connector (Hamza, 4 Dec 2026: "add also in the app tour what the MCP
  connection can do and all the tools"; a step's `tools` draws every tool
  in plain words, `CONNECTOR_TOOLS` in the pure `lib/connector-tools.ts`,
  read and write apart, `ConnectorTools`, which Setup's card also folds
  under What it can call; `npm run check:mcp` holds it to `MCP_TOOLS`),
  then the Dashboard, Notifications, Holdings and Customise, and back to
  Setup's Your account, where the Welcome answers are changed. Every step is on
  before any methodology; `npm run check:screens` holds it. The Setup
  wizard stays on Setup for changes; the demo keeps its own first setup on
  Welcome too, with no Drive stage and no tour. `/privacy` and `/terms`
  (`components/legal/legal-page.tsx`) are public and dated: where the money
  stays, what the deployment keeps, what goes out and to whom, how to remove
  it; not advice, read-only. The sign-in and sign-up pages link them and
  Google's consent screen requires them (Hamza, 17 Oct 2026); a change to
  what the app keeps or sends changes those pages in the same PR.

- **Setup is the one inputs page.** Every input lives on Setup
  (`app/(app)/setup/page.tsx`), the first screen a new person sees: the
  overview (`components/setup/overview.tsx`), then one card per input
  (`components/setup/input-cards.tsx`, on `SetupCard`) in five groups. Each
  card says what the app holds now and since when, or that it holds nothing;
  its actions; its replace and remove folded away; its guide last. Choosing,
  uploading or suggesting a methodology and the model are there, not on the
  Methodology screen, which reads the methodology (a summary, then tabs:
  checks, classes, rules, figures, layout, gaps; `components/methodology/views.tsx`)
  and holds a draft for confirming. A new input gets a card, never a second
  section elsewhere.

- **Every connection setup guides the person.** The IBKR Flex upload carries
  a step-by-step guide (`components/setup/flex-guide.tsx`) in IBKR's own
  names: where the screen is, what to type, which sections to tick, the
  delivery settings; SnapTrade, eToro, Claude, the statements inbox, a
  property and other assets carry theirs (`components/setup/guides.tsx`, on
  `Steps`). Any new integration gets the same; no one is sent off
  to configure something unguided.
