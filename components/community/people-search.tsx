"use client";

import { Building2, CornerDownLeft, Search } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";

import { Avatar } from "@/components/community/feed";
import { SEARCH_MAX, suggestionsFor, type SearchEntry, type Suggestion } from "@/lib/community";
import { cn } from "@/lib/utils";

const optionId = (i: number) => `community-suggestion-${i}`;

/**
 * The Community search as a typeahead (Hamza, 4 Dec 2026): as each letter is
 * typed the closest people and tickers are listed under the box, best first,
 * from the handles, names and tickers already on the page (lib/community.ts,
 * `suggestionsFor`), matched in the browser and sent nowhere. Up and down
 * move, Enter opens the one marked, Escape closes; Enter with none marked
 * searches the feed for the words as typed.
 */
export function PeopleSearch({ entries, q, tab }: { entries: SearchEntry[]; q: string; tab: "everyone" | "following" }) {
  const router = useRouter();
  const [text, setText] = React.useState(q);
  const [open, setOpen] = React.useState(false);
  const [at, setAt] = React.useState(-1);
  const box = React.useRef<HTMLDivElement>(null);
  const results = React.useMemo(() => suggestionsFor(entries, text), [entries, text]);
  const shown = open && text.trim().length > 0;

  React.useEffect(() => {
    if (!shown) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [shown]);

  const searchHref = (words: string) => {
    const params = new URLSearchParams({ ...(tab === "following" ? { tab } : {}), ...(words.trim() ? { q: words.trim() } : {}) }).toString();
    return (params ? `/community?${params}` : "/community") as Route;
  };
  const hrefOf = (s: Suggestion) => (s.kind === "person" ? (`/community/${encodeURIComponent(s.handle)}` as Route) : searchHref(s.symbol));
  const go = (s: Suggestion) => {
    setOpen(false);
    if (s.kind === "ticker") setText(s.symbol);
    router.push(hrefOf(s));
  };

  return (
    <div ref={box} className="relative min-w-0 flex-[1_1_100%] sm:flex-[1_1_0%]">
      <form
        action="/community"
        method="get"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (shown && at >= 0 && results[at]) return go(results[at]);
          setOpen(false);
          router.push(searchHref(text));
        }}
      >
        {tab === "following" ? <input type="hidden" name="tab" value="following" /> : null}
        <label className="sr-only" htmlFor="community-q">
          Search people or a ticker
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-text-tertiary" aria-hidden />
          <input
            id="community-q"
            name="q"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setAt(-1);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setOpen(false);
                setAt(-1);
              } else if (e.key === "ArrowDown" && results.length) {
                e.preventDefault();
                setOpen(true);
                setAt((i) => (i + 1) % results.length);
              } else if (e.key === "ArrowUp" && results.length) {
                e.preventDefault();
                setAt((i) => (i <= 0 ? results.length - 1 : i - 1));
              }
            }}
            maxLength={SEARCH_MAX}
            placeholder="Search people or a ticker"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={shown}
            aria-controls="community-suggestions"
            aria-activedescendant={shown && at >= 0 ? optionId(at) : undefined}
            autoComplete="off"
            spellCheck={false}
            className="block w-full rounded-full border border-hairline-strong bg-surface-2 py-2 pr-4 pl-10 text-body text-text"
          />
        </div>
      </form>
      {shown ? (
        <ul id="community-suggestions" role="listbox" aria-label="Closest matches" className="absolute inset-x-0 top-full mt-2 max-h-[min(60vh,26rem)] overflow-y-auto palette-panel border border-hairline-strong p-1.5">
          {results.length ? (
            results.map((s, i) => (
              <li
                key={s.key}
                id={optionId(i)}
                role="option"
                aria-selected={i === at}
                onMouseMove={() => setAt(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(s)}
                className={cn("flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2", i === at ? "bg-accent-subtle text-text" : "text-text-secondary")}
              >
                {s.kind === "person" ? (
                  <>
                    <Avatar name={s.name} handle={s.handle} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-subhead font-medium text-text">{s.name}</span>
                      <span className="data block truncate text-caption text-text-tertiary">
                        @{s.handle}
                        {s.symbols.length ? ` · ${s.symbols.join(" ")}` : ""}
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-2" aria-hidden>
                      <Building2 className="size-4 text-text-tertiary" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="data block truncate text-subhead font-semibold text-text">{s.symbol}</span>
                      <span className="block truncate text-caption text-text-tertiary">
                        Held or written about by {s.people} {s.people === 1 ? "person" : "people"}
                      </span>
                    </span>
                  </>
                )}
                {i === at ? <CornerDownLeft className="size-3.5 shrink-0 text-text-tertiary" aria-hidden /> : null}
              </li>
            ))
          ) : (
            <li className="px-3 py-3 text-subhead text-text-tertiary">{entries.length ? "Nobody close to that yet. Press Enter to search the feed." : "Nobody shares on this deployment yet, so there is no one to find."}</li>
          )}
        </ul>
      ) : null}
    </div>
  );
}
