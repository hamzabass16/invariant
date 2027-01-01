# The methodology, classes, the ontology, the library and the to-do

Part of the instructions for coding assistants. [AGENTS.md](../../AGENTS.md) is read at the start of every session and links here; read this page before changing anything it covers. The hard rules in AGENTS.md win over anything here. Moved out of AGENTS.md on 30 Dec 2026 with the text unchanged.

- **A methodology is judged on the book, by the app** (Hamza, 23 Oct 2026:
  "not all methodologies are right, and this should be a page that acts as
  a judgment on that, relative to the benchmarks"). Methodology's Evaluation
  view (`?view=evaluation`; `lib/methodology-evaluation.ts`, pure;
  `components/methodology/evaluation.tsx`) reads since the day the person
  set, else the day the methodology was adopted with `ADOPTED_MIN_DAYS` of
  figures after it, else where the value series begins (`startOf`), and says
  which. Whether they invest under it (`adherenceOf`): the listed book's
  share its classes place, today's breaches, the buys since placed by a
  class today (inferred, said so), the sales with a Decision Log entry; no
  class read without filings is a gap, never a drift. Whether it works: the
  tests of the fixed kinds `EVAL_TESTS` (in `lib/methodology.ts`, the
  methodology's optional `evaluation`, which the drafter fills only from
  what the document states), else the tests the person's own model proposed
  and they confirmed (the vault's `evaluation` file, `proposeEvaluation` in
  `lib/methodology-evaluation-run.ts`: the methodology's words and the
  record's dates, never an amount; `parseEvaluationResponse` drops a class
  or section it lacks and a day outside the record), else `defaultTests`:
  the book against the methodology's first benchmark with prices, else SPY,
  with Jensen's alpha; its worst fall; each class from when each holding was
  bought; earnings against price over five years (`perShareTtm`, else
  `epsTtm`, the price over the same quarters). Every verdict is the app's
  arithmetic (`EDGE_PTS`, `CLASS_EDGE_PTS`, `TRACK_PTS`); under `EARLY_DAYS`
  it is read and called too early; only holdings held today are counted, and
  the page says so. `npm run check:performance`.

- **A class counts its passes.** `required` filters must all hold; `criteria`
  hold in at least `minimum` (all when none is given), or in at least
  `minimumShare` percent of those that could be measured; a criterion with no
  reading does not hold and is reported as unread, never as passed
  (`classTest` in `lib/recipes.ts`). A criterion may carry `given`
  (conditions; when one fails it is not measured and leaves the count) and
  `or` (alternatives, each with its own `given`, read when the criterion
  itself does not hold); the reading says which alternative met it.

- **A methodology's measurement bases are fields, never per-holding
  overrides.** How a ratio is measured (which debt, which tax rate, which
  period, when a lender's cash flow is not conversion) is a field of the
  ontology with its basis in its description, derived in
  `fundamentalsOf` (`lib/edgar-facts.ts`) from the filings; the methodology
  picks the field. The facts are read on one basis (Hamza's Claude's audit,
  19 Oct 2026): a split shows as a period filed twice at a whole-number
  ratio on the diluted EPS, the diluted shares or the shares outstanding
  (`splitsOf`), and every per-share figure and share count filed before the
  restating filing is put on today's count (`onTodaysShares`, said in
  `derived` and the notes); a twelve-month duration is a fiscal year only
  when a filing marks it FY (`periodsOf`; a 10-Q's trailing twelve months is
  not a year); a broker's `RevenuesNetOfInterestExpense` is read before the
  contract concept; `fundamentalsOf(t, price, priceCurrency, fx)` carries a price in
  another currency into the filings' at the day's rate (`listingRate` in
  `lib/markets-feed.ts`: listing units per filing unit, one listed share as
  one filed share; `valuationDefaults` and `dcfDefaults` take the same
  `fx`), and leaves the P/E and the yield as none, said so, when no rate
  can be read; the ontology's field descriptions say these bases; a
  balance last filed before the trailing period (`latestBalance` within its
  four quarters, `lastReported` for the note) is none, never counted. A
  class a person voted is reproduced by the rules that
  led to the vote, not recorded; no Records entry, preference or schema
  field sets a holding's class. The class a vote names is kept in its
  Decision Log entry as what was voted, never read as the holding's class.

- **Gaps grow the ontology.** A methodology carries `gaps`: what its document
  asks for that the ontology cannot express, recorded by the drafter and
  shown on the Methodology screen with a Copy button. They are read by a
  person and land as ontology changes in this repository for everyone;
  nothing adapts itself in production, and a gap never carries a figure of
  anyone's portfolio. The holding field `industry` (Hamza, 1 Dec 2026: a class gate
  should follow the document's "banks and insurance", not all of GICS
  Financials, which holds the card networks since 2023) is the GICS
  sub-industry from the index lists, else `subIndustryOfSic` in
  `lib/sectors.ts` for banks, insurers, airlines and freight carriers
  alone, laid on by `applyFilings` and the screener's `asHolding`.

