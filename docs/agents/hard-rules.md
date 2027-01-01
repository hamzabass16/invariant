# The hard rules, in full

The full text of the hard rules. AGENTS.md carries a shorter version of each; where the two differ, this page governs, and a change to a hard rule changes both in the same PR.

## Three hard rules

1. **Read-only, outside the person's own vault.** No code path places,
   changes or cancels an order, creates an alert at a broker, or writes to a bank or
   broker. The only writes are to the person's own vault (`lib/vault.ts`):
   today the "PortfolioOS" folder in their Drive, from `lib/user-drive.ts`
   alone, under the `drive.file` scope alone. The one outbound message is
   the scheduled report and the alerts a check found new
   (`lib/report-mail.ts`, the only mail path), sent to the person's own
   sign-in address and nobody else, and the sign-up code, sent to the
   address being verified, which becomes that sign-in address. The one
   notification is the recap after each US close, sent by Web Push to the
   devices the person turned on themselves (`lib/push-send.ts`, the only
   push path), every amount masked. `npm run check:guard` fails otherwise.
2. **Each person sees only their own data.** Google or Microsoft sign-in
   against `ALLOWED_EMAILS`, or an account in the app's own store
   (`lib/users.ts`, in the registry's database: an address, a scrypt
   password hash and, during sign-up, the hash of the code emailed to it,
   never a figure, a setup or a token of anyone's money; from 9 Nov 2026 its
   plan, which sets only its monthly AI allowance), made only while
   `SIGN_UP=open`, or `SIGN_UP=invite` with an invitation the operator made
   on /ops (`makeInvite`, kept as a keyed hash and a copy sealed under
   `REPORT_KEY`, used up when the account is made, carried from Create an
   account to a Google or Microsoft sign-in in the `pos_invite` cookie;
   Hamza, 9 Nov 2026: the beta is invite-only): by Google or Microsoft at
   the first sign-in, or by email and password verified with a six-digit
   code sent through the one mail path. The allowlist and the store are
   re-read on every request. Delete my account on Account settings
   (`deleteAccount` in `lib/beta-run.ts`) deletes everything the deployment
   keeps about an account made here; the vault stays in their Drive. Each
   person's figures are read with their own token from their own Drive; an
   email sign-in has no folder token, so it links a Google Drive once on
   Welcome (`app/api/vault/google`, `drive.file` alone) and its refresh
   token is kept sealed in `vault_choices` (`chooseDrive`), read only to
   open the folder (`openVault`), the morning refresh and the MCP consent.
   Money data never goes in a URL, a log line, an analytics
   event or this repository.
3. **Cite the rule.** Every check names the section of the person's methodology
   it comes from and the figure it tests. A rule the app cannot measure is
   shown as theirs to check, never as passing; a figure that reads data no
   input supplies says what it needs, never a zero; a methodology takes effect
   only once they confirm it.
4. **Our key, a cap per person** (Hamza, 4 Nov 2026: "host all of the AI";
   no one brings a key). Every model call (reading or suggesting a
   methodology, a study, the analyst, a report's commentary, the property
   watch, the market recap, Add data, a watcher or a screen asked in words)
   runs on Claude under the deployment's one key, `ANTHROPIC_API_KEY`, read
   in `lib/hosted-model.ts` alone (`hostedProvider`, `providerFor(vault)`
   from the vault's `owner`), never logged, echoed or written to a vault;
   the guard fails on that read anywhere else and on any `MODEL_API_KEY` or
   `OPENAI_API_KEY`. Each call is metered per person (`lib/model-meter.ts`:
   the registry's `model_spend`, a keyed fingerprint of the sign-in, the
   month, the estimated cost at list price from `costOf`, the number of
   calls; never a prompt, an answer or a figure; and by agent with no
   person, `agent_spend`, drawn on /ops) and refused once the month reaches
   the person's plan's cap (`PLAN_CAPS_USD` over `DEFAULT_PLAN_CAPS` in the
   pure `lib/plans.ts`, `capFor` in `lib/beta-run.ts`, laid on the provider
   by `providerFor` as `cap`), else `MODEL_CAP_USD`, else `DEFAULT_CAP_USD`,
   with `CAP_REACHED` (`assertWithinCap` in `callModel` and the analyst); an
   operator or an address on the allowlist keeps the deployment's cap. Past
   the cap the scheduled prose pauses and says so; the figures, checks and
   alerts never call the model and keep running. A meter that cannot
   be read lets the call through and logs it. Setup's AI card shows the
   month against the cap. No call without the key, without a sign-in behind
   the vault, or in the demo, which never calls a model. Wherever this file
   says the person's own provider, key or model, it now means this one.
   **Since the beta (Hamza, 9 Nov 2026, the hybrid AI), what a person asks
   for on demand runs on their own Claude** through the connector, not on
   this key: the analyst, Add to thesis, a study on request, Performance's
   insights, the property watch, the evaluation proposal and Add data's
   Claude source are "Ask your Claude" cards (`AskClaudeCard` in
   `components/app/ask-claude.tsx`; the prompts in the pure
   `lib/ask-claude.ts`, each naming the connector's tools, every number from
   a tool and no advice; whether the connector is added from the beta's
   `connector_added` count, `connectorAdded` in `lib/beta-run.ts` and
   `askState` in `lib/ask-claude-run.ts`), and their actions refuse with
   `ASK_CLAUDE_SENTENCE` (`assertHostedOnDemand`). Only the operator and the
   allowlist keep the buttons (`hostsOnDemand` in `lib/deployment.ts`, the
   workspace's `askClaude`). What runs by itself stays on this key: the
   first methodology draft, the screens and watchers in words, the
   statements, newsletters, podcasts, releases, calls and studies after
   results, and the scheduled agents, the daily planner, the Research
   Agent's judge (no Opus advisor; the operator and the allowlist keep
  Sonnet with the advisor), the recap, the reviews' commentary,
   answers and news and the earnings commentary and reaction now on Haiku
   first, asked once more on Sonnet when the app's check refuses the first
   reading (`callChecked`, `tierAbove`); the lens agents stay off until the
   person turns one on.
