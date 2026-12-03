/**
 * How a rule's section is cited (Hamza, 4 Nov 2026): "§3.1" for a numbered
 * section (3.1, A.2, D.1(c), 0), and the methodology's own words as they are
 * for a section it names ("Section 2 summary", "Appendix"), never a § set
 * before a word. Pure.
 */
export function sectionMark(section: string): string {
  const s = section.trim();
  return /^[A-Za-z]{3,}/.test(s) ? s : `§${s}`;
}

/**
 * Claude's own citation markup, `<cite index="26-1">…</cite>`, which a model
 * reading the web sometimes writes into its answer (Hamza, 3 Dec 2026: an
 * event's notification and email showed it). The words inside are kept, the
 * tags dropped, and a tag cut off at the end of a clipped line goes too.
 */
const CITE_TAG = /<\/?cite\b[^>]*>|<\/?cite\b[^>]*$/gi;

export function withoutCiteTags(s: string): string {
  return s.includes("<") ? s.replace(CITE_TAG, "") : s;
}

/** The same through every string of an answer or a kept file; what holds no tag comes back as it was. */
export function withoutCiteTagsDeep<T>(v: T): T {
  if (typeof v === "string") return withoutCiteTags(v) as T;
  if (Array.isArray(v)) {
    const out = v.map(withoutCiteTagsDeep);
    return (out.some((x, i) => x !== v[i]) ? out : v) as T;
  }
  if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      out[k] = withoutCiteTagsDeep(x);
      if (out[k] !== x) changed = true;
    }
    return (changed ? out : v) as T;
  }
  return v;
}
