import { Bot, Gift, KeyRound, LogOut, Mail, Smartphone, UserRound } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

import { AgentKeyMaker } from "@/components/account/agent-key-maker";
import { KeyScopes } from "@/components/account/key-scopes";
import { NotifyForm } from "@/components/account/notify-form";
import { WidgetKeyMaker } from "@/components/account/widget-key-maker";
import { ActionForm } from "@/components/app/action-form";
import { CopyButton } from "@/components/app/copy-button";
import { ThemeChoice } from "@/components/customise/controls";
import { ListLinkRow, ListRow, ListSection } from "@/components/ui/list";
import { PageBody } from "@/components/ui/page-body";
import { PageHeader } from "@/components/ui/page-header";
import { AGENT_SCOPES, agentFormScopes, agentSetupMessage, DEFAULT_SCOPES, isWidgetKey, keyStateWords, MAX_KEYS, OUTCOME_WORDS, sameNameKey } from "@/lib/agent-keys";
import { WIDGET_VIEWS, widgetScript } from "@/lib/widget-script";
import { AGENT_STALE_HOURS, notifyWords } from "@/lib/agent-notify";
import { confirmedNow } from "@/lib/notify-setting";
import { PLAN_WORDS } from "@/lib/plans";
import { localDay, localMoment } from "@/lib/time";
import { AgentGuides } from "@/components/account/agent-guides";
import { getWorkspace } from "@/lib/workspace";

import { changePasswordAction, deleteAccountAction, makeAgentKeyAction, makeWidgetKeyAction, revokeAgentKeyAction, updateAgentKeyScopesAction, setDonateAction, setImproveAction, setNotifyAction, signOutAction } from "./actions";

export const metadata = { title: "Account settings · Invariant" };

const field = "block w-full rounded-[10px] border border-hairline bg-bg px-3 py-2 text-body";

/**
 * Account settings (Hamza, 19 Oct 2026: the menu under the person's initials):
 * the address they sign in with and how, the password for an account made
 * with one, the theme, whether what they raise helps improve the app
 * (`improve`, 4 Nov 2026), and signing out. For an account made here (Hamza,
 * 9 Nov 2026, the beta): its AI allowance and Delete my account. Their own
 * agents' keys, with what each did, and how alerts reach them (Hamza,
 * 23 Dec 2026: email by default, an agent such as a WhatsApp one instead or
 * beside it). What the app was built from (their
 * name, who it is for, where the money is) is on Setup, Your account.
 */
