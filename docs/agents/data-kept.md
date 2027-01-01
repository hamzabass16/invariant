# What the deployment keeps, and the beta's measures

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- The enrolment registry (`lib/registry.ts`) is the one thing the deployment
  keeps about a person: their report schedule and their Google refresh token,
  encrypted with `REPORT_KEY`, each month's estimated AI spend under a
  fingerprint of the sign-in (`model_spend`, kept a year, `pruneSpend`), and, only while they choose to share on
  Community, the card they shared (`community_profiles`: a handle, a name,
  their theses' words and their weights in percent and, when ticked, their
  track record in percent; never an amount, an account or a token), and the
  clubs a person started or joined (`clubs`, `club_members`,
  `club_competitions`, `club_entries`, with the library, meetings, votes
  and the records kept after leaving: the club, each member's sign-in,
  chosen name and role, and their virtual trades; never a figure of their
  own money), and thesis receipts (`thesis_receipts`: a fingerprint and a
  time, never the words or whose). The token is decrypted only inside the cron run
  and never reaches a screen, a log or a response. Withdrawing deletes the
  row; Stop sharing deletes the card. Beside it the registry keeps public
  company figures for everyone (`company_figures`, below), nothing of a
  person.

- **The beta is measured, never watched** (Hamza, 9 Nov 2026). Five steps
  (`BETA_EVENTS` in `lib/plans.ts`: signed up, a statement read, a
  methodology confirmed, a weekly review opened, the connector added) are
  counted the first time each person takes
  them, in the registry's `beta_events` under the meter's keyed
  fingerprint, never the address (`recordEvent` in `lib/beta-run.ts`,
  never failing the action it rides on; an operator and the allowlist are
  not counted). /ops draws them as people and shares of those who signed
  up, the AI by agent this month and last, and the invitations. The
  founding plan was removed when the app went open source (Hamza, 26 Nov
  2026); the `committed_at` column is left in `app_users`, unread.
