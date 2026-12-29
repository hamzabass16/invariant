import { WIDGET_VIEWS } from "@/lib/widget-script";

/** The steps that put Invariant's widgets on an iPhone through Scriptable: on Account settings and on /widgets alike, so the two never differ. */
export function ScriptableSteps() {
  return (
    <ol className="mt-2 list-decimal space-y-1 pl-5 text-footnote text-text-secondary">
      <li>On the iPhone, install Scriptable from the App Store. It is free.</li>
      <li>On the iPhone, open this page and press Copy the script.</li>
      <li>In Scriptable, press + at the top right, paste the script, tap the title at the top to name it Invariant, and press Done.</li>
      <li>Back on this page, press Make the widget key, then Copy the key.</li>
      <li>In Scriptable, tap Invariant to run it. Paste the key when it asks and press Save. It then offers a preview of each widget.</li>
      <li>Home Screen: press and hold an empty spot, press Edit, then Add Widget. Find Scriptable, choose a size and press Add Widget. Press and hold the new widget, press Edit Widget, set Script to Invariant and Parameter to one of {WIDGET_VIEWS.join(", ")}. Empty is today.</li>
      <li>Lock Screen: press and hold the Lock Screen, press Customize, then Lock Screen. Tap the widget row, add Scriptable, tap it, set Script to Invariant and Parameter to today, moved, sp500 or resonance.</li>
    </ol>
  );
}
