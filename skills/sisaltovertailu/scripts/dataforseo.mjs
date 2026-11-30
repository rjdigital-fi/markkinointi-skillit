#!/usr/bin/env node
// The paid lookups of the content gap mapping, all through DataForSEO. Node 18+, no dependencies.
//   node dataforseo.mjs estimate --dir <work folder>                       what each step costs, nothing is fetched
//   node dataforseo.mjs traffic  --dir <work folder>                       estimated Google traffic per site          → liikenne.json
//   node dataforseo.mjs pages    --dir <work folder> [--limit 100]         each site's pages with the most traffic    → sivuliikenne.json
//   node dataforseo.mjs links    --dir <work folder> [--per-site 1000]     referring sites per site and per page      → linkit.json
//   node dataforseo.mjs answers  --dir <work folder> [--engines ...] [--runs 2]   AI answers to brief.questions      → answers.json
// Credentials come from the environment: DATAFORSEO_LOGIN (or DATAFORSEO_USERNAME) and DATAFORSEO_PASSWORD.
// Raw responses are cached in <dir>/raw, so a rerun is free. What was spent is added up in kulut.json.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { parseDataforseo, engineLabel, domainOf, sitesOf } from "./core.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) continue;
  const next = rest[i + 1];
  args[rest[i].slice(2)] = next !== undefined && !next.startsWith("--") ? rest[++i] : "true";
}
const CMDS = ["estimate", "traffic", "pages", "links", "answers"];
if (!CMDS.includes(cmd)) { console.error(`Usage: node dataforseo.mjs ${CMDS.join("|")} --dir <work folder>`); process.exit(1); }
const dir = path.resolve(args.dir ?? ".");
const briefPath = path.join(dir, "brief.json");
if (!fs.existsSync(briefPath)) { console.error(`brief.json not found in ${dir}. Write it first, see SKILL.md step 1.`); process.exit(1); }
const brief = JSON.parse(fs.readFileSync(briefPath, "utf8"));
const sites = sitesOf(brief);
if (!sites.length) { console.error("brief.json has no domain."); process.exit(1); }
const questions = (brief.questions ?? []).map((q) => String(typeof q === "string" ? q : q?.text ?? "").trim()).filter(Boolean);
const engines = String(args.engines ?? (brief.engines ?? ["chatgpt", "gemini"]).join(",")).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const runs = Math.max(1, Math.min(5, Number(args.runs ?? brief.runs ?? 2)));
const location = Number(args.location ?? brief.market?.location_code ?? 2246);
const language = String(args.language ?? brief.market?.language_code ?? "fi");
const country = String(args.country ?? brief.market?.country ?? "FI").toUpperCase();
const limit = Math.max(10, Math.min(1000, Number(args.limit ?? 100) || 100));
const perSite = Math.max(0, Math.min(5000, Number(args["per-site"] ?? 1000) || 0));

// Sitemap pages of the competitors, for the per-page link lookup. The own pages are not looked up.
const linkPages = [];
for (const s of sites.filter((x) => !x.own)) {
  const f = path.join(dir, "sivukartat", `${s.domain}.json`);
  if (fs.existsSync(f)) linkPages.push(...(JSON.parse(fs.readFileSync(f, "utf8")).urls ?? []).slice(0, perSite).map((u) => u.url));
}

// Prices in US dollars as listed in November 2026. Labs: per call + per returned row. Backlinks: per call + per row.
const LABS = { call: 0.012, row: 0.00012 };
const BACKLINKS = { call: 0.024, row: 0.000036 };
const AI = { chatgpt: 0.004, gemini: 0.004, aimode: 0.004, perplexity: 0.007 };
const CALL = {
  chatgpt: (q) => ["/v3/ai_optimization/chat_gpt/llm_scraper/live/advanced", { keyword: q, location_code: location, language_code: language, force_web_search: true }],
  gemini: (q) => ["/v3/ai_optimization/gemini/llm_scraper/live/advanced", { keyword: q, location_code: location, language_code: language }],
  aimode: (q) => ["/v3/serp/google/ai_mode/live/advanced", { keyword: q, location_code: location, language_code: language }],
  perplexity: (q) => ["/v3/ai_optimization/perplexity/llm_responses/live", { user_prompt: q, model_name: "sonar", web_search_country_iso_code: country }],
};
const unknown = engines.filter((e) => !CALL[e]);
if (unknown.length) { console.error(`Unknown engine: ${unknown.join(", ")}. Available: ${Object.keys(CALL).join(", ")}.`); process.exit(1); }
const batches = (list, size = 1000) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const cost = {
  traffic: LABS.call + LABS.row * sites.length,
  pages: sites.length * (LABS.call + LABS.row * limit),
  links: BACKLINKS.call + BACKLINKS.row * sites.length + batches(linkPages).length * BACKLINKS.call + BACKLINKS.row * linkPages.length,
  answers: questions.length * runs * engines.reduce((s, e) => s + AI[e], 0),
};
const usd = (n) => `$${n.toFixed(2)}`;

