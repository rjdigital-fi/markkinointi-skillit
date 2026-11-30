#!/usr/bin/env node
// Builds the list the owner picks from: who is seen most often in the same Google searches and AI answers.
// Reads brief.json, serps.json and answers.json (either may be missing), writes ehdokkaat.json. Node 18+, no dependencies.
//   node candidates.mjs --dir <work folder> [--max 10]
// The order is by how often a company is seen. It does not say who is good or bad, and it is free to rerun:
// move directories and media into "otherSites" and wrong names into "notCompetitors" in brief.json, then run again.
import fs from "node:fs";
import path from "node:path";
import { candidates } from "./core.mjs";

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
if (!has("serps.json") && !has("answers.json")) { console.error("Neither serps.json nor answers.json found. Fetch at least one first, see SKILL.md step 2."); process.exit(1); }

const brief = read("brief.json");
const out = candidates(brief, has("serps.json") ? read("serps.json") : null, has("answers.json") ? read("answers.json") : [], Math.max(3, Math.min(20, Number(args.max ?? 10) || 10)));
const result = { company: brief.company, date: /^\d{4}-\d{2}-\d{2}$/.test(String(args.today)) ? args.today : new Date().toISOString().slice(0, 10), note: "Ordered by how often each company is seen in the checked searches and answers. Not a ranking of quality.", ...out };
fs.writeFileSync(path.join(dir, "ehdokkaat.json"), JSON.stringify(result, null, 2));

const line = (c, i) => {
  const g = out.keywords ? `Google ${c.google}/${out.keywords}${c.best ? ` (best rank ${c.best})` : ""}` : "";
  const a = out.answers ? `AI ${c.ai}/${out.answers}` : "";
  const d = c.needsDomain ? "domain needed" : c.domainGuessed ? `${c.domain} (guessed from the name, check)` : c.domain;
  return `  ${String(i + 1).padStart(2)}. ${c.name === c.domain ? c.domain : `${c.name} · ${d}`}  ·  ${[g, a].filter(Boolean).join(", ")}`;
};
console.log(`Candidates from ${out.keywords} result pages and ${out.answers} AI answers:`);
out.candidates.forEach((c, i) => console.log(line(c, i)));
if (out.more.length) console.log(`\nSeen less often: ${out.more.map((c) => c.name).join(", ")}`);
if (out.otherSites.length) console.log(`\nDirectories, media and platforms (not candidates): ${out.otherSites.map((c) => `${c.domain} ${c.google}/${out.keywords}`).join(", ")}`);
console.log("\nwrote ehdokkaat.json. Check the list before showing it: a directory or a news site among the candidates goes to \"otherSites\" in brief.json, a name that is not a company to \"notCompetitors\", then run this again.");