- **Figures come from the methodology, never from a catalogue of views.** A
  methodology's figures, classes and rules are recipes (data, never generated
  code) that `lib/recipes.ts` computes. To let methodologies say something
  new, add a field, measure, window, grouping or panel to `lib/ontology.ts`
  and a case to `npm run check:setup`; never a style-specific figure family.
  The drafting prompt reads the ontology, so it learns the new entry without
  edits.

- **Every element carries its links.** A rule points at its section and the
  figure it tests; a figure at the fields it reads; the dashboard at what it
  shows. `graph()` exports them; the Graph screen shows them; `without()`
  keeps them consistent when the builder removes an element.

- **The app learns from fictional people, never from real ones.** The
  synthetic loop (`data/synthetic/`, `npm run check:synthetic`,
  `npm run synth:loop`) runs invented personas through the real pipeline and
  a judge names what the ontology, the recipe language or the drafter cannot
  say yet. Its proposals are read by a person and land as ordinary code
  changes; nothing adapts itself in production. The model half runs locally
  on a key in `.env.local` and its output stays in `synthetic-runs/`, which
  is not committed.

- **The library is a shelf, never a shortcut.** A ready-made methodology
  (`lib/library.ts`, `data/library/`) is a methodology file plus a plain
  summary and, when its author works from one, their stock template. It
  carries rules, classes and figures and nothing of anyone's portfolio, book,
  Decision Log or figures; a class in it is criteria on fields, never a list
  of symbols. Adopting it makes a draft the person confirms, like any other.
  HCMP's entry is the operator's newest adopted version (Hamza, 4 Dec 2026:
  a new person got v3.4 after v3.6 was adopted): its name and version are
  the file's, and `npm run library:hcmp -- <methodology.json>` lays the
  connector's `get_methodology` (`format: "json"`) on
  `data/library/hcmp.methodology.json`, the author's name and the book left
  out, whenever he adopts a new version. Checks that hold the engine's
  mechanics read v3.4 as written (`scripts/fixtures/`), never the library.
  `npm run check:library` holds this.

- **The to-do list is what the rules call for, read against what is on
  file.** `lib/todo.ts` derives it from the methodology's rules, the book,
  the records, the Decision Log and the filings: a breach, a sale without an
  entry, a holding no class places, a clock, a per-holding duty a manual rule
  names (a vote, a record, a valuation), the data a rule waits for. It never
  invents a task a rule did not ask for; a rule the app cannot read stays
  "yours to check". Each item names the action that answers it (`act`:
  trim, decide, vote, check, settle, log), and the form files a Decision Log
  entry whose `action` names the item's key and the terms (outcome, target
  weight, date, class voted). `withDecisions` lays them on the list: a dated
  trim, sale or probation is due on its date and back to now after it; a
  hold is decided for a quarter; a rule checked for a week; a clock whose
  date moved asks again. A vote's class is recorded and never applied: where
  it differs from the tests, a to-do item says so. A holding's record keeps
  its own triggers and kill signals (a price or a field at or past a
  level); `triggerNotices` makes a met one an alert and a decision.
  `npm run check:todo` holds it.
