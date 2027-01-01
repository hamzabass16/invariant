# The connector, ChatGPT, agent keys and phone widgets

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **ChatGPT signs in like Claude** (Hamza, 21 Oct 2026). The same MCP
  server and OAuth (`lib/mcp-auth.ts`): ChatGPT's callbacks
  (`CHATGPT_CALLBACKS`, one app's under `/connector/oauth/`,
  `isChatgptCallback`) are allowed for a client that registers itself; a
  registration whose addresses are all ChatGPT's is named ChatGPT on the
  consent page; Claude's published client document never sends a code to
  ChatGPT (`clientRedirects`). Setup's card guides both (`CHATGPT_STEPS`:
  developer mode, Create, OAuth). `npm run check:mcp`.

- **A person's own agents connect with a key; alerts can reach them through
  one** (Hamza, 23 Dec 2026, for Tensor, his WhatsApp agent: "API key or
  OAuth, least-privilege scopes, audit log, rate limits and revocation";
  "email remains available ... instead of, or alongside, email"). Account
  settings' Agents makes a key (`lib/agent-keys.ts` pure, `lib/agent-keys-run.ts`
  server-only; `makeAgentKeyAction`): `ivk_` and an id and a secret, shown
  once, kept as `secretHash` keyed on AUTH_SECRET in the registry's
  `agent_keys` under the meter's fingerprint, with the sign-in's refresh token
  sealed under its own HKDF (`sealGrant`, "agent keys v1"), so it opens that
  person's vault alone and no other deployment's (a family office copy has
  its own secret and registry); at most `MAX_KEYS` live. `AGENT_SCOPES`:
  `portfolio:read`, `theses:read` and `alerts:read` by default,
  `research:write`, `notifications:deliver` and `decisions:write` when
  ticked; no scope offers a tool that changes the person's words or rules. `/api/mcp` takes it as
  `Authorization: Bearer ivk_...` or `X-API-Key` (`keyFromHeaders`,
  `agentPost`): `checkAgentKey` (a minute in memory, revoked refuses after
  it), `mayConnect`, `CALLS_PER_MINUTE` and `CALLS_PER_DAY` on `rate_limits`,
  the scopes' tools alone (`agentTools`), each call kept in `agent_key_calls`
  (tool, time, outcome; `CALLS_KEEP_DAYS`). Five tools are a key's alone
  (`AGENT_ONLY_TOOLS`): `get_notifications`, `mark_delivered` (the alerts
  file's `deliveries`, `markDelivered` in `lib/alerts.ts`), `confirm_setting`,
  `add_research_note` (an evidence entry under the agent's name at once, its
  pictures a proposal) and `log_decision` (Hamza, 27 Dec 2026: Tensor files
  each unlogged sale with him on WhatsApp; under `decisions:write`): one
  Decision Log entry in the person's words, filed only after their yes to it
  in the agent's own chat, quoted in `approved` (`agentDecisionWriteSchema`,
  `decisionFromAgent` in `lib/decisions.ts`, `via: "agent"` with the agent's
  name), drawn on the Decision Log as filed by the agent with that yes, and
  written through the same one path as `record_decision` (`fileDecision` in
  `lib/mcp-run.ts`); `record_decision` itself stays the person's own
  Claude's. How alerts reach the person (`notify` in the
  preferences, `lib/notify-setting.ts`, `lib/agent-notify.ts`): email, the
  default and unchanged; both; or an agent with email as the fallback
  (`emailCarries` in the alerts check: what the agent did not confirm within
  `graceMinutes` of `notedAt`, or anything while it is not seen for
  `AGENT_STALE_HOURS`, all tiers or the critical alone); `tierOf`. The
  person's quiet hours are the agent's to keep, never the app's (Hamza,
  23 Dec 2026: "invariant asks the agent, and if the agent doesn't have the
  information yet, the agent can ask the user"; exam gates dropped): the
  tools' words ask it to (`QUIET_HOURS_ASK`), and `mark_delivered` with
  `hold_until` (`heldUntil` on the delivery, at most `MAX_HOLD_HOURS`,
  `holdLimit`) holds the email fallback until then plus the grace, a stale
  agent's holds going to email at once. A new key comes with
  `agentSetupMessage` (the address, the header and the steps, never the
  key), copied apart from the key, kept on each live key, with the folded
  guides of `AGENT_GUIDES` in the pure `lib/agent-guides.ts` (Muse,
  Instinct, Claude Duet, an OpenAI dot: each source linked, the maker's or
  not, and what is not confirmed said). When the setting changes, `get_notifications` asks the chosen agent to tell the person in its own chat what it now is and to call `confirm_setting` with its version (`versionOf`, `settingAsk`; Hamza, 23 Dec 2026), a fourth agent-only tool under `notifications:deliver`: it writes only `confirmed` on the preferences (`withConfirmed`, refused for another agent or an older version), a save keeps it only while nothing changed (`withSaved`), and the folded choice says whether and when the agent confirmed it (`confirmedNow`). How alerts reach you folds to `notifyWords` with Change once saved, the fields mounted afresh on opening and the form folded as the save comes back, so React's reset after an action never shows the old choice (Hamza, 23 Dec 2026). Enter in the name moves on, never
  makes the key, and a shown key goes once it is revoked (`liveIds`). A
  live key's permissions change in place under Change what it may do
  (Hamza, 27 Dec 2026: "update the permissions for a current key";
  `KeyScopes`, `updateAgentKeyScopesAction`, `updateAgentKeyScopes`, the
  owner's live key alone, dropped from `known` so the next call reads them;
  only the signed-in person, no MCP tool): the key stays, and the answer is
  `agentUpdateMessage`, what was added and taken away (`scopeChange`), the
  new tools and the added permissions' steps, never the key; alerts' own
  agent keeps the two delivery scopes until another way is chosen, so the
  notify setting is never written. A name a live key carries is noticed as
  it is typed (`sameNameKey`), offering that key's change; a key made anyway
  comes with `agentReplaceMessage` (swap keys, say it works) and the older
  of the two is marked to be revoked. The
  app sends nothing to an agent: it asks, so hard rule 1's outbound
  messages are unchanged. Deleting the account deletes
  the keys and calls (`forgetAgentKeys`). `npm run check:mcp`.

