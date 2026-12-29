import { after, NextResponse, type NextRequest } from "next/server";

import { AGENT_INSTRUCTIONS, CALLS_PER_DAY, CALLS_PER_MINUTE, isWidgetKey, keyFromHeaders, type AgentCall } from "@/lib/agent-keys";
import { checkAgentKey, recordAgentCall } from "@/lib/agent-keys-run";
import { handleRpc, PROTOCOL_VERSIONS, type McpKit } from "@/lib/mcp";
import { challenge, resourceOf } from "@/lib/mcp-auth";
import { grantOf, mayConnect, mcpOpen, mcpProblem, mcpSource, originOf } from "@/lib/mcp-run";
import { agentTools, ToolProblem, type McpSource } from "@/lib/mcp-tools";
import { allow, limitKey } from "@/lib/rate-limit";

/**
 * The MCP server a person adds to their own Claude: Streamable HTTP,
 * stateless, read-only (lib/mcp.ts). Every call carries the bearer token
 * from their sign-in, checked here; without one the answer is the 401 that
 * starts sign-in. The public demo answers without sign-in, from the
 * anonymized showcase.
 *
 * An agent the person connected with a key they made (lib/agent-keys.ts;
 * Hamza, 23 Dec 2026) sends it as `Authorization: Bearer ivk_...` or
 * `X-API-Key`: the key is checked, its owner may still connect, it is held
 * to CALLS_PER_MINUTE and CALLS_PER_DAY, it is offered only the tools its
 * scopes name, and each tool call is kept in its audit log (the tool and how
 * it ended, never what was asked or answered).
 */

export const dynamic = "force-dynamic";
// A tool call opens the person's vault and the market feed, as a screen does.
export const maxDuration = 60;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => NextResponse.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

/** The tools/call names a body asks for: what the audit log and the limit count. */
function calledTools(body: unknown): string[] {
  const messages = (Array.isArray(body) ? body : [body]) as { method?: unknown; params?: { name?: unknown } }[];
  return messages.filter((m) => m && typeof m === "object" && m.method === "tools/call").map((m) => (typeof m.params?.name === "string" ? m.params.name.slice(0, 60) : "unknown"));
}

/** One agent's server: the tools its scopes name, each call kept in its audit log once the answer is sent. */
function agentKit(keyId: string, scopes: readonly string[]): McpKit<McpSource> {
  const log = (tool: string, outcome: AgentCall["outcome"]) => after(() => recordAgentCall(keyId, tool, outcome));
  const tools = agentTools(scopes).map((t) => ({
    ...t,
    run: async (src: McpSource, a: never) => {
      try {
        const out = await t.run(src, a);
        log(t.name, "ok");
        return out;
      } catch (e) {
        log(t.name, e instanceof ToolProblem ? "refused" : "failed");
        throw e;
      }
    },
  }));
  return { tools, instructions: AGENT_INSTRUCTIONS };
}

async function agentPost(req: NextRequest, token: string, origin: string) {
  const checked = await checkAgentKey(token);
  if (!checked.ok) return json({ error: "invalid_token", error_description: checked.why }, 401, { "www-authenticate": 'Bearer error="invalid_token"' });
  const { key, grant } = checked;
  // The phone widgets' key reads /api/widget and nothing here.
  if (isWidgetKey(key.scopes)) return json({ error: "insufficient_scope", error_description: "This is a widget key. It reads the phone widgets alone." }, 403);
  if (!(await mayConnect(grant.email))) return json({ error: "access_denied", error_description: "The account behind this key may no longer use Invariant." }, 403);
  const version = req.headers.get("mcp-protocol-version");
  if (version && !(PROTOCOL_VERSIONS as readonly string[]).includes(version)) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: `Protocol version ${version} is not offered.` } }, 400);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "The body is not JSON." } }, 400);
  }
  const kit = agentKit(key.id, key.scopes);
  const called = calledTools(body);
  if (called.length) {
    const ok = (await allow(limitKey("agent-key-minute", key.id), CALLS_PER_MINUTE, 60)) && (await allow(limitKey("agent-key-day", key.id), CALLS_PER_DAY, 86_400));
    if (!ok) {
      for (const t of called) after(() => recordAgentCall(key.id, t, "limited"));
      return json({ error: "rate_limited", error_description: `This key makes at most ${CALLS_PER_MINUTE} calls a minute and ${CALLS_PER_DAY} a day.` }, 429, { "retry-after": "60" });
    }
    for (const t of called) if (!kit.tools.some((x) => x.name === t)) after(() => recordAgentCall(key.id, t, "refused"));
  }
  const out = await handleRpc(body, () => mcpSource(grant, { id: key.id, name: key.name, origin }), mcpProblem, origin, kit);
  if (out.status === 202) return new NextResponse(null, { status: 202 });
  return json(out.body, out.status);
}

export async function POST(req: NextRequest) {
  const origin = originOf(req.headers);
  const agentToken = mcpOpen() ? null : keyFromHeaders(req.headers.get("authorization"), req.headers.get("x-api-key"));
  if (agentToken) return agentPost(req, agentToken, origin);
  let grant = null;
  if (!mcpOpen()) {
    const header = req.headers.get("authorization");
    grant = await grantOf(header, resourceOf(origin));
    if (!grant) return json({ error: "invalid_token", error_description: "Sign in to Invariant from Claude to use this server." }, 401, { "www-authenticate": challenge(origin, header ? "invalid_token" : undefined) });
  }
  const version = req.headers.get("mcp-protocol-version");
  if (version && !(PROTOCOL_VERSIONS as readonly string[]).includes(version)) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: `Protocol version ${version} is not offered.` } }, 400);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "The body is not JSON." } }, 400);
  }
  const out = await handleRpc(body, () => mcpSource(grant), mcpProblem, origin);
  if (out.status === 202) return new NextResponse(null, { status: 202 });
  return json(out.body, out.status);
}

/** No stream is offered: every answer comes back on its POST. */
export function GET() {
  return json({ error: "This server answers POST only." }, 405, { allow: "POST" });
}

export function DELETE() {
  return json({ error: "No session is kept, so there is none to end." }, 405, { allow: "POST" });
}
