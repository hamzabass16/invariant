"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";

import { SyncError } from "@/lib/sync-error";
import { getWorkspace, savePreferences } from "@/lib/workspace";
import { CARD_IDS, publicWrapped, withRecapOpened, shareChoiceSchema, withShareChoices, wrappedFileSchema, type ShareChoice, type WrappedYear } from "@/lib/wrapped";

export type WrappedState = { error: string | null };

async function guarded(fn: () => Promise<void>): Promise<WrappedState> {
  try {
    await fn();
    revalidatePath("/recap");
    return { error: null };
  } catch (e) {
    if (e instanceof SyncError) {
      console.error(`[wrapped] ${e.logDetail ?? "failed"}`);
      return { error: e.message };
    }
    throw e;
  }
}

/** Only the cards the year can have, each a share and an amounts switch; anything else in the request is dropped. */
function cleanChoices(raw: unknown): Record<string, ShareChoice> {
  const out: Record<string, ShareChoice> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const id of CARD_IDS) {
    const c = shareChoiceSchema.safeParse((raw as Record<string, unknown>)[id]);
    if (c.success) out[id] = c.data;
  }
  return out;
}

/**
 * Lays the person's share choices on the year kept in their vault and keeps
 * it; a link they already made is brought in step at once, so the public
 * page never shows a card they took out. Returns the year as kept.
 */
async function keepChoices(year: number, choices: unknown, hideTickers: boolean): Promise<{ email: string; y: WrappedYear }> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") throw new SyncError("The demo keeps nothing: the switches change the picture, but nothing is saved or shared.", "wrapped in demo");
  const { openVault } = await import("@/lib/vault");
  const vault = await openVault();
  const file = await vault.readJson("wrapped", wrappedFileSchema);
  const kept = file?.years.find((y) => y.year === year);
  if (!file || !kept) throw new SyncError("That year is not kept yet. Open it on Recap first.", "wrapped year not kept");
  const next = withShareChoices(kept, cleanChoices(choices), hideTickers === true);
  await vault.writeJson("wrapped", { ...file, years: file.years.map((y) => (y.year === year ? next : y)) });
  const { registryAvailable, refreshWrappedLink } = await import("@/lib/registry");
  if (registryAvailable()) await refreshWrappedLink(ws.operator.email, year, publicWrapped(next));
  return { email: ws.operator.email, y: next };
}

/** Keeps the switches as they stand: which cards are shared, which show their amounts, and Hide tickers. */
export async function saveShareChoicesAction(year: number, choices: unknown, hideTickers: boolean): Promise<WrappedState> {
  return guarded(async () => {
    await keepChoices(year, choices, hideTickers);
  });
}

/**
 * Makes the year's public link with the switches as they stand (kept first),
 * or a new one in place of the old, which stops working. The link opens the
 * shared cards in percent and points alone, whatever amounts were turned on
 * for the pictures.
 */
export async function makeWrappedLinkAction(year: number, choices: unknown, hideTickers: boolean): Promise<WrappedState> {
  return guarded(async () => {
    const { registryAvailable, setWrappedLink } = await import("@/lib/registry");
    if (!registryAvailable()) throw new SyncError("The deployment's registry is not set up, so no link can be made. The pictures still work.", "wrapped no registry");
    const { email, y } = await keepChoices(year, choices, hideTickers);
    await setWrappedLink(email, year, randomBytes(18).toString("base64url"), publicWrapped(y));
  });
}

/** Turns the year's link off: the row is deleted and the page stops opening. */
export async function dropWrappedLinkAction(year: number): Promise<WrappedState> {
  return guarded(async () => {
    const ws = await getWorkspace();
    if (ws.mode === "demo") throw new SyncError("The demo keeps nothing.", "wrapped in demo");
    const { registryAvailable, setWrappedLink } = await import("@/lib/registry");
    if (!registryAvailable()) throw new SyncError("The deployment's registry is not set up.", "wrapped no registry");
    await setWrappedLink(ws.operator.email, year, null, null);
  });
}

/**
 * The person opened a year's Recap (Hamza, 19 Dec 2026): the year joins the
 * opened ones in their preferences, so its card on the Dashboard and its
 * notice on Notifications go. The demo keeps the mark in its cookie.
 */
export async function markRecapOpenedAction(year: number): Promise<{ error: string | null }> {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return { error: "Not a year." };
  const ws = await getWorkspace();
  // A vault that could not be read carries the default preferences: never written over the person's own.
  if (ws.mode === "drive" && (ws.error || !ws.setup)) return { error: null };
  if (ws.preferences.recapsOpened.includes(year)) return { error: null };
  try {
    // No revalidation: this page has nothing to change, and the Dashboard and Notifications read the preferences when next opened.
    await savePreferences({ ...ws.preferences, recapsOpened: withRecapOpened(ws.preferences.recapsOpened, year) });
    return { error: null };
  } catch (e) {
    if (e instanceof SyncError) return { error: e.message };
    throw e;
  }
}
