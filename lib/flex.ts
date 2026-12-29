/**
 * The IBKR Flex Web Service statement, parsed. Pure: the sync and the checks
 * share it. Flex XML is flat: one element per row, every value an attribute.
 *
 * Only reads. A Flex token can return reports and nothing else; there is no
 * order, alert or account change anywhere in the Flex Web Service.
 */

type Attrs = Record<string, string>;

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|apos);/g, (m) => ENTITIES[m]);

/** Every element of the given name with its attributes, in document order. */
export function elements(xml: string, name: string): Attrs[] {
  const out: Attrs[] = [];
  const re = new RegExp(`<${name}\\b([^>]*?)/?>`, "g");
  for (const m of xml.matchAll(re)) {
    const attrs: Attrs = {};
    for (const a of m[1].matchAll(/([\w:.-]+)="([^"]*)"/g)) attrs[a[1]] = decode(a[2]);
    out.push(attrs);
  }
  return out;
}

function text(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  return m ? decode(m[1]).trim() : null;
}

/** The SendRequest reply, or a GetStatement reply that is not a statement yet. */
export type FlexResponse =
  | { status: "success"; referenceCode: string }
  | { status: "warn" | "fail"; code: string; message: string };

export function parseFlexResponse(xml: string): FlexResponse | null {
  if (!/<FlexStatementResponse\b/.test(xml)) return null;
  const status = (text(xml, "Status") ?? "").toLowerCase();
  if (status === "success") {
    const referenceCode = text(xml, "ReferenceCode") ?? "";
    if (!/^\d+$/.test(referenceCode)) return { status: "fail", code: "0", message: "The reply had no reference code." };
    return { status: "success", referenceCode };
  }
  return {
    status: status === "warn" ? "warn" : "fail",
    code: text(xml, "ErrorCode") ?? "0",
    message: text(xml, "ErrorMessage") ?? "IBKR gave no reason.",
  };
}

/**
 * IBKR's Flex Web Service error codes, as IBKR lists them
 * (IBKR's Flex Web Service error code list, web API docs):
 *
 *   wait     the statement is not ready or the server is busy: ask again
 *            shortly, in the same run (1001, 1004 to 1009, 1019, 1021).
 *   busy     too many requests from this token, at most one a second and ten
 *            a minute (1018): wait, then ask again once.
 *   refused  only a new token or a change on IBKR's side mends it: the token
 *            expired (1012) or is invalid (1015), the address is refused
 *            (1013), the query (1014) or account (1016) is invalid, the
 *            service account is inactive (1011), or too many failed attempts
 *            (1025). Asking again with the same token only fails again, and
 *            IBKR counts the failures (Hamza, 29 Dec 2026: an expired token
 *            read as "mistyped or revoked" for nine days).
 */
export const FLEX_WAIT_CODES: readonly string[] = ["1001", "1004", "1005", "1006", "1007", "1008", "1009", "1019", "1021"];
export const FLEX_BUSY_CODE = "1018";
export const FLEX_REFUSED_CODES: readonly string[] = ["1011", "1012", "1013", "1014", "1015", "1016", "1025"];
export const flexRefused = (code: string | null | undefined): boolean => !!code && FLEX_REFUSED_CODES.includes(code);

/** IBKR's error codes, in sentences the person can act on, each naming IBKR's own code. */
export function describeFlexError(code: string, message: string): string {
  const said = `(IBKR error ${code})`;
  switch (code) {
    case "1003":
      return `IBKR says the Flex statement is not available ${said}. The next sync will try again.`;
    case "1011":
      return `IBKR says the Flex Web Service account is inactive ${said}. Tick Flex Web Service Status under Flex Web Service Configuration, save, then generate a token and keep it again on Setup.`;
    case "1012":
      return `The Flex token has expired ${said}. Generate a new one under Flex Web Service Configuration, choosing the longest expiry (one year), and keep it again on Setup.`;
    case "1013":
      return `IBKR refused this server's address for the Flex token ${said}. Leave the IP address box empty under Flex Web Service Configuration, generate the token again and keep it on Setup.`;
    case "1014":
      return `IBKR says the Flex query is invalid ${said}. Check that the query still exists on the Flex Queries list and that its id matches the one kept on Setup.`;
    case "1015":
      return `IBKR refused the Flex token as invalid ${said}. It may have been mistyped, or replaced by a newer one: generate a new one under Flex Web Service Configuration and keep it again on Setup.`;
    case "1016":
      return `IBKR says the account on the Flex query is invalid ${said}. Check the account chosen on the query in IBKR.`;
    case "1018":
      return `IBKR is rate-limiting Flex requests ${said}. The next sync will try again.`;
    case "1020":
      return `IBKR could not validate the request ${said}. Check the query id against the number beside the query on the Flex Queries list; the next sync will try again.`;
    case "1025":
      return `IBKR stopped answering this token after too many failed attempts ${said}. Generate a new token under Flex Web Service Configuration and keep it again on Setup.`;
    default:
      if (FLEX_WAIT_CODES.includes(code)) return `IBKR is still making the statement or is busy ${said}. The next sync will try again.`;
      return `IBKR returned an error (${code}: ${message}). The next sync will try again.`;
  }
}

/** Flex dates are yyyyMMdd or yyyy-MM-dd; the time part, when present, is after a semicolon or a comma. */
export function flexDate(v: string | undefined): string {
  const m = (v ?? "").match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}

/** "20261010;183001" or "2026-10-10;18:30:01" → an ISO timestamp (IBKR's clock, US Eastern, kept as given). */
export function flexWhen(v: string): string {
  const m = v.match(/^(\d{4})-?(\d{2})-?(\d{2})[;, T]?(\d{2}):?(\d{2}):?(\d{2})?/);
  if (!m) return flexDate(v) || new Date().toISOString();
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? "00"}`;
}
