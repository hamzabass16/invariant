import { Smartphone, Sparkles } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

import { WidgetKeyMaker } from "@/components/account/widget-key-maker";
import { CopyButton } from "@/components/app/copy-button";
import { PageBody } from "@/components/ui/page-body";
import { PageHeader } from "@/components/ui/page-header";
import { ScriptableSteps } from "@/components/widgets/scriptable-steps";
import { isWidgetKey, MAX_KEYS } from "@/lib/agent-keys";
import { LISTED_FOR_DAY } from "@/lib/ontology";
import { claudeWidgetPrompt, widgetGallery, type GalleryWidget } from "@/lib/widget-gallery";
import { widgetScript } from "@/lib/widget-script";
import { getWorkspace } from "@/lib/workspace";

import { makeWidgetKeyAction } from "../account/actions";

export const metadata = { title: "Phone widgets · Invariant" };

/** One widget drawn as it sits on a phone, from made-up figures. */
function WidgetDrawing({ w }: { w: GalleryWidget }) {
  const tone = (v: string) => (/^\+/.test(v) ? "text-[#7aa7ff]" : /^-\d/.test(v) ? "text-[#ff7a6b]" : "text-white/80");
  return (
    <div className="flex aspect-square w-[9.5rem] shrink-0 flex-col rounded-[22px] bg-[#0b0b0d] p-3.5 text-white shadow-[0_6px_24px_rgba(0,0,0,0.25)]" aria-hidden>
      <p className="text-[11px] font-semibold text-white/85">{w.example.title}</p>
      {w.example.hero ? <p className={`mt-1 font-mono text-[26px] leading-tight font-semibold ${w.id === "resonance" ? "text-white" : tone(w.example.hero)}`}>{w.example.hero}</p> : null}
      <div className="mt-auto space-y-0.5">
        {w.example.rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className={w.id === "news" ? "shrink-0 font-mono font-semibold" : "font-mono font-semibold text-white/90"}>{k}</span>
            <span className={w.id === "news" ? "min-w-0 truncate text-white/80" : `font-mono ${tone(v)}`}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The phone widgets, to pick from and make (Hamza, 29 Dec 2026), opened from
 * the "Did you know?" tip on the Dashboard (lib/tips.ts) and from Account
 * settings. Scriptable draws the person's own portfolio through the widget
 * key; Claude's own widgets take only public figures, since they cannot use
 * a connector for a person's money, so through Claude the page offers the
 * indices and the person's tickers as words to paste into the Claude app.
 */
export default async function WidgetsPage() {
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const keysRun = demo ? null : await import("@/lib/agent-keys-run");
  const keysOn = !!keysRun?.agentKeysAvailable();
  const keys = keysOn ? await keysRun!.listAgentKeys(ws.operator.email).catch(() => null) : null;
  const allLive = (keys ?? []).filter((k) => !k.revokedAt);
  const widgetKeys = allLive.filter((k) => isWidgetKey(k.scopes));
  const origin = keysOn ? (await import("@/lib/mcp-run")).originOf(await (await import("next/headers")).headers()) : null;
  const gallery = widgetGallery();
  const held = (ws.book?.holdings ?? []).filter((h) => LISTED_FOR_DAY.has(h.assetClass)).map((h) => h.symbol);
  const tickers = [...held, ...Object.keys(ws.records?.bySymbol ?? {})];
  const claude = gallery.filter((w) => w.route === "claude").map((w) => ({ w, prompt: claudeWidgetPrompt(w.id, tickers) }));

  return (
    <>
      <PageHeader title="Phone widgets" subtitle="Invariant on your phone's Home Screen and Lock Screen" />
      <PageBody>
        <section className="mb-8" aria-labelledby="pick">
          <h2 id="pick" className="section-header mb-1 px-1">
            1. The widgets
          </h2>
          <p className="mb-3 px-1 text-footnote text-text-secondary">Your portfolio comes through Scriptable, a free iPhone app. The markets can also come through Claude&apos;s own widgets. The figures drawn here are examples.</p>
          <div className="term-grid grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            {gallery.map((w) => (
              <div key={w.id} className="term-cell flex gap-4">
                <WidgetDrawing w={w} />
                <div className="min-w-0">
                  <p className="term-label">{w.route === "scriptable" ? "Through Scriptable" : "Through Claude"}</p>
                  <h3 className="font-display text-title-3">{w.name}</h3>
                  <p className="mt-1 text-footnote text-text-secondary">{w.shows}</p>
                  <p className="mt-1 text-caption text-text-tertiary">{w.where}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <h2 className="section-header mb-3 px-1">2. Choose how to make them</h2>
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
          <section className="space-y-3" aria-labelledby="with-scriptable">
            <div className="flex items-start gap-3 px-1">
              <Smartphone className="mt-1 size-5 shrink-0 text-text-secondary" aria-hidden />
              <div>
                <h3 id="with-scriptable" className="font-display text-title-3">
                  With Scriptable, for your portfolio
                </h3>
                <p className="text-footnote text-text-secondary">Free, on an iPhone. All four widgets come from one script; each widget&apos;s Parameter picks which it shows. About five minutes.</p>
              </div>
            </div>
            {demo ? (
              <p className="card px-4 py-4 text-subhead text-text-secondary">The demo makes no keys. In your own app this is where you copy the script and make the key.</p>
            ) : !keysOn || !origin ? (
              <p className="card px-4 py-4 text-subhead text-text-secondary">This deployment cannot keep widget keys: it needs its database and AUTH_SECRET.</p>
            ) : (
              <>
                <div className="card space-y-2 px-4 py-4">
                  <p className="text-subhead">The script</p>
                  <p className="text-footnote text-text-secondary">It holds this app&apos;s address and nothing of yours.</p>
                  <CopyButton text={widgetScript(origin)} label="Copy the script" />
                </div>
                <WidgetKeyMaker action={makeWidgetKeyAction} liveIds={keys === null ? null : widgetKeys.map((k) => k.id)} full={allLive.length >= MAX_KEYS} another={widgetKeys.length > 0} />
                {widgetKeys.length ? <p className="px-1 text-footnote text-text-secondary">You have {widgetKeys.length === 1 ? "a widget key" : `${widgetKeys.length} widget keys`} already. See or revoke {widgetKeys.length === 1 ? "it" : "them"} on <Link href={"/account#widgets" as Route} className="text-accent-text underline-offset-2 hover:underline">Account settings</Link>.</p> : null}
              </>
            )}
            <div className="card px-4 py-4">
              <p className="text-subhead">The steps</p>
              <ScriptableSteps />
              <p className="mt-2 text-footnote text-text-secondary">The widget key reads your widgets&apos; figures and nothing else: no amount unless you turn it on in the script, no account, no order. The Lock Screen shows percent alone.</p>
            </div>
          </section>

          <section className="space-y-3" aria-labelledby="with-claude">
            <div className="flex items-start gap-3 px-1">
              <Sparkles className="mt-1 size-5 shrink-0 text-text-secondary" aria-hidden />
              <div>
                <h3 id="with-claude" className="font-display text-title-3">
                  With Claude, for the markets
                </h3>
                <p className="text-footnote text-text-secondary">If you have Claude Pro, Max or Ultra and the newest Claude app, on an iPhone with iOS 26.4 or later or an Android phone with Android 12 or later.</p>
              </div>
            </div>
            <p className="card px-4 py-4 text-footnote text-text-secondary">
              Claude&apos;s widgets cannot use a connector for a person&apos;s money, and they hold no key, so the Invariant connector cannot fill one. Through Claude you get public figures: the indices, and the day&apos;s move of tickers you name. Your book, your news and Resonance come through Scriptable.
            </p>
            {claude.map(({ w, prompt }) => (
              <div key={w.id} className="card space-y-2 px-4 py-4">
                <p className="text-subhead">{w.name}</p>
                {prompt ? (
                  <>
                    <p className="rounded-[8px] bg-surface-2 px-3 py-2 text-footnote text-text-secondary">{prompt}</p>
                    <CopyButton text={prompt} label="Copy the words" />
                  </>
                ) : (
                  <p className="text-footnote text-text-secondary">No listed holding or watchlist company yet to name.</p>
                )}
              </div>
            ))}
            <div className="card px-4 py-4">
              <p className="text-subhead">The steps</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-footnote text-text-secondary">
                <li>On your phone, open this page and press Copy the words under the widget you want.</li>
                <li>Open the Claude app, start a new chat and paste them. Claude makes the widget and shows it.</li>
                <li>iPhone: press and hold an empty spot on the Home Screen, press Edit, then Add Widget, and find Claude. Android: press and hold the Home Screen, tap Widgets, and find Claude.</li>
              </ol>
              <p className="mt-2 text-footnote text-text-secondary">Claude&apos;s widgets are in beta. The words name your tickers and nothing else of your book.</p>
            </div>
          </section>
        </div>
      </PageBody>
    </>
  );
}