if (cmd === "estimate") {
  console.log(`Traffic per site:   ${sites.length} sites in one lookup, about ${usd(cost.traffic)}`);
  console.log(`Traffic per page:   ${sites.length} sites, up to ${limit} pages each, at most about ${usd(cost.pages)}`);
  console.log(`Links:              ${sites.length} sites and ${linkPages.length} competitor pages${linkPages.length ? "" : " (run sitemap.mjs read first to count the pages)"}, about ${usd(cost.links)}. Needs the Backlinks API in the DataForSEO account. Optional.`);
  console.log(`AI answers:         ${questions.length} questions × ${engines.length} AIs (${engines.map(engineLabel).join(", ")}) × ${runs} runs = ${questions.length * engines.length * runs} answers, about ${usd(cost.answers)}. Optional.`);
  console.log(`Together about ${usd(cost.traffic + cost.pages + cost.links + cost.answers)}, without links and AI answers about ${usd(cost.traffic + cost.pages)}. Reading the sitemaps costs nothing.`);
  process.exit(0);
}
if (cmd === "answers" && !questions.length) { console.error("brief.json has no questions."); process.exit(1); }

const login = process.env.DATAFORSEO_LOGIN ?? process.env.DATAFORSEO_USERNAME;
const password = process.env.DATAFORSEO_PASSWORD;
if (!login || !password) {
  console.error("Set DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD in the environment. Never write them into a file or the chat.");
  process.exit(2);
}
const auth = "Basic " + Buffer.from(`${login}:${password}`).toString("base64");
const rawDir = path.join(dir, "raw");
fs.mkdirSync(rawDir, { recursive: true });
let spent = 0;
const today = new Date().toISOString().slice(0, 10);

