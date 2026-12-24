# Contributing

Questions and bug reports are welcome. Open an issue and say what you did, what
you expected and what happened. Never paste a real statement, holding or key:
issues are public.

## Changing the code

Open an issue first, so we can agree on the change before you spend time on it.
This repository receives merged changes from a private working copy. An accepted
change is applied there and arrives here in the next update, with a
`Co-authored-by` line that credits you.

You need Node 22 or later. The demo runs with no accounts and no keys:

```bash
npm ci
STORAGE=demo DEMO_PUBLIC=1 AUTH_SECRET=dev npm run dev
```

Before you send a change, run:

```bash
npm run typecheck && npm run lint
npm run check:guard
npm run build
```

CI runs every check on each pull request.

## What won't change

The three hard rules in the [README](README.md#three-hard-rules): the app never
trades, each person sees only their own data, and every check cites its rule.

Contributions are accepted under the [MIT licence](LICENSE).
