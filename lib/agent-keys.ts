/**
 * Keys for the person's own agents (Hamza, 23 Dec 2026: "Tensor can connect
 * remote HTTPS MCP with API key or OAuth"; the connector sign-in takes only
 * Claude's and ChatGPT's callbacks, so an agent such as Muse had no way in).
 *
 * A key is made by the person on Account settings, shown once, and names the
 * scopes it carries; the agent sends it as `Authorization: Bearer ivk_...`
 * (or `X-API-Key`) to the same MCP address, `/api/mcp`. It reaches only the
 * vault of the sign-in that made it, the way the connector does: the sealed
 * grant behind it carries that sign-in's own refresh token, so no other
 * person's vault, and no other deployment's (a family office copy runs on its
 * own deployment, its own AUTH_SECRET and its own registry), can be opened
 * with it. The tools a scope does not name are not listed and refuse.
 *
 * Least privilege: the three reads by default, the writes only when ticked.
 * No scope offers the tools that change the person's own words or rules
 * (write_thesis, decide_thesis_proposal, edit_evidence, propose_methodology,
 * record_decision, rate_finding, write_study, report_price_checks,
 * propose_newsletter_senders): those stay with their own Claude through the
 * connector's sign-in. A Decision Log entry is the one exception (Hamza,
 * 27 Dec 2026: Tensor files each unlogged sale with him on WhatsApp): the
 * agent-only log_decision, under decisions:write, files an entry in the
 * person's words that quotes their yes, marked as the agent's.
 *
 * Pure: the key's shape, its hash and its seal. lib/agent-keys-run.ts keeps
 * them, the calls and the revocations.
 */
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

import { z } from "zod";

export const AGENT_SCOPES = [
  {
    id: "portfolio:read",
    title: "Read the portfolio",
    words: "Holdings, the methodology and its checks, figures, the to-do, the Decision Log, the latest review, a search of the vault and a company's filings.",
    tools: ["get_overview", "get_holdings", "get_methodology", "run_checks", "compute_figures", "describe_recipes", "get_todo", "get_decision_log", "get_latest_review", "search_vault", "get_edgar_facts", "get_results_to_read", "get_findings"],
    writes: false,
  },
  {
    id: "theses:read",
    title: "Read the theses",
    words: "Every stock and market thesis, its pillars read today, the research documents on them, and what your Claude proposed to them with whether you approved or denied it.",
    tools: ["get_theses", "get_thesis_proposals", "get_research_to_lay_out"],
    writes: false,
  },
  {
    id: "alerts:read",
    title: "Read alerts and notifications",
    words: "The alerts open now and those cleared lately, and what is due to you under How alerts reach you.",
    tools: ["get_alerts", "get_notifications"],
    writes: false,
  },
  {
    id: "research:write",
    title: "Add research notes",
    words: "Adds a note with its links to a thesis already on file, at once; a picture waits for you to approve it on the thesis. Never changes the thesis's words, pillars or valuation.",
    tools: ["add_research_note", "add_research", "write_research"],
    writes: true,
  },
  {
    id: "notifications:deliver",
    title: "Confirm alerts delivered",
    words: "Marks the alerts it delivered to you, so they do not reach you twice and the email fallback holds back, and confirms it told you when you change how alerts reach you. Reads and dismisses nothing.",
    tools: ["mark_delivered", "confirm_setting"],
    writes: true,
  },
  {
    id: "decisions:write",
    title: "File Decision Log entries you approve",
    words: "Files an entry in your Decision Log, in your words, only after you said yes to it in the agent's own chat, quoting that yes; marked as filed by the agent, for you to edit or remove. Never changes a holding, a rule or an order.",
    tools: ["log_decision"],
    writes: true,
  },
  {
    id: "widget:read",
    title: "Show your phone's widgets",
    words: "The day's move in percent, the S&P 500's, your holdings by ticker with their day and weight, the Resonance score, the first decision owed, the open alerts and your holdings' headlines, for the widgets on your phone. No tool, no net worth, no value or quantity; the day's change in money only if you turn it on in the script.",
    // The widget's own answer (`/api/widget`, lib/widget.ts), not an MCP tool: a key made for the widget reaches nothing else.
    tools: [],
    writes: false,
  },
] as const;

/** The scope a phone widget's key carries, alone (Hamza, 28 Dec 2026). */
export const WIDGET_SCOPE = "widget:read";
/** The name a widget key is made under, shown beside it on Account settings. */
export const WIDGET_KEY_NAME = "iPhone widgets";
/** The scopes an agent's form offers: the widget's is made on its own card, never ticked beside an agent's. */
export const agentFormScopes = () => AGENT_SCOPES.filter((s) => s.id !== WIDGET_SCOPE);
/** Whether a key was made for the widgets alone. */
export const isWidgetKey = (scopes: readonly string[]) => scopes.length === 1 && scopes[0] === WIDGET_SCOPE;

