#!/usr/bin/env node
// The paid lookups of the competitor mapping, all through DataForSEO. Node 18+, no dependencies.
//   node dataforseo.mjs estimate   --dir <work folder>                      what each step costs, nothing is fetched
//   node dataforseo.mjs serps      --dir <work folder>                      Google's first ten results for brief.keywords  → serps.json
//   node dataforseo.mjs answers    --dir <work folder> [--engines ...] [--runs 2]   AI answers to brief.questions        → answers.json
//   node dataforseo.mjs google-ads --dir <work folder> [--depth 40]         Google Ads Transparency, last 30 days        → mainokset.json
// Credentials come from the environment: DATAFORSEO_LOGIN (or DATAFORSEO_USERNAME) and DATAFORSEO_PASSWORD.
// Raw responses are cached in <dir>/raw, so a rerun is free. google-ads covers the own company and brief.competitors.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { parseDataforseo, parseSerp, engineLabel, domainOf, windowOf, summarizeGoogleAds } from "./core.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) continue;
  const next = rest[i + 1];
  args[rest[i].slice(2)] = next !== undefined && !next.startsWith("--") ? rest[++i] : "true";
}
const USAGE = "Usage: node dataforseo.mjs estimate|serps|answers|google-ads --dir <work folder>";
const dir = path.resolve(args.dir ?? ".");
const briefPath = path.join(dir, "brief.json");
if (!fs.existsSync(briefPath)) {
  console.error(`brief.json not found in ${dir}. Write it first, see SKILL.md step 1.`);
  process.exit(1);
}
const brief = JSON.parse(fs.readFileSync(briefPath, "utf8"));
const keywords = (brief.keywords ?? []).map((k) => (typeof k === "string" ? { keyword: k, group: "" } : { keyword: String(k.keyword ?? ""), group: String(k.group ?? "") })).map((k) => ({ ...k, keyword: k.keyword.trim() })).filter((k) => k.keyword);
const questions = (brief.questions ?? []).map((q) => String(typeof q === "string" ? q : q?.text ?? "").trim()).filter(Boolean);
const engines = String(args.engines ?? (brief.engines ?? ["chatgpt", "gemini"]).join(",")).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const runs = Math.max(1, Math.min(5, Number(args.runs ?? brief.runs ?? 2)));
const location = Number(args.location ?? brief.market?.location_code ?? 2246);
const language = String(args.language ?? brief.market?.language_code ?? "fi");
const country = String(args.country ?? brief.market?.country ?? "FI").toUpperCase();
const depth = [40, 80, 120].includes(Number(args.depth)) ? Number(args.depth) : 40;
const win = windowOf(args.today, brief.days ?? 30);
const companies = [{ name: brief.company, domain: domainOf(brief.domain) }, ...(brief.competitors ?? []).map((c) => ({ name: c.name, domain: domainOf(c.domain) }))].filter((c) => c.domain);

// Prices in US dollars as charged in November 2026: one Google result page of ten, one AI answer,
// and one Ads Transparency lookup of up to 40 ads (80 and 120 cost two and three times that).
const SERP_PRICE = 0.002;
const ADS_PRICE = 0.002 * (depth / 40);
const PRICE = { chatgpt: 0.004, gemini: 0.004, aimode: 0.004, perplexity: 0.007 };
const CALL = {
  chatgpt: (q) => ["/v3/ai_optimization/chat_gpt/llm_scraper/live/advanced", { keyword: q, location_code: location, language_code: language, force_web_search: true }],
  gemini: (q) => ["/v3/ai_optimization/gemini/llm_scraper/live/advanced", { keyword: q, location_code: location, language_code: language }],
  aimode: (q) => ["/v3/serp/google/ai_mode/live/advanced", { keyword: q, location_code: location, language_code: language }],
  perplexity: (q) => ["/v3/ai_optimization/perplexity/llm_responses/live", { user_prompt: q, model_name: "sonar", web_search_country_iso_code: country }],
};
const unknown = engines.filter((e) => !CALL[e]);
if (unknown.length) {
  console.error(`Unknown engine: ${unknown.join(", ")}. Available: ${Object.keys(CALL).join(", ")}.`);
  process.exit(1);
}
const cost = {
  serps: keywords.length * SERP_PRICE,
  answers: questions.length * runs * engines.reduce((s, e) => s + PRICE[e], 0),
  ads: companies.length * ADS_PRICE,
};
const usd = (n) => `$${n.toFixed(2)}`;

