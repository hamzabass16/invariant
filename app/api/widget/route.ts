import { after, NextResponse, type NextRequest } from "next/server";

import { CALLS_PER_DAY, CALLS_PER_MINUTE, keyFromHeaders, WIDGET_SCOPE, type AgentCall } from "@/lib/agent-keys";
import { checkAgentKey, recordAgentCall } from "@/lib/agent-keys-run";
import { mayConnect, mcpProblem, originOf } from "@/lib/mcp-run";
import { allow, limitKey } from "@/lib/rate-limit";
import { demoIsPublic, storageMode } from "@/lib/storage";

/**
 * The phone widgets' one answer (lib/widget.ts; Hamza, 28 Dec 2026): GET,
 * with a key made for the widgets alone on Account settings, sent as
 * `Authorization: Bearer ivk_...` (or `X-API-Key`), never in the address.
 *
 * Least privilege: only a key carrying `widget:read` is answered, and that
 * scope offers no MCP tool, so a widget key read from a lost phone reaches
 * this answer and nothing else. The key opens only the vault of the sign-in
 * that made it, is held to the agents' limits, is logged on Account settings
 * as "widget" (the time and how it ended, never what was answered) and stops
 * at once when revoked. The answer is percentages, tickers, the score and
 * counts, with amounts masked in any words; it is never cached on the way.
 *
 * The public demo answers without a key, from the anonymized showcase.
 */

export const dynamic = "force-dynamic";
// The vault, the prices and the headlines, as a screen reads them.
export const maxDuration = 60;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => NextResponse.json(body, { status, headers: { "cache-control": "private, no-store", ...headers } });

export async function GET(req: NextRequest) {
  const origin = originOf(req.headers);
  const { widgetFor } = await import("@/lib/widget-run");
  if (storageMode() === "demo") {
    if (!demoIsPublic()) return json({ error: "not_found", error_description: "The demo has no widgets here." }, 404);
    const { showcaseWorkspace } = await import("@/lib/workspace");
    return json(await widgetFor(await showcaseWorkspace(), origin));
  }
  const token = keyFromHeaders(req.headers.get("authorization"), req.headers.get("x-api-key"));
  if (!token) return json({ error: "invalid_token", error_description: "Add your widget key: make one on Account settings, under Phone widgets." }, 401, { "www-authenticate": "Bearer" });
  const checked = await checkAgentKey(token);
  if (!checked.ok) return json({ error: "invalid_token", error_description: checked.why }, 401, { "www-authenticate": 'Bearer error="invalid_token"' });
  const { key, grant } = checked;
  const log = (outcome: AgentCall["outcome"]) => after(() => recordAgentCall(key.id, "widget", outcome));
  if (!key.scopes.includes(WIDGET_SCOPE)) {
    log("refused");
    return json({ error: "insufficient_scope", error_description: "This key was not made for the widgets. Make a widget key on Account settings, under Phone widgets." }, 403);
  }
  if (!(await mayConnect(grant.email))) return json({ error: "access_denied", error_description: "The account behind this key may no longer use Invariant." }, 403);
  const ok = (await allow(limitKey("agent-key-minute", key.id), CALLS_PER_MINUTE, 60)) && (await allow(limitKey("agent-key-day", key.id), CALLS_PER_DAY, 86_400));
  if (!ok) {
    log("limited");
    return json({ error: "rate_limited", error_description: `This key asks at most ${CALLS_PER_MINUTE} times a minute and ${CALLS_PER_DAY} a day.` }, 429, { "retry-after": "60" });
  }
  try {
    const [{ vaultForMcp }, { vaultWorkspace }] = await Promise.all([import("@/lib/vault"), import("@/lib/workspace")]);
    const ws = await vaultWorkspace({ name: null, email: grant.email, image: null }, await vaultForMcp(grant));
    const body = await widgetFor(ws, origin);
    log("ok");
    return json(body);
  } catch (e) {
    log("failed");
    return json({ error: "unavailable", error_description: mcpProblem(e).replace(/Reconnect Invariant in Claude \(Customize, Connectors\) to sign in again\./, "Sign in to Invariant again, then make a new widget key.") }, 502);
  }
}
