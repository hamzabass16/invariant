# The agents and the Analyst

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **The agents follow "PortfolioOS: Agents, Research Agent and Agent
  Builder"** (Hamza, 23 Oct 2026: "use the doc to build the agents and the
  agent page"). `lib/agents.ts` (pure) holds every agent's contract (`AGENTS`:
  layer, status, triggers, steps with their tier, inputs, output, weekly
  ceiling), the rules, rollout and decisions, the cost estimate from the
  usage the provider reports (`usageOf`, `costOf` at `PRICES`, list prices,
  always said to be an estimate), the runs (`agentRunSchema`, `weekSpend`),
  the gate (`mayRun`: off on Agents, `agentsOff` in the preferences, or at
  its ceiling, `agentBudgets` else the contract's), the ratings
  (`withRating`, `WRONG_REASONS`), lessons (`withLesson`, kept pending until
  approved, `lessonsFor` lays only approved ones on a brief, `lessonFromRatings`
  without a model), the learning curve (`learningCurve`, `wrongCounts`) and
  how calls aged against SPY (`agedCalls`, context and never a verdict).
  Every agent runs on one runtime (Hamza, 4 Nov 2026: "all the agents ...
  with the agent hierarchy"): each `callModel` names its agent and step
  (`CallTag`, the third argument), and `lib/agent-ledger.ts` (server-only)
  gates it with `mayRun` (`beforeCall`, a `SyncError` with its sentence when
  off or at its ceiling, counting the calls not kept yet, `runsWithPending`),
  lays the agent's approved lessons on its system prompt (`withLessons`),
  counts the usage (`afterCall`) and keeps one run per agent and subject in
  research_cache (`runsFromCalls`, `withRuns`) when the turn ends. A
  scheduled job's turn (`perform` in `lib/jobs-run.ts`) and opening the app
  (both `after` tasks in `lib/catch-up.ts`) hold one ledger
  (`withAgentLedger`); a server action or route gets one of its own, keyed on
  the request and kept by `after`; a call with no vault runs ungated and
  uncounted. The analyst's turns are `callModel` calls like any other. A
  reading the app's check refuses is asked once more a tier up
  (`callChecked` in `lib/methodology-draft.ts`, `tierAbove`: Haiku to
  Sonnet, Sonnet to Opus, a Claude key only) for the statement, the release,
  a document for a thesis, a newsletter and a watcher's or screen's words.
  Each contract's steps carry the tier their call's model constant is on
  (Opus drafts the methodology, `DEFAULT_MODEL`), which `npm run
  check:agents` holds, with every tag naming a step its contract has and no
  agent left `own_path`. Agents opens with the hierarchy (`hierarchy` and
  `modelLabel` in `lib/agents.ts`, `HierarchyMap`; Hamza, 4 Nov 2026): Opus,
  Sonnet, Haiku and the app's own code, every agent on each tier its steps
  run on, an advisor's step on the tier it asks (`advisor` on a step).
  The hierarchy's top and the person's own agents (Hamza, 4 Nov 2026;
  `lib/agents-run.ts`, server-only, run by the morning refresh): the daily
  planner (`lib/planner.ts`, pure; one Haiku call since the beta, Sonnet on
  a plan that does not fit, `record_plan`, before the
  Research Agent) orders the due companies by what changed (`reasonsFor`:
  results within `RESULTS_NEAR_DAYS`, the alerts of `ALERT_DAYS` by kind,
  never a title) and adds at most `MAX_EXTRA` runs outside the schedule per
  agent; `checkPlan` drops a task for an agent off or at its ceiling, a
  subject not a candidate or a repeat, and the plan is kept as `plan` in
  research_cache, its extras run once (`runPlanExtrasInto`). Until the beta
  the Judge could ask Opus as an advisor before a hard call (`withAdvisor` in
  `lib/model-provider.ts`, the `advisor_20260301` tool under
  `ADVISOR_BETA`; a 400 is sent again without it, `withoutAdvisor`); since
  9 Nov 2026 a beta member's runs on Haiku with no advisor and a reading
  the check refuses whole is judged once more on Sonnet (`retry` in
  `runNewsResearch`), while the operator's and the allowlist's
  (`hostsOnDemand`) stays on Sonnet with the advisor (`HOSTED_JUDGE_MODEL`;
  Hamza, 9 Nov 2026). The lens agents (`lib/lens-agents.ts`, pure;
  `lensAgents` in the preferences) read the day's findings on Sonnet as a
  value, growth or dividend investor would (`LENS_CREED`, general words,
  never a person's methodology), each reading checked against the finding
  it cites (`parseLensResponse`, `lib/printed-figures.ts`), kept as
  `lenses` in research_cache, a second view and never a verdict. The Agent
  Builder (`lib/custom-agents.ts`, pure; the vault's `custom_agents`):
  words scanned (`wordsProblem`), compiled on Haiku (`compileRequestBody`,
  `parseCompile`: companies held or watched alone, the fixed
  `CUSTOM_SOURCES`, daily or weekly), tested on the past week on the
  Research Agent's steps with the question as its lens (`questionLens`,
  `runNewsResearch`), on only once tested and switched on, at most
  `MAX_CUSTOM_AGENTS`; its findings are alerts keyed `agent:` that
  `emailWorthy` leaves out. Every call goes to its tier's
  newest release (`newestModels` and `currentModel` in `lib/models.ts`,
  the list read by `lib/model-catalog.ts`, server-only, from GET
  /v1/models on the deployment's key, kept twelve hours, no tokens billed), sent again
  on the model as written when the new one answers 400 or 404. The Research Agent, the Thesis Hunter, the Calendar
  agent and the event reports keep their own runs as before. The
  Research Agent (`lib/research-agent.ts`, pure; `lib/research-agent-run.ts`,
  server-only) answers a company's news question against the person's lens
  (thesis, pillars, kill signals, watch items, the methodology's classes and
  rules) in five steps (`runNewsResearch`): Gather (`loadCompanyHeadlines`,
  `filingsOfWeek`, the earnings reports, the person's newsletter and podcast
  points), Filter with no model (`prefilter`: junk by source or headline, a
  repeat, stale, already reported), Sift on Haiku (`siftRequestBody`), Judge
  on Sonnet (`judgeRequestBody`, at most `MAX_FINDINGS`), Check (`parseJudge`:
  every ref given, every figure printed in a cited item or the lens; a finding with no
  figure, tied to nothing the lens names and only maybes dropped as too
  vague, `vagueFinding`), and the
  edge back to Gather (fewer than `MIN_KEPT` left widens `NEWS_WINDOW_DAYS` to
  `WIDE_WINDOW_DAYS` once); an open model runs every step on one model. It
  runs `RESEARCH_PER_MORNING` companies in the morning refresh and
  `RESEARCH_ON_OPEN` on opening the app (`companiesDue`), and keeps the
  findings, the dropped items with why, and every run with its steps in the
  vault's `research_cache`; ratings and lessons live in `agent_feedback`.
  The Thesis Hunter reads the kept items as `feed` refs (F1...) and records
  its runs there. What the price assumes (`pricedFactsFrom`: the reverse DCF
  at today's price, revenue growth delivered, the guidance, the person's
  cases; `pricedInRequestBody`, `parsePricedIn`, a pillar the thesis lacks
  dropped; `pricedInInto`) is asked on request on a thesis (slot
  `thesis_priced_in`) and kept `PRICED_KEEP_DAYS`. Agents (`/agents`, slots
  `agent_map`, `agent_cards`, `agent_curve`, `agent_rules`) and each agent's
  page (`/agents/[id]`: run now, off, ceiling, findings to rate, runs, aged
  calls, lessons) draw it; Company news marks each headline kept or left out
  (`NewsResearch`). The demo reads `data/samples/research_cache.json` and
  `agent_feedback.json`, fictional, and runs nothing. `npm run check:agents`.

- **The analyst plans; the app computes.** The Analyst screen is a
  tool-use loop (`lib/analyst-graph.ts`, `runAnalyst`) whose every turn is
  one `callModel` (`lib/analyst-agent.ts`), so it is capped, metered, gated
  by its contract, given its approved lessons, cached and sent to the tier's
  newest model like every other agent (Hamza, 4 Dec 2026: what the Claude
  Agent SDK does that fits the app, without LangChain; no model client
  library is imported anywhere, which the guard holds). Each turn runs every
  tool the answer calls with its input checked against the tool's zod
  schema, sends all the results back in one turn, a failed tool or input as
  an error result rather than a dropped one, returns the answer's own blocks
  unchanged so its thinking carries, and stops at `MAX_STEPS` rounds of
  tools (`AnalystLimitError`). No request forces a tool (`tool_choice` is
  `auto`), since Sonnet 5.5 and Opus 5.5 refuse a forced call. Its tools run only the app's own pure functions on the person's own
  data: a question becomes recipes over the ontology that `computeFigure`
  computes, verdicts come from `evaluate()` and cite their sections, context
  comes from a BM25 search of the vault (methodology, studies, reports,
  records, approved lessons), never from the model's memory. A number the
  tools did not return does not appear. A lesson the analyst proposes is kept
  in the vault and used only once the person approves it; a figure it computed
  can be kept as one of their own. `npm run check:analyst` runs the loop over
  a scripted model. The demo shows one conversation built by the
  tools themselves and runs no model.