if (cmd === "estimate") {
  console.log(`Google results:  ${keywords.length} keywords = ${keywords.length} lookups, about ${usd(cost.serps)}`);
  console.log(`AI answers:      ${questions.length} questions × ${engines.length} AIs (${engines.map(engineLabel).join(", ")}) × ${runs} runs = ${questions.length * engines.length * runs} answers, about ${usd(cost.answers)}`);
  console.log(`Google ads:      ${companies.length} companies (own + ${Math.max(0, companies.length - 1)} chosen), up to ${depth} ads each, about ${usd(cost.ads)}${companies.length < 2 ? "  (competitors not chosen yet: with five it is about " + usd(6 * ADS_PRICE) + ")" : ""}`);
  console.log(`Together about ${usd(cost.serps + cost.answers + cost.ads)}. Meta's Ad Library API and reading the websites cost nothing.`);
  process.exit(0);
}
if (!["serps", "answers", "google-ads"].includes(cmd)) {
  console.error(USAGE);
  process.exit(1);
}
if (cmd === "serps" && !keywords.length) { console.error("brief.json has no keywords."); process.exit(1); }
if (cmd === "answers" && !questions.length) { console.error("brief.json has no questions."); process.exit(1); }
if (cmd === "google-ads" && !companies.length) { console.error("brief.json has no domain."); process.exit(1); }

const login = process.env.DATAFORSEO_LOGIN ?? process.env.DATAFORSEO_USERNAME;
const password = process.env.DATAFORSEO_PASSWORD;
if (!login || !password) {
  console.error("Set DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD in the environment. Never write them into a file or the chat.");
  process.exit(1);
}
const auth = "Basic " + Buffer.from(`${login}:${password}`).toString("base64");
const rawDir = path.join(dir, "raw");
fs.mkdirSync(rawDir, { recursive: true });
let spent = 0;
const today = new Date().toISOString().slice(0, 10);

/** One paid call, cached by its content. `empty` tells which "no results" answers are a real answer and not a failure. */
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
      last = `${task?.status_code ?? res.status} ${task?.status_message ?? json?.status_message ?? ""}`;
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

if (cmd === "serps") {
  console.log(`Fetching Google results for ${keywords.length} keywords, estimated cost about ${usd(cost.serps)} ...`);
  const rows = [];
  const failed = [];
  await pool(keywords, async (k) => {
    const json = await call("serp", "/v3/serp/google/organic/live/advanced", { keyword: k.keyword, location_code: location, language_code: language, device: "desktop", depth: 10 }, { label: `"${k.keyword}"` });
    const organic = json ? parseSerp(json) : [];
    if (!organic.length) { failed.push(k.keyword); return; }
    rows.push({ keyword: k.keyword, group: k.group, date: String(json?.tasks?.[0]?.result?.[0]?.datetime ?? today).slice(0, 10), organic });
  });
  rows.sort((a, b) => keywords.findIndex((k) => k.keyword === a.keyword) - keywords.findIndex((k) => k.keyword === b.keyword));
  fs.writeFileSync(path.join(dir, "serps.json"), JSON.stringify({ source: "DataForSEO", location_code: location, language_code: language, device: "desktop", date: today, keywords: rows, failed }, null, 2));
  const noUrl = rows.reduce((s, r) => s + r.organic.filter((o) => !o.url).length, 0);
  console.log(`Saved ${rows.length} of ${keywords.length} result pages to serps.json. Spent now: $${spent.toFixed(3)} (cached pages cost nothing).`);
  if (failed.length) console.log(`No results for: ${failed.join(", ")}`);
  if (noUrl) console.log(`${noUrl} results came without a page address (Google gave a redirect). The site is known from the breadcrumb, and the report shows the breadcrumb.`);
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
  fs.writeFileSync(path.join(dir, "answers.json"), JSON.stringify(answers, null, 2));
  console.log(`Saved ${answers.length} of ${jobs.length} answers to answers.json. Spent now: $${spent.toFixed(3)} (cached answers cost nothing).`);
}

if (cmd === "google-ads") {
  console.log(`Fetching Google ads of ${companies.length} companies for ${win.from} to ${win.to}, estimated cost about ${usd(cost.ads)} ...`);
  const file = path.join(dir, "mainokset.json");
  const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  out.window = win;
  out.country = country;
  out.companies ??= [];
  await pool(companies, async (c) => {
    const json = await call("gads", "/v3/serp/google/ads_search/live/advanced", { target: c.domain, location_code: location, platform: "all", format: "all", depth, date_from: win.from, date_to: win.to }, { label: c.domain, emptyOk: true });
    let row = out.companies.find((x) => domainOf(x.domain) === c.domain);
    if (!row) out.companies.push((row = { domain: c.domain }));
    if (!json) { row.google = { status: "not_fetched", reason: "lookup failed" }; return; }
    const items = (json.tasks?.[0]?.result ?? []).flatMap((r) => r.items ?? []);
    row.google = { ...summarizeGoogleAds(items, win, depth), fetched: today, source: "DataForSEO, Google Ads Transparency Center" };
  });
  out.companies.sort((a, b) => companies.findIndex((c) => c.domain === domainOf(a.domain)) - companies.findIndex((c) => c.domain === domainOf(b.domain)));
  fs.writeFileSync(file, JSON.stringify(out, null, 2));
  for (const c of out.companies) if (c.google) console.log(`  ${c.domain}: ${c.google.status === "ok" ? `${c.google.capped ? "at least " : ""}${c.google.count} ads` : c.google.status === "no_ads" ? "no ads shown in the window" : "not fetched"}`);
  console.log(`Saved to mainokset.json. Spent now: $${spent.toFixed(3)}. The source gives no ad texts: the format, the dates and a link to each ad.`);
}
