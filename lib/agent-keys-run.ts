import "server-only";

import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

import { CALLS_KEEP_DAYS, CALLS_SHOWN, grantKey, MAX_KEYS, newKey, openGrant, parseKey, sameHash, sealGrant, secretHash, SCOPE_IDS, type AgentCall, type AgentGrant, type AgentKeyRow, type AgentScope } from "@/lib/agent-keys";
import { connectionProblem } from "@/lib/connection-string";
import { meterKey } from "@/lib/model-meter";
import { SyncError } from "@/lib/sync-error";

/**
 * The person's agent keys (lib/agent-keys.ts) in the operator's Postgres:
 *
 *   agent_keys       one row per key: its public id, the keyed fingerprint of
 *                    the person who made it (the meter's, never the address),
 *                    the name they gave, its scopes, a keyed hash of the
 *                    secret (never the secret), the grant sealed under
 *                    AUTH_SECRET (the sign-in's address and refresh token,
 *                    which only the server can open), when it was made, last
 *                    used and revoked.
 *   agent_key_calls  the audit log: the key, when, the tool's name and how it
 *                    ended (done, refused, failed, held back). Never the
 *                    input, the answer or a figure. Kept CALLS_KEEP_DAYS.
 *
 * Revoking sets revoked_at, and the key refuses from the next call on any
 * instance once its minute in this instance's memory has passed. Deleting
 * the account deletes both. The demo keeps none.
 */

type Sql = NeonQueryFunction<false, false>;
let ready: Promise<void> | null = null;

function sql(): { q: Sql; ready: Promise<void> } | null {
  const url = process.env.DATABASE_URL;
  if (!url || connectionProblem(url) || process.env.STORAGE === "demo") return null;
  const q: Sql = neon(url);
  ready ??= q`
    create table if not exists agent_keys (
      id text primary key,
      owner text not null,
      name text not null,
      scopes text[] not null,
      secret_hash text not null,
      grant_sealed text not null,
      created_at timestamptz not null default now(),
      last_used_at timestamptz,
      revoked_at timestamptz
    )`
    .then(() => q`create index if not exists agent_keys_owner on agent_keys (owner)`)
    .then(
      () => q`
        create table if not exists agent_key_calls (
          key_id text not null,
          at timestamptz not null default now(),
          tool text not null,
          outcome text not null
        )`,
    )
    .then(() => q`create index if not exists agent_key_calls_key on agent_key_calls (key_id, at desc)`)
    .then(() => undefined);
  return { q, ready };
}

function unreachable(event: string): void {
  ready = null;
  console.warn(JSON.stringify({ ts: new Date().toISOString(), level: "warn", event }));
}

const NO_DB = "Agent keys need the deployment's database, which is not set up here.";

function serverSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new SyncError("Agent keys need the deployment's AUTH_SECRET.", "agent keys secret");
  return s;
}

type Row = { id: string; name: string; scopes: string[]; created_at: string | Date; last_used_at: string | Date | null; revoked_at: string | Date | null };
const iso = (v: string | Date | null): string | null => (v === null ? null : new Date(v).toISOString());
const rowOf = (r: Row): AgentKeyRow => ({ id: r.id, name: r.name, scopes: r.scopes.filter((s): s is AgentScope => (SCOPE_IDS as readonly string[]).includes(s)), createdAt: iso(r.created_at) ?? "", lastUsedAt: iso(r.last_used_at), revokedAt: iso(r.revoked_at) });

/** Whether keys can be kept on this deployment at all. */
export function agentKeysAvailable(): boolean {
  return sql() !== null && (process.env.AUTH_SECRET ?? "").length >= 16;
}

/** The person's keys, live first, newest first; revoked ones stay listed with their date. */
export async function listAgentKeys(email: string): Promise<AgentKeyRow[]> {
  const db = sql();
  if (!db) return [];
  await db.ready;
  const rows = (await db.q`select id, name, scopes, created_at, last_used_at, revoked_at from agent_keys where owner = ${meterKey(email)} order by revoked_at nulls first, created_at desc limit 20`) as Row[];
  return rows.map(rowOf);
}

