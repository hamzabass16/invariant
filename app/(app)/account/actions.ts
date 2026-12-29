"use server";

import { revalidatePath } from "next/cache";

import { signOut } from "@/lib/auth";
import { SyncError } from "@/lib/sync-error";
import { getWorkspace, savePreferences } from "@/lib/workspace";

export type AccountState = { error: string | null };

/** Changes the signed-in account's password; a sentence when it cannot, never the password in a log. */
export async function changePasswordAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { error: "The demo has no account to change." };
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (next !== String(form.get("again") ?? "")) return { error: "The two new passwords are not the same." };
  try {
    const { changePassword } = await import("@/lib/users");
    await changePassword(ws.operator.email, current, next);
    return { error: null };
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[account] ${e.logDetail ?? "failed"}`);
      return { error: e.message };
    }
    throw e;
  }
}

/**
 * Delete my account (the beta's outside users, GDPR): everything the
 * deployment keeps about the person goes (`deleteAccount` in
 * lib/beta-run.ts), then they are signed out. Their files stay in their own
 * Drive, which the page says before they press.
 */
export async function deleteAccountAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { error: "The demo has no account." };
  if (String(form.get("confirm") ?? "").trim().toLowerCase() !== "delete") return { error: "Type delete to confirm." };
  try {
    await (await import("@/lib/beta-run")).deleteAccount(ws.operator.email);
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[account] ${e.logDetail ?? "failed"}`);
      return { error: e.message };
    }
    throw e;
  }
  await signOut({ redirectTo: "/sign-in?deleted=1" });
  return { error: null };
}

/** Signs out and opens the sign-in page. */
export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/sign-in" });
}

/** Open data, on or off (lib/open-data.ts; Hamza, 9 Nov 2026): off deletes every week the person gave. */
export async function setDonateAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { error: "The demo gives nothing." };
  const on = String(form.get("donate") ?? "") === "on";
  try {
    await savePreferences({ ...ws.preferences, donate: on, updated: new Date().toISOString() });
    if (!on) await (await import("@/lib/registry")).forgetDonations(ws.operator.email).catch(() => undefined);
    revalidatePath("/account");
    return { error: null };
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[account] ${e.logDetail ?? "failed"}`);
      return { error: e.message };
    }
    throw e;
  }
}

/**
 * Help improve Invariant, on or off (lib/improvements.ts): off, nothing more
 * is counted and what this person raised is taken out of the counts.
 */
export async function setImproveAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { error: "The demo counts nothing." };
  const on = String(form.get("improve") ?? "") === "on";
  try {
    await savePreferences({ ...ws.preferences, improve: on, updated: new Date().toISOString() });
    if (!on) await (await import("@/lib/improvements-run")).forgetSignals(ws.operator.email);
    revalidatePath("/account");
    return { error: null };
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[account] ${e.logDetail ?? "failed"}`);
      return { error: e.message };
    }
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Agents and how alerts reach you (Hamza, 23 Dec 2026)

export type KeyState = { error: string | null; token: string | null; id: string | null; name: string | null; endpoint: string | null; setup: string | null; replaces?: string | null };

/**
 * Makes a key for one of the person's own agents (lib/agent-keys.ts), behind
 * their own sign-in's refresh token, the way the connector's consent does;
 * the key is returned once, to be shown once, and never kept.
 */