export default async function AccountPage() {
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const { hasPassword, MIN_PASSWORD } = await import("@/lib/users");
  const withPassword = !demo && (await hasPassword(ws.operator.email));
  const { planOf } = await import("@/lib/users");
  const { runsDeployment } = await import("@/lib/beta-run");
  const own = !demo && !runsDeployment(ws.operator.email);
  const plan = own ? await planOf(ws.operator.email) : null;
  const recapOn = ws.screens.includes("wrapped");
  const recaps = recapOn ? await import("@/lib/wrapped-run").then((m) => m.keptRecapYears(ws, localDay())) : null;
  const keysRun = demo ? null : await import("@/lib/agent-keys-run");
  const keysOn = !!keysRun?.agentKeysAvailable();
  const keys = keysOn ? await keysRun!.listAgentKeys(ws.operator.email).catch(() => null) : null;
  const allLive = (keys ?? []).filter((k) => !k.revokedAt);
  // The phone widgets' key has its own card: the agents' list holds the agents alone.
  const live = allLive.filter((k) => !isWidgetKey(k.scopes));
  const widgetKeys = allLive.filter((k) => isWidgetKey(k.scopes));
  const origin = keysOn ? (await import("@/lib/mcp-run")).originOf(await (await import("next/headers")).headers()) : null;
  const endpoint = origin ? `${origin}/api/mcp` : null;
  const widgetCalls = keysOn ? await Promise.all(widgetKeys.map((k) => keysRun!.agentCalls(ws.operator.email, k.id).catch(() => []))) : [];
  const calls = keysOn ? await Promise.all(live.map((k) => keysRun!.agentCalls(ws.operator.email, k.id).catch(() => []))) : [];
  const deliverers = live.filter((k) => k.scopes.includes("alerts:read") && k.scopes.includes("notifications:deliver"));
  const notify = ws.preferences.notify;
  const now = new Date();
  const scopeTitle = (id: string) => AGENT_SCOPES.find((s) => s.id === id)?.title ?? id;
  const scopeChoices = agentFormScopes().map((x) => ({ id: x.id, title: x.title, words: x.words, writes: x.writes }));
  // Two live keys of one name: the older is marked, to be revoked once the agent says the newer works.
  const newerTwin = (k: (typeof live)[number]): string | null => {
    const newest = sameNameKey(live, k.name);
    return newest && newest.id !== k.id ? newest.id : null;
  };
  return (
    <>
      <PageHeader title="Account settings" subtitle={demo ? "The demo has no account; the theme is kept in this browser." : ws.operator.email} />
      <PageBody>
        <div className="flow-cols">
          <div className="flow-col">
            <ListSection header="Sign-in" className="mb-8">
              <ListRow wrap label="Address" leading={<Mail className="size-5 shrink-0 text-text-secondary" aria-hidden />} detail={demo ? "No sign-in needed for the demo." : `${ws.operator.email}. Reports, alerts and codes go here and nowhere else.`} />
              <ListRow wrap label="How you sign in" leading={<KeyRound className="size-5 shrink-0 text-text-secondary" aria-hidden />} detail={demo ? "Nobody signs in to the demo." : withPassword ? "Email and a password kept here as a hash." : "Google or Microsoft, which keep your password; change it there."} />
              {plan ? <ListRow wrap label="Plan" detail={`${PLAN_WORDS[plan]}. Its monthly AI allowance is on Setup.`} /> : null}
              <ListLinkRow href={"/setup#group-5" as Route} label="Profile" detail="Your name, who the app is for and where your files are kept, on Setup." leading={<UserRound className="size-5 shrink-0 text-text-secondary" aria-hidden />} />
            </ListSection>

            {recaps ? (
              <ListSection header="Your recaps" className="mb-8" footer={recaps.error ?? (demo ? "The demo makes its year from the sample each time and keeps none." : "Each year is kept in your Drive once it is made, with what you chose to share. A year is made again once its last close is in.")}>
                {recaps.years.length ? (
                  recaps.years.map((year) => (
                    <ListLinkRow key={year} href={`/recap?year=${year}` as Route} label={`${year} Recap`} detail={ws.preferences.recapsOpened.includes(year) ? "The cards, the story and what you share." : "Not opened yet. The cards, the story and what you share."} leading={<Gift className="size-5 shrink-0 text-text-secondary" aria-hidden />} />
                  ))
                ) : (
                  <ListLinkRow href={"/recap" as Route} label="No recap kept yet" detail="Your year is made the first time you open Recap." leading={<Gift className="size-5 shrink-0 text-text-secondary" aria-hidden />} />
                )}
              </ListSection>
            ) : null}

            {withPassword ? (
              <section className="mb-8">
                <h2 className="section-header mb-2 px-1">Change your password</h2>
                <ActionForm action={changePasswordAction} label="Change the password" doneLabel="Password changed" className="card space-y-3 px-4 py-4">
                  <label className="block">
                    <span className="mb-1 block text-subhead">Current password</span>
                    <input name="current" type="password" autoComplete="current-password" required className={field} />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-subhead">New password</span>
                    <input name="next" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD} className={field} />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-subhead">New password again</span>
                    <input name="again" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD} className={field} />
                  </label>
                  <p className="text-footnote text-text-secondary">At least {MIN_PASSWORD} characters. Only its hash is kept.</p>
                </ActionForm>
              </section>
            ) : null}
          </div>

          <div className="flow-col">
            <section className="mb-8">
              <h2 className="section-header mb-2 px-1">Theme</h2>
              <ThemeChoice current={ws.preferences.theme} />
            </section>

            <section className="mb-8" id="agents">
              <h2 className="section-header mb-2 px-1">Agents</h2>
              {demo ? (
                <p className="card px-4 py-4 text-subhead text-text-secondary">The demo makes no keys.</p>
              ) : !keysOn ? (
                <p className="card px-4 py-4 text-subhead text-text-secondary">This deployment cannot keep agent keys: it needs its database and AUTH_SECRET.</p>
              ) : (
                <div className="space-y-3">
                  <p className="px-1 text-footnote text-text-secondary">A key lets an agent of yours, such as one on WhatsApp, read Invariant and do only what you tick, through the same server your own Claude uses. Each call it makes is listed here. Revoke a key and it stops at once. A key is shown once, on the device that made it, and never again on any device: make it where you will paste it, on your phone for a phone agent. If you lost it before your agent took it, revoke it and make a new one.</p>
                  {keys === null ? <p className="px-1 text-footnote text-danger">Your keys could not be read just now.</p> : null}
                  {live.map((k, n) => (
                    <div key={k.id} className="card space-y-2 px-4 py-4">
                      <div className="flex items-start gap-3">
                        <Bot className="size-5 shrink-0 text-text-secondary" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="text-subhead">
                            {k.name} <span className="font-mono text-footnote text-text-tertiary">{k.id}</span>
                          </p>
                          <p className="text-footnote text-text-secondary">
                            {keyStateWords(k, now, AGENT_STALE_HOURS)}. Made {k.createdAt.slice(0, 10)}. {k.scopes.map(scopeTitle).join(", ")}.
                          </p>
                          {newerTwin(k) ? (
                            <p className="mt-1 text-footnote text-warn">
                              An older key with the same name as {newerTwin(k)}. Once {k.name} says the newer key works, revoke this one{notify.agent === k.id ? ", after choosing the newer key under How alerts reach you, since alerts go through this one" : ""}.
                            </p>
                          ) : null}
                        </div>
                      </div>
                      {endpoint ? (
                        <details>
                          <summary className="cursor-pointer text-footnote text-accent-text">Its setup message</summary>
                          <div className="mt-2 space-y-2">
                            <p className="text-footnote text-text-secondary">Send this to {k.name}; it sets itself up and asks you for the key through its own secure credentials. The key is not in it.</p>
                            <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-[8px] bg-surface-2 px-3 py-2 font-mono text-footnote">{agentSetupMessage(k.name, endpoint, k.scopes)}</pre>
                            <CopyButton text={agentSetupMessage(k.name, endpoint, k.scopes)} label="Copy the setup message" />
                            <AgentGuides />
                          </div>
                        </details>
                      ) : null}
                      {calls[n]?.length ? (
                        <details>
                          <summary className="cursor-pointer text-footnote text-accent-text">Its last {calls[n].length} calls</summary>
                          <ul className="mt-2 space-y-1 font-mono text-footnote text-text-secondary">
                            {calls[n].map((c, i) => (
                              <li key={i}>
                                {c.at.slice(0, 16).replace("T", " ")} UTC · {c.tool} · {OUTCOME_WORDS[c.outcome]}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                      <KeyScopes action={updateAgentKeyScopesAction} id={k.id} name={k.name} current={k.scopes} scopes={scopeChoices} />
                      <ActionForm action={revokeAgentKeyAction} label="Revoke" doneLabel="Revoked" variant="secondary" size="sm">
                        <input type="hidden" name="id" value={k.id} />
                      </ActionForm>
                    </div>
                  ))}
                  <AgentKeyMaker action={makeAgentKeyAction} liveIds={keys === null ? null : live.map((k) => k.id)} live={live.map((k) => ({ id: k.id, name: k.name }))} full={allLive.length >= MAX_KEYS} scopes={agentFormScopes().map((x) => ({ id: x.id, title: x.title, words: x.words, writes: x.writes, ticked: (DEFAULT_SCOPES as readonly string[]).includes(x.id) }))} />
                </div>
              )}
            </section>

            <section className="mb-8" id="widgets">
              <h2 className="section-header mb-2 px-1">Phone widgets</h2>
              {demo ? (
                <p className="card px-4 py-4 text-subhead text-text-secondary">The demo makes no keys.</p>
              ) : !keysOn || !origin ? (
                <p className="card px-4 py-4 text-subhead text-text-secondary">This deployment cannot keep widget keys: it needs its database and AUTH_SECRET.</p>
              ) : (
                <div className="space-y-3">
                  <p className="px-1 text-footnote text-text-secondary">
                    Your day, the S&amp;P 500 against your holdings, your holdings as a table, what each holding and each S&amp;P 500 company added to the day in points, your news and Resonance on the Home Screen and the Lock Screen of an iPhone, through Scriptable, a free app. The widget key reads those and nothing else: no amount unless you turn it on in the script, no account, no order. Revoke it and the widgets stop at once.
                  </p>
                  {widgetKeys.map((k, n) => (
                    <div key={k.id} className="card space-y-2 px-4 py-4">
                      <div className="flex items-start gap-3">
                        <Smartphone className="size-5 shrink-0 text-text-secondary" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="text-subhead">
                            {k.name} <span className="font-mono text-footnote text-text-tertiary">{k.id}</span>
                          </p>
                          <p className="text-footnote text-text-secondary">
                            {keyStateWords(k, now, AGENT_STALE_HOURS)}. Made {k.createdAt.slice(0, 10)}.
                          </p>
                        </div>
                      </div>
                      {widgetCalls[n]?.length ? (
                        <details>
                          <summary className="cursor-pointer text-footnote text-accent-text">Its last {widgetCalls[n].length} reads</summary>
                          <ul className="mt-2 space-y-1 font-mono text-footnote text-text-secondary">
                            {widgetCalls[n].map((c, i) => (
                              <li key={i}>
                                {c.at.slice(0, 16).replace("T", " ")} UTC · {OUTCOME_WORDS[c.outcome]}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                      <ActionForm action={revokeAgentKeyAction} label="Revoke" doneLabel="Revoked" variant="secondary" size="sm">
                        <input type="hidden" name="id" value={k.id} />
                      </ActionForm>
                    </div>
                  ))}
                  <WidgetKeyMaker action={makeWidgetKeyAction} liveIds={keys === null ? null : widgetKeys.map((k) => k.id)} full={allLive.length >= MAX_KEYS} another={widgetKeys.length > 0} />
                  <div className="card space-y-2 px-4 py-4">
                    <p className="text-subhead">The script</p>
                    <p className="text-footnote text-text-secondary">It holds this app&apos;s address and nothing of yours. The key is asked for on its first run and kept in the iPhone&apos;s Keychain.</p>
                    <CopyButton text={widgetScript(origin)} label="Copy the script" />
                  </div>
                  <details className="card px-4 py-4">
                    <summary className="cursor-pointer text-subhead">How to add them</summary>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-footnote text-text-secondary">
                      <li>On the iPhone, install Scriptable from the App Store. It is free.</li>
                      <li>On the iPhone, open this page and press Copy the script.</li>
                      <li>In Scriptable, press + at the top right, paste the script, tap the title at the top to name it Invariant, and press Done.</li>
                      <li>Back on this page, press Make the widget key, then Copy the key.</li>
                      <li>In Scriptable, tap Invariant to run it. Paste the key when it asks and press Save. It then offers a preview of each widget.</li>
                      <li>Home Screen: press and hold an empty spot, press Edit, then Add Widget. Find Scriptable, choose a size and press Add Widget. Press and hold the new widget, press Edit Widget, set Script to Invariant and Parameter to one of {WIDGET_VIEWS.join(", ")}. Empty is today.</li>
                      <li>Lock Screen: press and hold the Lock Screen, press Customize, then Lock Screen. Tap the widget row, add Scriptable, tap it, set Script to Invariant and Parameter to today, moved, sp500 or resonance.</li>
                    </ol>
                    <p className="mt-2 text-footnote text-text-secondary">iOS decides when a widget is drawn again; the script asks for every 15 minutes while the market is open and every hour otherwise. The Lock Screen is seen by anyone who picks up the phone: it shows your day and Resonance in percent, never an amount.</p>
                  </details>
                </div>
              )}
            </section>

            <section className="mb-8" id="alerts">
              <h2 className="section-header mb-2 px-1">How alerts reach you</h2>
              {demo ? (
                <p className="card px-4 py-4 text-subhead text-text-secondary">The demo sends nothing.</p>
              ) : (
                <>
                  <NotifyForm action={setNotifyAction} notify={notify} agents={deliverers.map((k) => ({ id: k.id, name: k.name }))} summary={notifyWords(notify, live.find((k) => k.id === notify.agent)?.name ?? null)} agentName={live.find((k) => k.id === notify.agent)?.name ?? null} confirmedAt={confirmedNow(notify) && notify.confirmed ? localMoment(notify.confirmed.at) : null} />
                </>
              )}
            </section>

            <section className="mb-8">
              <h2 className="section-header mb-2 px-1">Help improve Invariant</h2>
              {demo ? (
                <p className="card px-4 py-4 text-subhead text-text-secondary">The demo counts nothing.</p>
              ) : (
                <ActionForm action={setImproveAction} label="Save" doneLabel="Saved" className="card space-y-3 px-4 py-4">
                  <label className="flex items-start gap-3">
                    <input name="improve" type="checkbox" defaultChecked={ws.preferences.improve} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
                    <span className="text-subhead">Count what the app could not express in my methodology, and the reasons I rate a finding not useful, with everyone else&apos;s.</span>
                  </label>
                  <p className="text-footnote text-text-secondary">Only the words of a gap, any amount masked, and an agent&apos;s name, step and reason are counted, never a figure, a holding, a finding or who raised it. The most common are fixed in the app for everyone. Switching it off deletes what you raised.</p>
                </ActionForm>
              )}
            </section>

            <section className="mb-8">
              <h2 className="section-header mb-2 px-1">Give open data</h2>
              {demo ? (
                <p className="card px-4 py-4 text-subhead text-text-secondary">The demo gives nothing.</p>
              ) : (
                <ActionForm action={setDonateAction} label="Save" doneLabel="Saved" className="card space-y-3 px-4 py-4">
                  <label className="flex items-start gap-3">
                    <input name="donate" type="checkbox" defaultChecked={ws.preferences.donate} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
                    <span className="text-subhead">Once a week, give how I keep my rules to the open data, pooled with everyone else&apos;s.</span>
                  </label>
                  <p className="text-footnote text-text-secondary">
                    Only the methodology&apos;s family, the share of rules kept, the breaches, the share of trades with a reason and how many holdings in a band, under a fingerprint of the sign-in. Never an amount, a holding or who gave it. Published only when five or more give it the same week, on{" "}
                    <a href="/open-data" className="text-accent-text underline-offset-4 hover:underline">
                      open data
                    </a>
                    . Switching it off deletes what you gave.
                  </p>
                </ActionForm>
              )}
            </section>

            <ListSection header="Policies and help" className="mb-8">
              <ListLinkRow href={"/help" as Route} label="Help and support" detail="Guides, the tour, and where to write." />
              <ListLinkRow href={"/privacy" as Route} label="Privacy policy" />
              <ListLinkRow href={"/cookies" as Route} label="Cookies" />
              <ListLinkRow href={"/terms" as Route} label="Terms" />
            </ListSection>

            {own ? (
              <section className="mb-8">
                <h2 className="section-header mb-2 px-1">Delete my account</h2>
                <ActionForm action={deleteAccountAction} label="Delete my account" doneLabel="Deleted" variant="secondary" className="card space-y-3 px-4 py-4">
                  <p className="text-subhead">Deletes your account and everything this deployment keeps about you: your sign-in and plan, your report schedule, your Community card, your clubs&apos; memberships, your agents&apos; keys and their calls, your AI spend and what you raised to improve the app.</p>
                  <p className="text-footnote text-text-secondary">Your files stay in the Portfolio OS folder in your own Drive; delete the folder there to remove them too. A club you own is deleted on Clubs first. This cannot be undone.</p>
                  <label className="block">
                    <span className="mb-1 block text-subhead">Type delete to confirm</span>
                    <input name="confirm" autoComplete="off" required className={field} />
                  </label>
                </ActionForm>
              </section>
            ) : null}

            {!demo ? (
              <form action={signOutAction} className="px-1">
                <button type="submit" className="inline-flex items-center gap-2 rounded-[10px] bg-surface-2 px-4 py-2 text-subhead text-text-secondary transition-colors hover:text-text">
                  <LogOut className="size-4" aria-hidden />
                  Sign out
                </button>
              </form>
            ) : (
              <p className="px-1 text-footnote text-text-secondary">
                <Link href={"/sign-in" as Route} className="text-accent-text">
                  Sign in
                </Link>{" "}
                to use the app with your own money.
              </p>
            )}
          </div>
        </div>
      </PageBody>
    </>
  );
}
