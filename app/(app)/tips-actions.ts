"use server";

import { TIP_IDS, withTipSeen } from "@/lib/tips";
import { SyncError } from "@/lib/sync-error";
import { localDay } from "@/lib/time";
import { getWorkspace, savePreferences } from "@/lib/workspace";

/** Whether the workspace's preferences are the person's own and may be written: never the defaults a vault that could not be read carries. */
async function ownPreferences() {
  const ws = await getWorkspace();
  return ws.mode === "drive" && !ws.error && ws.setup ? ws : null;
}

/**
 * Keeps the day the person first opened the app (lib/tips.ts `firstUsedOf`),
 * once, so a "Did you know?" tip comes some days after. A person who
 * finished Welcome before this was kept is dated by that instead, so they are
 * not made to wait again.
 */
export async function noteFirstUseAction(): Promise<{ error: string | null }> {
  const ws = await ownPreferences();
  if (!ws || ws.preferences.firstUsed) return { error: null };
  try {
    const firstUsed = ws.preferences.welcomed?.slice(0, 10) ?? localDay();
    await savePreferences({ ...ws.preferences, firstUsed });
    return { error: null };
  } catch (e) {
    if (e instanceof SyncError) return { error: e.message };
    throw e;
  }
}

/**
 * Notes a tip answered, Show me how or Not now, so it does not come back, and
 * the day, so the next waits (TIP_GAP_DAYS). One this device shows was done
 * already (`shown` false) is noted without the day. The demo keeps nothing.
 */
export async function answerTipAction(id: string, shown = true): Promise<{ error: string | null }> {
  if (!TIP_IDS.includes(id)) return { error: "Not a tip." };
  const ws = await ownPreferences();
  if (!ws || ws.preferences.tipsSeen.includes(id)) return { error: null };
  try {
    // No revalidation: the pop-up has already gone, and the next load reads the vault.
    await savePreferences({ ...ws.preferences, tipsSeen: withTipSeen(ws.preferences.tipsSeen, id), tipAnsweredOn: shown ? localDay() : ws.preferences.tipAnsweredOn });
    return { error: null };
  } catch (e) {
    if (e instanceof SyncError) return { error: e.message };
    throw e;
  }
}
