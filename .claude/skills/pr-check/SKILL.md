---
name: pr-check
description: Check an open pull request against the rules in AGENTS.md and report what breaks them. Runs only when typed as /pr-check, optionally with a PR number.
disable-model-invocation: true
argument-hint: "[PR number]"
---

# /pr-check

Check one pull request against this repository's rules and report. Change nothing: no edits, commits, pushes, comments or reviews unless asked afterwards.

## 1. Find the pull request

- With a number in `$ARGUMENTS`, check that PR.
- Without one, check the open PR for the current branch. If there is none, say so and stop.
- Read its title, body, base branch and the files it changes. With `gh`, `gh pr view <n> --json title,body,baseRefName,headRefName,files` and `gh pr diff <n>`. Where `gh pr` is refused, use `gh api repos/{owner}/{repo}/pulls/<n>` and `gh api repos/{owner}/{repo}/pulls/<n>/files`, or `git fetch` both branches and `git diff origin/<base>...origin/<head>`.
- Read AGENTS.md as it is on the PR's branch, and the pages under `docs/agents/` that cover what the PR changes. They are the source of the rules below; where the two differ, AGENTS.md and its pages win and the report says so.

## 2. Check each rule

Go through the diff with each rule. Quote the file and line for every finding.

**The hard rules**
1. Read-only outside the person's vault: no new path places, changes or cancels an order, writes to a broker or bank, or sends mail or push outside `lib/report-mail.ts` and `lib/push-send.ts`. Drive writes stay in `lib/user-drive.ts` under `drive.file`.
2. Each person sees only their own data: nothing new reads another person's vault. No money figure goes in a URL, a log line, an analytics event or the repository.
3. Cite the rule: a new check names its methodology section and the figure it tests. A rule the app cannot measure shows as the person's to check, never as passing. A missing figure says what it needs, never a zero.
4. One key, a cap per person: `ANTHROPIC_API_KEY` is read only in `lib/hosted-model.ts`. Every model call goes through `callModel` (or the analyst), names its agent and step, and is metered. No `MODEL_API_KEY` or `OPENAI_API_KEY`. The demo never calls a model.

**Working safely**
- No `.env` file other than `.env.example`, no key, token, password or connection string, anywhere in the diff.
- Sample data in `data/samples/` stays fictional. The showcase changes only when asked, and no real name, account, address or Drive file appears in it.
- `STORAGE=demo` reads no Drive and calls no model.
- A user-visible change adds a line to `docs/CHANGELOG.md`.
- A change to what the app keeps or sends updates `/privacy` and `/terms` in the same PR.

**Conventions**
- A new screen or slot is added to the tables in `lib/ontology.ts` with its condition, never drawn in a page by hand.
- Modules `docs/agents/platform.md` lists as pure import nothing server-only.
- A new figure family is an ontology field, measure, window or grouping, never a style-specific view.
- A Claude model name appears only in `lib/models.ts`.
- No user-visible text names the operator or their own portfolio (the library's credit excepted; AGENTS.md, "Nothing about one person"). Copy is terse and plain: no encouragement, no exclamation marks, not advice.
- A new form or button goes through `ActionForm`, `ActionButton` or `FileAction`, and a new connection setup carries a step-by-step guide.
- New behaviour that the instructions should describe is added in the same PR to the page under `docs/agents/` for its area (a new hard rule to AGENTS.md and `docs/agents/hard-rules.md`).

## 3. Checks and screens

- Say whether the PR's CI run passed, from its checks (`gh pr checks <n>`, or `gh api repos/{owner}/{repo}/commits/<head sha>/check-runs`). Do not run the full suite unless asked.
- If the PR changes what a screen draws, say whether its body shows 375px and 1440px, dark and light. If not, list it as owed.

## 4. Report

Open with one line: ready, or the number of findings. Then a table: rule, file and line, what breaks it, how it would be fixed. Then what could not be checked and why. Keep it short; no praise.