/** One paid call, cached by its content. */
async function call(prefix, endpoint, body, { salt = "", label = "", emptyOk = false } = {}) {
  const hash = crypto.createHash("sha1").update(JSON.stringify([endpoint, body, salt])).digest("hex").slice(0, 12);
  const file = path.join(rawDir, `${prefix}-${hash}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  let last = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch("https://api.dataforseo.com" + endpoint, { method: "POST", headers: { Authorization: auth, "Content-Type": "application/json" }, body: JSON.stringify([body]) });
      const json = await res.json();
      const task = json?.tasks?.[0];
      if (task?.status_code === 20000 && (task.result?.length || emptyOk)) {
        spent += Number(json.cost ?? task.cost ?? 0);
        fs.writeFileSync(file, JSON.stringify(json));
        return json;
      }
      last = `${task?.status_code ?? json?.status_code ?? res.status} ${task?.status_message ?? json?.status_message ?? ""}`;
      if (/^40[1-4]/.test(last)) break; // no access or bad request: a retry gives the same answer
    } catch (err) {
      last = String(err?.message ?? err);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  console.error(`  failed: ${label} · ${last}`);
  return null;
}
async function pool(jobs, work) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, jobs.length) }, async () => { while (next < jobs.length) await work(jobs[next++]); }));
}
const items = (json) => (json?.tasks?.[0]?.result ?? []).flatMap((r) => r.items ?? []);
const save = (file, data) => fs.writeFileSync(path.join(dir, file), JSON.stringify(data, null, 2) + "\n");
function done(what) {
  const file = path.join(dir, "kulut.json");
  const log = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { usd: 0, runs: [] };
  if (spent > 0) { log.usd = Math.round((log.usd + spent) * 10000) / 10000; log.runs.push({ step: cmd, date: today, usd: Math.round(spent * 10000) / 10000 }); save("kulut.json", log); }
  console.log(`${what} Spent now: $${spent.toFixed(3)} (cached lookups cost nothing), in this folder so far: $${log.usd.toFixed(2)}.`);
}

if (cmd === "traffic") {
  console.log(`Fetching the traffic estimate of ${sites.length} sites, estimated cost about ${usd(cost.traffic)} ...`);
  const json = await call("traffic", "/v3/dataforseo_labs/google/bulk_traffic_estimation/live", { targets: sites.map((s) => s.domain), location_code: location, language_code: language, item_types: ["organic"] }, { label: "traffic per site" });
  if (!json) process.exit(1);
  const out = { source: "DataForSEO Labs, bulk traffic estimation", location_code: location, language_code: language, date: today, sites: {} };
  const rows = items(json);
  for (const s of sites) {
    const o = rows.find((r) => domainOf(r.target) === s.domain)?.metrics?.organic;
    out.sites[s.domain] = o ? { etv: Number(o.etv) || 0, keywords: Number(o.count) || 0 } : { etv: null, keywords: 0 };
    console.log(`  ${s.domain}: ${o ? `etv ${Math.round(o.etv)}, ${o.count} keywords` : "no data (the site ranks for too little for DataForSEO to see it)"}`);
  }
  save("liikenne.json", out);
  done("Saved to liikenne.json.");
}

if (cmd === "pages") {
  console.log(`Fetching up to ${limit} pages for each of ${sites.length} sites, estimated cost at most about ${usd(cost.pages)} ...`);
  const file = path.join(dir, "sivuliikenne.json");
  const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  await pool(sites, async (s) => {
    const json = await call("pages", "/v3/dataforseo_labs/google/relevant_pages/live", { target: s.domain, location_code: location, language_code: language, limit, order_by: ["metrics.organic.etv,desc"], ...(s.part ? { filters: [["page_address", "like", `%${s.domain}${s.part}/%`]] } : {}) }, { label: s.domain, emptyOk: true });
    if (!json) return;
    out[s.domain] = items(json).map((p) => ({ url: p.page_address, etv: Number(p.metrics?.organic?.etv) || 0, keywords: Number(p.metrics?.organic?.count) || 0 })).filter((p) => p.url);
    console.log(`  ${s.domain}: ${out[s.domain].length} pages with traffic data`);
  });
  save("sivuliikenne.json", out);
  done("Saved to sivuliikenne.json.");
}

if (cmd === "links") {
  console.log(`Fetching referring sites for ${sites.length} sites and ${linkPages.length} competitor pages, estimated cost about ${usd(cost.links)} ...`);
  const count = (r) => Number(r.referring_main_domains ?? r.referring_domains) || 0;
  const out = { source: "DataForSEO Backlinks, bulk referring domains", date: today, domains: {}, pages: {} };
  const json = await call("links", "/v3/backlinks/bulk_referring_domains/live", { targets: sites.map((s) => s.domain) }, { label: "links per site" });
  if (!json) {
    console.error("The link lookup did not work. If the message above is about access, the DataForSEO account has no Backlinks API. Leave the links out, or write linkit.json from another tool (see SKILL.md).");
    process.exit(1);
  }
  for (const r of items(json)) if (domainOf(r.target)) out.domains[domainOf(r.target)] = count(r);
  for (const s of sites) out.domains[s.domain] ??= 0;
  await pool(batches(linkPages), async (targets) => {
    const j = await call("linkpages", "/v3/backlinks/bulk_referring_domains/live", { targets }, { label: `${targets.length} pages`, emptyOk: true });
    for (const r of items(j)) if (r.target && count(r) > 0) out.pages[r.target] = count(r);
  });
  save("linkit.json", out);
  for (const s of sites) console.log(`  ${s.domain}: ${out.domains[s.domain]} referring sites`);
  done(`Saved to linkit.json (${Object.keys(out.pages).length} pages with at least one referring site).`);
}

if (cmd === "answers") {
  const jobs = [];
  for (const q of questions) for (const e of engines) for (let r = 1; r <= runs; r++) jobs.push({ q, e, r });
  console.log(`Fetching ${jobs.length} answers, estimated cost about ${usd(cost.answers)} ...`);
  const answers = [];
  await pool(jobs, async (job) => {
    const [endpoint, body] = CALL[job.e](job.q);
    const json = await call(job.e, endpoint, body, { salt: job.r, label: `${engineLabel(job.e)} · "${job.q.slice(0, 50)}"` });
    if (!json) return;
    const a = parseDataforseo(job.e, json);
    if (!a.text.trim()) { console.error(`  empty answer: ${engineLabel(job.e)} · "${job.q.slice(0, 50)}"`); return; }
    answers.push({ ...a, question: job.q, run: job.r, date: today, source: "DataForSEO" });
  });
  const order = (a) => questions.indexOf(a.question) * 100 + engines.indexOf(a.engine) * 10 + a.run;
  answers.sort((a, b) => order(a) - order(b));
  save("answers.json", answers);
  done(`Saved ${answers.length} of ${jobs.length} answers to answers.json.`);
}
