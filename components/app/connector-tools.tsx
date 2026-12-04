import { connectorGroups } from "@/lib/connector-tools";

/**
 * Every tool a person's own Claude or ChatGPT can call through the connector,
 * in two lists: what it reads, and what it writes to their own vault for them
 * to review. Drawn in the tours and on Setup's card.
 */
export function ConnectorTools({ compact = false }: { compact?: boolean }) {
  const { reads, writes } = connectorGroups();
  const list = (title: string, tools: typeof reads) => (
    <div>
      <p className="text-caption font-semibold text-text-tertiary">{title}</p>
      <ul className="mt-1 space-y-1">
        {tools.map((t) => (
          <li key={t.name} className={compact ? "text-caption" : "text-footnote"}>
            <span className="data text-text">{t.name}</span> <span className="text-text-secondary">{t.what}</span>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div className="space-y-3">
      {list(`What it reads (${reads.length})`, reads)}
      {list(`What it writes, each for you to review (${writes.length})`, writes)}
    </div>
  );
}