export type AgentScope = (typeof AGENT_SCOPES)[number]["id"];
export const SCOPE_IDS = AGENT_SCOPES.map((s) => s.id) as [AgentScope, ...AgentScope[]];
export const DEFAULT_SCOPES: readonly AgentScope[] = ["portfolio:read", "theses:read", "alerts:read"];

/** The scope that offers a tool to a key, or null for a tool no key is offered. */
export function scopeOfTool(tool: string): AgentScope | null {
  return AGENT_SCOPES.find((s) => (s.tools as readonly string[]).includes(tool))?.id ?? null;
}

/** Whether a key with these scopes may call the tool. */
export function keyMayCall(scopes: readonly string[], tool: string): boolean {
  const s = scopeOfTool(tool);
  return s !== null && scopes.includes(s);
}

/** At most this many live keys a person. */
export const MAX_KEYS = 5;
/** Calls a key may make in a minute, and in a day. */
export const CALLS_PER_MINUTE = 30;
export const CALLS_PER_DAY = 2000;
/** Days a call is kept in the audit log. */
export const CALLS_KEEP_DAYS = 90;
/** Calls shown on Account settings for a key. */
export const CALLS_SHOWN = 20;

export const agentNameSchema = z
  .string()
  .trim()
  .min(1, "Name the agent, such as Tensor.")
  .max(40, "A name of 40 characters at most.")
  .regex(/^[\p{L}\p{N} ._'()-]+$/u, "Letters, numbers, spaces and . _ ' ( ) - only.");

/** The scopes an agent's form ticked, in the table's order; the three reads when none. The widget's scope is never an agent's. */
export function scopesFrom(ticked: readonly string[]): AgentScope[] {
  const got = SCOPE_IDS.filter((s) => s !== WIDGET_SCOPE && ticked.includes(s));
  return got.length ? got : [...DEFAULT_SCOPES];
}

// ---------------------------------------------------------------------------
// The key itself

export const KEY_PREFIX = "ivk_";
const KEY_SHAPE = /^ivk_([a-f0-9]{12})_([A-Za-z0-9_-]{43})$/;

export type NewKey = { id: string; token: string; secret: string };

/** A new key: a public id the person sees beside it, and a secret shown once. */
export function newKey(): NewKey {
  const id = randomBytes(6).toString("hex");
  const secret = randomBytes(32).toString("base64url");
  return { id, secret, token: `${KEY_PREFIX}${id}_${secret}` };
}

/** The id and secret of a key as sent, or null when it is not one of ours. */
export function parseKey(token: string | null | undefined): { id: string; secret: string } | null {
  const m = KEY_SHAPE.exec((token ?? "").trim());
  return m ? { id: m[1], secret: m[2] } : null;
}

/** The key an agent sent: `Authorization: Bearer ivk_...`, else `X-API-Key`. A bearer that is not a key (the connector's own token) is not read here. */
export function keyFromHeaders(authorization: string | null, apiKey: string | null): string | null {
  const bearer = /^Bearer\s+(\S+)$/i.exec(authorization ?? "")?.[1] ?? null;
  if (bearer?.startsWith(KEY_PREFIX)) return bearer;
  if (apiKey?.trim().startsWith(KEY_PREFIX)) return apiKey.trim();
  return null;
}

/** What is kept of the secret: a keyed hash, so the database alone cannot make a key. */
export function secretHash(serverSecret: string, id: string, secret: string): string {
  return createHmac("sha256", serverSecret).update(`agent key\n${id}\n${secret}`).digest("hex");
}

export function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

// ---------------------------------------------------------------------------
// The grant behind it: the sign-in's own refresh token, sealed

export type AgentGrant = { email: string; provider: "google" | "microsoft"; refresh: string };
const grantSchema = z.object({ k: z.literal("agent"), email: z.string().min(3).max(320), provider: z.enum(["google", "microsoft"]), refresh: z.string().max(4000) });

const SEAL_PREFIX = "ivg1";

/** The sealing key: HKDF over AUTH_SECRET, apart from the connector's, so a rotated secret ends every key. */
export function grantKey(serverSecret: string | undefined): Buffer | null {
  if (!serverSecret || serverSecret.length < 16) return null;
  return Buffer.from(hkdfSync("sha256", serverSecret, "portfolio-os", "agent keys v1", 32));
}

export function sealGrant(key: Buffer, g: AgentGrant): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify({ k: "agent", ...g }), "utf8"), cipher.final()]);
  return `${SEAL_PREFIX}.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url")}`;
}

