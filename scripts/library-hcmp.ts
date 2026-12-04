/**
 * Lays the operator's newest adopted methodology on the library's HCMP entry
 * (Hamza, 4 Dec 2026: a new person choosing a ready-made methodology gets his
 * most up-to-date one, not the version the library was first written from).
 *
 * The source is the methodology as the app keeps it: the connector's
 * `get_methodology` with `format: "json"` (its header line before the JSON is
 * skipped), saved to a file. Only the rules travel: the figures, classes,
 * rules, dashboard, gaps, practices and evaluation. The name keeps the
 * version and drops the author's own name, the source names the version and
 * the day it was adopted, and nothing of the book comes with it, which
 * `npm run check:library` then holds.
 *
 * Run: npm run library:hcmp -- <methodology.json>
 */
import { readFileSync, writeFileSync } from "node:fs";

import { methodologySchema } from "../lib/methodology";

const OUT = "data/library/hcmp.methodology.json";

const path = process.argv[2];
if (!path) {
  console.error("Give the methodology's JSON: npm run library:hcmp -- <methodology.json>");
  process.exit(1);
}

const text = readFileSync(path, "utf8");
const raw = JSON.parse(text.slice(text.indexOf("{")));
const version = /v(\d+(?:\.\d+)*)/.exec(raw.name ?? "")?.[1];
if (!version) {
  console.error(`No version in the name "${raw.name}": the library names the version it carries.`);
  process.exit(1);
}
if (!raw.adopted) {
  console.error("This methodology is a draft: the library carries only a version that was adopted.");
  process.exit(1);
}

const out = {
  name: `HCMP Investment Methodology v${version}`,
  adopted: raw.adopted,
  source: { title: `Investment Methodology v${version}, HCMP (adopted ${raw.adopted})`, fileId: null },
  origin: "library",
  lineage: null,
  summary: raw.summary,
  figures: raw.figures,
  classes: raw.classes,
  rules: raw.rules,
  dashboard: raw.dashboard,
  gaps: raw.gaps ?? [],
  practices: raw.practices,
  evaluation: raw.evaluation,
};

const parsed = methodologySchema.safeParse({ ...out, adopted: null });
if (!parsed.success) {
  console.error(`The methodology does not validate:\n${parsed.error.message}`);
  process.exit(1);
}
if (/Hamza|Bassatne/.test(JSON.stringify(out))) {
  console.error("The author's own name is still in it; the library credits him on the card alone.");
  process.exit(1);
}

writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
console.log(`${OUT}: v${version}, adopted ${raw.adopted}, ${out.classes.length} classes, ${out.rules.length} rules, ${out.figures.length} figures. Run npm run check:library next.`);
