#!/usr/bin/env node
// Counts the work folder into result.json. Free, makes no network calls. Node 18+, no dependencies.
//   node analyze.mjs --dir <work folder> [--today 2026-11-30] [--unmatched 60]
// Reads brief.json, sivukartat/, aiheet.json and, when they exist, liikenne.json, sivuliikenne.json, linkit.json,
// otsikot.json, answers.json and kulut.json. Prints the pages no rule in aiheet.json matched, so the rules can be finished.
import fs from "node:fs";
import path from "node:path";
import { analyze, sitesOf } from "./core.mjs";

const rest = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith("--")) args[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : "true";
const dir = path.resolve(args.dir ?? ".");
const read = (f) => (fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) : null);
const brief = read("brief.json");
if (!brief) { console.error(`brief.json not found in ${dir}.`); process.exit(1); }
const topics = read("aiheet.json");
if (!topics?.topics?.length) { console.error("aiheet.json has no topics. Write it first, see SKILL.md step 3."); process.exit(1); }
const sitemaps = {};
for (const d of sitesOf(brief).map((s) => s.domain)) {
  const sm = read(path.join("sivukartat", `${d}.json`));
  if (sm) sitemaps[d] = sm;
}
let result;
try {
  result = analyze(brief, {
    sitemaps, topics,
    traffic: read("liikenne.json")?.sites ?? null,
    pageTraffic: read("sivuliikenne.json"),
    links: read("linkit.json"),
    titles: read("otsikot.json") ?? {},
    answers: read("answers.json") ?? [],
    costUsd: read("kulut.json")?.usd ?? null,
    today: args.today && args.today !== "true" ? args.today : undefined,
  });
} catch (err) { console.error(err.message); process.exit(1); }
const { _unmatched, ...out } = result;
fs.writeFileSync(path.join(dir, "result.json"), JSON.stringify(out, null, 2) + "\n");

const n = (k) => out.topics.filter((t) => t.kind === k).length;
console.log(`${out.sites.length} sites, ${out.sites.reduce((a, s) => a + s.urls, 0)} pages, ${out.topics.length} topics: ${n("missing")} missing, ${n("thin")} thin, ${n("single")} on one competitor only, ${n("ownonly")} on the own site only, ${n("shared")} shared.`);
for (const s of out.notRead) console.log(`Not read and left out: ${s.domain} (${s.reason})`);
if (!out.hasTraffic) console.log("No traffic data (liikenne.json): the report is built without the traffic estimate.");
if (!out.hasLinks) console.log("No link data (linkit.json): the report is built without links.");
if (!out.answers) console.log("No AI answers (answers.json): the report is built without the AI column.");
const total = out.sites.reduce((a, s) => a + s.urls, 0);
if (_unmatched.length) {
  const show = Number(args.unmatched ?? 60);
  console.log(`\n${_unmatched.length} of ${total} pages matched no rule and are counted as other pages. If a topic hides among them, add a rule to aiheet.json; name the rest under "other". The first ${Math.min(show, _unmatched.length)}:`);
  for (const u of _unmatched.slice(0, show)) console.log(`  ${u.site}${u.path}`);
}
console.log("\nSaved to result.json.");
