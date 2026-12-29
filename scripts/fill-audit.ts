/**
 * Finds the empty sides of a page at laptop width (Hamza, 3 Dec 2026: "there
 * should never be black space like this ... one text is on one side and it's
 * black on the other side"). The page's main column is cut into twelve
 * columns and bands of 24px; a stretch of at least five empty columns beside
 * content, running at least MIN_RUN_PX down the page, is reported.
 *
 * `emptySides` is evaluated in the page; `scripts/smoke.ts` runs it on every
 * page at 1024px and wider.
 */
import type { Page } from "playwright";

export const MIN_RUN_PX = 320;
export const MIN_EMPTY_COLUMNS = 5;

export type EmptySide = { top: number; height: number; from: number; to: number; side: "left" | "right" };

/** Every stretch of the page's main column left empty beside content, in page pixels. */
export async function emptySides(page: Page): Promise<EmptySide[]> {
  // tsx names the inner functions with a helper the page does not have.
  await page.evaluate("window.__name = window.__name || ((f) => f)");
  return page.evaluate(
    ({ minRun, minCols }) => {
      // A page with no main column (Next's own not-found page) has no sides to fill.
      const main = document.querySelector("main");
      if (!main) return [];
      const box = main.getBoundingClientRect();
      const css = getComputedStyle(main);
      const left = box.left + parseFloat(css.paddingLeft);
      const right = box.right - parseFloat(css.paddingRight);
      const width = right - left;
      if (width < 600) return [];
      const COLS = 12;
      const BAND = 24;
      const top0 = box.top + window.scrollY;
      const bands = Math.ceil(box.height / BAND);
      const filled: boolean[][] = Array.from({ length: bands }, () => Array(COLS).fill(false));
      const visible = (el: Element) => {
        const s = getComputedStyle(el);
        return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
      };
      const mark = (r: DOMRect) => {
        if (r.width < 1 || r.height < 1) return;
        const y0 = r.top + window.scrollY - top0;
        const y1 = y0 + r.height;
        const b0 = Math.max(0, Math.floor(y0 / BAND));
        const b1 = Math.min(bands - 1, Math.floor((y1 - 1) / BAND));
        const c0 = Math.max(0, Math.floor(((r.left - left) / width) * COLS));
        const c1 = Math.min(COLS - 1, Math.floor(((r.right - left - 1) / width) * COLS));
        for (let b = b0; b <= b1; b++) for (let c = c0; c <= c1; c++) filled[b][c] = true;
      };
      // Text, pictures, charts, embeds and controls are content; a hairline or a background alone is not.
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent?.trim() || !n.parentElement || !visible(n.parentElement)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of Array.from(range.getClientRects())) mark(r);
      }
      for (const el of Array.from(main.querySelectorAll("img, svg, canvas, iframe, video, input, select, textarea, button, [role=img], table"))) {
        if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") continue;
        if (visible(el)) mark(el.getBoundingClientRect());
      }
      // A coloured tile (a heat map, a bar) is content too.
      for (const el of Array.from(main.querySelectorAll("[style*=background]"))) if (visible(el)) mark(el.getBoundingClientRect());
      // So is a ruled row of a table or a list: its hairline runs across the page, so the row reads as filled.
      for (const el of Array.from(main.querySelectorAll("tr, li, dl > div, [class*=border-b], [class*=border-t]"))) {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        const ruled = parseFloat(s.borderBottomWidth) > 0 || parseFloat(s.borderTopWidth) > 0;
        if (ruled && r.height <= 120 && r.width >= width * 0.5 && visible(el)) mark(r);
      }

      const out: { top: number; height: number; from: number; to: number; side: "left" | "right" }[] = [];
      const inked = filled.map((row) => row.some(Boolean));
      // Only the stretch between the first and last content counts; the foot of a short page is not a side.
      const first = inked.indexOf(true);
      const last = inked.lastIndexOf(true);
      if (first < 0) return out;
      const seen = new Set<string>();
      for (let w = COLS - 1; w >= minCols; w--) {
        for (let s = 0; s + w <= COLS; s++) {
          let start = -1;
          let inkInRun = false;
          for (let b = first; b <= last + 1; b++) {
            const clear = b <= last && filled[b].slice(s, s + w).every((x) => !x);
            if (clear) {
              if (start < 0) start = b;
              if (inked[b]) inkInRun = true;
            }
            if (!clear || b === last + 1) {
              if (start >= 0) {
                const height = (b - start) * BAND;
                const key = `${start}:${b}`;
                // Only an empty side counts: a gap between a label and its value in the middle of a row is how a row reads.
                const sideways = s === 0 || s + w === COLS;
                if (sideways && inkInRun && height >= minRun && ![...seen].some((k) => { const [a, z] = k.split(":").map(Number); return a <= start && z >= b; })) {
                  seen.add(key);
                  const side = s === 0 ? "left" : "right";
                  out.push({ top: Math.round(top0 + start * BAND), height, from: Math.round((s / COLS) * 100), to: Math.round(((s + w) / COLS) * 100), side });
                }
              }
              start = -1;
              inkInRun = false;
            }
          }
        }
      }
      return out;
    },
    { minRun: MIN_RUN_PX, minCols: MIN_EMPTY_COLUMNS },
  );
}

/** A box on the page a phone has to swipe sideways to read: what it is, where it sits and by how much it is wider than the screen gives it. */
export type SidewaysBox = { what: string; where: string; by: number };

/**
 * Every box that scrolls sideways inside the page at phone width (Hamza,
 * 28 Dec 2026: "minimise horizontal swiping across the whole app"). A table
 * in an `overflow-x: auto` box wider than its card is one; so is a strip of
 * pills. A box marked `data-swipe` is one the reader is meant to swipe
 * (a month's calendar, a chart drawn wider than a phone) and is left out.
 */
export async function sidewaysBoxes(page: Page): Promise<SidewaysBox[]> {
  await page.evaluate("window.__name = window.__name || ((f) => f)");
  return page.evaluate(() => {
    const out: { what: string; where: string; by: number }[] = [];
    for (const el of Array.from(document.querySelectorAll("main *"))) {
      const s = getComputedStyle(el);
      if (s.overflowX !== "auto" && s.overflowX !== "scroll") continue;
      if (el.closest("[data-swipe]") || s.display === "none" || el.clientWidth === 0) continue;
      const by = el.scrollWidth - el.clientWidth;
      if (by <= 2) continue;
      const inner = el.querySelector("table, svg, [role=tablist]");
      const what = inner ? inner.tagName.toLowerCase() + (inner.getAttribute("role") ? `[role=${inner.getAttribute("role")}]` : "") : el.tagName.toLowerCase();
      const caption = el.querySelector("caption")?.textContent?.trim();
      const section = el.closest("section, [aria-label]");
      const heading = section?.querySelector("h1, h2, h3")?.textContent?.trim();
      const where = (caption || section?.getAttribute("aria-label") || heading || "").slice(0, 70);
      out.push({ what, where, by });
    }
    return out;
  });
}
