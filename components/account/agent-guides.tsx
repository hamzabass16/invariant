import Link from "next/link";
import { AGENT_GUIDES, GUIDES_CHECKED } from "@/lib/agent-guides";

/**
 * Folded under the setup message: how to hand it to Muse or Instinct, and
 * why Claude Duet and an OpenAI dot sign in instead of taking the key. Each
 * says what is not confirmed and links where it was read.
 */
export function AgentGuides() {
  return (
    <div className="space-y-1">
      {AGENT_GUIDES.map((g) => (
        <details key={g.id} className="rounded-[8px] border border-hairline px-3 py-2">
          <summary className="cursor-pointer text-footnote text-accent-text">{g.ask}</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-footnote text-text-secondary">
            {g.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {g.route === "sign_in" ? (
            <p className="mt-2 text-footnote">
              <Link href="/setup#claude" className="text-accent-text underline">
                Open Your own Claude on Setup
              </Link>
            </p>
          ) : null}
          {g.unsure ? <p className="mt-2 text-footnote text-text-tertiary">Not confirmed: {g.unsure}</p> : null}
          <p className="mt-2 text-footnote text-text-tertiary">
            Read {GUIDES_CHECKED}:{" "}
            {g.sources.map((s, i) => (
              <span key={s.url}>
                {i > 0 ? ", " : null}
                <a href={s.url} target="_blank" rel="noreferrer noopener" className="underline">
                  {s.title}
                </a>
                {s.maker ? null : " (not the maker's)"}
              </span>
            ))}
          </p>
        </details>
      ))}
    </div>
  );
}
