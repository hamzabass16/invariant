import "server-only";

import { cookies } from "next/headers";
import type { ZodType } from "zod";

import { isWidgetKey } from "@/lib/agent-keys";
import { STEALTH_COOKIE } from "@/lib/stealth";
import type { VaultKey } from "@/lib/vault-keys";
import { tipsDue, type Tip } from "@/lib/tips";
import type { Workspace } from "@/lib/workspace";

/**
 * Whether the person has already done what a tip offers (Hamza, 29 Dec 2026:
 * "make sure the tips don't show if the user has already done them"). True
 * also when the deployment cannot do it at all (no push keys, no inbox, no
 * registry), since a tip for what cannot be done is no help. Each test reads
 * only what it needs, and only once the tip is otherwise due.
 */
type DoneTest = (ws: Workspace) => Promise<boolean>;

async function vaultFile<T>(key: VaultKey, schema: ZodType<T>): Promise<T | null> {
  const { openVault } = await import("@/lib/vault");
  return (await openVault()).readJson(key, schema);
}

/** The person's own Claude has written to their vault: an evidence entry or a Decision Log entry it filed. */
async function claudeHasWritten(ws: Workspace): Promise<boolean> {
  if (ws.decisions.entries.some((d) => d.via === "claude")) return true;
  const { thesesFileSchema } = await import("@/lib/theses");
  const theses = await vaultFile("theses", thesesFileSchema);
  if (!theses) return false;
  const all = [...Object.values(theses.bySymbol), ...theses.markets];
  return all.some((t) => (t.evidence ?? []).some((e) => e.via === "claude"));
}

async function liveKeys(ws: Workspace): Promise<{ scopes: readonly string[] }[] | null> {
  const keys = await import("@/lib/agent-keys-run");
  if (!keys.agentKeysAvailable()) return null;
  return (await keys.listAgentKeys(ws.operator.email)).filter((k) => !k.revokedAt);
}

export const DONE_BY: Record<string, DoneTest> = {
  // Counted when the connector's consent is given (beta_events); the operator
  // and the allowlist are not counted, so for them, and when the registry
  // cannot be read, anything their Claude wrote to the vault stands in.
  async connector(ws) {
    const added = await (await import("@/lib/beta-run")).connectorAdded(ws.operator.email);
    return added ?? (await claudeHasWritten(ws));
  },
  async phone_widgets(ws) {
    const live = await liveKeys(ws);
    return live === null ? true : live.some((k) => isWidgetKey(k.scopes));
  },
  // Any device turned on counts, not only this one: the server cannot tell which device is asking.
  async push() {
    const { pushProblem } = await import("@/lib/push-send");
    if (pushProblem()) return true;
    const { pushFileSchema } = await import("@/lib/push");
    return ((await vaultFile("push", pushFileSchema))?.devices.length ?? 0) > 0;
  },
  async newsletters() {
    const { inboxConfig } = await import("@/lib/inbox-mail");
    if (!inboxConfig()) return true;
    const { newslettersFileSchema } = await import("@/lib/newsletters");
    const { forwardingFileSchema } = await import("@/lib/inbox");
    const [news, forwarding] = await Promise.all([vaultFile("newsletters", newslettersFileSchema), vaultFile("forwarding", forwardingFileSchema)]);
    return (news?.digests.length ?? 0) > 0 || (forwarding?.confirmations.length ?? 0) > 0;
  },
  // The stealth cookie is set the first time the eye is pressed, on or off.
  // Whether the search was used is this device's own note, read in the
  // browser (`deviceDone`), so the tip is dropped there when both are done.
  async search_stealth() {
    return false;
  },
  async agent_key(ws) {
    const live = await liveKeys(ws);
    return live === null ? true : live.some((k) => !isWidgetKey(k.scopes));
  },
  async thesis_pdf() {
    const { thesisResearchFileSchema } = await import("@/lib/thesis-research");
    const file = await vaultFile("thesis_research", thesisResearchFileSchema);
    return Object.values(file?.byKey ?? {}).some((docs) => docs.length > 0);
  },
  async practices(ws) {
    return ws.preferences.practices.length > 0;
  },
  async community(ws) {
    const reg = await import("@/lib/registry");
    if (!reg.registryAvailable()) return true;
    return (await reg.myProfile(ws.operator.email)) !== null;
  },
};

/**
 * The "Did you know?" tip to offer on the Dashboard, or null (lib/tips.ts):
 * the first due tip the person has not already done. A test that throws
 * skips its tip for today rather than show something they may have done.
 * The search tip comes with whether the eye was pressed, so the browser can
 * drop it when the search was used too.
 */
export async function tipFor(ws: Workspace, today: string): Promise<(Tip & { stealthUsed?: boolean }) | null> {
  if (ws.mode !== "drive" || ws.error || !ws.setup) return null;
  for (const tip of tipsDue(today, ws.preferences)) {
    const test = DONE_BY[tip.id];
    let done: boolean;
    try {
      done = test ? await test(ws) : false;
    } catch {
      continue;
    }
    if (done) continue;
    if (tip.id === "search_stealth") return { ...tip, stealthUsed: (await cookies()).has(STEALTH_COOKIE) };
    return tip;
  }
  return null;
}