export function openGrant(key: Buffer, sealed: string | null | undefined): AgentGrant | null {
  if (!sealed || sealed.length > 8000 || !sealed.startsWith(`${SEAL_PREFIX}.`)) return null;
  try {
    const raw = Buffer.from(sealed.slice(SEAL_PREFIX.length + 1), "base64url");
    if (raw.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const parsed = grantSchema.safeParse(JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8")));
    if (!parsed.success) return null;
    const { email, provider, refresh } = parsed.data;
    return { email, provider, refresh };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// What the person sees

export type AgentKeyRow = { id: string; name: string; scopes: AgentScope[]; createdAt: string; lastUsedAt: string | null; revokedAt: string | null };
export type AgentCall = { at: string; tool: string; outcome: "ok" | "refused" | "failed" | "limited" };

export const OUTCOME_WORDS: Record<AgentCall["outcome"], string> = { ok: "done", refused: "refused (not in its scopes)", failed: "failed", limited: "held back (too many calls)" };

/** The words for a key's state, beside its name. */
export function keyStateWords(k: Pick<AgentKeyRow, "lastUsedAt" | "revokedAt">, now: Date, staleHours: number): string {
  if (k.revokedAt) return `Revoked ${k.revokedAt.slice(0, 10)}`;
  if (!k.lastUsedAt) return "Not used yet";
  const hours = (now.getTime() - Date.parse(k.lastUsedAt)) / 3_600_000;
  return hours <= staleHours ? "Connected" : `Last seen ${k.lastUsedAt.slice(0, 10)}`;
}

/**
 * The message the person sends their agent once a key is made, so the
 * agent sets itself up (Hamza, 23 Dec 2026: "ready a prompt ... that I can
 * send to my agents ... and they can set it up themselves"; the user does
 * the least, the agent the most). It never holds the key: a chat keeps its
 * history, so the agent is told to ask for the key through its own
 * credential box, and the key is copied on its own.
 */
export function agentSetupMessage(name: string, endpoint: string, scopes: readonly string[]): string {
  const steps = [
    `Add my Invariant portfolio app as a remote MCP server (Streamable HTTP) at ${endpoint}`,
    "It signs in with an API key in the header Authorization: Bearer <key> (or X-API-Key: <key>). Ask me for the key through your secure credentials prompt, not in this chat, and keep it there.",
    "Test it: call get_overview and tell me in one line that you are connected, without any amounts.",
    ...scopeSteps(scopes),
    CLOSING_STEP,
  ];
  return [`${name}, please connect yourself to Invariant, my portfolio app, and set it up:`, ...numbered(steps)].join("\n");
}

const CLOSING_STEP = "Every number you pass on must come from a tool. Nothing here places, changes or cancels an order, and you give no advice to buy or sell.";
const numbered = (steps: string[]): string[] => steps.map((x, i) => `${i + 1}. ${x}`);

/** What a key's scopes ask the agent to do, beyond connecting: the same words in a setup message and an update. */
function scopeSteps(scopes: readonly string[]): string[] {
  const has = (s: AgentScope) => scopes.includes(s);
  const delivers = has("alerts:read") && has("notifications:deliver");
  return [
    ...(delivers
      ? [
          "Every hour, call get_notifications. Send me each alert it lists as due, in a short message with its link, then call mark_delivered with the ids you sent and your channel.",
          "Invariant keeps no quiet hours: you keep mine. If you do not know when I do not want messages, ask me once, and whether a critical alert may still reach me then. An alert that lands in them: call mark_delivered with its id and hold_until, the time you will send it, then confirm it again once you have sent it.",
          "Alerts are yours to deliver only once I choose you under Account settings, How alerts reach you; until then get_notifications says nothing is due, and email goes on as now.",
          "When I change how alerts reach me, get_notifications says so: tell me in one line what the setting now is, then call confirm_setting with the version it gives.",
        ]
      : []),
    ...(has("research:write") ? ["You may add a research note to a thesis already on file with add_research_note, only when I ask, with its links."] : []),
    ...(has("decisions:write") ? ["You may file an entry in my Decision Log with log_decision, one at a time: show me the entry first, and file it only after I say yes to that entry in our chat, quoting my yes as I wrote it. get_todo lists the sales with no entry yet."] : []),
  ];
}

/** The scope ids in AGENT_SCOPES order, so two lists compare and read the same way. */
const ordered = (scopes: readonly string[]): AgentScope[] => AGENT_SCOPES.filter((s) => scopes.includes(s.id)).map((s) => s.id);
const titleOf = (id: AgentScope): string => AGENT_SCOPES.find((s) => s.id === id)?.title ?? id;

/** What changed between two sets of scopes: added and removed, in AGENT_SCOPES order. */
export function scopeChange(before: readonly string[], after: readonly string[]): { added: AgentScope[]; removed: AgentScope[] } {
  return { added: ordered(after).filter((s) => !before.includes(s)), removed: ordered(before).filter((s) => !after.includes(s)) };
}

/** The tools a scope opens, for telling an agent what it may now call. */
function toolsOf(scopes: readonly AgentScope[]): string[] {
  return AGENT_SCOPES.filter((s) => scopes.includes(s.id)).flatMap((s) => [...s.tools]);
}

/**
 * The message for an agent that is already connected, after the person
 * changed its key's permissions in place (Hamza, 27 Dec 2026: "the prompt
 * should be updated to like noticing that, oh, you already have a key made
 * ... now that these are the new permissions you have"). The key and the
 * address are unchanged, so it asks for nothing but a fresh look at the
 * tools: what was added, what was taken away, and the steps the added
 * permissions bring. It never holds the key.
 */
export function agentUpdateMessage(name: string, before: readonly string[], after: readonly string[]): string {
  const { added, removed } = scopeChange(before, after);
  const addedSteps = scopeSteps(after).filter((step) => !scopeSteps(before).includes(step));
  const addedTools = toolsOf(added);
  const steps = [
    "Keep the key and the address you already have: nothing about the connection changed, so do not ask me for a new key.",
    ...(added.length ? [`I gave you: ${added.map(titleOf).join("; ")}.${addedTools.length ? ` New tools: ${addedTools.join(", ")}.` : ""}`] : []),
    ...(removed.length ? [`I took away: ${removed.map(titleOf).join("; ")}. Stop using ${toolsOf(removed).join(", ") || "those tools"}; they now refuse.`] : []),
    "Read the tools Invariant lists for you again, then tell me in one line what you may now do.",
    ...addedSteps,
    CLOSING_STEP,
  ];
  return [`${name}, you are already connected to Invariant. I changed what your key may do:`, ...numbered(steps)].join("\n");
}

/**
 * The message for an agent that is already connected under an older key of
 * the same name, when the person made a new key all the same: it asks the
 * agent to swap the key it keeps for the new one, with every step the new
 * permissions bring, and to say when it has, so the person can revoke the
 * old one. It never holds either key.
 */
export function agentReplaceMessage(name: string, endpoint: string, before: readonly string[], after: readonly string[]): string {
  const { added, removed } = scopeChange(before, after);
  const steps = [
    `You are already connected to Invariant at ${endpoint} with an older key. I made you a new one; the address stays the same.`,
    "Ask me for the new key through your secure credentials prompt, not in this chat, and put it in place of the old one you keep.",
    "Test it: call get_overview and tell me in one line that the new key works, without any amounts, so I can revoke the old one.",
    ...(added.length ? [`The new key adds: ${added.map(titleOf).join("; ")}.`] : []),
    ...(removed.length ? [`It no longer has: ${removed.map(titleOf).join("; ")}.`] : []),
    ...scopeSteps(after),
    CLOSING_STEP,
  ];
  return [`${name}, your Invariant key is being replaced:`, ...numbered(steps)].join("\n");
}

/** The live key with the same name, ignoring case and spaces at the ends, the newest first; null for none. */
export function sameNameKey<T extends { name: string; revokedAt: string | null; createdAt: string }>(keys: readonly T[], name: string): T | null {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return null;
  return keys.filter((k) => !k.revokedAt && k.name.trim().toLowerCase() === wanted).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

/** What the server says to an agent on initialize, beside the person's Claude's own instructions. */
export const AGENT_INSTRUCTIONS = [
  "Invariant: one person's own portfolio, read through a key they made for you. Each call is logged on their Account settings, and they can revoke the key there at any time.",
  "Only the tools your key's scopes allow are listed; the rest refuse. Every number you pass on must come from a tool; never estimate.",
  "To deliver their alerts: call get_notifications (hourly is enough; alerts land at the app's checks), send each one due to the person on your channel, then call mark_delivered with the ids you sent and your channel. An alert you do not confirm within their grace falls back to email if they turned email off. Invariant keeps no quiet hours: you keep the person's. If you do not know them, ask the person once in your own chat. An alert that lands in them: call mark_delivered with hold_until, the time you will send it, so the email fallback waits; confirm it again once sent. When get_notifications says the person changed how alerts reach them, tell them in one line in your own chat what it now is, then call confirm_setting with the version it gives.",
  "add_research_note adds a note with its links to a thesis already on file, at once; a picture waits for the person to approve it. Write plainly; no advice to buy or sell; nothing here places, changes or cancels an order.",
  "log_decision files an entry in the person's Decision Log only after they said yes to that entry in your own chat: show them the kind, the symbol, the date, the title and the reason in their words first, then file it with their yes quoted as they wrote it. Never file a decision they did not make or a reason they did not give.",
].join("\n");