- **iPhone widgets through Scriptable, behind a widget-only key** (Hamza,
  28 Dec 2026, Tasks rows T-20261228-2339 and -2343: the day front and
  centre, the S&P 500 against the book, the holdings by ticker, news; nothing
  paid). A web app has no iOS widget of its own and WidgetKit needs a paid
  developer account, so the widgets are one Scriptable script
  (`widgetScript` in the pure `lib/widget-script.ts`: the app's address
  alone, the key asked on the first run and kept in the Keychain, sent as a
  header, the last answer in Scriptable's cache; views `WIDGET_VIEWS` by the
  widget's Parameter, small, medium, large and the three Lock Screen
  shapes; `SHOW_AMOUNTS` off, and the Lock Screen never draws money). It
  reads `GET /api/widget` (`app/api/widget/route.ts`): a key with
  `WIDGET_SCOPE` (`widget:read`, no tools, never on an agent's form,
  `agentFormScopes`, dropped by `scopesFrom`; `isWidgetKey`, refused by
  `/api/mcp`), made on Account settings' Phone widgets
  (`makeWidgetKeyAction`, `WidgetKeyMaker`), the agents' limits, each read
  logged as `widget`, `private, no-store`. The answer (`widgetPayload` in
  the pure `lib/widget.ts`, built by `widgetFor` in `lib/widget-run.ts` from
  the Dashboard's own day, live else the closes, `resonanceOf`, the to-do,
  the alerts and `companyFeed`): percentages, tickers, weights, the score
  and counts, words with `maskMoney`, the day's money in the base for the
  Home Screen only when turned on; `againstWords` never says beat;
  `REFRESH_OPEN_MINUTES` and `REFRESH_CLOSED_MINUTES` ask iOS, which
  decides. The public demo answers without a key from the showcase.
  The day split into points (Hamza, 29 Dec 2026: "how much of that 0.5%
  came from each holding ... the same thing as well for the S&P"):
  `bookSplit` from the Dashboard's own day rows (`bookDay`, `liveBook`) and
  `spxSplit` from `indexDrivers` on the session so far, else the kept close,
  each through `splitOf` (contributions put in hundredths by the largest
  remainders so they add up to the total exactly, the `WIDGET_PARTS` largest
  either way, `rest[n]` what the others add), and each holding's `pts`
  (`pointsBySymbol`); the S&P 500's parts add up to their own sum, its own
  move beside it. Views `moved` and `sp500`, a Pts column on today and
  holdings, and what moved the S&P 500 on their large sizes.
  `npm run check:mcp`.

- **A person's own Claude reads through the app's tools.** The MCP server
  (`/api/mcp`, Streamable HTTP, stateless; `lib/mcp.ts`, pure) offers the
  analyst's tools and the screens' readings as read-only MCP tools
  (`lib/mcp-tools.ts`, pure): the overview, holdings as ontology fields, the
  methodology, its checks with their sections, figures computed from
  recipes, the alerts, the to-do, the Decision Log, the last review, a BM25
  search of the vault and a company's filings. The app computes; the model
  only reads, and nothing is kept, filed, sent or changed (the guard holds
  it, and every tool is listed `readOnlyHint`), with one exception (Hamza,
  18 Oct 2026) and a second (Hamza, 18 Oct 2026): `propose_newsletter_senders` lays the recurring investing
  newsletters the person's Claude found in their mail (through its own Gmail
  connector, over the last `FINDER_DAYS`) on the vault's `newsletter_senders`
  file as proposals; Setup's Newsletters card shows them to keep or remove,
  takes senders added by hand, and only the kept ones make the Gmail filter
  (`gmailFilter`, `gmailFilterUrl` in `lib/newsletters.ts`: Gmail's own
  Create filter box opens with the From line filled, the person ticks
  Forward it to and clicks Create filter). A removed sender is not proposed
  again; the demo proposes nothing. `write_thesis` (`get_theses` reads them
  first) writes or adds to one of the person's theses (`thesisWriteSchema`,
  applied by the pure `writeThesis`: each field given replaces, an evidence
  entry is added `via: "claude"`, a pillar's test must name a figure the
  subject reads, a market thesis past the limit is refused), through
  `writeThesisInto(vault, w, now, holdings)` in `lib/theses-run.ts` alone; it
  lands on the Theses screen marked as added by Claude, for the person to
  keep or change. For a stock it also writes the record (Hamza, 19 Oct 2026):
  `triggers` (kill signals and triggers, each on a figure the subject reads,
  `recordFromWrite`), `levels` (price alerts) and `valuation` (the
  calculator's inputs laid on the kept ones, else on the filings' seed,
  `valuationFromWrite`, `withValuationInputs`; or `cases`, a bear, base and
  bull per share), whose chosen cases become the record's own valuation
  (`ownValuationOf`); and `figures` (Hamza, 20 Oct 2026): charts and pictures on a
  stock or market thesis (`thesisFigureSchema`, `withFigures` in
  `lib/theses.ts`, at most `MAX_FIGURES`): a chart is labels and up to
  `MAX_FIGURE_SERIES` series of numbers the app draws itself (a line on
  dates, else bars; `FigureGrid` in `components/theses/figure-grid.tsx`,
  with a table for a screen reader), a picture a public https address (`publicImageUrl`)
  drawn with no referrer, each with its source; one with the same title is
  replaced, `removeFigures` takes them off, and the person removes one on
  the page (`removeFigureAction`); slot `thesis_figures`; a symbol not held and not recorded gets a record, so it
  joins the watchlist with its thesis and what to watch. It touches no DCF,
  class, alert or order. `get_theses` reads the theses from the grant's vault
  (never the session's; the guard forbids `openVault` and `thesesFor` outside
  the demo branch of `lib/mcp-run.ts`) and its stock text carries the record
  with today's readings (`recordLines`). The Theses screen
  carries the prompt the person pastes into their Claude (`fillThesesPrompt`
  for the holdings owed a thesis and the market theses, `ClaudePromptCard`,
  above Market theses and folded shut until its arrow opens it; the theses
  themselves are a grid of cards, `GridSection` and `ThesisCard` in
  `components/theses/thesis-grid.tsx`; Hamza, 19 Oct 2026);
  Add to thesis runs in the app instead (below), and the person's own notes
  join the evidence through `addNoteAction` (`via: "you"`). Since the beta
  (Hamza, 9 Nov 2026: the write-back tools) `write_thesis` proposes:
  `proposeThesisWriteInto` checks the write against the thesis as kept and
  keeps it pending in the vault's `thesis_writes` (`lib/thesis-writes.ts`,
  pure: one per thesis, the newer replacing the older), drawn as Proposed by
  your Claude on Theses and the thesis's page (`ClaudeWrites`), where the
  person ticks the parts to keep, amends the thesis and the pathway
  (`chosenWrite`) and keeps it through `writeThesisInto`, or dismisses it; an
  evidence entry alone is applied at once, so a call read still reaches the
  report. The person may also decide by telling their own Claude (Hamza,
  23 Dec 2026: "the user says approve or deny, and then it's done already on
  invariant ... there should be a way for you to know that"):
  `get_thesis_proposals` reads what waits, each part before and after, and
  what was decided lately; `decide_thesis_proposal` approves (all parts or
  those named) or denies one, only on the person's own words in the
  conversation, quoted in `said`. The screen's Keep and Delete and the tool
  share `decideThesisWriteInto` in `lib/theses-run.ts`, which applies the
  kept parts through `writeThesisInto` and moves the proposal to the file's
  `decided` list (`withDecidedWrite`: kept, left, amended, `where` app or
  claude, at most `MAX_DECIDED_WRITES`), drawn as Decided lately under
  Proposed by your Claude for `DECIDED_SHOWN_DAYS`. An agent key may read the
  proposals (`theses:read`) and never decide one. The other writes: `record_decision` (`decisionFromWrite`, `via:
  "claude"`, never a day after today), `rate_finding` on what `get_findings`
  lists (`withRating`, and the improvement signal as the screen's rating),
  `get_studies_to_write` and `write_study` (the app's own writer's brief,
  `studyBrief`; a section kept only when every figure is printed in it or
  worked out on its line from printed ones, `checkSections` in the pure
  `lib/study-writes.ts`), `edit_evidence` (Hamza, 9 Dec 2026: "Make the connector be able to edit them": corrects or takes off an evidence entry `via: "claude"` by the id `get_theses` shows in brackets, at once, `evidenceChangedIn` in `lib/theses.ts`, `editEvidenceInto` in `lib/theses-run.ts`; the person's own notes refused) and `report_price_checks` (which of the person's own
  levels and price triggers are met as their Claude read their broker's
  prices, never a price; `brokerNotices` and `withBrokerChecks` in
  `lib/alerts.ts`, keyed `broker:`, kept open by every reconcile until a
  later check says they no longer hold), and `propose_methodology` (Hamza,
  1 Dec 2026: "through MCP we can update the methodology whenever it is
  updated in Claude"): a change to the methodology in use by id
  (`methodologyChangeSchema`, `withChange` in `lib/methodology.ts`: a
  figure, class or rule replaced in place or added, `remove` through
  `without`, gaps, dashboard and practices replaced whole), kept as the
  vault's `methodology_draft` with origin `claude` and the lineage kept, for
  the person to check and confirm on Methodology as any draft (confirming
  seals the version and files it in the Decision Log); a change that does
  not hold together comes back with its reasons, one that changes nothing
  proposes nothing, and under one methodology per portfolio it names the
  portfolio; `get_methodology` with `format: "json"` gives the ids and
  recipes to change. The guard holds these writes to
  `lib/mcp-run.ts`, each once, and `npm run check:mcp` that only these
  tools are not listed read-only. A person adds the address as
  a custom connector in Claude (the guide is on Setup) and signs in with the
  same Google or Microsoft account: the app is its own OAuth 2.1
  authorization server (`lib/mcp-auth.ts`, pure; the consent page
  `/mcp/authorize`), with registration and Claude's published client
  document, PKCE S256, codes only to Claude's callback or a loopback
  address, and no database: the client id, the code and the tokens are
  sealed under a key derived from `AUTH_SECRET` and carry the sign-in's own
  refresh token, so each call opens the vault as the scheduled report does
  (`lib/mcp-run.ts`, `vaultForMcp`). Who may connect is read on every call
  and at every token (`mayConnect`: the allowlist, or an account made here,
  Hamza, 9 Nov 2026; `withAccess` asks it once for the address the sealed
  token carries), so a deleted account loses its connector at once. The public demo's server takes no sign-in and serves
  the showcase. `initialize` names the app's own icon (`app/icon.svg`,
  and `public/icon-256.png` rendered from it) and the app as its website
  (`serverInfoFor` in `lib/mcp.ts`); Claude itself draws a connector's
  icon from its domain's favicon through Google's favicon service, so the
  app also serves a classic `app/favicon.ico` (rendered from the SVG by
  `scripts/make-favicon.mjs`, run again after changing the icon) and the
  icon files alone are not marked noindex (`next.config.ts`; Hamza, 17 and
  18 Oct 2026). `npm run check:mcp`.
