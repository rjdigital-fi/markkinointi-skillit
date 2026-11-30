#!/usr/bin/env node
// Counts where the own company and each chosen competitor are seen: Google's first ten, AI answers, ads.
// Reads brief.json and whichever of serps.json, answers.json and mainokset.json exist, writes result.json. Node 18+, no dependencies.
//   node analyze.mjs --dir <work folder>
import fs from "node:fs";
import path from "node:path";
import { analyze } from "./core.mjs";

const rest = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) continue;
  const next = rest[i + 1];
  args[rest[i].slice(2)] = next !== undefined && !next.startsWith("--") ? rest[++i] : "true";
}
const dir = path.resolve(args.dir ?? ".");
const has = (f) => fs.existsSync(path.join(dir, f));
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
if (!has("brief.json")) { console.error(`brief.json not found in ${dir}`); process.exit(1); }
const brief = read("brief.json");
if (!(brief.competitors ?? []).length) { console.error("brief.json has no competitors yet. Show the owner the candidate list first, see SKILL.md step 3."); process.exit(1); }

const r = analyze(brief, { serps: has("serps.json") ? read("serps.json") : null, answers: has("answers.json") ? read("answers.json") : [], ads: has("mainokset.json") ? read("mainokset.json") : null, today: args.today });
fs.writeFileSync(path.join(dir, "result.json"), JSON.stringify(r, null, 2));

const ad = (c) => (c.status === "not_fetched" ? "not fetched" : c.status === "no_ads" ? "0" : `${c.capped ? "≥" : ""}${c.count}`);
console.log(`${r.company} and ${r.companies.length - 1} companies · ${r.google.checked} keywords · ${r.ai.answers} AI answers · ads ${r.window.from} to ${r.window.to}`);
for (const c of r.companies)
  console.log(`  ${c.own ? "own  " : c.source === "named" ? "named" : "list "} ${c.name.padEnd(24)} Google top 10: ${String(c.google.top10).padStart(2)}/${r.google.checked}   AI: ${String(c.ai.answers).padStart(2)}/${r.ai.answers}   ads Google ${ad(c.ads.google)}, Meta ${ad(c.ads.meta)}, LinkedIn ${ad(c.ads.linkedin)}`);
if (r.google.failed.length) console.log(`\nNo Google results for: ${r.google.failed.join(", ")}`);
if (r.alsoSeen.length) console.log(`\nSeen often but not chosen: ${r.alsoSeen.map((x) => x.name).join(", ")}`);
if (r.ai.answers && r.ai.answers < 10) console.log("\nNote: under 10 AI answers is a thin sample. Say so in the report and do not read small differences into it.");
console.log("\nwrote result.json");