/**
 * Makes a key for the signed-in person, behind their own refresh token, and
 * returns it with the one time its secret is shown. Refused past MAX_KEYS
 * live keys.
 */
export async function makeAgentKey(grant: AgentGrant, name: string, scopes: readonly AgentScope[]): Promise<{ row: AgentKeyRow; token: string }> {
  const db = sql();
  if (!db) throw new SyncError(NO_DB, "agent keys db");
  const secret = serverSecret();
  const sealKey = grantKey(secret);
  if (!sealKey) throw new SyncError("Agent keys need the deployment's AUTH_SECRET.", "agent keys secret");
  await db.ready;
  const owner = meterKey(grant.email);
  const live = (await db.q`select count(*)::int as n from agent_keys where owner = ${owner} and revoked_at is null`) as { n: number }[];
  if ((live[0]?.n ?? 0) >= MAX_KEYS) throw new SyncError(`You have ${MAX_KEYS} live keys, the most there can be. Revoke one first.`, "agent keys max");
  const k = newKey();
  const rows = (await db.q`
    insert into agent_keys (id, owner, name, scopes, secret_hash, grant_sealed)
    values (${k.id}, ${owner}, ${name}, ${[...scopes]}, ${secretHash(secret, k.id, k.secret)}, ${sealGrant(sealKey, grant)})
    returning id, name, scopes, created_at, last_used_at, revoked_at`) as Row[];
  return { row: rowOf(rows[0]), token: k.token };
}

/** Revokes one of the person's keys; a key that is not theirs, or already revoked, changes nothing. */
export async function revokeAgentKey(email: string, id: string): Promise<boolean> {
  const db = sql();
  if (!db) throw new SyncError(NO_DB, "agent keys db");
  await db.ready;
  const rows = (await db.q`update agent_keys set revoked_at = now() where id = ${id} and owner = ${meterKey(email)} and revoked_at is null returning id`) as unknown[];
  known.delete(id);
  return rows.length > 0;
}

/**
 * Changes what one of the person's live keys may do, in place (Hamza,
 * 27 Dec 2026: "update the permissions for a current key"): the key, its
 * secret and its grant stay as they are, so the agent keeps its connection.
 * Only the signed-in owner reaches this, from Account settings; no MCP tool
 * changes a key. The key is dropped from this instance's memory, as on
 * revoking, so the next call reads the new scopes; another instance holds
 * its copy for at most KNOWN_MS. Null when the key is not theirs or not live.
 */
export async function updateAgentKeyScopes(email: string, id: string, scopes: readonly AgentScope[]): Promise<{ before: AgentScope[]; row: AgentKeyRow } | null> {
  const db = sql();
  if (!db) throw new SyncError(NO_DB, "agent keys db");
  await db.ready;
  const owner = meterKey(email);
  const was = (await db.q`select id, name, scopes, created_at, last_used_at, revoked_at from agent_keys where id = ${id} and owner = ${owner} and revoked_at is null`) as Row[];
  if (!was.length) return null;
  const rows = (await db.q`
    update agent_keys set scopes = ${[...scopes]} where id = ${id} and owner = ${owner} and revoked_at is null
    returning id, name, scopes, created_at, last_used_at, revoked_at`) as Row[];
  known.delete(id);
  if (!rows.length) return null;
  return { before: rowOf(was[0]).scopes, row: rowOf(rows[0]) };
}

/** The latest calls a key made, newest first. */
export async function agentCalls(email: string, id: string): Promise<AgentCall[]> {
  const db = sql();
  if (!db) return [];
  await db.ready;
  const rows = (await db.q`
    select c.at, c.tool, c.outcome from agent_key_calls c join agent_keys k on k.id = c.key_id
    where k.id = ${id} and k.owner = ${meterKey(email)} order by c.at desc limit ${CALLS_SHOWN}`) as { at: string | Date; tool: string; outcome: AgentCall["outcome"] }[];
  return rows.map((r) => ({ at: iso(r.at) ?? "", tool: r.tool, outcome: r.outcome }));
}