export async function makeAgentKeyAction(_prev: KeyState, form: FormData): Promise<KeyState> {
  const none = { token: null, id: null, name: null, endpoint: null, setup: null };
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { error: "The demo makes no keys.", ...none };
  const { agentNameSchema, agentReplaceMessage, agentSetupMessage, sameNameKey, scopesFrom } = await import("@/lib/agent-keys");
  const name = agentNameSchema.safeParse(String(form.get("name") ?? ""));
  if (!name.success) return { error: name.error.issues[0]?.message ?? "Name the agent.", ...none };
  const scopes = scopesFrom(form.getAll("scope").map(String));
  const [{ mayConnect, originOf }, { sessionTokens }, { linkedDriveRefresh }, { headers }] = await Promise.all([import("@/lib/mcp-run"), import("@/lib/session-tokens"), import("@/lib/vault"), import("next/headers")]);
  const tokens = await sessionTokens();
  // A password sign-in has no folder token of its own: the Drive linked on Welcome stands in, as for the connector.
  const refresh = (tokens?.tokens.refresh && tokens.tokens.folder ? tokens.tokens.refresh : null) ?? (await linkedDriveRefresh());
  if (!refresh) return { error: "Your sign-in carries no Drive access to lend a key. Sign out and sign in again, or link your Drive on Welcome.", ...none };
  if (!(await mayConnect(ws.operator.email))) return { error: "This address may not connect agents on this deployment.", ...none };
  try {
    const { makeAgentKey, listAgentKeys } = await import("@/lib/agent-keys-run");
    // A live key of the same name means the agent is already connected: its message asks it to swap keys, not to set up again.
    const twin = sameNameKey(await listAgentKeys(ws.operator.email), name.data);
    const made = await makeAgentKey({ email: ws.operator.email, provider: tokens?.provider ?? "google", refresh }, name.data, scopes);
    revalidatePath("/account");
    const endpoint = `${originOf(await headers())}/api/mcp`;
    const setup = twin ? agentReplaceMessage(made.row.name, endpoint, twin.scopes, made.row.scopes) : agentSetupMessage(made.row.name, endpoint, made.row.scopes);
    return { error: null, token: made.token, id: made.row.id, name: made.row.name, endpoint, setup, replaces: twin?.id ?? null };
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[account] ${e.logDetail ?? "failed"}`);
      return { error: e.message, ...none };
    }
    throw e;
  }
}

/**
 * Makes the key the phone widgets read with (lib/widget.ts): the same kind of
 * key as an agent's, behind the same sign-in, but with the widget's scope
 * alone, so it reaches GET /api/widget and nothing else. Shown once.
 */
export async function makeWidgetKeyAction(): Promise<KeyState> {
  const none = { token: null, id: null, name: null, endpoint: null, setup: null };
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { error: "The demo makes no keys.", ...none };
  const { WIDGET_KEY_NAME, WIDGET_SCOPE } = await import("@/lib/agent-keys");
  const [{ mayConnect, originOf }, { sessionTokens }, { linkedDriveRefresh }, { headers }] = await Promise.all([import("@/lib/mcp-run"), import("@/lib/session-tokens"), import("@/lib/vault"), import("next/headers")]);
  const tokens = await sessionTokens();
  const refresh = (tokens?.tokens.refresh && tokens.tokens.folder ? tokens.tokens.refresh : null) ?? (await linkedDriveRefresh());
  if (!refresh) return { error: "Your sign-in carries no Drive access to lend a key. Sign out and sign in again, or link your Drive on Welcome.", ...none };
  if (!(await mayConnect(ws.operator.email))) return { error: "This address may not connect widgets on this deployment.", ...none };
  try {
    const { makeAgentKey } = await import("@/lib/agent-keys-run");
    const made = await makeAgentKey({ email: ws.operator.email, provider: tokens?.provider ?? "google", refresh }, WIDGET_KEY_NAME, [WIDGET_SCOPE]);
    revalidatePath("/account");
    return { error: null, token: made.token, id: made.row.id, name: made.row.name, endpoint: `${originOf(await headers())}/api/widget`, setup: null };
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[account] ${e.logDetail ?? "failed"}`);
      return { error: e.message, ...none };
    }
    throw e;
  }
}

export type ScopesState = { error: string | null; id: string | null; message: string | null; saved: string | null; scopes?: string[] | null };

/**
 * Changes what one live key may do, in place (Hamza, 27 Dec 2026): the key
 * stays the same, so the agent keeps its connection, and the answer carries
 * the message to send it, which names what changed and holds no key. Only
 * the signed-in person reaches this. A key that alerts go through keeps the
 * two scopes delivery needs until another way is chosen under How alerts
 * reach you, so this never changes that setting.
 */
