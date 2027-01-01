# Where each section of AGENTS.md went

On 30 Dec 2026 AGENTS.md was 3,500 lines (about 260 KB), all of it read at the start of every session. It was cut to the hard rules, the safety rules, the commands and an index, and every other section was moved, word for word, to a page under `docs/agents/`. This table lists each section of the long file, its lines in the last commit before the change (9c8af67), and where it is now. Nothing was dropped or reworded. The only new text is the opening lines of each page, the index, and the shorter hard rules and conventions in AGENTS.md, each pointing to its full text.

| Lines | Section | Now in |
| -: | :- | :- |
| 1-21 | Opening paragraphs (the name Invariant, one app for anyone, open source) | AGENTS.md, unchanged |
| 23-111 | Three hard rules (four rules) | docs/agents/hard-rules.md in full; a shorter version in AGENTS.md |
| 114-115 | Working safely: Never commit a key, a token or .env.local | AGENTS.md, unchanged |
| 116-127 | Working safely: Sample data is fictional; the showcase | AGENTS.md, unchanged |
| 128-129 | Working safely: STORAGE=demo and DEMO_PUBLIC | AGENTS.md, unchanged |
| 130-130 | Working safely: Never set PREVIEW_OPERATOR_EMAIL in Vercel | AGENTS.md, unchanged |
| 131-132 | Working safely: Ask before any deploy, settings change or push to main | AGENTS.md, unchanged |
| 133-142 | Working safely: Run every check before and after a change | AGENTS.md, unchanged |
| 143-159 | Working safely: The enrolment registry | docs/agents/data-kept.md; a pointer in AGENTS.md |
| 160-170 | Working safely: The beta is measured, never watched | docs/agents/data-kept.md |
| 171-171 | Working safely: Every user-visible change adds a line to docs/CHANGELOG.md | AGENTS.md, unchanged |
| 175-178 | Conventions: Design | docs/agents/ui.md |
| 179-431 | Conventions: One skeleton, filled by the methodology | docs/agents/screens.md; a short version in AGENTS.md |
| 432-490 | Conventions: Two layouts | docs/agents/ui.md |
| 491-541 | Conventions: The verdict first, cited in the margin, and one search | docs/agents/screens.md |
| 542-651 | Conventions: Every company has a page, opened from its ticker | docs/agents/research.md |
| 652-817 | Conventions: Insiders, short interest, the options' move and what the markets bet on | docs/agents/markets.md |
| 818-921 | Conventions: The screener runs the person's classes on the S&P 500 and the Nasdaq-100; the top funds are ranked by them | docs/agents/research.md |
| 922-941 | Conventions: Each company is read once for everyone | docs/agents/research.md |
| 942-982 | Conventions: Forward multiples, peers and the watchlist's reference | docs/agents/research.md |
| 983-990 | Conventions: ChatGPT signs in like Claude | docs/agents/connector.md |
| 991-1054 | Conventions: A person's own agents connect with a key; alerts can reach them through one | docs/agents/connector.md |
| 1055-1088 | Conventions: iPhone widgets through Scriptable, behind a widget-only key | docs/agents/connector.md |
| 1089-1121 | Conventions: "Did you know?" tips, and the widgets picked and made | docs/agents/ui.md |
| 1122-1133 | Conventions: No Quartr in the app | docs/agents/earnings.md |
| 1134-1146 | Conventions: A chart is drawn alone, with no Chart / Table switch | docs/agents/ui.md |
| 1147-1179 | Conventions: Lists of things are grids | docs/agents/ui.md |
| 1180-1191 | Conventions: Portfolios are filters on one book | docs/agents/book.md |
| 1192-1205 | Conventions: Brokers through the person's own keys, free and read-only | docs/agents/book.md |
| 1206-1223 | Conventions: One holdings model | docs/agents/book.md |
| 1224-1234 | Conventions: A card that states a market figure places it on a range | docs/agents/ui.md |
| 1235-1261 | Conventions: Lawful sources on the beta | docs/agents/markets.md |
| 1262-1366 | Conventions: Markets come from one feed, read-only | docs/agents/markets.md |
| 1367-1396 | Conventions: Dividends: a screen of its own, first for an income methodology | docs/agents/screens.md |
| 1397-1419 | Conventions: Before the open, after the close and since the results | docs/agents/markets.md |
| 1420-1533 | Conventions: Earnings: a calendar, an alert the day before, a report after | docs/agents/earnings.md |
| 1534-1599 | Conventions: Theses: market theses and stock theses, the latter as holdings and watchlist | docs/agents/theses.md |
| 1600-1624 | Conventions: Research on a thesis is kept whole and laid out in the app's own style | docs/agents/theses.md |
| 1625-1637 | Conventions: Add to the thesis is one upload, and everything added is research | docs/agents/theses.md |
| 1638-1648 | Conventions: The person's Claude can add research it wrote | docs/agents/theses.md |
| 1649-1668 | Conventions: Evidence is corrected, proposals amended, watch items watched | docs/agents/theses.md |
| 1669-1679 | Conventions: A release's quarter moves the trailing figures before the 10-Q | docs/agents/earnings.md |
| 1680-1716 | Conventions: Add to thesis runs in the app, on the person's own key, and nothing moves until they approve | docs/agents/theses.md |
| 1717-1759 | Conventions: Community: follow others' theses and see their portfolios | docs/agents/community.md |
| 1760-1789 | Conventions: Clubs: the club's own Drive folder, its members and virtual competitions | docs/agents/community.md |
| 1790-1805 | Conventions: The moat, in the app | docs/agents/community.md |
| 1806-1832 | Conventions: More of the moat | docs/agents/community.md |
| 1833-1871 | Conventions: Twenty more ways | docs/agents/community.md |
| 1872-1928 | Conventions: Twenty further ways | docs/agents/community.md |
| 1929-1965 | Conventions: What Rallies.AI taught, built on the person's own rules | docs/agents/research.md |
| 1966-2066 | Conventions: The agents follow "PortfolioOS: Agents, Research Agent and Agent Builder" | docs/agents/agents.md |
| 2067-2091 | Conventions: A methodology is judged on the book, by the app | docs/agents/methodology.md |
| 2092-2135 | Conventions: How revenue became profit, as a flow | docs/agents/earnings.md |
| 2136-2156 | Conventions: Credit stress on Macro, from the filings | docs/agents/markets.md |
| 2157-2192 | Conventions: Flows: where money is moving, a screen of its own | docs/agents/markets.md |
| 2193-2218 | Conventions: Where the money in ETFs went, from the SEC | docs/agents/markets.md |
| 2219-2233 | Conventions: The value map places each company by its forward P/E against its EPS growth | docs/agents/research.md |
| 2234-2254 | Conventions: Performance reads its figures through the methodology, on request | docs/agents/screens.md |
| 2255-2318 | Conventions: One earnings report per results, a document drawn as a page and a PDF, kept in the ontology | docs/agents/earnings.md |
| 2319-2326 | Conventions: A class counts its passes | docs/agents/methodology.md |
| 2327-2345 | Conventions: The engine comes from the filing itself | docs/agents/research.md |
| 2346-2378 | Conventions: Listings abroad and funds named by ISIN | docs/agents/research.md |
| 2379-2403 | Conventions: A methodology's measurement bases are fields, never per-holding overrides | docs/agents/methodology.md |
| 2404-2414 | Conventions: Gaps grow the ontology | docs/agents/methodology.md |
| 2415-2443 | Conventions: The software fixes itself; the operator merges | docs/agents/platform.md |
| 2444-2450 | Conventions: Figures come from the methodology, never from a catalogue of views | docs/agents/methodology.md; a short version in AGENTS.md |
| 2451-2454 | Conventions: Every element carries its links | docs/agents/methodology.md |
| 2455-2471 | Conventions: Pure logic in pure modules | docs/agents/platform.md; a short version in AGENTS.md |
| 2472-2540 | Conventions: Reviews are the methodology's slots, in HCMP's order | docs/agents/reviews.md |
| 2541-2615 | Conventions: Recap: the investing year as cards | docs/agents/reviews.md |
| 2616-2623 | Conventions: The app learns from fictional people, never from real ones | docs/agents/methodology.md |
| 2624-2656 | Conventions: Research: figures from filings, verdicts from recipes, prose from the model | docs/agents/research.md |
| 2657-2669 | Conventions: One request shape, any provider | docs/agents/platform.md |
| 2670-2718 | Conventions: A statement is read by the model and checked by the app | docs/agents/book.md |
| 2719-2812 | Conventions: A newsletter becomes a digest on the person's key | docs/agents/newsletters.md |
| 2813-2844 | Conventions: A podcast becomes a write-up on the person's key, with a perspective on their book | docs/agents/newsletters.md |
| 2845-2878 | Conventions: The Thesis Hunter looks for what bears on each thesis, weekly | docs/agents/theses.md |
| 2879-2911 | Conventions: A thesis exports as a PDF to keep or share | docs/agents/theses.md |
| 2912-2925 | Conventions: One notification after each close | docs/agents/platform.md |
| 2926-2933 | Conventions: The property watch runs in the app | docs/agents/book.md |
| 2934-2955 | Conventions: The analyst plans; the app computes | docs/agents/agents.md |
| 2956-2969 | Conventions: The library is a shelf, never a shortcut | docs/agents/methodology.md |
| 2970-2986 | Conventions: The to-do list is what the rules call for, read against what is on file | docs/agents/methodology.md |
| 2987-3102 | Conventions: A person's own Claude reads through the app's tools | docs/agents/connector.md |
| 3103-3127 | Conventions: A greeting when the person comes back, never while they use the app | docs/agents/ui.md |
| 3128-3138 | Conventions: Customisation never touches a methodology | docs/agents/ui.md |
| 3139-3153 | Conventions: Add data is the person's own shelf, read-only | docs/agents/book.md |
| 3154-3156 | Conventions: A document that cannot be read never looks empty | docs/agents/platform.md |
| 3157-3208 | Conventions: The figures refresh every morning | docs/agents/platform.md |
| 3209-3291 | Conventions: Scheduled runs are jobs, one per person | docs/agents/platform.md |
| 3292-3303 | Conventions: Opening the app catches up | docs/agents/platform.md |
| 3304-3352 | Conventions: Alerts are kept, checked twice a day and emailed once | docs/agents/platform.md |
| 3353-3399 | Conventions: A first visit offers sign in, sign up or the demo; a first sign-in lands on Welcome, then the tour | docs/agents/setup.md |
| 3400-3410 | Conventions: Setup is the one inputs page | docs/agents/setup.md |
| 3411-3417 | Conventions: Every connection setup guides the person | docs/agents/setup.md; a short version in AGENTS.md |
| 3418-3433 | Conventions: Every action says it worked | docs/agents/ui.md; a short version in AGENTS.md |
| 3434-3453 | Conventions: Every screen says how fresh it is | docs/agents/ui.md; a short version in AGENTS.md |
| 3454-3467 | Conventions: The person's own time, never a city written in | docs/agents/platform.md |
| 3468-3477 | Conventions: Nothing about one person or one deployment is written in the code | AGENTS.md, unchanged |
| 3478-3480 | Conventions: Copy | AGENTS.md, unchanged |
| 3481-3492 | Commands | AGENTS.md, unchanged |
| 3494-3501 | This is NOT the Next.js you know (written by next dev) | AGENTS.md, unchanged |
