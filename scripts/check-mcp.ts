/**
 * The MCP server a person adds to their own Claude (lib/mcp.ts,
 * lib/mcp-tools.ts, lib/mcp-auth.ts): the sign-in seals what it carries and
 * opens nothing it did not seal, codes go only to Claude or a loopback
 * address, PKCE and the allowlist are enforced at every step, the protocol
 * answers as Streamable HTTP asks, every tool is read-only and runs over the
 * showcase with figures from the app, and nothing reaches the vault before a
 * tool is called. Run: npm run check:mcp
 */
import { createHash, randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { openRulesDocument } from "../lib/open-rules";
import { againstWords, moversOf, pointsBySymbol, splitOf, widgetPayload, REFRESH_CLOSED_MINUTES, REFRESH_OPEN_MINUTES, WIDGET_HOLDINGS } from "../lib/widget";
import { WIDGET_VIEWS, widgetScript } from "../lib/widget-script";
import { SKILL_NAME, skillMarkdown } from "../lib/invariant-skill";
import { crc32, storedZip } from "../lib/zip-store";

import { alertsFileSchema, EMPTY_ALERTS, markDelivered, reconcile } from "../lib/alerts";
import { withForms } from "../lib/insiders";
import { composeBook } from "../lib/compose-book";
import { decisionsFileSchema } from "../lib/decisions";
import { filingsFileSchema } from "../lib/filings";
import { bookSchema } from "../lib/holdings";
import { EMPTY_MARKETS } from "../lib/markets";
import { demoEarnings, earningsFileSchema } from "../lib/earnings";
import { handleRpc, LATEST_PROTOCOL, toolList, type RpcReply } from "../lib/mcp";
import {
  accessGrant,
  authorizationServer,
  challenge,
  CLAUDE_CALLBACKS,
  clientOf,
  clientRedirects,
  issueCode,
  mcpKey,
  pkceOk,
  protectedResource,
  readAuthorize,
  redirectAllowed,
  redirectMatches,
  register,
  resourceOf,
  tokenReply,
} from "../lib/mcp-auth";
import { RESEARCH_INSTRUCTIONS, RESEARCH_TOOLS, type ResearchSource } from "../lib/mcp-research";
import { CONNECTOR_TOOLS } from "../lib/connector-tools";
import { AGENT_ONLY_TOOLS, agentTools, MCP_TOOLS, SCOPE_TOOLS_KNOWN, type McpSource } from "../lib/mcp-tools";
import { AGENT_GUIDES } from "../lib/agent-guides";
import { AGENT_INSTRUCTIONS, AGENT_SCOPES, agentFormScopes, agentReplaceMessage, agentSetupMessage, agentUpdateMessage, DEFAULT_SCOPES, isWidgetKey, WIDGET_SCOPE, sameNameKey, scopeChange, grantKey, keyFromHeaders, keyMayCall, newKey, openGrant, parseKey, sameHash, scopesFrom, sealGrant, secretHash } from "../lib/agent-keys";
import { agentQueue, emailCarries, healthOf, holdLimit, notifyFrom, tierOf } from "../lib/agent-notify";
import { confirmedNow, DEFAULT_NOTIFY, versionOf, withConfirmed, withSaved, type Notify } from "../lib/notify-setting";
import { addedReads, resultsToRead, ROUTINE_DAILY_DAYS, routineSchedule, withThesisReads } from "../lib/theses";
import type { EarningsEntry } from "../lib/earnings";
import { EMPTY_SENDERS, proposeSenders, type ProposedSender } from "../lib/newsletters";
import { methodologySchema, type Methodology } from "../lib/methodology";
import { defaultPortfolios, type PortfoliosFile } from "../lib/portfolios";
import { DEFAULT_PREFERENCES, EMPTY_RECORDS, preferencesSchema } from "../lib/preferences";
import { researchFileSchema } from "../lib/research";
import { shownWhen } from "../lib/screens";
import { setupSchema } from "../lib/setup";
import { EMPTY_STATEMENTS } from "../lib/statements";
import { evidenceChangedIn, thesesFileSchema, ThesisWriteProblem, writeThesis, type ThesisWrite } from "../lib/theses";
import { brokerNotices, unknownChecks, withBrokerChecks, BROKER_PREFIX } from "../lib/alerts";
import { decisionFromAgent, decisionFromWrite, DecisionWriteProblem, EMPTY_DECISIONS, withDecision } from "../lib/decisions";
import { chosenWrite, claudeWriteHref, DECIDED_SHOWN_DAYS, decidedSince, decidedWords, evidenceOnly, outcomeOf, partsOf, partViews, thesisWritesFileSchema, withDecidedWrite, withoutPendingWrite, withPendingWrite } from "../lib/thesis-writes";
import { checkSections, unprintedFigures, writableStudies } from "../lib/study-writes";
import { studySchema } from "../lib/research";
import { recordFields } from "../lib/holdings";
import type { Decision } from "../lib/decisions";

let passed = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? `: ${detail}` : ""}`);
}

// --- Sealing and the sign-in ---------------------------------------------

const key = mcpKey("a-long-enough-test-secret-for-the-check")!;
const other = mcpKey("another-long-enough-test-secret-entirely")!;
check("no key from a missing or short AUTH_SECRET, so sign-in stays closed", mcpKey(undefined) === null && mcpKey("short") === null && key.length === 32);

const ORIGIN = "https://po.example.app";
const RESOURCE = resourceOf(ORIGIN);
const NOW = 1_760_400_000;
const EMAIL = "owner@example.com";
const allowed = (e: string): boolean => e === EMAIL;

check("the protected resource names the /api/mcp address and the app as its issuer", JSON.stringify(protectedResource(ORIGIN)) === JSON.stringify({ resource: `${ORIGIN}/api/mcp`, authorization_servers: [ORIGIN], scopes_supported: ["portfolio.read"], bearer_methods_supported: ["header"], resource_name: "Invariant" }));
const as = authorizationServer(ORIGIN);
check("the authorization server offers S256, public clients, registration and Claude's published document", (as.code_challenge_methods_supported as string[]).join() === "S256" && (as.token_endpoint_auth_methods_supported as string[]).join() === "none" && as.client_id_metadata_document_supported === true && as.registration_endpoint === `${ORIGIN}/api/mcp/oauth/register` && as.issuer === ORIGIN);
check("the 401 points at the resource metadata", challenge(ORIGIN).includes(`resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/api/mcp"`) && challenge(ORIGIN, "invalid_token").includes('error="invalid_token"'));

const reg = register(key, { redirect_uris: [CLAUDE_CALLBACKS[0]], client_name: "Claude", token_endpoint_auth_method: "none" });
check("Claude registers with its callback and gets a sealed client id", reg.ok && typeof reg.reply.client_id === "string" && (reg.reply.client_id as string).startsWith("pos1."));
check("a client that would send codes elsewhere is refused at registration", !register(key, { redirect_uris: ["https://evil.example/cb"] }).ok && !register(key, { redirect_uris: ["http://example.com/cb"] }).ok && !register(key, { redirect_uris: [] }).ok && !register(key, { redirect_uris: [CLAUDE_CALLBACKS[0], 7] }).ok);
check("a confidential client is refused: clients here are public", !register(key, { redirect_uris: [CLAUDE_CALLBACKS[0]], token_endpoint_auth_method: "client_secret_basic" }).ok);
const regLocal = register(key, { redirect_uris: ["http://localhost/callback", "http://127.0.0.1/callback"], client_name: "Claude Code" });
check("Claude Code registers its loopback addresses", regLocal.ok);

const clientId = (reg.reply as Record<string, unknown>).client_id as string;
const client = clientOf(key, clientId);
check("the client id opens to its own addresses and name", !!client && client.name === "Claude" && client.redirects?.[0] === CLAUDE_CALLBACKS[0] && !client.claude);
check("a client id sealed under another key, or tampered with, is unknown", clientOf(other, clientId) === null && clientOf(key, `${clientId.slice(0, -4)}AAAA`) === null && clientOf(key, "pos1.junk") === null && clientOf(key, "") === null);
check("Claude's published client documents are taken on claude.ai and claude.com only", clientOf(key, "https://claude.ai/oauth/claude-code-client-metadata")?.name === "Claude Code" && clientOf(key, "https://claude.com/x")?.claude === true && clientOf(key, "https://claude.ai.evil.example/x") === null && clientOf(key, "https://evil.example/claude") === null && clientOf(key, "https://claude.ai:8443/x") === null);
check("a loopback address matches on any port, and nothing else does", redirectMatches(["http://localhost/callback"], "http://localhost:3118/callback") && redirectMatches(["http://127.0.0.1/callback"], "http://127.0.0.1:50000/callback") && !redirectMatches(["http://localhost/callback"], "http://localhost:3118/other") && !redirectMatches([CLAUDE_CALLBACKS[0]], "https://claude.ai/api/mcp/auth_callback/x") && !redirectMatches(["https://evil.example/cb"], "https://evil.example/cb"));

const verifier = randomBytes(32).toString("base64url");
const challengeOf = (v: string) => createHash("sha256").update(v).digest("base64url");
const authParams = { client_id: clientId, redirect_uri: CLAUDE_CALLBACKS[0], response_type: "code", state: "st-1", code_challenge: challengeOf(verifier), code_challenge_method: "S256", resource: RESOURCE, scope: "portfolio.read offline_access" };
const read = readAuthorize(key, authParams, RESOURCE);
check("a well-formed request from Claude reads", read.ok && read.req.redirect === CLAUDE_CALLBACKS[0] && read.req.state === "st-1");
const shown = (p: Record<string, string | undefined>) => {
  const r = readAuthorize(key, p, RESOURCE);
  return !r.ok && "show" in r.problem;
};
const sentBack = (p: Record<string, string | undefined>, error: string) => {
  const r = readAuthorize(key, p, RESOURCE);
  return !r.ok && "redirect" in r.problem && r.problem.error === error && r.problem.redirect === CLAUDE_CALLBACKS[0];
};
check("an unknown client or a foreign address is shown on the page, never redirected to", shown({ ...authParams, client_id: "pos1.forged" }) && shown({ ...authParams, redirect_uri: "https://evil.example/cb" }) && shown({ ...authParams, redirect_uri: "http://localhost:9/cb" }));
check("no PKCE, plain PKCE, another resource or another scope goes back to Claude as an error", sentBack({ ...authParams, code_challenge: undefined }, "invalid_request") && sentBack({ ...authParams, code_challenge_method: "plain" }, "invalid_request") && sentBack({ ...authParams, resource: "https://other.example/api/mcp" }, "invalid_target") && sentBack({ ...authParams, scope: "portfolio.write" }, "invalid_scope") && sentBack({ ...authParams, response_type: "token" }, "unsupported_response_type"));

const GOOGLE_REFRESH = "1//google-refresh-token-for-the-check";
const code = read.ok ? issueCode(key, read.req, { email: EMAIL, provider: "google", refresh: GOOGLE_REFRESH }, NOW) : "";
const form = (o: Record<string, string>) => new URLSearchParams(o);
const exchange = (o: Record<string, string>, now = NOW + 10, isAllowed = allowed) => tokenReply(key, form({ grant_type: "authorization_code", code, client_id: clientId, redirect_uri: CLAUDE_CALLBACKS[0], code_verifier: verifier, resource: RESOURCE, ...o }), isAllowed, now);
const ok = exchange({});
check("the code exchanges for a bearer token and a refresh token, an hour and thirty days", ok.status === 200 && ok.body.token_type === "Bearer" && ok.body.expires_in === 3600 && typeof ok.body.refresh_token === "string");
check("nothing the client holds shows the sign-in's refresh token or the address", !JSON.stringify(ok.body).includes("google-refresh") && !JSON.stringify(ok.body).includes(EMAIL) && !code.includes("google-refresh"));
check("a wrong verifier, another client, another address or a late code is invalid_grant", exchange({ code_verifier: randomBytes(32).toString("base64url") }).body.error === "invalid_grant" && exchange({ client_id: "pos1.other" }).body.error === "invalid_grant" && exchange({ redirect_uri: "http://localhost:1/cb" }).body.error === "invalid_grant" && exchange({}, NOW + 301).body.error === "invalid_grant");
check("an address taken off the allowlist gets no token", exchange({}, NOW + 10, () => false).body.error === "invalid_grant");
check("the token endpoint names its grant types", tokenReply(key, form({ grant_type: "client_credentials" }), allowed, NOW).body.error === "unsupported_grant_type");

const access = ok.body.access_token as string;
const grant = accessGrant(key, `Bearer ${access}`, RESOURCE, allowed, NOW + 20);
check("the bearer token opens to the person, the provider and the sign-in's own refresh token", grant?.email === EMAIL && grant.provider === "google" && grant.refresh === GOOGLE_REFRESH && grant.resource === RESOURCE);
check("a token is refused when expired, for another server, off the allowlist, under another key, or not a bearer", accessGrant(key, `Bearer ${access}`, RESOURCE, allowed, NOW + 3700) === null && accessGrant(key, `Bearer ${access}`, "https://other.example/api/mcp", allowed, NOW + 20) === null && accessGrant(key, `Bearer ${access}`, RESOURCE, () => false, NOW + 20) === null && accessGrant(other, `Bearer ${access}`, RESOURCE, allowed, NOW + 20) === null && accessGrant(key, access, RESOURCE, allowed, NOW + 20) === null && accessGrant(key, null, RESOURCE, allowed, NOW + 20) === null);
check("a refresh token or a code is not a bearer token", accessGrant(key, `Bearer ${ok.body.refresh_token as string}`, RESOURCE, allowed, NOW + 20) === null && accessGrant(key, `Bearer ${code}`, RESOURCE, allowed, NOW + 20) === null);
const refreshed = tokenReply(key, form({ grant_type: "refresh_token", refresh_token: ok.body.refresh_token as string, client_id: clientId }), allowed, NOW + 4000);
check("the refresh token gives a new pair that reads", refreshed.status === 200 && refreshed.body.refresh_token !== ok.body.refresh_token && accessGrant(key, `Bearer ${refreshed.body.access_token as string}`, RESOURCE, allowed, NOW + 4010)?.email === EMAIL);
check("a refresh is refused for a bearer token, another client, after thirty days, or off the allowlist", tokenReply(key, form({ grant_type: "refresh_token", refresh_token: access }), allowed, NOW + 30).body.error === "invalid_grant" && tokenReply(key, form({ grant_type: "refresh_token", refresh_token: ok.body.refresh_token as string, client_id: "pos1.x" }), allowed, NOW + 30).body.error === "invalid_grant" && tokenReply(key, form({ grant_type: "refresh_token", refresh_token: ok.body.refresh_token as string }), allowed, NOW + 31 * 86400).body.error === "invalid_grant" && tokenReply(key, form({ grant_type: "refresh_token", refresh_token: ok.body.refresh_token as string }), () => false, NOW + 30).body.error === "invalid_grant");
check("PKCE needs a well-formed verifier", !pkceOk("short", challengeOf("short")) && !pkceOk(undefined, "x") && pkceOk(verifier, challengeOf(verifier)));