export async function updateAgentKeyScopesAction(_prev: ScopesState, form: FormData): Promise<ScopesState> {
  const none = { message: null, saved: null };
  const ws = await getWorkspace();
  const id = String(form.get("id") ?? "");
  if (ws.mode === "demo") return { error: "The demo makes no keys.", id, ...none };
  if (!/^[a-f0-9]{12}$/.test(id)) return { error: "That is not one of your keys.", id, ...none };
  const { SCOPE_IDS, WIDGET_SCOPE, agentUpdateMessage, isWidgetKey, scopeChange } = await import("@/lib/agent-keys");
  const ticked = form.getAll("scope").map(String);
  // The widget's scope is never an agent's, and a widget key is never widened into an agent's.
  const scopes = SCOPE_IDS.filter((s) => s !== WIDGET_SCOPE && ticked.includes(s));
  if (!scopes.length) return { error: "Tick at least one. To stop the agent altogether, revoke the key.", id, ...none };
  if (ws.preferences.notify.agent === id && !(scopes.includes("alerts:read") && scopes.includes("notifications:deliver"))) {
    return { error: "Your alerts go through this agent, which needs Read alerts and Confirm alerts delivered. Choose another way under How alerts reach you first, or keep both.", id, ...none };
  }
  try {
    const run = await import("@/lib/agent-keys-run");
    const current = (await run.listAgentKeys(ws.operator.email)).find((k) => k.id === id);
    if (current && isWidgetKey(current.scopes)) return { error: "That is the widget key: it reads the widgets alone and cannot be changed. Make an agent's key instead.", id, ...none };
    const done = await run.updateAgentKeyScopes(ws.operator.email, id, scopes);
    if (!done) return { error: "That key is not yours, or it was revoked.", id, ...none };
    revalidatePath("/account");
    const change = scopeChange(done.before, done.row.scopes);
    if (!change.added.length && !change.removed.length) return { error: null, id, message: null, saved: "Nothing changed.", scopes: done.row.scopes };
    return { error: null, id, message: agentUpdateMessage(done.row.name, done.before, done.row.scopes), saved: new Date().toISOString(), scopes: done.row.scopes };
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[account] ${e.logDetail ?? "failed"}`);
      return { error: e.message, id, ...none };
    }
    throw e;
  }
}

/** Revokes one key; if it was the agent alerts go through, they go back to email at once, so nothing is lost. */
export async function revokeAgentKeyAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { error: "The demo makes no keys." };
  const id = String(form.get("id") ?? "");
  if (!/^[a-f0-9]{12}$/.test(id)) return { error: "That is not one of your keys." };
  try {
    const done = await (await import("@/lib/agent-keys-run")).revokeAgentKey(ws.operator.email, id);
    if (!done) return { error: "That key is not yours, or it was revoked already." };
    if (ws.preferences.notify.agent === id) await savePreferences({ ...ws.preferences, notify: { ...ws.preferences.notify, agent: null, email: true, confirmed: null }, updated: new Date().toISOString() });
    revalidatePath("/account");
    return { error: null };
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[account] ${e.logDetail ?? "failed"}`);
      return { error: e.message };
    }
    throw e;
  }
}

/**
 * How alerts reach the person (lib/agent-notify.ts): email, an agent, or
 * both, with the fallback and the tier; quiet hours are the agent's. Saved only
 * when they press Save; nothing changes for anyone who does not. A change is
 * told to the person by the agent in its own chat, which then confirms it
 * (`confirm_setting`), so Account settings can say it did.
 */
export async function setNotifyAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { error: "The demo sends nothing." };
  const [{ notifyFrom }, { withSaved }, { listAgentKeys }] = await Promise.all([import("@/lib/agent-notify"), import("@/lib/notify-setting"), import("@/lib/agent-keys-run")]);
  const live = (await listAgentKeys(ws.operator.email)).filter((k) => !k.revokedAt && k.scopes.includes("alerts:read") && k.scopes.includes("notifications:deliver")).map((k) => k.id);
  const text = (k: string) => String(form.get(k) ?? "").trim();
  const read = notifyFrom({ channel: text("channel"), agent: text("agent") || null, agentTier: text("agentTier"), fallback: text("fallback"), grace: text("grace") }, live);
  if (!read.ok) return { error: read.why };
  try {
    // A setting saved again unchanged keeps the agent's confirmation; any change asks the agent to tell the person and confirm again.
    await savePreferences({ ...ws.preferences, notify: withSaved(ws.preferences.notify, read.notify), updated: new Date().toISOString() });
    revalidatePath("/account");
    return { error: null };
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[account] ${e.logDetail ?? "failed"}`);
      return { error: e.message };
    }
    throw e;
  }
}
