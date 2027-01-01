---
name: verify
description: Check a change to Invariant in the running app before calling it done or asking to merge it. Starts the demo, opens and clicks the screens the change touches, runs the checks that cover it, and takes the phone and laptop preview pictures. Use after editing app/, components/, lib/ or scripts/, before opening or updating a pull request, and when asked to test, preview or screenshot the app.
argument-hint: "[what changed, or the screens to look at]"
---

# Verify a change in Invariant

Goal: show that the change works in the app a person sees, not only that it compiles. The work is done when four things hold, in this order: the demo was opened and the change looked at, the checks that cover it pass, the full set passes before the pull request, and the preview pictures exist and were looked at. Report what ran and what did not; never call a check passed that was not run.

## Ground rules

- Verify on the demo only: `STORAGE=demo`. It reads no Drive, calls no model and holds fictional figures (the showcase is the operator's book with every amount scaled). Never take a picture of a deployment with a person's data, and never use `PREVIEW_OPERATOR_EMAIL` for pictures.
- Change nothing outside the repository: no deploy, no Vercel or Google Cloud setting, no push to `main`, no `.env` file. AGENTS.md, Working safely.
- Stop only the server you started, by its process id.

## 1. Start the app

```bash
[ -d node_modules ] || npm ci --no-audit --no-fund
export STORAGE=demo DEMO_PUBLIC=1 AUTH_SECRET=local-only NEXT_TELEMETRY_DISABLED=1
npm run build                                   # a few minutes
npm start -- -p 3100 > /tmp/invariant.log 2>&1 & echo $! > /tmp/invariant.pid
until curl -s -o /dev/null -w '%{http_code}' localhost:3100/welcome | grep -q 200; do sleep 2; done
```

- Settings given on the command line win over a `.env.local`, so a local file set to Drive does not leak in.
- `npm run dev` (port 3000) is fine for a quick look while editing, but run the smoke and the pictures against the built server: the dev server compiles each page on its first visit, which times the smoke out, and draws its own overlay into pictures.
- Build again after every code change before the smoke or the pictures; the built server does not reload.
- When done: `kill "$(cat /tmp/invariant.pid)"`.
- If Playwright says its browser is missing ("Executable doesn't exist"), the Chromium installed on the machine is another version than the repository's Playwright. Do not install one; point the smoke and the pictures at it: `export PLAYWRIGHT_EXECUTABLE_PATH=/opt/pw-browsers/chromium` in Claude's cloud container, or the path `npx playwright install --dry-run chromium` names on a Mac.

## 2. Open the screens the change touches, and click

**Which screens.** A slot belongs to a screen in `lib/ontology.ts` (`SLOTS`, then the screen whose `slots` list names it; `SCREENS[id].href` is its address). A component under `components/<area>/` is drawn by the screen of that area. When unsure, `grep -rn "<ComponentName>" app components` finds the page.

**Which demo.** The demo reads its setup from the `pos_demo_setup` cookie. The setups are in `scripts/demo-scenarios.ts`:
- `showcase`: the book that looks most like a real one, with a methodology, theses, earnings reports and trades. The default for pictures. `/try` opens it with the tour.
- `individual-method`: a fictional book with a methodology; its route list reaches almost every screen.
- `individual`, `family`, `family-method`: no methodology, or a family office's inputs (statements, funds, property).
- `new`: no setup, the first visit (Welcome, sign-in, public pages).
Each setup's `routes` is the list the smoke opens, and a good map of where things are.

**How to look.** With Playwright (Chromium is installed; `require('playwright')` works) or the pictures in step 4, open each touched screen at 375px and 1440px, in dark and light. Check:
- The change is there and reads as intended, with the figures the data should give. A figure with no data says what it needs, never a zero (AGENTS.md, hard rule 3).
- Nothing covers text, nothing is cut off or displaced, no chart label overlaps another.
- On a phone nothing swipes sideways; from 1024px no side of the page is left empty.
- No console error and no "This page couldn't load".
- If it shows money: the eye left of Settings (stealth mode) hides the amounts.
- Each card's freshness badge still says the right thing (Live, At the close, Daily, Snapshot in the demo).

**What to click.** For a button or form, press it in the demo: it must draw its check mark with a word (`DoneMark`), or say what went wrong in a sentence. The demo keeps choices in a cookie, so a change shows on the next load. Flows the smoke already drives end to end, so a change near them is covered by step 3: keeping a trade's reason and Dismiss on Notifications, the portfolio switch on Holdings, the Welcome setup, suggesting and confirming a methodology, Mark checked on the to-do, the review's page and PDF on Reviews, the earnings report's page and PDF, the greeting, and the demo's MCP server at `/api/mcp`.

## 3. Run the checks

**While fixing**, run only what covers the change, then re-run only what failed:

```bash
# the checks that import a changed lib module
git diff --name-only origin/main -- lib | sed -E 's#^lib/##; s#\.tsx?$##' \
  | while read m; do grep -lE "lib/$m\"" scripts/check-*; done | sort -u
npm run check:guard        # always: the hard rules
npm run typecheck
npm run lint               # errors fail; warnings already on main are not this change's
```

Add `check:screens` for any change to a screen, slot, component or layout; `check:mcp` for the connector's tools or agent keys; `check:pdf` for a report, review or thesis PDF.

**Before the pull request**, the whole set, as CI runs it (`.github/workflows/ci.yml`), then the build and the smoke in both themes:

```bash
for c in guard setup screens performance decisions library todo options exposure data synthetic report vault statements import research analyst markets earnings theses community agents model mcp pdf wrapped; do
  npm run -s check:$c || echo "FAILED check:$c"
done
npm run typecheck && npm run lint && npm run build     # then restart the server (step 1)
SMOKE_URL=http://localhost:3100 npm run smoke
SMOKE_URL=http://localhost:3100 SMOKE_THEME=light npm run smoke
```

- The smoke opens every setup's routes at 375px and 1440px and fails on a non-200, a sideways scroll, a console error, the error screen, a chart label cut off or overlapping, a phone box that swipes, or an empty side. `SMOKE_WIDTHS=phone` (or `laptop`) narrows it while fixing; `SMOKE_WIDE=1` adds 1920px after a layout change.
- If a new route matters, add it to its setup's `routes` in `scripts/demo-scenarios.ts` so the smoke keeps opening it.
- If a check fails on `main` too, say so with its output rather than fixing it inside this change.

## 4. Take the preview pictures

```bash
npm run shots -- --out /mnt/project-files/app/<topic> /holdings /performance
npm run shots -- --out /mnt/project-files/app/<topic> --section "Against your fair value" /holdings
npm run shots -- --scenario individual-method --widths phone --themes light /notifications
```

- `scripts/shots.ts` takes each route at 375px and 1440px, dark and light, at twice the pixels, the whole page, or with `--section` the one card whose heading carries those words. Files are named `<route>-<theme>-<width>.png`. Bars fixed to the screen are kept out of the way (the phone's tab bar in a whole page, every bar around a card), so none is printed over the content. It fails on a non-200, a page error or a heading it cannot find.
- For a before and after, take the before from the public demo, which serves `main`: `--url https://portfolio-os-demo.vercel.app --out /mnt/project-files/app/<topic>/before`.
- `<topic>` is a short name for the change (`avg-price-column`, `phone-tables`). `/mnt/project-files/app/` is the project's shared folder; on a machine without it, use `./shots` (ignored by git).
- Open every picture and look at it before sending any of it: no box over text, nothing displaced, nothing cut off, the change visible. A picture that shows a problem is a finding, not a deliverable.

## 5. Report

In the pull request body, and in the reply that links it:
- **Checks**: which ran and passed (counts, both smoke themes and widths), which failed with the line that says why, and which were not run and why.
- **Pictures**: the folder, and which screen each picture shows, before and after where there is one.
- What was looked at by hand in step 2, in a line or two, and anything that could not be checked in the demo (a real broker, Drive, mail, a model call).