/** One key's state for the alerts check: whether it is revoked and when it was last used. Null when it is not the person's. */
export async function agentKeyState(email: string, id: string): Promise<Pick<AgentKeyRow, "name" | "lastUsedAt" | "revokedAt"> | null> {
  const db = sql();
  if (!db) return null;
  try {
    await db.ready;
    const rows = (await db.q`select id, name, scopes, created_at, last_used_at, revoked_at from agent_keys where id = ${id} and owner = ${meterKey(email)}`) as Row[];
    return rows[0] ? rowOf(rows[0]) : null;
  } catch {
    unreachable("agent_keys.unreachable");
    return null;
  }
}

/** A key checked this minute on this instance is not asked of the database again; revoking here forgets it at once. */
const known = new Map<string, { at: number; key: AgentKeyRow; grant: AgentGrant; hash: string; usedAt: number }>();
const KNOWN_MS = 60_000;
/** last_used_at is written at most this often, so a busy agent does not write on every call. */
const USED_EVERY_MS = 5 * 60_000;

export type KeyCheck = { ok: true; key: AgentKeyRow; grant: AgentGrant } | { ok: false; why: string };

/**
 * The key an agent sent, checked: ours in shape, its secret's hash matching,
 * not revoked, and its grant opening. The answer never says which of these
 * failed beyond "not a live key", so a guess learns nothing.
 */
export async function checkAgentKey(token: string): Promise<KeyCheck> {
  const parsed = parseKey(token);
  const refused: KeyCheck = { ok: false, why: "This is not a live Invariant agent key. Make one on Account settings, under Agents." };
  if (!parsed) return refused;
  const secret = process.env.AUTH_SECRET ?? "";
  const sealKey = grantKey(secret);
  const db = sql();
  if (!db || !sealKey) return { ok: false, why: NO_DB };
  const hash = secretHash(secret, parsed.id, parsed.secret);
  const now = Date.now();
  const hit = known.get(parsed.id);
  if (hit && now - hit.at < KNOWN_MS && sameHash(hit.hash, hash)) {
    if (now - hit.usedAt > USED_EVERY_MS) {
      hit.usedAt = now;
      await db.q`update agent_keys set last_used_at = now() where id = ${parsed.id}`.catch(() => unreachable("agent_keys.unreachable"));
    }
    return { ok: true, key: hit.key, grant: hit.grant };
  }
  try {
    await db.ready;
    const rows = (await db.q`select id, name, scopes, created_at, last_used_at, revoked_at, secret_hash, grant_sealed from agent_keys where id = ${parsed.id}`) as (Row & { secret_hash: string; grant_sealed: string })[];
    const r = rows[0];
    if (!r || r.revoked_at !== null || !sameHash(r.secret_hash, hash)) return refused;
    const grant = openGrant(sealKey, r.grant_sealed);
    if (!grant) return refused;
    await db.q`update agent_keys set last_used_at = now() where id = ${r.id}`;
    const key = { ...rowOf(r), lastUsedAt: new Date(now).toISOString() };
    known.set(r.id, { at: now, key, grant, hash, usedAt: now });
    return { ok: true, key, grant };
  } catch {
    unreachable("agent_keys.unreachable");
    return { ok: false, why: "Invariant's database could not be reached just now. Try again in a minute." };
  }
}

/** Keeps one call in the audit log, and drops calls past CALLS_KEEP_DAYS now and then. Never fails the call it records. */
export async function recordAgentCall(id: string, tool: string, outcome: AgentCall["outcome"]): Promise<void> {
  const db = sql();
  if (!db) return;
  try {
    await db.ready;
    await db.q`insert into agent_key_calls (key_id, tool, outcome) values (${id}, ${tool.slice(0, 60)}, ${outcome})`;
    if (Math.random() < 0.05) await db.q`delete from agent_key_calls where at < now() - make_interval(days => ${CALLS_KEEP_DAYS})`;
  } catch {
    unreachable("agent_key_calls.unreachable");
  }
}

/** Deletes every key the person made and its calls; part of deleting the account. */
export async function forgetAgentKeys(email: string): Promise<void> {
  const db = sql();
  if (!db) return;
  await db.ready;
  const owner = meterKey(email);
  await db.q`delete from agent_key_calls where key_id in (select id from agent_keys where owner = ${owner})`;
  await db.q`delete from agent_keys where owner = ${owner}`;
  known.clear();
}