// --- The protocol ----------------------------------------------------------

const sample = <T>(file: string, parse: (x: unknown) => T): T => parse(JSON.parse(readFileSync(`data/samples/${file}`, "utf8")));
const m = sample("methodology.showcase.json", (x) => methodologySchema.parse(x));
const filings = sample("showcase.filings.json", (x) => filingsFileSchema.parse(x));
const research = sample("showcase.research.json", (x) => researchFileSchema.parse(x));
const decisions = sample("showcase.decisions.json", (x) => decisionsFileSchema.parse(x));
const book = composeBook(sample("showcase.book.json", (x) => bookSchema.parse(x)), { records: EMPTY_RECORDS, filings, research, markets: EMPTY_MARKETS, methodology: m })!;
const setup = setupSchema.parse({ version: 1, ownerName: "Sample", profile: "individual", baseCurrency: "USD", inputs: ["ibkr"], tradesOptions: false, helperName: null, methodology: m, updated: "2026-10-10T00:00:00.000Z" });
/** The demo's ASML and MA reports, at the days these checks were written for: ASML's release two weekdays before, MA's results the weekday before. */
function earningsFixture() {
  const raw = JSON.parse(readFileSync("data/samples/earnings.json", "utf8")) as { reports: { symbol: string; offset: number }[] };
  const at: Record<string, number> = { ASML: -2, MA: -1 };
  return { ...raw, reports: raw.reports.filter((r) => r.symbol in at).map((r) => ({ ...r, offset: at[r.symbol] })) };
}
const source = (portfolios: PortfoliosFile = defaultPortfolios(book)): McpSource => ({
  today: "2026-10-12",
  demo: true,
  setup,
  book,
  portfolios,
  shown: shownWhen(m, book, EMPTY_RECORDS, decisions),
  preferences: DEFAULT_PREFERENCES,
  records: EMPTY_RECORDS,
  decisions,
  alerts: EMPTY_ALERTS,
  research,
  reports: null,
  lessons: [],
  filings,
  statements: EMPTY_STATEMENTS,
  newslettersAddress: "statements+demo-news@example.com",
  propose: null,
  theses: sample("theses.json", (x) => thesesFileSchema.parse(x)),
  earnings: demoEarnings(earningsFixture(), "2026-10-12").file,
  calendar: [],
  watchlist: ["TEMX"],
  writeThesis: null,
  thesisWrites: null,
  decideThesisWrite: null,
  editEvidence: null,
  proposeMethodology: null,
  recordDecision: null,
  researchCache: null,
  hunter: null,
  feedback: null,
  rateFinding: null,
  studiesToWrite: null,
  writeStudy: null,
  researchToLayOut: null,
  addResearch: null,
  writeResearch: null,
  reportChecks: null,
  agent: null,
  markDelivered: null,
  confirmSetting: null,
  logDecision: null,
  notes: [],
  edgar: null,
});
const WRITING = ["propose_newsletter_senders", "write_thesis", "decide_thesis_proposal", "edit_evidence", "propose_methodology", "record_decision", "rate_finding", "get_studies_to_write", "write_study", "add_research", "write_research", "report_price_checks"];
let opened = 0;
const open = async () => {
  opened += 1;
  return source();
};
const problem = (e: unknown) => `problem: ${e instanceof Error ? e.message : "?"}`;
const rpc = async (msg: unknown) => handleRpc(msg, open, problem);
const result = (h: Awaited<ReturnType<typeof rpc>>) => ("body" in h && !Array.isArray(h.body) ? (h.body as RpcReply).result : undefined) as Record<string, unknown> | undefined;
const errorOf = (h: Awaited<ReturnType<typeof rpc>>) => ("body" in h && !Array.isArray(h.body) ? (h.body as RpcReply).error : undefined);

