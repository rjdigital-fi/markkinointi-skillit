#!/usr/bin/env node
// Reads the public website of the own company and of every chosen competitor: the front page and the pages that
// say the most about services, prices, customers and the company. Writes sivut/<domain>.json. Node 18+, no dependencies.
//   node site.mjs --dir <work folder> [--max 8] [--only domain.fi] [--pages https://domain.fi/hinnasto,https://...]
// Only public pages are fetched, one at a time, without logging in. Nothing is sent anywhere else.
// A site already read is skipped: pass --only to read one again, --pages to add named pages to it.
import fs from "node:fs";
import path from "node:path";
import { htmlText, htmlMeta, htmlLinks, pickPages, domainOf } from "./core.mjs";

const rest = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) continue;
  const next = rest[i + 1];
  args[rest[i].slice(2)] = next !== undefined && !next.startsWith("--") ? rest[++i] : "true";
}
const dir = path.resolve(args.dir ?? ".");
const briefPath = path.join(dir, "brief.json");
if (!fs.existsSync(briefPath)) { console.error(`brief.json not found in ${dir}`); process.exit(1); }
const brief = JSON.parse(fs.readFileSync(briefPath, "utf8"));
const max = Math.max(0, Math.min(15, Number(args.max ?? 8) || 8));
const only = args.only && args.only !== "true" ? domainOf(args.only) : "";
const extra = args.pages && args.pages !== "true" ? args.pages.split(",").map((s) => s.trim()).filter(Boolean) : [];
const UA = "kilpailijakartoitus-skill (+https://github.com/rjdigital-fi/markkinointi-skillit)";
// Prices and customer stories decide the comparison, so those pages are read first when the site has them.
const FIRST = /hinna|hinta|pricing|price|paketit|referens|asiakas|case|tarina|customers/i;

async function get(url) {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,*/*;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return { url: res.url, text: (await res.text()).slice(0, 1_500_000) };
}
const page = (url, html) => ({ url, ...htmlMeta(html), text: htmlText(html).slice(0, 8000) });

const sites = [{ name: brief.company, domain: domainOf(brief.domain) }, ...(brief.competitors ?? []).map((c) => ({ name: c.name, domain: domainOf(c.domain) }))].filter((s) => s.domain && (!only || s.domain === only));
if (!sites.length) { console.error(only ? `${only} is not the own domain or a chosen competitor in brief.json.` : "brief.json has no domain."); process.exit(1); }
const outDir = path.join(dir, "sivut");
fs.mkdirSync(outDir, { recursive: true });

for (const s of sites) {
  const file = path.join(outDir, `${s.domain}.json`);
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
  if (old && !only) { console.log(`${s.domain}: already read (${old.pages.length} pages), skipped`); continue; }
  const pages = [];
  const failed = [];
  let links = [];
  try {
    const home = await get(`https://${s.domain}`);
    pages.push(page(home.url, home.text));
    const all = htmlLinks(home.text, home.url);
    const first = all.filter((u) => FIRST.test(u)).slice(0, 4);
    links = [...new Set([...first, ...pickPages(all, max)])].slice(0, max);
  } catch (err) {
    failed.push({ url: `https://${s.domain}`, error: err.message });
  }
  for (const url of [...new Set([...links, ...extra.filter((u) => domainOf(u) === s.domain || domainOf(u).endsWith("." + s.domain))])]) {
    if (pages.some((p) => p.url === url)) continue;
    try { const p = await get(url); if (!pages.some((x) => x.url === p.url)) pages.push(page(p.url, p.text)); } catch (err) { failed.push({ url, error: err.message }); }
  }
  fs.writeFileSync(file, JSON.stringify({ name: s.name, domain: s.domain, read: new Date().toISOString().slice(0, 10), pages, failed }, null, 2) + "\n");
  console.log(`${s.domain}: ${pages.length} pages read${failed.length ? `, ${failed.length} could not be read` : ""}`);
  for (const p of pages) console.log(`  ${p.url}  ${p.text.split(/\s+/).length} words`);
  if (!pages.length) console.log(`  The site could not be read. Mark it as not read in the report, or ask the owner to save the main pages as text into ${path.join(outDir, s.domain + ".txt")}.`);
}
