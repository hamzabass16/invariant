/**
 * The connector's tools in plain words, for the tours and Setup's card: what a
 * person's own Claude or ChatGPT can call once the app is added as a
 * connector. Pure and small, so a client component can draw it without the
 * tools themselves; `npm run check:mcp` holds it to MCP_TOOLS, name for name
 * and write for write.
 */

export type ConnectorTool = { name: string; what: string; writes?: true };

export const CONNECTOR_TOOLS: readonly ConnectorTool[] = [
  { name: "get_overview", what: "Start here: net worth, the largest holdings, your checks counted by result, open alerts and the to-do." },
  { name: "get_holdings", what: "Your holdings with any figure the app reads, from weight and value to revenue growth and ROIC." },
  { name: "get_methodology", what: "Your methodology: every rule with its section, every class and every figure." },
  { name: "run_checks", what: "Runs your rules on the book, each result with its section, the value now and the limit." },
  { name: "compute_figures", what: "Computes a figure you ask for, the way the screens compute it." },
  { name: "describe_recipes", what: "What the app can compute, so a figure can be asked for in its terms." },
  { name: "get_alerts", what: "The alerts open now and those cleared lately." },
  { name: "get_todo", what: "What your rules call for now, and what done looks like." },
  { name: "get_decision_log", what: "Your Decision Log, newest first, or one holding's entries." },
  { name: "get_latest_review", what: "The last weekly or monthly review, section by section." },
  { name: "search_vault", what: "Searches your methodology, studies, reviews and records." },
  { name: "get_theses", what: "Your stock and market theses, with their pillars, triggers and readings today." },
  { name: "get_thesis_proposals", what: "What it proposed to your theses that still waits for you, and what you approved or denied lately, here or on Theses." },
  { name: "get_results_to_read", what: "The results your companies released lately, and what each thesis already holds since." },
  { name: "write_thesis", what: "Proposes a change to a thesis, which you approve on Theses; a note alone is added at once.", writes: true },
  { name: "decide_thesis_proposal", what: "Approves or denies a waiting proposal when you tell it to, as Keep and Delete on Theses do.", writes: true },
  { name: "edit_evidence", what: "Corrects or removes a note it added to a thesis, when you ask.", writes: true },
  { name: "get_edgar_facts", what: "A company's SEC figures over five years and the last twelve months." },
  { name: "propose_newsletter_senders", what: "Proposes the newsletters it found in your mail, which you keep or remove on Setup.", writes: true },
  { name: "propose_methodology", what: "Proposes a new version of your methodology, a draft you confirm on Methodology.", writes: true },
  { name: "record_decision", what: "Files a decision you made in your Decision Log, in your words.", writes: true },
  { name: "get_findings", what: "What the app's agents found on each company and thesis." },
  { name: "rate_finding", what: "Keeps your rating of an agent's finding, as you gave it.", writes: true },
  { name: "get_studies_to_write", what: "Starts the studies you asked for: their figures read and checks run, kept on Research, each with the brief to write it.", writes: true },
  { name: "write_study", what: "Writes a study's sections, each kept only when its figures are in the brief.", writes: true },
  { name: "get_research_to_lay_out", what: "Research on your theses not laid out yet, with its text and pictures." },
  { name: "add_research", what: "Keeps a report it wrote under Research on a thesis.", writes: true },
  { name: "write_research", what: "Lays research out in the app's own sections, every figure from the document.", writes: true },
  { name: "report_price_checks", what: "Says which of your own levels and triggers your broker's prices meet, never the prices.", writes: true },
];

/** The connector's tools split into what it reads and what it writes to your own vault. */
export function connectorGroups(): { reads: ConnectorTool[]; writes: ConnectorTool[] } {
  return { reads: CONNECTOR_TOOLS.filter((t) => !t.writes), writes: CONNECTOR_TOOLS.filter((t) => t.writes) };
}