const run = async () => {
  const init = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "check", version: "1" } } });
  const ir = result(init)!;
  check("initialize answers in the client's version, with tools and instructions", init.status === 200 && ir.protocolVersion === "2025-06-18" && !!(ir.capabilities as { tools?: unknown }).tools && typeof ir.instructions === "string" && (ir.serverInfo as { name: string }).name === "portfolio-os");
  const withOrigin = result(await handleRpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25" } }, open, problem, "https://portfolio.example"))!.serverInfo as { websiteUrl?: string; icons?: { src: string; mimeType: string }[] };
  check("initialize names the app's own icon and website when the origin is known, and neither without it", withOrigin.websiteUrl === "https://portfolio.example" && withOrigin.icons?.length === 2 && withOrigin.icons[0].src === "https://portfolio.example/icon-256.png" && withOrigin.icons[1].src === "https://portfolio.example/icon.svg" && !(ir.serverInfo as { icons?: unknown }).icons);
  check("an unknown version is answered with the latest", result(await rpc({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } }))!.protocolVersion === LATEST_PROTOCOL);
  check("a notification and the client's own answer are accepted with 202 and no body", (await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status === 202 && (await rpc({ jsonrpc: "2.0", id: 9, result: {} })).status === 202);
  check("ping answers empty", JSON.stringify(result(await rpc({ jsonrpc: "2.0", id: 3, method: "ping" }))) === "{}");
  check("an unknown method, a message that is not JSON-RPC and an empty batch are errors", errorOf(await rpc({ jsonrpc: "2.0", id: 4, method: "sampling/createMessage" }))?.code === -32601 && errorOf(await rpc({ id: 5, method: "ping" }))?.code === -32600 && (await rpc([])).status === 400);
  const batch = await rpc([{ jsonrpc: "2.0", id: "a", method: "ping" }, { jsonrpc: "2.0", method: "notifications/initialized" }, { jsonrpc: "2.0", id: "b", method: "ping" }]);
  check("a batch answers each request in order and leaves notifications out", batch.status === 200 && Array.isArray(batch.body) && batch.body.map((r) => r.id).join() === "a,b");

  const listed = result(await rpc({ jsonrpc: "2.0", id: 6, method: "tools/list" }))!.tools as ReturnType<typeof toolList>;
  check("connecting and listing tools read nothing of the person", opened === 0);
  check("every tool is listed once, read-only but the ones that write to the person's own vault, and never destructive", listed.length === MCP_TOOLS.length && new Set(listed.map((t) => t.name)).size === listed.length && listed.every((t) => t.annotations.readOnlyHint === !WRITING.includes(t.name) && t.annotations.destructiveHint === false));
  check("the tours and Setup's card list every connector tool in plain words, once each, writing exactly where the tool writes (Hamza, 4 Dec 2026)", CONNECTOR_TOOLS.length === MCP_TOOLS.length && new Set(CONNECTOR_TOOLS.map((t) => t.name)).size === CONNECTOR_TOOLS.length && MCP_TOOLS.every((m) => { const c = CONNECTOR_TOOLS.find((t) => t.name === m.name); return !!c && !!c.writes === !!m.writes && c.what.length > 0 && !c.what.includes("\u2014"); }));
  const wt = listed.find((t) => t.name === "write_thesis")!.inputSchema as { properties?: Record<string, unknown> };
  check("write_thesis takes the record's part too: the triggers, the levels and the valuation calculator, and says a new symbol joins the watchlist (Hamza, 19 Oct 2026)", ["triggers", "levels", "valuation"].every((k) => k in (wt.properties ?? {})) && /watchlist/.test(listed.find((t) => t.name === "write_thesis")!.description ?? ""));
  check("every tool's input is a JSON Schema object, with optional arguments left optional", listed.every((t) => (t.inputSchema as { type?: string }).type === "object") && !((listed.find((t) => t.name === "search_vault")!.inputSchema as { required?: string[] }).required ?? []).includes("k"));
  check("no read-only tool is named as writing, filing, sending or trading, and the writing ones say what they write", listed.every((t) => WRITING.includes(t.name) || !/^(set|save|create|update|delete|place|send|file|write|keep|dismiss)_/.test(t.name)) && listed.filter((t) => WRITING.includes(t.name)).every((t) => /the person|they keep|review/.test(t.description)));

  const call = async (name: string, args: unknown = {}) => {
    const r = result(await rpc({ jsonrpc: "2.0", id: name, method: "tools/call", params: { name, arguments: args } }))!;
    return { text: (r.content as { text: string }[])[0].text, isError: r.isError as boolean };
  };
  const ov = await call("get_overview");
  check("the overview reads the showcase: net worth, weights, checks counted, read-only and not advice", !ov.isError && /Net worth: \$[\d,]+/.test(ov.text) && /Largest by weight: \w+ [\d.]+%/.test(ov.text) && /Checks: \d+ pass/.test(ov.text) && ov.text.includes("not investment advice"), ov.text.slice(0, 400));
  check("a tool call opens the person's data once", opened === 1);
  const rc = await call("run_checks");
  check("the checks cite each rule's section with its result", !rc.isError && m.rules.every((r) => rc.text.includes(r.section)) && /\[(pass|near|fail|yours to check)/.test(rc.text));
  const mt = await call("get_methodology");
  check("the methodology lists every rule, figure and class by id", !mt.isError && m.rules.every((r) => mt.text.includes(r.id)) && m.figures.every((f) => mt.text.includes(f.id)) && m.classes.every((k) => mt.text.includes(k.id)));
  const sym = book.holdings.find((h) => h.assetClass === "equity")!.symbol;
  const hd = await call("get_holdings", { symbols: [sym], fields: ["symbol", "value", "class", "not_a_field"] });
  check("holdings read as ontology fields, an unknown field named", !hd.isError && hd.text.includes(`symbol=${sym}`) && hd.text.includes("Not holdings fields in the ontology: not_a_field"));
  const cf = await call("compute_figures", { figures: [{ id: "weight-by-symbol", label: "Weight by holding", unit: "pct", view: "bars", by: "symbol", expr: { op: "ratio", num: { measure: "sum", over: "holdings", field: "value" }, den: { measure: "sum", over: "holdings", field: "value", whole: true } } }, { id: "bad" }] });
  check("a recipe is computed by the app and an invalid one comes back with its issues", !cf.isError && /Weight by holding .*: \w+: [\d.]+%/.test(cf.text) && cf.text.includes("Recipe 2 is not valid"));
  check("the recipe language comes with the ontology", (await call("describe_recipes")).text.includes("The ontology:"));
  check("the alerts, the to-do and the Decision Log read", !(await call("get_alerts")).isError && !(await call("get_todo")).isError && (await call("get_decision_log", { limit: 2 })).text.split("\n- ").length <= 2 && !(await call("get_decision_log")).text.includes("empty"));
  check("the vault is searched for what it knows", /\[(rule|figure|class|study)\]/.test((await call("search_vault", { query: "cap weight" })).text));
  check("the demo keeps no reviews and reads no filings, and says so", (await call("get_latest_review")).text.includes("demo") && (await call("get_edgar_facts", { ticker: "MSFT" })).text.includes("demo"));
  const demoPropose = await call("propose_newsletter_senders", { senders: [{ address: "letters@example.com" }] });
  check("the demo keeps no proposed sender, and says so", demoPropose.isError && demoPropose.text.includes("demo"));
  const proposedCalls: ProposedSender[][] = [];
  const proposing: McpSource = {
    ...source(),
    demo: false,
    propose: async (found) => {
      proposedCalls.push([...found]);
      return proposeSenders({ ...EMPTY_SENDERS, senders: [{ address: "kept@example.com", name: null, cadence: null, from: "you", status: "kept", at: "2026-10-01T00:00:00.000Z" }] }, found, "2026-10-12T07:00:00.000Z");
    },
  };
  const pr = await handleRpc({ jsonrpc: "2.0", id: 12, method: "tools/call", params: { name: "propose_newsletter_senders", arguments: { senders: [{ address: "Harbour <note@harbour.example>", name: "Harbour Rates Note", cadence: "every weekday" }, { address: "kept@example.com" }] } } }, async () => proposing, problem);
  const prText = pr.status === 200 && !Array.isArray(pr.body) ? ((pr.body.result as { content: { text: string }[] }).content[0].text) : "";
  check("proposed senders are laid on the vault once, counted, and the person is sent to Newsletters to decide", proposedCalls.length === 1 && proposedCalls[0].length === 2 && prText.includes("1 new sender proposed, 1 already kept") && prText.includes("1 proposal now wait") && prText.includes("Newsletters") && prText.includes("statements+demo-news@example.com") && prText.includes("Do not create, change or send anything in Gmail"), prText);
  // A report the person's Claude wrote, kept on a thesis (Hamza, 4 Dec 2026: "If it cannot take research, make it so that it can").
  check("the demo keeps no written research, and says so", (await call("add_research", { kind: "stock", symbol: "MA", title: "R", text: "Some words to keep." })).isError);
  let kept: { on: unknown; title: string; layout: unknown } | null = null;
  const adding = { ...source(), addResearch: async (on: unknown, w: { title: string; text: string }, layout: unknown) => { kept = { on, title: w.title, layout }; return { key: "stock:NVDA", doc: { id: "0a1b2c3d4e", title: w.title, layout: null } as never, dropped: ["A figure not printed"] }; } };
  const ar = result(await handleRpc({ jsonrpc: "2.0", id: 40, method: "tools/call", params: { name: "add_research", arguments: { kind: "stock", symbol: "nvda", title: "Beyond the labs", text: "# Beyond the labs\n\nWords." } } }, async () => adding, problem))!;
  const arText = (ar.content as { text: string }[])[0].text;
  check("add_research keeps the report on the thesis by its symbol in capitals, says where, and asks for the layout when none came", !ar.isError && JSON.stringify((kept as { on: unknown } | null)?.on) === JSON.stringify({ kind: "stock", symbol: "NVDA" }) && /stock:NVDA, id 0a1b2c3d4e/.test(arText) && /write_research/.test(arText) && /A figure not printed/.test(arText), arText);
  const arNo = result(await handleRpc({ jsonrpc: "2.0", id: 41, method: "tools/call", params: { name: "add_research", arguments: { kind: "market", title: "R", text: "Words." } } }, async () => adding, problem))!;
  check("add_research on a market thesis needs its id or title", !!arNo.isError);
  check("a proposal with no sender does not fit", (await call("propose_newsletter_senders", { senders: [] })).isError);
  const th = await call("get_theses");
  check("the theses list the market theses, the holdings and the watchlist, one line each", !th.isError && th.text.includes("# Market theses (1)") && th.text.includes('"Rates stay higher for longer" (id rates-stay-higher)') && /# Stock theses: holdings \(\d+\)/.test(th.text) && th.text.includes("TEMX, on the watchlist: no thesis yet"), th.text.slice(0, 600));
  const thOne = await call("get_theses", { symbol: "MA" });
  check("one stock thesis reads in full with its pillars read today and what was added", !thOne.isError && thOne.text.includes("## MA") && thOne.text.includes("Pillars, read today:") && thOne.text.includes("Added to the thesis (1") && /\[(price|[a-z_]+) (>=|<=) [\d.]+; (supported|mixed|risk|unread)/.test(thOne.text), thOne.text.slice(0, 600));
  // Results to read (Hamza, 26 Oct 2026): what the person's Claude reads after each results, on their schedule, and writes back with write_thesis.
  const rr = await call("get_results_to_read");
  check("results to read: the followed companies that reported lately, newest first, those with nothing added since marked to read", !rr.isError && rr.text.includes("of which 1 with the call not yet added") && rr.text.indexOf("- ASML") < rr.text.indexOf("Already read:") && rr.text.indexOf("Already read:") < rr.text.indexOf("- MA") && rr.text.includes("ASML (ASML Holding N.V.): results 2026-10-08") && rr.text.includes("filed figures not yet in") && !rr.text.toLowerCase().includes("quartr"), rr.text.slice(0, 500));
  const later = thesesFileSchema.parse(sample("theses.json", (x) => x));
  later.bySymbol.ASML = { ...later.bySymbol.ASML!, evidence: [...later.bySymbol.ASML!.evidence, { id: "2026-10-12-x", at: "2026-10-12", source: "Q3 2026 call", kind: "document", summary: "What management said.", changes: null, via: "claude", call: { guidance: [], qa: [], remarks: ["Orders held."], beats: [] } }] };
  const noCall = thesesFileSchema.parse(sample("theses.json", (x) => x));
  noCall.bySymbol.ASML = { ...noCall.bySymbol.ASML!, evidence: [...noCall.bySymbol.ASML!.evidence, { id: "2026-10-12-y", at: "2026-10-12", source: "A note", kind: "document", summary: "Written before the call was asked for.", changes: null, via: "claude" }] };
  const rrNoCall = await handleRpc({ jsonrpc: "2.0", id: 32, method: "tools/call", params: { name: "get_results_to_read", arguments: {} } }, async () => ({ ...source(), theses: noCall }), problem);
  const rrNoCallText = rrNoCall.status === 200 && !Array.isArray(rrNoCall.body) ? (rrNoCall.body.result as { content: { text: string }[] }).content[0].text : "";
  check("results to read: an entry since the results without the call leaves them to read once more, saying so (Hamza, 29 Oct 2026)", rrNoCallText.includes("of which 1 with the call not yet added") && rrNoCallText.includes("None of it carries the call"), rrNoCallText.slice(0, 600));
  const rrRead = await handleRpc({ jsonrpc: "2.0", id: 31, method: "tools/call", params: { name: "get_results_to_read", arguments: {} } }, async () => ({ ...source(), theses: later }), problem);
  const rrText = rrRead.status === 200 && !Array.isArray(rrRead.body) ? (rrRead.body.result as { content: { text: string }[] }).content[0].text : "";
  check("results to read: a thesis with something added since its results is already read, named with its source", rrText.includes("each of the 2 results of the last 21 days already has its call added to its thesis") && rrText.startsWith("Schedule: every week (no followed company has a results date on the calendar yet).") && rrText.includes("Q3 2026 call (2026-10-12)"), rrText.slice(0, 500));
  check("results to read: no followed company reporting lately says there is nothing to read", resultsToRead(null, null, "2026-10-12").length === 0);
  // The routine's own schedule (Hamza, 26 Oct 2026: a month with no results should barely cost anything): from the results calendar, never the model's guess.
  check("schedule: an older result not read yet keeps the routine daily, said on the first line", rr.text.startsWith("Schedule: every day (ASML still to read)."), rr.text.slice(0, 120));
  const entry = (symbol: string, date: string, time: EarningsEntry["time"] = "post"): EarningsEntry => ({ symbol, name: null, date, time, quarter: null, epsForecast: null, estimates: null, lastYearEps: null, kind: "holding", subjectName: null });
  const none = { version: 1 as const, bySymbol: {}, markets: [], updated: "" };
  const quiet = routineSchedule([], [entry("AMZN", "2026-11-20")], none, "2026-10-12");
  check("schedule: a month with no results runs once a week and names the next results", quiet.every === "every week" && quiet.why === "the next results are AMZN on 2026-11-20, after the close" && routineSchedule([], [], none, "2026-10-12").every === "every week");
  check("schedule: the week before a followed company's results it runs every day", routineSchedule([], [entry("AMZN", "2026-10-19", "pre")], none, "2026-10-12").every === "every day" && ROUTINE_DAILY_DAYS === 7 && routineSchedule([], [entry("AMZN", "2026-10-20")], none, "2026-10-12").every === "every week");
  const day = routineSchedule([], [entry("AMZN", "2026-10-12")], none, "2026-10-12");
  check("schedule: from the results day until the company is read it runs every 6 hours", day.every === "every 6 hours" && day.why === "AMZN reports today, after the close" && routineSchedule([], [entry("AMZN", "2026-10-13")], none, "2026-10-12").every === "every day" && routineSchedule([], [entry("AMZN", "2026-10-12", "pre")], none, "2026-10-12").why === "AMZN reports today, before the open" && routineSchedule([], [entry("AMZN", "2026-10-10")], none, "2026-10-12").every === "every 6 hours");
  const readAmzn = { ...none, bySymbol: { AMZN: { text: "t", pathway: null, pillars: [], watch: [], evidence: [{ id: "e", at: "2026-10-11", source: "Quartr: AMZN Q3", kind: "document" as const, summary: "s", changes: null, via: "claude" as const }] } } } as unknown as Parameters<typeof routineSchedule>[2];
  check("schedule: once read, the results no longer hold it at every 6 hours", routineSchedule([], [entry("AMZN", "2026-10-10")], readAmzn, "2026-10-12").every === "every week");
  check("schedule: a calendar that cannot be read keeps it daily", routineSchedule([], null, none, "2026-10-12").every === "every day");
  // The reads go into the reports themselves (Hamza, 26 Oct 2026): laid on the detail, the earnings deck made again, the report's date and alert left alone.
  const earn = demoEarnings(earningsFixture(), "2026-10-12").file;
  const laid = withThesisReads({ ...earn, reports: earn.reports.map((r) => ({ ...r, deck: { id: "deck-0000000001", url: "https://docs.google.com/presentation/d/x", at: "2026-10-11T00:00:00Z" } })) }, later, "2026-10-12");
  const asml = laid.file.reports.find((r) => r.symbol === "ASML");
  const was = earn.reports.find((r) => r.symbol === "ASML");
  check("reads on the report: what was added since the results is laid on its detail, its earnings deck marked to be made again, its date kept", laid.changed === 2 && asml?.detail?.added[0]?.source === "Q3 2026 call" && asml.deck?.at === "" && asml.deck.id === "deck-0000000001" && asml.updatedAt === was?.updatedAt && withThesisReads(earn, null, "2026-10-12").changed === 0, JSON.stringify(asml?.detail?.added ?? null));
  check("reads on the report: laid again with nothing new, nothing changes", withThesisReads(laid.file, later, "2026-10-12").changed === 0 && withThesisReads(laid.file, later, "2026-11-30").changed === 0);
  check("reads on the report: kept on the report's schema, at most four, clipped", earningsFileSchema.safeParse(laid.file).success && addedReads(Array.from({ length: 6 }, (_, i) => ({ id: `x${i}`, at: "2026-10-12", source: "s", kind: "document" as const, summary: "y".repeat(2000), changes: null, via: "claude" as const }))).every((a, _i, all) => all.length === 4 && a.summary.length === 600));
  const thMarket = await call("get_theses", { thesis: "Rates stay higher for longer" });
  check("one market thesis reads by title with its pillars on the indicators", !thMarket.isError && thMarket.text.includes("(id rates-stay-higher)") && thMarket.text.includes("US10Y >= 4"), thMarket.text.slice(0, 400));
  check("an unknown market thesis names the ones on file", (await call("get_theses", { thesis: "Nothing" })).text.includes("rates-stay-higher"));
  const demoWrite = await call("write_thesis", { kind: "stock", symbol: "MA", text: "A line." });
  check("the demo writes no thesis, and says so", demoWrite.isError && demoWrite.text.includes("demo"));
  const writes: ThesisWrite[] = [];
  let thesesFile = source().theses!;
  const writing: McpSource = {
    ...source(),
    demo: false,
    writeThesis: async (w) => {
      writes.push(w);
      const out = writeThesis(thesesFile, w, new Date("2026-10-18T10:00:00.000Z"), "2026-10-18");
      thesesFile = out.file;
      return { pending: false, subject: out.subject, changed: out.changed, created: out.created };
    },
  };
  const wcall = async (args: unknown) => {
    const r = await handleRpc({ jsonrpc: "2.0", id: 13, method: "tools/call", params: { name: "write_thesis", arguments: args } }, async () => writing, problem);
    const res = r.status === 200 && !Array.isArray(r.body) ? (r.body.result as { content: { text: string }[]; isError?: boolean }) : null;
    return { text: res?.content[0].text ?? "", isError: !!res?.isError };
  };
  const w1 = await wcall({ kind: "stock", symbol: "ma", evidence: { source: "Q3 2026 call", summary: "Volume growth held at 10%.", changes: null, date: "2026-10-17" } });
  check("an evidence entry is added to a stock thesis through the vault, marked as Claude's, and the person is sent to Theses", !w1.isError && w1.text.includes("Changed the MA thesis: evidence.") && w1.text.includes("Theses screen") && writes.length === 1 && thesesFile.bySymbol.MA.evidence.at(-1)?.via === "claude" && thesesFile.bySymbol.MA.evidence.at(-1)?.at === "2026-10-17" && thesesFile.bySymbol.MA.text === source().theses!.bySymbol.MA.text, w1.text);
  const w2 = await wcall({ kind: "market", thesis: "Dollar weakens", text: "The dollar weakens as rates converge.", pillars: [{ name: "Ten-year", text: "The ten-year yield falls.", test: { field: "us10y", is: "lte", value: 4 } }] });
  check("a market thesis not on file is started by title, its pillar's indicator upper-cased", !w2.isError && w2.text.includes('Started the market thesis "Dollar weakens"') && thesesFile.markets.length === 2 && thesesFile.markets[1].id === "dollar-weakens" && thesesFile.markets[1].pillars[0].test?.field === "US10Y", w2.text);
  const w3 = await wcall({ kind: "stock", symbol: "MA", pillars: [{ name: "Growth", text: "", test: { field: "not_a_field", is: "gte", value: 1 } }] });
  check("a pillar on a field the ontology lacks is refused with the field named, and nothing is written", w3.isError && w3.text.includes("not_a_field") && thesesFile.bySymbol.MA.pillars.length === source().theses!.bySymbol.MA.pillars.length, w3.text);
  check("a write with nothing to write is refused", (await wcall({ kind: "stock", symbol: "MA" })).isError);
  const before = writes.length;
  check("a write that does not fit the shape is refused before anything runs", (await wcall({ kind: "stock" })).isError && (await wcall({ kind: "market", text: "No thesis named." })).isError && writes.length === before);
  // edit_evidence (Hamza, 9 Dec 2026): corrects or takes off an entry Claude added, by the id get_theses shows; never the person's own note.
  const editing: McpSource = { ...writing, editEvidence: async (on, id, change) => { const out = evidenceChangedIn(thesesFile, on, id, change, "2026-10-19T10:00:00.000Z"); thesesFile = out.file; return out; } };
  const ecall = async (args: unknown) => {
    const r = await handleRpc({ jsonrpc: "2.0", id: 14, method: "tools/call", params: { name: "edit_evidence", arguments: args } }, async () => editing, problem);
    const res = r.status === 200 && !Array.isArray(r.body) ? (r.body.result as { content: { text: string }[]; isError?: boolean }) : null;
    return { text: res?.content[0].text ?? "", isError: !!res?.isError };
  };
  const added = thesesFile.bySymbol.MA.evidence.at(-1)!;
  const shown = await handleRpc({ jsonrpc: "2.0", id: 15, method: "tools/call", params: { name: "get_theses", arguments: { symbol: "MA" } } }, async () => ({ ...editing, theses: thesesFile }), problem);
  check("get_theses shows each evidence entry's id in brackets", JSON.stringify(shown).includes(`[${added.id}]`));
  const e1 = await ecall({ kind: "stock", symbol: "MA", id: added.id, changes: "Nothing changed; read as forward-looking." });
  const keptEntry = thesesFile.bySymbol.MA.evidence.find((x) => x.id === added.id);
  check("edit_evidence replaces only the parts given, keeping the day, kind, author and the thesis's words", !e1.isError && keptEntry?.changes === "Nothing changed; read as forward-looking." && keptEntry.summary === added.summary && keptEntry.at === added.at && keptEntry.via === "claude" && thesesFile.bySymbol.MA.text === source().theses!.bySymbol.MA.text, e1.text);
  const e2 = await ecall({ kind: "stock", symbol: "MA", id: added.id, changes: null });
  check("edit_evidence with changes null clears it", !e2.isError && thesesFile.bySymbol.MA.evidence.find((x) => x.id === added.id)?.changes === null, e2.text);
  const own = thesesFile.bySymbol.MA.evidence.find((x) => x.via === "you");
  if (own) check("edit_evidence refuses the person's own note", (await ecall({ kind: "stock", symbol: "MA", id: own.id, summary: "x" })).isError);
  check("edit_evidence refuses an id not on the thesis, a thesis not on file, and a call with nothing to change", (await ecall({ kind: "stock", symbol: "MA", id: "nope", summary: "x" })).isError && (await ecall({ kind: "stock", symbol: "ZZZZ", id: added.id, summary: "x" })).isError && (await ecall({ kind: "stock", symbol: "MA", id: added.id })).isError);
  const e3 = await ecall({ kind: "stock", symbol: "MA", id: added.id, remove: true });
  check("edit_evidence with remove true takes the entry off alone", !e3.isError && !thesesFile.bySymbol.MA.evidence.some((x) => x.id === added.id) && e3.text.includes("Took entry"), e3.text);
  check("the demo edits no evidence", (await call("edit_evidence", { kind: "stock", symbol: "MA", id: added.id, remove: true })).isError);
  await writeBackChecks();
  const bad = await call("get_holdings", { symbols: "MSFT" });
  check("arguments that do not fit come back as an error result, not a protocol error", bad.isError && bad.text.includes("do not fit get_holdings"));
  check("an unknown tool is a protocol error", errorOf(await rpc({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "place_order", arguments: {} } }))?.code === -32602);
  const nop = await call("get_overview", { portfolio: "Nowhere" });
  check("an unknown portfolio names the ones there are", nop.isError && nop.text.includes("The portfolios are"));

  // Several portfolios, one methodology each: together there is no verdict, one alone has its own.
  const accounts = [...new Set(book.holdings.map((h) => h.account))];
  const two: PortfoliosFile = { version: 1, mode: "each", items: [{ id: "core", name: "Core", accounts: accounts.slice(0, 1), methodology: m }, { id: "rest", name: "Rest", accounts: accounts.slice(1), methodology: null }], updated: "" } as PortfoliosFile;
  const each = await handleRpc({ jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "run_checks", arguments: {} } }, async () => source(two), problem);
  const eachText = ((result(each)!.content as { text: string }[])[0]).text;
  check("under one methodology per portfolio, all together carry no verdict and the tool says to name one", (result(each)!.isError as boolean) && eachText.includes("name one: Core, Rest"));
  const core = await handleRpc({ jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "run_checks", arguments: { portfolio: "core" } } }, async () => source(two), problem);
  check("one portfolio alone runs its own methodology", !(result(core)!.isError as boolean) && ((result(core)!.content as { text: string }[])[0]).text.includes("the Core portfolio"));

  const failing = await handleRpc({ jsonrpc: "2.0", id: 11, method: "tools/call", params: { name: "get_overview", arguments: {} } }, async () => {
    throw new Error("vault unreachable");
  }, problem);
  check("a vault that cannot be opened is a sentence in an error result", (result(failing)!.isError as boolean) && ((result(failing)!.content as { text: string }[])[0]).text === "problem: vault unreachable");
};


