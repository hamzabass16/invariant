import { SEARCHED_NOTE } from "@/lib/tips";

/**
 * Notes on this device alone that the search was opened, so its "Did you
 * know?" tip is not offered to someone who already uses it (lib/tips.ts).
 * Kept in localStorage and never sent.
 */
export function noteSearched(): void {
  try {
    window.localStorage.setItem(SEARCHED_NOTE, "1");
  } catch {
    // Storage refused: the tip may be offered once, nothing worse.
  }
}
