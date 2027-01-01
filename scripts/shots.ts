/**
 * Preview pictures of the demo, for a pull request and for Hamza to look at:
 * each route at a phone's width and a laptop's, in dark and light, at twice
 * the pixels. Run against a demo server (see .claude/skills/verify/SKILL.md):
 *
 *   npm run build && STORAGE=demo DEMO_PUBLIC=1 npm start -- -p 3100
 *   npm run shots -- --out /mnt/project-files/app/<topic> / /holdings
 *   npm run shots -- --scenario individual-method --themes dark --widths phone /notifications
 *   npm run shots -- --out ./shots --section "Against your fair value" /holdings
 *
 * The setups are the smoke run's (scripts/demo-scenarios.ts); the default is
 * the showcase, the demo that looks most like a real book. Fictional or
 * scaled figures only: never point it at a deployment with a person's data.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";

import { chromium } from "playwright";

import { demoCookies, SCENARIOS } from "./demo-scenarios";

const SIZES = { phone: { width: 375, height: 812 }, laptop: { width: 1440, height: 900 } } as const;
type Size = keyof typeof SIZES;

function args(argv: string[]) {
  const opts = { url: process.env.SHOTS_URL ?? "http://localhost:3100", out: "./shots", scenario: "showcase", themes: ["dark", "light"], widths: ["phone", "laptop"] as Size[], section: "", routes: [] as string[] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i] ?? "";
    if (a === "--url") opts.url = next();
    else if (a === "--out") opts.out = next();
    else if (a === "--scenario") opts.scenario = next();
    else if (a === "--themes") opts.themes = next().split(",");
    else if (a === "--widths") opts.widths = next().split(",") as Size[];
    else if (a === "--section") opts.section = next();
    else opts.routes.push(a);
  }
  if (!opts.routes.length) opts.routes.push("/");
  return opts;
}

/** "/holdings?vm=delivered" becomes "holdings-vm-delivered"; "/" is "dashboard". */
function slug(route: string) {
  return route.replace(/^\//, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "dashboard";
}

async function main() {
  const opts = args(process.argv.slice(2));
  const scenario = SCENARIOS.find((s) => s.name === opts.scenario);
  if (!scenario) throw new Error(`No setup named ${opts.scenario}. Choose one of: ${SCENARIOS.map((s) => s.name).join(", ")}`);
  for (const w of opts.widths) if (!SIZES[w]) throw new Error(`No width named ${w}. Choose phone, laptop or both.`);
  mkdirSync(opts.out, { recursive: true });

  // As the smoke run: a Chromium that does not match this Playwright is named by PLAYWRIGHT_EXECUTABLE_PATH.
  const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  const failures: string[] = [];
  const written: string[] = [];
  for (const theme of opts.themes) {
    for (const w of opts.widths) {
      // Reduced motion: sections rise in, and a picture taken mid-rise is half faded.
      const ctx = await browser.newContext({ viewport: SIZES[w], deviceScaleFactor: 2, colorScheme: theme === "light" ? "light" : "dark", reducedMotion: "reduce" });
      // As in the smoke run: the app was in use a moment ago, so the greeting does not cover the page.
      await ctx.addInitScript(() => {
        try {
          window.localStorage.setItem("pos:last-greeted", String(Date.now()));
          window.sessionStorage.setItem("pos:opened", "1");
        } catch {}
      });
      await demoCookies(ctx, opts.url, scenario.setup, opts.routes, theme);
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      for (const route of opts.routes) {
        errors.length = 0;
        const res = await page.goto(opts.url + route, { waitUntil: "networkidle" });
        const where = `${route} ${w} ${theme}`;
        if (res?.status() !== 200) failures.push(`${where}: HTTP ${res?.status()}`);
        if (errors.length) failures.push(`${where}: ${errors[0]}`);
        const file = path.join(opts.out, `${slug(route)}${opts.section ? `-${slug(opts.section)}` : ""}-${theme}-${SIZES[w].width}.png`);
        if (opts.section) {
          // One card: the section whose heading carries these words.
          const card = page.locator("section", { has: page.getByRole("heading", { name: opts.section }) }).last();
          if (!(await card.count())) {
            failures.push(`${where}: no section headed "${opts.section}"`);
            continue;
          }
          // A card taller than the screen is taken in parts, and the fixed top bar and phone tab bar would be printed over it.
          // A sticky column inside the card stays.
          await card.evaluate((own) => {
            for (const el of Array.from(document.querySelectorAll<HTMLElement>("body *"))) {
              if (own.contains(el)) continue;
              const pos = getComputedStyle(el).position;
              if (pos === "fixed" || pos === "sticky") el.style.visibility = "hidden";
            }
          });
          await card.scrollIntoViewIfNeeded();
          await card.screenshot({ path: file });
        } else {
          // A bar fixed to the bottom (the phone's tab bar) would be printed across the middle of a whole-page picture; the top bar stays.
          await page.evaluate(() => {
            for (const el of Array.from(document.querySelectorAll<HTMLElement>("body *"))) {
              if (getComputedStyle(el).position === "fixed" && el.getBoundingClientRect().top > window.innerHeight / 2) el.style.visibility = "hidden";
            }
          });
          await page.screenshot({ path: file, fullPage: true });
        }
        written.push(file);
      }
      await ctx.close();
    }
  }
  await browser.close();
  for (const f of written) console.log(f);
  if (failures.length) {
    console.error(`shots: ${failures.length} problem(s)\n  ${failures.join("\n  ")}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