// ChatGPT signs in the same way (Hamza, 21 Oct 2026)
{
  check("chatgpt: its callbacks are taken, a look-alike is not", redirectAllowed("https://chatgpt.com/connector_platform_oauth_redirect") && redirectAllowed("https://chatgpt.com/connector/oauth/abc_123") && redirectAllowed("https://platform.openai.com/apps-manage/oauth") && !redirectAllowed("https://chatgpt.com.evil.example/connector_platform_oauth_redirect") && !redirectAllowed("https://chatgpt.com/connector/oauth/../x") && !redirectAllowed("https://evil.example/connector_platform_oauth_redirect"));
  const ckey = mcpKey("a-test-secret-of-enough-length")!;
  const reg = register(ckey, { redirect_uris: ["https://chatgpt.com/connector_platform_oauth_redirect"], client_name: "Some name", token_endpoint_auth_method: "none" });
  const c = reg.ok ? clientOf(ckey, reg.reply.client_id as string) : null;
  check("chatgpt: it registers itself and is named ChatGPT on the consent page", reg.ok && c?.name === "ChatGPT" && !!c?.chatgpt && !c?.claude);
  const claudeDoc = clientOf(ckey, "https://claude.ai/oauth/mcp-oauth-client-metadata");
  check("chatgpt: Claude's published document can never send a code to ChatGPT", !!claudeDoc && !clientRedirects(claudeDoc, "https://chatgpt.com/connector_platform_oauth_redirect") && clientRedirects(claudeDoc, CLAUDE_CALLBACKS[0]));
  check("chatgpt: Setup guides it step by step", /CHATGPT_STEPS/.test(readFileSync("components/setup/input-cards.tsx", "utf8")) && /Developer mode/.test(readFileSync("components/setup/guides.tsx", "utf8")));
  // No Quartr in the app (Hamza, 4 Nov 2026): no card, prompt, address, key or tool names it.
  const quartrAnywhere = execSync("git grep -l -i -E 'quartr' -- 'app/*.tsx' 'components/*.tsx' 'components/*.ts' lib/mcp-tools.ts lib/mcp.ts || true", { encoding: "utf8" }).split("\n").filter(Boolean);
  const quartrCallers = execSync("git grep -l -i -E 'quartr\\.com|QUARTR_' -- lib app components || true", { encoding: "utf8" }).split("\n").filter(Boolean);
  check("quartr: no Setup card, prompt, address or tool names it, and no code calls it", quartrAnywhere.length === 0 && quartrCallers.length === 0, [...quartrAnywhere, ...quartrCallers].join(", "));
  check("the call written back on an evidence entry still lands on the report", /call: callReadingSchema/.test(readFileSync("lib/theses.ts", "utf8")));
}

// --- The public research server (Hamza, 23 Oct 2026) ------------------------

async function researchServer() {
  const today = "2026-10-23";
  const co = { ticker: "MA", name: "Mastercard Inc", cik: 1141391 };
  const src: ResearchSource = {
    today,
    ready: null,
    company: async (t) => (t === "MA" ? co : null),
    facts: async () => "| | FY2025 |\n| revenue | 28,000 |",
    insiders: async () => withForms(undefined, [], 0, `${today}T12:00:00Z`),
    short: async () => ({ row: { settlement: "2026-10-15", short: 5_000_000, previous: 4_000_000, averageVolume: 2_500_000, daysToCover: 2, market: null, pctOfShares: 0.55 }, settlement: "2026-10-15" }),
    releases: async () => [{ date: "2026-07-31", time: "pre", form: "8-K", url: "https://www.sec.gov/Archives/edgar/data/1141391/x/" }],
  };
  const kit = { tools: RESEARCH_TOOLS, instructions: RESEARCH_INSTRUCTIONS, info: { name: "portfolio-os-research", title: "Invariant research" } };
  const call = async (name: string, args: unknown, s: ResearchSource = src) => handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, async () => s, () => "failed", null, kit);
  const body = (h: Awaited<ReturnType<typeof call>>) => ("body" in h && !Array.isArray(h.body) ? (h.body as RpcReply) : null);
  const text = (out: Awaited<ReturnType<typeof call>>) => (body(out)?.result as { content: { text: string }[]; isError?: boolean } | undefined);
  const init = await handleRpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: LATEST_PROTOCOL } }, async () => src, () => "failed", null, kit);
  const info = (body(init)?.result as { serverInfo: { name: string }; instructions: string } | undefined);
  check("research: initialize names the research server and its own instructions", info?.serverInfo.name === "portfolio-os-research" && /no sign-in/.test(info?.instructions ?? ""));
  const list = await handleRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }, async () => src, () => "failed", null, kit);
  const tools = (body(list)?.result as { tools: { name: string; annotations: { readOnlyHint: boolean; openWorldHint: boolean } }[] } | undefined)?.tools ?? [];
  check("research: four tools, every one read-only and open-world, none of the person's", tools.length === 4 && tools.every((t) => t.annotations.readOnlyHint && t.annotations.openWorldHint) && !tools.some((t) => MCP_TOOLS.some((m) => m.name === t.name)));
  check("research: no tool writes or reads a price", RESEARCH_TOOLS.every((t) => !t.writes) && !/price feed|Yahoo/.test(RESEARCH_TOOLS.map((t) => t.description).join(" ")));
  const filings = text(await call("company_filings", { ticker: "ma" }));
  check("research: company_filings reads the ticker in any case and names the SEC", !filings?.isError && /Mastercard Inc \(MA\)/.test(filings?.content[0].text ?? "") && /SEC EDGAR/.test(filings?.content[0].text ?? ""));
  const short = text(await call("short_interest", { ticker: "MA" }));
  check("research: short interest from FINRA with its change and days to cover", /FINRA/.test(short?.content[0].text ?? "") && /\+25\.0%/.test(short?.content[0].text ?? "") && /Days to cover: 2\.0/.test(short?.content[0].text ?? ""));
  const rel = text(await call("results_dates", { ticker: "MA" }));
  check("research: results dates say before or after the close", /2026-07-31, before the close/.test(rel?.content[0].text ?? ""));
  const ins = text(await call("insider_trades", { ticker: "MA" }));
  check("research: insiders answer with the codes left out named", !ins?.isError && /Form 4|codes other than P and S/.test(ins?.content[0].text ?? ""));
  const none = text(await call("company_filings", { ticker: "ZZZZ" }));
  check("research: an unknown ticker is a sentence, not a throw", !!none?.isError && /lists no company/.test(none?.content[0].text ?? ""));
  const shut = text(await call("company_filings", { ticker: "MA" }, { ...src, ready: "This deployment names no contact for the SEC." }));
  check("research: a deployment with no SEC contact answers nothing but its sentence", !!shut?.isError && /no contact for the SEC/.test(shut?.content[0].text ?? ""));
  const route = readFileSync("app/api/mcp/research/route.ts", "utf8");
  check("research: the route asks for no sign-in and opens no vault", !/grantOf|authorization|vault/i.test(route.replace(/never a person's vault/, "")) && /researchSource/.test(route));
}

// --- The open rule language and the Invariant skill (Hamza, 9 Nov 2026, the moat) ---
function openRulesAndSkill() {
  const doc = openRulesDocument("https://example.test") as Record<string, unknown> & { properties?: Record<string, unknown>; "x-ontology": { fields: { id: string }[] } };
  const want = Object.keys(methodologySchema.shape ?? {});
  check("open rules: the methodology's own shape as a JSON Schema, every top-level key in it, with the ontology's fields", !!doc.properties && want.every((k) => k in doc.properties!) && doc["x-ontology"].fields.length > 50 && doc.$id === "https://example.test/api/methodology/schema");
  check("open rules: public and read-only: the route reads no vault, no registry and no session", !/from "@\/lib\/(vault|registry|session|workspace|auth)"/.test(readFileSync("app/api/methodology/schema/route.ts", "utf8") + readFileSync("app/api/skill/route.ts", "utf8") + readFileSync("lib/open-rules.ts", "utf8")));
  const md = skillMarkdown("https://example.test");
  check("skill: a SKILL.md with its name and when to use it, get_overview first, every number from a tool, rules cited, nothing traded or advised", md.startsWith(`---\nname: ${SKILL_NAME}\ndescription: `) && /get_overview/.test(md) && /run_checks/.test(md) && /Never estimate/.test(md) && /Never place, change or cancel an order/.test(md) && /Never advise/.test(md) && !/HCMP|Hamza/.test(md));
  const zip = storedZip([{ path: "invariant/SKILL.md", text: md }]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const nameLen = view.getUint16(26, true);
  const size = view.getUint32(18, true);
  const body = zip.slice(30 + nameLen, 30 + nameLen + size);
  check("skill: the zip holds the SKILL.md in its folder, stored whole, with its CRC", view.getUint32(0, true) === 0x04034b50 && new TextDecoder().decode(zip.slice(30, 30 + nameLen)) === "invariant/SKILL.md" && new TextDecoder().decode(body) === md && view.getUint32(14, true) === crc32(new TextEncoder().encode(md)) && view.getUint32(zip.length - 22, true) === 0x06054b50 && crc32(new TextEncoder().encode("123456789")) === 0xcbf43926);
  check("skill: Setup's connector card offers the skill and the schema", /href="\/api\/skill"/.test(readFileSync("components/setup/input-cards.tsx", "utf8")) && /href="\/api\/methodology\/schema"/.test(readFileSync("components/setup/input-cards.tsx", "utf8")));
}

run().then(researchServer).then(agentChecks).then(() => {
  openRulesAndSkill();
  widgetChecks();
  if (failures.length) {
    console.error(`check:mcp FAILED (${passed} passed, ${failures.length} failed)\n  ${failures.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`check:mcp ok (${passed} passed): a person's own Claude signs in with their own account and allows a read, codes go only to Claude or this machine, PKCE and the allowlist hold at every step, the protocol answers as Streamable HTTP asks, and every tool is read-only but those that lay something on the person's own vault for them to review (newsletter senders, a thesis proposal, a methodology draft, a decision, a rating, a study, price-check verdicts), computed by the app and cites its rule; the public research server reads the SEC and FINRA alone, with no sign-in.`);
});

/** The beta's write-back (Hamza, 9 Nov 2026): what the person's own Claude sends back, each kept for the person, never decided for them. */
async function writeBackChecks() {
  const problem = (e: unknown) => `problem: ${e instanceof Error ? e.message : "unknown"}`;
  const callOn = async (src: McpSource, name: string, args: unknown) => {
    const r = await handleRpc({ jsonrpc: "2.0", id: 21, method: "tools/call", params: { name, arguments: args } }, async () => src, problem);
    const res = r.status === 200 && !Array.isArray(r.body) ? (r.body.result as { content: { text: string }[]; isError?: boolean }) : null;
    return { text: res?.content[0].text ?? "", isError: !!res?.isError };
  };
  const now = new Date("2026-11-09T10:00:00.000Z");
  const theses = source().theses!;

  // write_thesis: a proposal, not a write.
  const pendingSrc: McpSource = { ...source(), demo: false, writeThesis: async () => ({ pending: true, subject: "MA", parts: ["The thesis", "Pillars"], isNew: false, replaced: true }) };
  const pr = await callOn(pendingSrc, "write_thesis", { kind: "stock", symbol: "MA", text: "A new thesis." });
  check("write-back: a thesis write that replaces the person's words is a proposal on the Theses screen, nothing changed yet, a newer one replacing the older", !pr.isError && pr.text.includes("Proposed to the MA thesis: The thesis, Pillars.") && pr.text.includes("Nothing has changed yet") && pr.text.includes("replaces the proposal"), pr.text);
  const evidence: ThesisWrite = { kind: "stock", symbol: "MA", evidence: { source: "Q3 call", kind: "note", summary: "Held.", changes: null, date: "2026-11-08" } };
  const textWrite: ThesisWrite = { kind: "stock", symbol: "ma", text: "Rewritten by Claude.", pathway: "A new pathway.", evidence: { source: "Q3 call", kind: "note", summary: "Held.", changes: null, date: "2026-11-08" } };
  check("write-back: an evidence entry alone is applied at once; any other part waits", evidenceOnly(evidence) && !evidenceOnly(textWrite) && partsOf(textWrite).join() === "text,pathway,evidence");
  const one = withPendingWrite(null, theses, textWrite, now);
  const two = withPendingWrite(one.file, theses, { ...textWrite, text: "Again." }, new Date("2026-11-09T11:00:00.000Z"));
  check("write-back: one pending write per thesis, the newer replacing the older, keyed by subject", one.entry.key === "stock:MA" && two.file.pending.length === 1 && two.file.pending[0].write.text === "Again." && claudeWriteHref(two.entry) === "/theses/MA" && !one.entry.isNew);
  const views = partViews(theses, one.entry);
  check("write-back: the card shows the thesis's words before and after, and a line for an evidence entry", views[0].part === "text" && views[0].before === theses.bySymbol.MA.text && views[0].after === "Rewritten by Claude." && views.find((v) => v.part === "evidence")?.line === "Q3 call: Held.");
  const kept = chosenWrite(one.entry, new Set(["text", "evidence"]), { text: "My own words." });
  check("write-back: only the ticked parts are kept, the text as amended, the symbol as Claude named it", kept?.kind === "stock" && kept.text === "My own words." && kept.pathway === undefined && kept.evidence?.source === "Q3 call" && kept.symbol === "ma");
  check("write-back: nothing ticked is nothing to write, and a kept or dismissed write leaves the list", chosenWrite(one.entry, new Set()) === null && withoutPendingWrite(one.file, one.entry.id, now.toISOString()).pending.length === 0);
  const amendedPath = chosenWrite(one.entry, new Set(["pathway"]), { pathway: null });
  check("write-back: an amended pathway left empty clears it", amendedPath?.kind === "stock" && amendedPath.pathway === null);

  // Hamza, 4 Dec 2026: "delete or edit or amend that thesis proposal for the updated one".
  const watchOnly = withPendingWrite(one.file, theses, { kind: "stock", symbol: "MA", watch: ["Cross-border volume"] }, new Date("2026-11-09T12:00:00.000Z"));
  check("write-back: an updated proposal keeps what the earlier one proposed and the newer does not restate, and says what it replaced", watchOnly.file.pending.length === 1 && watchOnly.entry.parts.join() === "text,pathway,watch,evidence" && watchOnly.entry.write.text === "Rewritten by Claude." && watchOnly.entry.replaces?.at === one.entry.at && watchOnly.entry.replaces.count === 1 && one.entry.replaces === null, JSON.stringify(watchOnly.entry.parts));
  check("write-back: each update counts on from the last", withPendingWrite(watchOnly.file, theses, { kind: "stock", symbol: "MA", text: "Third." }, new Date("2026-11-09T13:00:00.000Z")).entry.replaces?.count === 2);
  const pillarWrite = withPendingWrite(null, theses, { kind: "stock", symbol: "MA", pillars: [{ name: "Volume", text: "Cross-border grows.", test: null }, { name: "Margin", text: "Holds.", test: null }] }, now).entry;
  const onePillar = chosenWrite(pillarWrite, new Set(["pillars"]), { pillars: [1] });
  check("write-back: each pillar can be left out on its own, and leaving every one out keeps none of the part", onePillar?.kind === "stock" && onePillar.pillars?.length === 1 && onePillar.pillars[0].name === "Margin" && chosenWrite(pillarWrite, new Set(["pillars"]), { pillars: [] }) === null);
  const evAmended = chosenWrite(one.entry, new Set(["evidence"]), { evidence: { source: "Q3 call, corrected", summary: "Held at 40%.", changes: null } });
  check("write-back: the evidence entry is amended before it is kept, its kind and date as sent", evAmended?.evidence?.source === "Q3 call, corrected" && evAmended.evidence.summary === "Held at 40%." && evAmended.evidence.kind === "note" && evAmended.evidence.date === "2026-11-08");
  const watchViews = partViews(theses, watchOnly.entry);
  check("write-back: every part with words, lines or an entry can be amended on the card", ["text", "pathway", "watch", "evidence"].every((part) => !!watchViews.find((v) => v.part === part)?.edit));
  const watchAmended = chosenWrite(watchOnly.entry, new Set(["watch"]), { watch: ["My own item"] });
  check("write-back: amended watch items replace Claude's", watchAmended?.watch?.join() === "My own item");

  // Hamza, 23 Dec 2026: "the user says approve or deny, and then it's done already on invariant ... there should be a way for you to know that".
  const decidedFile = withDecidedWrite(one.file, one.entry, { kept: ["text"], amended: false, where: "claude", said: "approve the thesis, not the pathway" }, "2026-11-10T09:00:00.000Z");
  check("decide: a decision moves the proposal from waiting to decided, with what was kept and left, where and the person's words", decidedFile.file.pending.length === 0 && decidedFile.decided.outcome === "partly" && decidedFile.decided.kept.join() === "text" && decidedFile.decided.left.join() === "pathway,evidence" && decidedFile.decided.where === "claude" && decidedFile.decided.said === "approve the thesis, not the pathway" && decidedFile.file.decided[0].id === one.entry.id, JSON.stringify(decidedFile.decided));
  const deniedOnApp = withDecidedWrite(one.file, one.entry, { kept: [], amended: true, where: "app", said: "ignored" }, "2026-11-10T09:00:00.000Z").decided;
  check("decide: nothing kept is a denial, never amended, and the screen's decisions carry no quoted words", deniedOnApp.outcome === "denied" && !deniedOnApp.amended && deniedOnApp.said === null && outcomeOf(one.entry.parts, one.entry.parts) === "approved" && decidedWords(deniedOnApp) === "Denied, on the Theses screen");
  check("decide: a file kept before decisions were recorded reads with none, and a new proposal keeps the decided list", thesisWritesFileSchema.parse({ version: 1, pending: [], updated: "" }).decided.length === 0 && withPendingWrite(decidedFile.file, theses, { kind: "stock", symbol: "MA", text: "Next." }, now).file.decided.length === 1 && decidedSince(decidedFile.file, new Date("2026-11-30T00:00:00.000Z"), DECIDED_SHOWN_DAYS).length === 0 && decidedSince(decidedFile.file, new Date("2026-11-12T00:00:00.000Z"), DECIDED_SHOWN_DAYS).length === 1);
  let writesFile = one.file;
  const deciding: McpSource = {
    ...source(),
    demo: false,
    get thesisWrites() {
      return writesFile;
    },
    decideThesisWrite: async (id, keep, said) => {
      const p = writesFile.pending.find((x) => x.id === id);
      if (!p) throw new ThesisWriteProblem("No proposal by that id is waiting.");
      const w = chosenWrite(p, new Set(keep));
      const out = withDecidedWrite(writesFile, p, { kept: w ? keep : [], amended: false, where: "claude", said }, now.toISOString());
      writesFile = out.file;
      return { pending: p, decided: out.decided, changed: w ? partsOf(w) : null };
    },
  };
  const listed = await callOn(deciding, "get_thesis_proposals", {});
  check("decide: get_thesis_proposals lists what waits with its id and each part's words before and after", !listed.isError && listed.text.includes(`[${one.entry.id}] MA (stock thesis)`) && listed.text.includes('proposed "Rewritten by Claude."') && listed.text.includes("# Waiting (1)") && listed.text.includes("decide_thesis_proposal"), listed.text);
  check("decide: a part the proposal lacks is refused and nothing moves", (await callOn(deciding, "decide_thesis_proposal", { id: one.entry.id, decision: "approve", parts: ["valuation"], said: "approve" })).isError && writesFile.pending.length === 1);
  check("decide: the person's words are asked for", (await callOn(deciding, "decide_thesis_proposal", { id: one.entry.id, decision: "approve" })).isError && writesFile.pending.length === 1);
  check("decide: a key's agent is refused, whatever it says", (await callOn({ ...deciding, agent: { id: "k1", name: "Tensor", origin: "https://x.test" } }, "decide_thesis_proposal", { id: one.entry.id, decision: "approve", said: "approve" })).isError && writesFile.pending.length === 1);
  const approved = await callOn(deciding, "decide_thesis_proposal", { id: one.entry.id, decision: "approve", parts: ["text", "evidence"], said: "keep the thesis and the note" });
  check("decide: approve keeps the parts named and says what was left out", !approved.isError && approved.text.startsWith("Partly approved the proposal to the MA thesis") && approved.text.includes("left out pathway") && writesFile.pending.length === 0 && writesFile.decided[0].said === "keep the thesis and the note", approved.text);
  const after = await callOn(deciding, "get_thesis_proposals", {});
  check("decide: once decided it reads as decided through Claude, with their words", after.text.includes("# Waiting (0)") && after.text.includes("through Claude") && after.text.includes('"keep the thesis and the note"'), after.text);
  check("decide: a decided id named alone reads as decided", (await callOn(deciding, "get_thesis_proposals", { id: one.entry.id })).text.startsWith("Decided"));
  check("decide: deciding it again is refused with the reason", (await callOn(deciding, "decide_thesis_proposal", { id: one.entry.id, decision: "deny", said: "deny" })).isError);
  check("decide: the demo decides nothing and keeps no proposals", (await callOn(source(), "decide_thesis_proposal", { id: "w1", decision: "deny", said: "deny" })).isError && (await callOn(source(), "get_thesis_proposals", {})).text.includes("demo"));

  // propose_methodology (Hamza, 1 Dec 2026): a new version from the person's Claude is a draft to confirm, never applied by itself.
  const proposed: Methodology[] = [];
  const methSrc: McpSource = { ...source(), demo: false, proposeMethodology: async (d) => { proposed.push(d); return { replaced: null }; } };
  const rule0 = m.rules[0];
  const fig0 = m.figures.find((f) => !m.rules.some((r) => r.test?.figure === f.id) && !m.dashboard.headline.includes(f.id) && m.figures.length > 1);
  const pm = await callOn(methSrc, "propose_methodology", {
    title: "Methodology v9",
    rules: [{ ...rule0, text: "Reworded by the vote." }, { id: "new-rule", section: "E.2(d)", text: "A diversifier lowers the book's volatility.", severity: "guideline", test: null }],
    remove: [...(fig0 ? [fig0.id] : []), "no-such-id"],
    adopted: "2026-12-01",
  });
  const d0 = proposed[0];
  check("propose_methodology: the change is kept as a draft written by Claude, the rule replaced in place and the new one added", !pm.isError && d0?.origin === "claude" && d0.source.title === "Methodology v9" && d0.rules[0].text === "Reworded by the vote." && d0.rules.at(-1)?.id === "new-rule" && d0.rules.length === m.rules.length + 1 && d0.adopted === "2026-12-01", pm.text);
  check("propose_methodology: a removal takes the element off, an unknown id is named, and the reply says where to confirm", (!fig0 || !d0?.figures.some((f) => f.id === fig0.id)) && pm.text.includes("no-such-id") && pm.text.includes("Methodology screen"), pm.text);
  check("propose_methodology: the lineage is kept and the methodology in use is not touched", d0?.lineage === m.lineage && setup.methodology?.rules[0].text === rule0.text);
  const broken = await callOn(methSrc, "propose_methodology", { title: "Broken", rules: [{ id: "bad", section: "1", text: "x", severity: "breach", test: { figure: "no-such-figure", is: "lte", limit: 5 } }] });
  check("propose_methodology: a rule testing a figure that does not exist is refused with the reason, and nothing is kept", broken.isError && broken.text.includes("no-such-figure") && proposed.length === 1, broken.text);
  const sameAsUse = await callOn(methSrc, "propose_methodology", { title: "Same", rules: [rule0] });
  check("propose_methodology: a change that changes nothing proposes nothing", sameAsUse.isError && proposed.length === 1, sameAsUse.text);
  check("propose_methodology: the demo proposes nothing, and says so", (await callOn(source(), "propose_methodology", { title: "x", rules: [rule0] })).isError);
  const asJson = await callOn(source(), "get_methodology", { format: "json" });
  check("get_methodology: format json gives the rules with their ids, for a change by id", !asJson.isError && asJson.text.includes(`"id": "${rule0.id}"`) && !asJson.text.includes("fileId"), asJson.text.slice(0, 200));

  // record_decision.
  const filed: Decision[] = [];
  const decisionSrc: McpSource = { ...source(), demo: false, recordDecision: async (w) => { const d = decisionFromWrite(EMPTY_DECISIONS, w, "2026-11-09", now.toISOString()); filed.push(d); return d; } };
  const dr = await callOn(decisionSrc, "record_decision", { kind: "trade", symbol: "ma", title: "Trimmed MA to its cap", text: "Over its 10% cap after the results." });
  check("write-back: a decision is filed today, marked as written by Claude, with no action and the symbol upper-cased", !dr.isError && filed[0]?.via === "claude" && filed[0].date === "2026-11-09" && filed[0].symbol === "MA" && filed[0].action === null && dr.text.includes("Decision Log"), dr.text);
  let future = false;
  try {
    decisionFromWrite(EMPTY_DECISIONS, { kind: "note", title: "Later", text: "x", date: "2026-11-10" }, "2026-11-09", now.toISOString());
  } catch (e) {
    future = e instanceof DecisionWriteProblem && e.message.includes("2026-11-10");
  }
  check("write-back: a decision dated after today is refused, since the log keeps what was decided", future);
  check("write-back: the demo files nothing, and says so", (await callOn(source(), "record_decision", { kind: "note", title: "x", text: "y" })).isError);

  // get_findings and rate_finding.
  const cache = { version: 1, companies: { MA: { symbol: "MA", findings: [{ id: "f1", symbol: "MA", day: "2026-11-08", headline: "Volumes held", lines: "Cross-border volume grew.", stance: "supports", bearsOn: null, sources: [{ source: "Reuters" }] }], earlier: [] } } } as unknown as McpSource["researchCache"];
  const ratings: unknown[] = [];
  const rateSrc: McpSource = { ...source(), demo: false, researchCache: cache, rateFinding: async (r) => void ratings.push(r) };
  const fr = await callOn(rateSrc, "get_findings", {});
  check("write-back: the agents' findings are listed with their agent and id to rate", !fr.isError && fr.text.includes("[company_news f1] MA, 2026-11-08: Volumes held.") && fr.text.includes("Not rated."), fr.text);
  const rr = await callOn(rateSrc, "rate_finding", { agent: "company_news", id: "f1", verdict: "not_useful", reasons: ["old"] });
  check("write-back: a rating is kept on the finding the app holds, with its subject and title from the app", !rr.isError && ratings.length === 1 && (ratings[0] as { subject: string; title: string }).subject === "MA" && (ratings[0] as { title: string }).title === "Volumes held", rr.text);
  check("write-back: a finding the app does not hold cannot be rated", (await callOn(rateSrc, "rate_finding", { agent: "company_news", id: "nope", verdict: "useful" })).isError && ratings.length === 1);

  // write_study's check: a figure must be printed in the brief or worked out from figures that are.
  const brief = "Revenue 134,360m. Cost of revenue 7,354m. Margin 38.2%.";
  check("write-back: a study's figure printed in the brief is kept; one worked out on its line from printed figures too; any other is named", unprintedFigures("Revenue was 134,360m at a 38.2% margin.", brief).length === 0 && unprintedFigures("Gross profit 127,006m = 134,360m less 7,354m.", brief).length === 0 && unprintedFigures("Revenue will reach 150,000m.", brief).join() === "150000");
  const done = JSON.parse(readFileSync("data/samples/showcase.studies.json", "utf8")).studies[0];
  const study = studySchema.parse({ ...done, status: "running", pending: ["core-business", "growth"] });
  const sc = checkSections(study, brief, [{ id: "core-business", markdown: "Revenue was 134,360m." }, { id: "growth", markdown: "It grew 99% a year." }, { id: "nope", markdown: "x" }]);
  check("write-back: sections are kept one by one; a section with an unprinted figure is sent back with it; one not pending is named", Object.keys(sc.kept).join() === "core-business" && sc.refused[0]?.id === "growth" && sc.refused[0].figures.join() === "99" && sc.unknown.join() === "nope");
  check("write-back: only studies with sections still to write are offered, a stopped one too", writableStudies([study, done, { ...study, status: "failed" }]).length === 2);

  // report_price_checks: a verdict on the person's own levels, never a price.
  const rec = { MA: recordFields.parse({ ownValuation: null, since: null, note: null, levels: { below: 480, above: null }, triggers: [{ id: "t1", kind: "kill", field: "price", is: "lte", value: 450, note: "Below the bear case" }] }) };
  const checks = [{ symbol: "ma", level: "below" as const, met: true }, { symbol: "MA", trigger: "t1", met: true }, { symbol: "MA", level: "above" as const, met: true }, { symbol: "ZZZ", level: "below" as const, met: true }];
  check("write-back: a check on a level not set or a symbol not on the records is named, not kept", unknownChecks(rec, checks).join("; ") === "MA: no level above; ZZZ: no record");
  const notices = brokerNotices(rec, new Set(["MA"]), checks, "2026-11-09", now.toISOString());
  check("write-back: a met level or price trigger is an alert in the person's own numbers, never a price, the kill signal as danger", notices.length === 2 && notices[0].key === `${BROKER_PREFIX}MA:below:480` && notices[0].title.includes("480") && notices[1].tone === "danger" && notices[1].key === `${BROKER_PREFIX}MA:trigger:t1` && notices.every((n) => n.href === "/holdings/MA"));
  const first = withBrokerChecks(EMPTY_ALERTS, rec, new Set(["MA"]), checks.slice(0, 2), "2026-11-09", now.toISOString());
  const second = withBrokerChecks(first.file, rec, new Set(["MA"]), [{ symbol: "MA", level: "below", met: false }], "2026-11-09", "2026-11-09T11:00:00.000Z");
  const openKeys = (f: typeof second.file) => f.items.filter((i) => i.clearedAt === null && i.key.startsWith(BROKER_PREFIX)).map((i) => i.key).sort();
  check("write-back: a check fires what is met; a later check clears what it says no longer holds and leaves what it did not look at", first.fired.length === 2 && openKeys(second.file).join() === `${BROKER_PREFIX}MA:trigger:t1` && second.fired.length === 0, JSON.stringify(openKeys(second.file)));
  const priceSrc: McpSource = { ...source(), demo: false, reportChecks: async () => ({ fired: 1, open: 2, unknown: ["ZZZ: no record"] }) };
  const pc = await callOn(priceSrc, "report_price_checks", { checks: [{ symbol: "MA", level: "below", met: true }, { symbol: "ZZZ", level: "below", met: true }] });
  check("write-back: the price checks tool takes verdicts alone and names what it could not keep", !pc.isError && pc.text.includes("1 new alert") && pc.text.includes("ZZZ: no record"), pc.text);
  const listedChecks = toolList().find((t) => t.name === "report_price_checks");
  check("write-back: the price checks tool has no field for a price", !!listedChecks && !JSON.stringify(listedChecks.inputSchema).includes('"price"'));
}

/**
 * The person's own agents (Hamza, 23 Dec 2026: Tensor, his WhatsApp agent):
 * a key they make, its scopes, its seal, the tools it is offered, the alerts
 * it delivers and confirms, and the email that falls back when it does not.
 */
async function agentChecks() {
  // Scopes: least privilege, and nothing that changes the person's own words or rules.
  const never = ["write_thesis", "decide_thesis_proposal", "edit_evidence", "propose_newsletter_senders", "propose_methodology", "record_decision", "rate_finding", "get_studies_to_write", "write_study", "report_price_checks"];
  check("agents: every scope names tools the server has", SCOPE_TOOLS_KNOWN());
  check("agents: no scope offers a tool that changes the person's thesis, rules, decisions, studies or alerts by verdict", never.every((t) => !AGENT_SCOPES.some((sc) => (sc.tools as readonly string[]).includes(t))));
  const reads = agentTools(DEFAULT_SCOPES).map((t) => t.name);
  check("agents: the default key reads holdings, theses, alerts and notifications, and writes nothing", reads.includes("get_holdings") && reads.includes("get_theses") && reads.includes("get_thesis_proposals") && !reads.includes("decide_thesis_proposal") && reads.includes("get_alerts") && reads.includes("get_notifications") && agentTools(DEFAULT_SCOPES).every((t) => !t.writes), reads.join());
  check("agents: the write scopes add the note and the delivery alone, and only when ticked", keyMayCall(["research:write"], "add_research_note") && keyMayCall(["notifications:deliver"], "mark_delivered") && !keyMayCall(DEFAULT_SCOPES, "mark_delivered") && !keyMayCall(DEFAULT_SCOPES, "add_research_note") && scopesFrom([]).join() === DEFAULT_SCOPES.join() && scopesFrom(["notifications:deliver", "bogus"]).join() === "notifications:deliver");
  check("agents: the agent-only tools are not on the connector's list for the person's own Claude", AGENT_ONLY_TOOLS.every((t) => !MCP_TOOLS.some((m) => m.name === t.name)));

  // The key: shown once, kept as a keyed hash, its grant sealed under the deployment's own secret.
  const k = newKey();
  const parsed = parseKey(k.token);
  check("agents: a key reads back as its id and secret; anything else is not a key", !!parsed && parsed.id === k.id && parsed.secret === k.secret && parseKey(`${k.token}x`) === null && parseKey("pos1.abc") === null && parseKey(null) === null);
  check("agents: a key is read from Authorization: Bearer or X-API-Key; the connector's own bearer is left to the sign-in", keyFromHeaders(`Bearer ${k.token}`, null) === k.token && keyFromHeaders(null, k.token) === k.token && keyFromHeaders("Bearer pos1.sealed", null) === null && keyFromHeaders(null, null) === null);
  const secretA = "a".repeat(32);
  const secretB = "b".repeat(32);
  const h = secretHash(secretA, k.id, k.secret);
  check("agents: the secret is kept as a hash keyed on the deployment's secret, compared in constant time", sameHash(h, secretHash(secretA, k.id, k.secret)) && !sameHash(h, secretHash(secretB, k.id, k.secret)) && !sameHash(h, secretHash(secretA, k.id, newKey().secret)) && !h.includes(k.secret));
  const grant = { email: "person@example.com", provider: "google" as const, refresh: "1//refresh" };
  const sealed = sealGrant(grantKey(secretA)!, grant);
  const opened = openGrant(grantKey(secretA)!, sealed);
  check("agents: the grant opens only under the deployment that sealed it (a family office copy runs on its own secret and registry)", !!opened && opened.email === grant.email && opened.refresh === grant.refresh && openGrant(grantKey(secretB)!, sealed) === null && openGrant(grantKey(secretA)!, `${sealed.slice(0, -4)}AAAA`) === null && !sealed.includes("person@example.com") && !sealed.includes("1//refresh"));
  check("agents: the connector's token key and the agent key's are not the same key", !grantKey(secretA)!.equals(mcpKey(secretA)!));

  // The server a key sees: its scopes' tools alone; a tool outside them is unknown.
  const kit = { tools: agentTools(DEFAULT_SCOPES), instructions: AGENT_INSTRUCTIONS };
  const listed = await handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, async () => source(), () => "x", null, kit);
  const names = listed.status === 200 && !Array.isArray(listed.body) ? (listed.body.result as { tools: { name: string }[] }).tools.map((t) => t.name) : [];
  check("agents: tools/list shows a key only what its scopes name", names.length === kit.tools.length && !names.includes("write_thesis") && !names.includes("mark_delivered"));
  const outside = await handleRpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "write_thesis", arguments: { kind: "stock", symbol: "MA", text: "x" } } }, async () => source(), () => "x", null, kit);
  check("agents: a tool outside the key's scopes refuses as unknown", outside.status === 200 && !Array.isArray(outside.body) && outside.body.error?.code === -32602);
  const route = readFileSync("app/api/mcp/route.ts", "utf8");
  check("agents: the route checks the key, the account, the limit and the audit before it opens any vault", /checkAgentKey\(token\)/.test(route) && /mayConnect\(grant\.email\)/.test(route) && /allow\(limitKey\("agent-key-minute"/.test(route) && /allow\(limitKey\("agent-key-day"/.test(route) && /recordAgentCall/.test(route) && route.indexOf("checkAgentKey(token)") < route.indexOf("mcpSource(grant, {"));
  const run = readFileSync("lib/agent-keys-run.ts", "utf8");
  check("agents: the database keeps a hash and a seal, never the key; revoking refuses from the next call; deleting the account deletes them", /secret_hash text not null/.test(run) && !/\bsecret text\b/.test(run) && /revoked_at is null/.test(run) && /known\.delete\(id\)/.test(run) && /forgetAgentKeys/.test(readFileSync("lib/beta-run.ts", "utf8")));
  const maker = readFileSync("components/account/agent-key-maker.tsx", "utf8");
  check("agents: Enter in the form never makes a key, only the button does", /onKeyDown=\{enterMovesOn\}/.test(maker) && /e\.key !== "Enter"/.test(maker) && /e\.preventDefault\(\)/.test(maker));
  check("agents: a shown key is put away once revoked or done, so the form comes back without a reload", /liveIds\.includes\(state\.id\)/.test(maker) && /setPutAway\(state\.token\)/.test(maker) && /liveIds=\{keys === null \? null : live\.map/.test(readFileSync("app/(app)/account/page.tsx", "utf8")) && /id: made\.row\.id/.test(readFileSync("app/(app)/account/actions.ts", "utf8")));

  // The setup message the person sends their agent: everything it needs but the key.
  const setup = agentSetupMessage("Tensor", "https://app.example/api/mcp", ["portfolio:read", "alerts:read", "notifications:deliver"]);
  check("agents: the setup message names the address, the header, the test, the hourly read, delivery and quiet hours, and holds no key", setup.includes("https://app.example/api/mcp") && setup.includes("Authorization: Bearer <key>") && setup.includes("secure credentials") && setup.includes("get_overview") && setup.includes("get_notifications") && setup.includes("mark_delivered") && setup.includes("hold_until") && !/ivk_/.test(setup) && !setup.includes("\u2014"), setup);
  check("agents: a key that cannot deliver gets no delivery steps", !agentSetupMessage("Instinct", "https://app.example/api/mcp", ["portfolio:read"]).includes("get_notifications"));
  const page = readFileSync("app/(app)/account/page.tsx", "utf8");
  check("agents: the setup message is shown with a new key and on each live key, never with the key in it", /agentSetupMessage\(made\.row\.name, endpoint, made\.row\.scopes\)/.test(readFileSync("app/(app)/account/actions.ts", "utf8")) && /state\.setup/.test(maker) && /agentSetupMessage\(k\.name, endpoint, k\.scopes\)/.test(page));
  // A live key's permissions changed in place, and a second key of one name (Hamza, 27 Dec 2026).
  {
    const before = ["portfolio:read", "theses:read", "alerts:read", "research:write", "notifications:deliver"];
    const after = [...before, "decisions:write"];
    const update = agentUpdateMessage("Tensor", before, after);
    check("keys: the update message tells a connected agent it keeps its key and names what was added, its tools and its steps", /already connected/.test(update) && /do not ask me for a new key/.test(update) && update.includes("File Decision Log entries you approve") && update.includes("log_decision") && /only after I say yes/.test(update) && !update.includes("Ask me for the key") && !/ivk_|\u2014/.test(update), update);
    check("keys: the update message does not repeat the steps of permissions it already had", !update.includes("get_notifications") && !update.includes("add_research_note"));
    const taken = agentUpdateMessage("Tensor", after, ["portfolio:read"]);
    check("keys: permissions taken away are named, with the tools that now refuse", /I took away/.test(taken) && taken.includes("log_decision") && taken.includes("mark_delivered") && !/I gave you/.test(taken));
    check("keys: a change lists added and removed in the scopes' own order", JSON.stringify(scopeChange(["theses:read", "portfolio:read"], ["decisions:write", "portfolio:read", "alerts:read"])) === JSON.stringify({ added: ["alerts:read", "decisions:write"], removed: ["theses:read"] }));
    const replace = agentReplaceMessage("Tensor", "https://app.example/api/mcp", before, after);
    check("keys: a new key of a connected agent's name asks it to swap keys through its secure prompt and say it works, holding no key", /already connected/.test(replace) && replace.includes("secure credentials") && /in place of the old one/.test(replace) && /so I can revoke the old one/.test(replace) && replace.includes("log_decision") && !/ivk_|\u2014/.test(replace), replace);
    const rows = [
      { id: "a".repeat(12), name: "Tensor", revokedAt: null, createdAt: "2026-12-23T10:44:00.000Z" },
      { id: "b".repeat(12), name: " tensor ", revokedAt: null, createdAt: "2026-12-27T22:50:00.000Z" },
      { id: "c".repeat(12), name: "Tensor", revokedAt: "2026-12-24T00:00:00.000Z", createdAt: "2026-12-28T00:00:00.000Z" },
    ];
    check("keys: the same name is matched without case or spaces, live keys only, the newest first", sameNameKey(rows, "TENSOR")?.id === "b".repeat(12) && sameNameKey(rows, "Instinct") === null && sameNameKey(rows, "  ") === null);
    const run = readFileSync("lib/agent-keys-run.ts", "utf8");
    const upd = run.slice(run.indexOf("export async function updateAgentKeyScopes"), run.indexOf("/** The latest calls a key made"));
    check("keys: a change of permissions touches only the owner's live key and is read on its next call", /owner = \$\{owner\} and revoked_at is null/.test(upd) && /set scopes =/.test(upd) && /known\.delete\(id\)/.test(upd) && !/secret_hash|grant_sealed/.test(upd.replace(/select [^`]*from/, "")));
    const acts = readFileSync("app/(app)/account/actions.ts", "utf8");
    const updAct = acts.slice(acts.indexOf("export async function updateAgentKeyScopesAction"), acts.indexOf("/** Revokes one key;"));
    check("keys: only the signed-in person changes permissions; alerts' own agent keeps the two delivery scopes; the notify setting is never written", /getWorkspace\(\)/.test(updAct) && /ws\.operator\.email/.test(updAct) && /notify\.agent === id/.test(updAct) && !/savePreferences/.test(updAct) && /agentUpdateMessage/.test(updAct));
    check("keys: no MCP path changes a key's permissions", !/updateAgentKeyScopes/.test(readFileSync("app/api/mcp/route.ts", "utf8")) && !/updateAgentKeyScopes/.test(readFileSync("lib/mcp-run.ts", "utf8")) && !AGENT_SCOPES.some((x) => (x.tools as readonly string[]).some((t) => /scope|key/.test(t))));
    check("keys: a key made under a live key's name gets the swap message", /sameNameKey\(await listAgentKeys/.test(acts) && /agentReplaceMessage\(made\.row\.name/.test(acts));
    const pageSrc = readFileSync("app/(app)/account/page.tsx", "utf8");
    const makerSrc = readFileSync("components/account/agent-key-maker.tsx", "utf8");
    check("keys: each live key folds Change what it may do, the older of two of one name is marked, and the maker notices the name as typed", /<KeyScopes action=\{updateAgentKeyScopesAction\}/.test(pageSrc) && /newerTwin\(k\)/.test(pageSrc) && /#change-\$\{twin\.id\}/.test(makerSrc) && /Make a new key anyway/.test(makerSrc) && /#change-\$\{id\}/.test(readFileSync("components/account/key-scopes.tsx", "utf8")) && /state\.scopes\) \|\| current/.test(readFileSync("components/account/key-scopes.tsx", "utf8")) && /scopes: done\.row\.scopes/.test(updAct));
  }
  {
    const words = AGENT_GUIDES.flatMap((g) => [g.ask, ...g.steps, g.unsure ?? ""]).join(" ");
    check("agents: a guide for Muse, Instinct, Claude Duet and an OpenAI dot, each with a source", ["muse", "instinct", "claude", "dots"].every((id) => AGENT_GUIDES.some((g) => g.id === id && g.sources.length > 0 && g.sources.every((s) => s.url.startsWith("https://")))));
    check("agents: every guide that is not the maker's word says what is not confirmed", AGENT_GUIDES.every((g) => g.sources.some((s) => s.maker) || g.unsure !== null) && AGENT_GUIDES.filter((g) => g.id === "muse" || g.id === "instinct").every((g) => g.unsure !== null));
    check("agents: the guides hold no key and no em dash, and keep the key out of the chat", !/ivk_|\u2014/.test(words) && /never into the chat/.test(words));
    check("agents: the guides are folded under the setup message on a new key and on each live key", /<AgentGuides \/>/.test(maker) && /<AgentGuides \/>/.test(page));
  }

  // Tiers, and quiet hours kept by the agent, not by Invariant.
  const at = "2026-12-23T08:00:00.000Z";
  const item = (key: string, tone: "danger" | "warn" | "info", firedAt = at) => ({ id: `${key}@${firedAt}`, key, firedAt, clearedAt: null, tone, title: key, detail: "", href: "/notifications", figures: [], emailedAt: null, dismissedAt: null, notedAt: firedAt });
  const file = alertsFileSchema.parse({ version: 1, items: [item("breach:cap:MA", "danger"), item("earnings-report:ASML:2026-12-22:deck", "info"), item("econ:2026-12-24", "info")], updated: at });
  check("agents: tiers from the alert itself: a breach critical, a report high, a date normal", tierOf(file.items[0]) === "critical" && tierOf(file.items[1]) === "high" && tierOf(file.items[2]) === "normal");
  const tensor = "0123456789ab";
  const chosen: Notify = { ...DEFAULT_NOTIFY, agent: tensor };
  const now = new Date("2026-12-23T09:00:00.000Z");
  check("agents: an agent the person did not choose is due nothing", agentQueue(file, DEFAULT_NOTIFY, tensor, now).length === 0);
  const q = agentQueue(file, chosen, tensor, now);
  check("agents: the chosen agent is offered every open alert, the most urgent first", q.length === 3 && q[0].tier === "critical" && q.every((d) => d.heldUntil === null));
  check("agents: its tier leaves out what is under it", agentQueue(file, { ...chosen, agentTier: "high" }, tensor, now).length === 2);
  check("agents: Invariant keeps no quiet hours or exam gates; a file that kept them still reads", !("quiet" in DEFAULT_NOTIFY) && !("gates" in DEFAULT_NOTIFY) && !("quiet" in preferencesSchema.parse({ ...DEFAULT_PREFERENCES, notify: { ...DEFAULT_NOTIFY, quiet: { from: "22:00", to: "07:00", zone: "Europe/Athens" }, gates: [] } }).notify));
  {
    const form = readFileSync("components/account/notify-form.tsx", "utf8");
    check("agents: a saved alerts choice folds to its words with Change, and a save that works folds the form at once", /Change\s*<\/Button>/.test(form) && /setOpen\(false\)/.test(form) && /if \(!res\.error\)/.test(form) && /summary=\{notifyWords\(/.test(readFileSync("app/(app)/account/page.tsx", "utf8")));
  }
  check("agents: the form and the instructions ask the agent to keep quiet hours, not the person to type them", !/quietFrom|gateFrom|Exam gates/.test(readFileSync("components/account/notify-form.tsx", "utf8")) && /keeps no quiet hours/.test(AGENT_INSTRUCTIONS));
  const held = markDelivered(file, [file.items[1].id], tensor, "whatsapp", now.toISOString(), "2026-12-23T14:00:00.000Z", holdLimit(now));
  check("agents: an alert the agent holds for the person's quiet hours stays on its list, marked until when", held.marked.length === 1 && agentQueue(held.file, chosen, tensor, now).find((d) => d.item.id === file.items[1].id)?.heldUntil === "2026-12-23T14:00:00.000Z");
  check("agents: a hold is kept at most sixteen hours ahead", markDelivered(file, [file.items[1].id], tensor, "whatsapp", now.toISOString(), "2026-12-30T00:00:00.000Z", holdLimit(now)).file.deliveries[0].heldUntil === "2026-12-24T01:00:00.000Z");
  const sentAfter = markDelivered(held.file, [file.items[1].id], tensor, "whatsapp", "2026-12-23T14:05:00.000Z");
  check("agents: confirming a held alert sent replaces the hold and takes it off the list", sentAfter.marked.length === 1 && sentAfter.file.deliveries.filter((d) => d.id === file.items[1].id).length === 1 && sentAfter.file.deliveries.every((d) => d.heldUntil === null) && agentQueue(sentAfter.file, chosen, tensor, now).every((d) => d.item.id !== file.items[1].id));

  // Delivery confirmed once, kept by the next check, never offered twice.
  const d1 = markDelivered(file, [file.items[0].id, "nope"], tensor, "WhatsApp", now.toISOString());
  check("agents: a delivery is kept per firing and agent; an id not on file is named", d1.marked.length === 1 && d1.unknown.join() === "nope" && d1.file.deliveries[0].channel === "whatsapp" && markDelivered(d1.file, [file.items[0].id], tensor, "whatsapp", now.toISOString()).already.length === 1);
  check("agents: a delivered alert leaves the agent's list", agentQueue(d1.file, chosen, tensor, now).length === 2);
  const again = reconcile(d1.file, [{ key: "breach:cap:MA", date: "2026-12-23", tone: "danger", title: "x", detail: "", href: "/" }, { key: "econ:2026-12-24", date: "2026-12-23", tone: "info", title: "x", detail: "", href: "/" }], "2026-12-23T18:00:00.000Z");
  check("agents: the next check keeps the deliveries and notes when a new firing landed", again.file.deliveries.length === 1 && again.file.items.every((i) => !!i.notedAt));

  // The email: unchanged while on; with it off, the fallback.
  const cands = file.items;
  check("agents: email on (the default) carries every alert, as before", emailCarries(cands, d1.file, DEFAULT_NOTIFY, "seen", now).length === 3 && emailCarries(cands, d1.file, { ...chosen, email: true }, "seen", now).length === 3);
  const off: Notify = { ...chosen, email: false, graceMinutes: 60 };
  check("agents: email off: nothing goes by email while the agent is seen and within its grace", emailCarries(cands, d1.file, off, "seen", new Date("2026-12-23T08:30:00.000Z")).length === 0);
  check("agents: email off: after the grace, what the agent did not confirm goes by email, the delivered one not", emailCarries(cands, d1.file, off, "seen", now).map((i) => i.key).join() === "earnings-report:ASML:2026-12-22:deck,econ:2026-12-24");
  check("agents: email off: a stale, revoked or unknown agent is not waited for", emailCarries(cands, d1.file, off, "stale", new Date("2026-12-23T08:30:00.000Z")).length === 2 && healthOf(null, now) === "unknown" && healthOf({ revokedAt: at, lastUsedAt: at }, now) === "revoked" && healthOf({ revokedAt: null, lastUsedAt: "2026-12-22T00:00:00.000Z" }, now) === "stale");
  check("agents: email off with critical fallback: only a critical alert falls back", emailCarries(cands, file, { ...off, fallback: "critical" }, "seen", now).map((i) => i.key).join() === "breach:cap:MA");
  const heldReport = (c: typeof cands) => c.filter((i) => i.key.startsWith("earnings-report"));
  check("agents: email off: a held alert waits for its time and the grace after it, not for the night", heldReport(emailCarries(cands, held.file, off, "seen", new Date("2026-12-23T14:30:00.000Z"))).length === 0 && heldReport(emailCarries(cands, held.file, off, "seen", new Date("2026-12-23T15:01:00.000Z"))).length === 1);
  check("agents: email off: an agent that holds and then goes quiet is not waited for", heldReport(emailCarries(cands, held.file, off, "stale", new Date("2026-12-23T10:00:00.000Z"))).length === 1);

  // The setting: email stays the default; the agent only from the person's own live keys.
  check("agents: a file written before the setting reads as email alone", preferencesSchema.parse({ ...DEFAULT_PREFERENCES, notify: undefined }).notify.email === true && preferencesSchema.parse({ ...DEFAULT_PREFERENCES, notify: undefined }).notify.agent === null);
  const form = { channel: "agent", agent: tensor, agentTier: "normal", fallback: "all", grace: "45" };
  const okForm = notifyFrom(form, [tensor]);
  check("agents: the form keeps an agent of the person's own, with email off only then", okForm.ok && !okForm.notify.email && okForm.notify.graceMinutes === 45 && !notifyFrom(form, []).ok && !notifyFrom({ ...form, agent: null }, [tensor]).ok);
  const emailOnly = notifyFrom({ ...form, channel: "email" }, [tensor]);
  check("agents: choosing email clears the agent", emailOnly.ok && emailOnly.notify.email && emailOnly.notify.agent === null);

  // The tools, over the showcase with an agent calling.
  const problem = (e: unknown) => `problem: ${e instanceof Error ? e.message : "unknown"}`;
  const callOn = async (src: McpSource, name: string, args: unknown) => {
    const r = await handleRpc({ jsonrpc: "2.0", id: 31, method: "tools/call", params: { name, arguments: args } }, async () => src, problem, null, { tools: agentTools(AGENT_SCOPES.map((x) => x.id)), instructions: AGENT_INSTRUCTIONS });
    const res = r.status === 200 && !Array.isArray(r.body) ? (r.body.result as { content: { text: string }[]; isError?: boolean }) : null;
    return { text: res?.content[0].text ?? "", isError: !!res?.isError };
  };
  const agent = { id: tensor, name: "Tensor", origin: "https://app.example" };
  const marked: string[][] = [];
  const holds: (string | null)[] = [];
  const agentSrc: McpSource = { ...source(), demo: false, agent, alerts: file, preferences: { ...DEFAULT_PREFERENCES, notify: chosen }, markDelivered: async (ids, _c, hold) => (marked.push(ids), holds.push(hold), { marked: ids, unknown: [], already: [] }) };
  // Today on the fixed clock the checks were written for is not now, so the queue is read on alerts fired now.
  const fresh = alertsFileSchema.parse({ ...file, items: file.items.map((i) => ({ ...i, firedAt: new Date().toISOString(), id: `${i.key}@now` })) });
  const gn = await callOn({ ...agentSrc, alerts: fresh }, "get_notifications", {});
  check("agents: get_notifications lists what is due with its id, tier and a link into the app", !gn.isError && gn.text.includes("id: breach:cap:MA@now") && gn.text.includes("tier: critical") && gn.text.includes("https://app.example/notifications"), gn.text);
  check("agents: get_notifications says so when the person chose email alone", (await callOn({ ...agentSrc, preferences: DEFAULT_PREFERENCES }, "get_notifications", {})).text.includes("has not chosen you"));
  const md = await callOn(agentSrc, "mark_delivered", { ids: ["breach:cap:MA@now"], channel: "whatsapp" });
  check("agents: mark_delivered keeps the ids it was given and refuses an agent not chosen", !md.isError && marked.length === 1 && (await callOn({ ...agentSrc, preferences: DEFAULT_PREFERENCES }, "mark_delivered", { ids: ["x"] })).isError, md.text);
  const mh = await callOn(agentSrc, "mark_delivered", { ids: ["econ:2026-12-24@now"], hold_until: new Date(Date.now() + 3_600_000).toISOString() });
  check("agents: mark_delivered with hold_until holds; one already past is refused", !mh.isError && mh.text.startsWith("Holding 1") && holds[1] !== null && (await callOn(agentSrc, "mark_delivered", { ids: ["x"], hold_until: "2020-01-01T00:00:00Z" })).isError, mh.text);
  check("agents: get_notifications asks the agent to keep the person's quiet hours", gn.text.includes("Invariant does not keep the person's quiet hours"));

  // The agent confirms a changed setting in its own chat (Hamza, 23 Dec 2026), and Account settings says it did.
  {
    const v = versionOf(chosen);
    check("agents: a setting kept before the confirmation reads as not confirmed", preferencesSchema.parse({ ...DEFAULT_PREFERENCES, notify: { email: false, agent: tensor, fallback: "all", graceMinutes: 60 } }).notify.confirmed === null && !confirmedNow(chosen));
    const ok = withConfirmed(chosen, tensor, v, "2026-12-23T12:00:00.000Z");
    check("agents: the chosen agent confirms the version it read; another agent or an older version is refused", ok.ok && confirmedNow(ok.notify) && !withConfirmed(chosen, "ba9876543210", v, at).ok && !withConfirmed(chosen, tensor, versionOf(DEFAULT_NOTIFY), at).ok && !withConfirmed(DEFAULT_NOTIFY, tensor, versionOf(DEFAULT_NOTIFY), at).ok);
    const kept = ok.ok ? ok.notify : chosen;
    check("agents: saving the same setting again keeps the confirmation; any change clears it", confirmedNow(withSaved(kept, { ...chosen, confirmed: null })) && !confirmedNow(withSaved(kept, { ...chosen, graceMinutes: 90, confirmed: null })) && withSaved(kept, { ...DEFAULT_NOTIFY }).confirmed === null);
    check("agents: confirming changes nothing about how alerts reach the person", ok.ok && versionOf(ok.notify) === v && ok.notify.email === chosen.email && ok.notify.agent === chosen.agent && ok.notify.graceMinutes === chosen.graceMinutes);
    check("agents: get_notifications asks the agent to tell the person and confirm, with the version, until it does", gn.text.includes("you have not confirmed it yet") && gn.text.includes(`confirm_setting with version "${v}"`), gn.text);
    const gc = await callOn({ ...agentSrc, alerts: fresh, preferences: { ...DEFAULT_PREFERENCES, notify: kept } }, "get_notifications", {});
    check("agents: once confirmed, get_notifications asks no more", !gc.isError && !gc.text.includes("confirm_setting"), gc.text);
    const got: string[] = [];
    const confirmSrc: McpSource = { ...agentSrc, confirmSetting: async (version) => (got.push(version), version === v ? { ok: true as const } : { ok: false as const, why: "The setting has changed since you read it." }) };
    const cs = await callOn(confirmSrc, "confirm_setting", { version: v });
    check("agents: confirm_setting keeps the version it was given; a stale one is refused with why", !cs.isError && got[0] === v && (await callOn(confirmSrc, "confirm_setting", { version: "old" })).text.includes("has changed"), cs.text);
    check("agents: confirm_setting is offered with the delivery scope alone, never by default, and the demo keeps none", keyMayCall(["notifications:deliver"], "confirm_setting") && !keyMayCall(DEFAULT_SCOPES, "confirm_setting") && (await callOn(agentSrc, "confirm_setting", { version: v })).isError);
    check("agents: the setup message and the instructions ask the agent to confirm a changed setting", setup.includes("confirm_setting") && AGENT_INSTRUCTIONS.includes("confirm_setting"));
    const pageNow = readFileSync("app/(app)/account/page.tsx", "utf8");
    const actionsNow = readFileSync("app/(app)/account/actions.ts", "utf8");
    check("agents: Account settings shows whether the agent confirmed the setting, and a save keeps it only while unchanged", /confirmedAt=/.test(pageNow) && /confirmedNow\(notify\)/.test(pageNow) && /withSaved\(ws\.preferences\.notify, read\.notify\)/.test(actionsNow) && /confirmed: null/.test(actionsNow));
  }
  const writes: unknown[] = [];
  const noteSrc: McpSource = { ...agentSrc, writeThesis: async (w) => (writes.push(w), { pending: "figures" in w && !!w.figures, subject: "MA", parts: ["Charts and pictures"], changed: ["Evidence"], created: false, isNew: false, replaced: false }) as never };
  const nt = await callOn(noteSrc, "add_research_note", { kind: "stock", symbol: "MA", title: "Cross-border volumes", note: "Cross-border volumes grew 15% in the quarter.", links: [{ url: "https://investor.mastercard.com/q3", title: "Q3 release" }], images: [{ url: "https://example.org/chart.png", alt: "Volumes", source: "Q3 deck" }] });
  const w0 = writes[0] as { evidence?: { source: string; kind: string; summary: string } };
  check("agents: a research note is evidence at once under the agent's name, with its links; a picture waits for the person", !nt.isError && writes.length === 2 && w0.evidence?.source === "Tensor: Cross-border volumes" && w0.evidence.kind === "note" && w0.evidence.summary.includes("https://investor.mastercard.com/q3") && /wait on the thesis/.test(nt.text), nt.text);
  check("agents: a note on a company not on file, or a link that is not https, is refused", (await callOn(noteSrc, "add_research_note", { kind: "stock", symbol: "ZZZZ", title: "x", note: "x" })).isError && (await callOn(noteSrc, "add_research_note", { kind: "stock", symbol: "MA", title: "x", note: "x", links: [{ url: "http://x.org", title: "x" }] })).isError);

  // Decision Log entries the person said yes to in the agent's own chat (Hamza, 27 Dec 2026: Tensor files each unlogged sale with him).
  {
    check("agents: log_decision is offered with decisions:write alone, never by default or with another scope; record_decision stays the person's own Claude's", keyMayCall(["decisions:write"], "log_decision") && !keyMayCall(DEFAULT_SCOPES, "log_decision") && !keyMayCall(["research:write", "notifications:deliver"], "log_decision") && !keyMayCall(["decisions:write"], "record_decision") && !agentTools(AGENT_SCOPES.map((sc) => sc.id)).some((t) => t.name === "record_decision"));
    const filed: unknown[] = [];
    let log = EMPTY_DECISIONS;
    const today = "2026-12-27";
    const logSrc: McpSource = { ...agentSrc, logDecision: async (w) => { const d = decisionFromAgent(log, w, agent.name, today, `${today}T22:00:00.000Z`); log = withDecision(log, d, `${today}T22:00:00.000Z`); filed.push(d); return d; } };
    const entry = { kind: "trade", symbol: "nvo", date: "2026-11-05", title: "Sold Novo Nordisk", text: "Sold the position: the thesis on obesity volumes failed after two guidance cuts." };
    const noYes = await callOn(logSrc, "log_decision", entry);
    check("agents: log_decision without the person's yes is refused and files nothing", noYes.isError && filed.length === 0, noYes.text);
    const ld = await callOn(logSrc, "log_decision", { ...entry, approved: "yes, log it" });
    const d = filed[0] as Decision | undefined;
    check("agents: the entry is filed in the person's words, marked as the agent's, with their yes kept beside it", !ld.isError && !!d && d.via === "agent" && d.agent === "Tensor" && d.approved === "yes, log it" && d.symbol === "NVO" && d.kind === "trade" && d.date === "2026-11-05" && log.entries.length === 1 && ld.text.includes("filed by Tensor"), ld.text);
    const ahead = await callOn(logSrc, "log_decision", { ...entry, date: "2027-01-05", approved: "yes" });
    check("agents: an entry dated in the days to come is refused", ahead.isError && filed.length === 1, ahead.text);
    check("agents: the demo and the person's own Claude file nothing through log_decision", (await callOn(agentSrc, "log_decision", { ...entry, approved: "yes" })).isError && (await callOn({ ...logSrc, agent: null }, "log_decision", { ...entry, approved: "yes" })).isError);
    let refused = false;
    try { decisionFromAgent(null, { ...entry, kind: "trade", approved: "yes" }, "Tensor", "2026-11-01", "2026-11-01T00:00:00.000Z"); } catch (e) { refused = e instanceof DecisionWriteProblem; }
    check("agents: decisionFromAgent refuses a day after today as the connector's own write does", refused);
    const withLog = agentSetupMessage("Tensor", "https://app.example/api/mcp", ["portfolio:read", "decisions:write"]);
    check("agents: the setup message and the instructions ask the agent to show the entry and file it only after the person's yes", withLog.includes("log_decision") && /only after I say yes/.test(withLog) && !agentSetupMessage("Tensor", "https://app.example/api/mcp", ["portfolio:read"]).includes("log_decision") && AGENT_INSTRUCTIONS.includes("log_decision"));
    check("agents: the Decision Log screen marks an agent's entry and shows the person's yes", /d\.via === "agent"/.test(readFileSync("app/(app)/decisions/page.tsx", "utf8")) && /d\.approved/.test(readFileSync("app/(app)/decisions/page.tsx", "utf8")));
  }
}

/** Phone widgets (Hamza, 28 Dec 2026): a key with the widget's scope reads the widget's answer and no tool; the answer holds no amount unasked. */
function widgetChecks() {
  const scope = AGENT_SCOPES.find((sc) => sc.id === WIDGET_SCOPE);
  check("widgets: the widget's scope offers no tool and writes nothing", !!scope && scope.tools.length === 0 && !scope.writes && agentTools([WIDGET_SCOPE]).length === 0);
  check("widgets: an agent's form never offers or keeps the widget's scope", !agentFormScopes().some((sc) => (sc.id as string) === WIDGET_SCOPE) && !(scopesFrom([WIDGET_SCOPE, "portfolio:read"]) as string[]).includes(WIDGET_SCOPE) && scopesFrom([WIDGET_SCOPE]).join() === DEFAULT_SCOPES.join());
  check("widgets: a widget key is one with the widget's scope alone", isWidgetKey([WIDGET_SCOPE]) && !isWidgetKey([WIDGET_SCOPE, "portfolio:read"]) && !isWidgetKey(DEFAULT_SCOPES));
  const route = readFileSync("app/api/widget/route.ts", "utf8");
  check("widgets: the answer needs the key in a header, checks its scope, the allowlist and the limits, logs each read and is never cached", /keyFromHeaders\(req\.headers\.get\("authorization"\)/.test(route) && /WIDGET_SCOPE/.test(route) && /mayConnect/.test(route) && /CALLS_PER_MINUTE/.test(route) && /recordAgentCall\(key\.id, "widget"/.test(route) && /private, no-store/.test(route) && !/searchParams/.test(route));
  check("widgets: the MCP server refuses a widget key", /isWidgetKey\(key\.scopes\)/.test(readFileSync("app/api/mcp/route.ts", "utf8")));
  check("widgets: the words never say beat", againstWords(0.44) === "Ahead of the S&P 500 by 0.44 pts" && againstWords(-1.2) === "Behind the S&P 500 by 1.20 pts" && againstWords(0.001) === "Level with the S&P 500" && !/beat/i.test(againstWords(5)));
  const rows = [{ symbol: "AAA", pct: 2 }, { symbol: "BBB", pct: -3 }, { symbol: "CCC", pct: null }, { symbol: "DDD", pct: 0.5 }, { symbol: "EEE", pct: -0.1 }].map((r) => ({ ...r, weight: 5 }));
  const m = moversOf(rows, 2);
  check("widgets: the movers are the largest each way, a holding with no move neither", m.up.map((r) => r.symbol).join() === "AAA,DDD" && m.down.map((r) => r.symbol).join() === "BBB,EEE");
  const weights = Array.from({ length: 15 }, (_, n) => ({ symbol: `S${n}`, weight: n + 1 }));
  const base = { now: new Date("2026-12-28T15:00:00Z"), origin: "https://app.example", ccy: "USD", weights, spx: 0.5, nasdaq: 0.8, waits: null, notes: ["The account behind USD 12,345 could not be read"], todoPath: "/todo" };
  const p = widgetPayload({ ...base, open: true, day: { session: "2026-12-28", changePct: 1.234, change: 1234.5, pricedPct: 96.4, rows: [{ symbol: "S14", changePct: 2, contribution: 1.234, weight: 15 }], unpriced: 0, source: "live" }, spxDrivers: null, resonance: { score: 80, kept: 8, measured: 10, breaches: 1, owed: 2 }, todo: { title: "Trim MA by $1,054 to its cap", section: "3.1" }, alerts: [{ title: "MA is $745 over its cap." }, { title: "Results tomorrow" }], news: [{ symbol: "S14", title: "A headline", url: "/company/S14", source: "SEC", at: "2026-12-28T12:00:00Z" }] });
  check("widgets: the holdings are the largest by weight, tickers with their day and weight alone", p.holdings.length === WIDGET_HOLDINGS && p.holdings[0].symbol === "S14" && p.holdings[0].pct === 2 && p.holdings[1].pct === null && Object.keys(p.holdings[0]).join() === "symbol,pct,pts,weight" && p.holdings[0].pts === 1.23);
  check("widgets: the day against the S&P 500 is the app's subtraction", p.day.pct === 1.23 && p.against.pts === 0.73 && p.against.words === "Ahead of the S&P 500 by 0.73 pts" && p.refreshMinutes === REFRESH_OPEN_MINUTES);
  check("widgets: Resonance carries its distance to 100", p.resonance?.toFull === 20 && p.resonance.owed === 2);
  check("widgets: any amount in the to-do, the alerts and the notes is masked", !/\d,\d{3}|\$\d/.test(JSON.stringify({ t: p.todo, a: p.alerts, n: p.notes })) && p.alerts.open === 2);
  check("widgets: a link inside the app opens the app", p.news[0].url === "https://app.example/company/S14" && p.links.todo === "https://app.example/todo");
  const none = widgetPayload({ ...base, open: false, day: null, spx: null, spxDrivers: null, resonance: null, waits: "Waits for a confirmed methodology.", todo: null, alerts: [], news: [] });
  check("widgets: what was not read is null and says so, never a zero", none.day.pct === null && none.day.change === null && none.against.pts === null && none.resonance === null && none.waits !== null && none.refreshMinutes === REFRESH_CLOSED_MINUTES && none.bookSplit === null && none.spxSplit === null);
  // The day split into points (Hamza, 29 Dec 2026): the parts and the rest add up to the total drawn, to the hundredth.
  const splitRows = [
    { symbol: "AAA", changePct: 2.06, contribution: 0.30333, weight: 14.7 },
    { symbol: "BBB", changePct: -8.74, contribution: -0.75666, weight: 8.7 },
    { symbol: "CCC", changePct: 2.36, contribution: 0.30333, weight: 12.9 },
    { symbol: "DDD", changePct: -1.66, contribution: -0.20334, weight: 12.3 },
    { symbol: "EEE", changePct: 0.37, contribution: 0.03, weight: 8.2 },
    { symbol: "FFF", changePct: -0.03, contribution: -0.00222, weight: 6.3 },
  ];
  const total = Math.round(splitRows.reduce((a, r) => a + r.contribution, 0) * 100) / 100;
  const sp = splitOf(splitRows, total, 3);
  const h = (n: number) => Math.round(n * 100);
  const addsUp = sp.rest.every((r, n) => h(r) + sp.parts.slice(0, n).reduce((a, q) => a + h(q.pts), 0) === h(sp.total));
  check("widgets: a day split into points adds up to its total after any number of parts", addsUp && sp.total === total && sp.rest.length === 4 && sp.others === 3);
  check("widgets: the parts are the largest either way, in hundredths of a point", sp.parts.map((q) => q.symbol).join() === "BBB,AAA,CCC" && sp.parts.every((q) => Number.isInteger(Math.round(q.pts * 100 * 1e6) / 1e6)));
  const all = pointsBySymbol(splitRows, total);
  check("widgets: every holding's points add up to the day", [...all.values()].reduce((a, v) => a + h(v), 0) === h(total));
  const split = widgetPayload({ ...base, open: true, day: { session: "2026-12-28", changePct: total, change: 1, pricedPct: 100, rows: splitRows, unpriced: 1, source: "closes" }, spxDrivers: { session: "2026-12-28", live: false, actualPct: 0.3, impliedPct: 0.32, members: 503, priced: 3, drivers: [{ symbol: "NVDA", changePct: 1.8, contribution: 0.18, weight: 10 }, { symbol: "AAPL", changePct: 1, contribution: 0.07, weight: 7 }, { symbol: "MSFT", changePct: 1, contribution: 0.07, weight: 7 }] }, resonance: null, todo: null, alerts: [], news: [] });
  check("widgets: the book's split is the day drawn, and says what had no price", split.bookSplit?.total === split.day.pct && split.bookSplit.unpriced === 1);
  check("widgets: the S&P 500's split adds up to what its parts give, beside the index's own move", split.spxSplit?.total === 0.32 && split.spxSplit.actual === 0.3 && split.spxSplit.rest[split.spxSplit.parts.length] === 0);
  // With no split the widget says why, as the app read it, in place of "Not in yet" (Tasks T-20261230-1843).
  const why = "No company market values for the 2026-12-29 session, so the move is not split by company.";
  check("widgets: with no split of the S&P 500 the payload says why; with one it says nothing", widgetPayload({ ...base, open: false, day: null, spxDrivers: null, spxWhy: why, resonance: null, todo: null, alerts: [], news: [] }).spxWhy === why && none.spxWhy !== null && split.spxWhy === null);
  const drawn = widgetScript("https://example.test");
  check("widgets: the script shows the reason when there is no split, and every large table fits an iPhone SE's widget", drawn.includes("d.spxWhy ||") && /const CELL_GAP = 4;/.test(drawn) && drawn.includes('[[46, "sym"], [0, "gap"], [46, "pct"], [38, "pts"]]'));
  check("widgets: the split carries percentages and points alone, never an amount", !/value|change|amount|money/i.test(Object.keys({ ...split.bookSplit, ...split.bookSplit?.parts[0] }).join()));
  const script = widgetScript("https://app.example");
  let parses = true;
  try {
    const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (body: string) => unknown;
    new AsyncFunction(script);
  } catch {
    parses = false;
  }
  check("widgets: the script parses, holds the app's address and no key, reads the key from the Keychain and sends it as a header", parses && script.includes('const APP = "https://app.example"') && !/ivk_[a-f0-9]{12}_/.test(script) && script.includes("Keychain.get(KEY)") && script.includes('Authorization: "Bearer "') && !/\?key=|token=/.test(script));
  check("widgets: the script knows every view the setup steps name", WIDGET_VIEWS.every((v) => script.includes(`function ${v}(`)) && WIDGET_VIEWS.join() === "today,holdings,moved,sp500,news,resonance");
  check("widgets: amounts are off by default and the Lock Screen draws none", /const SHOW_AMOUNTS = false;/.test(script) && !/function lock[\s\S]*?money\(/.test(script.slice(script.indexOf("function lockSplit"), script.indexOf("function problemWidget"))));
}
