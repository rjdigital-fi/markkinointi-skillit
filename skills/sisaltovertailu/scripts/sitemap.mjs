#!/usr/bin/env node
// Reads the sitemaps of the own site and of every competitor in brief.json. Free, Node 18+, no dependencies.
//   node sitemap.mjs read   --dir <work folder> [--max 3000] [--only domain.fi]     → sivukartat/<domain>.json
//   node sitemap.mjs list   --dir <work folder> [--only domain.fi]                  prints the pages by folder, for writing aiheet.json
//   node sitemap.mjs titles --dir <work folder> [--per-site 60] [--urls url,url]    → otsikot.json (page titles)
// The sitemap is found from robots.txt, else from /sitemap.xml, /sitemap_index.xml and /wp-sitemap.xml.
// A site without a readable sitemap is marked as not read. To add it by hand, save its page addresses one per
// line into sivukartat/<domain>.txt and run `read` again. Only public files are fetched, without logging in.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { domainOf, sitesOf, inPart, parseSitemap, robotsSitemaps, cleanUrls, pageKey, pathOf, onSite, htmlTitle } from "./core.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) continue;
  const next = rest[i + 1];
  args[rest[i].slice(2)] = next !== undefined && !next.startsWith("--") ? rest[++i] : "true";
}
if (!["read", "list", "titles"].includes(cmd)) { console.error("Usage: node sitemap.mjs read|list|titles --dir <work folder>"); process.exit(1); }
const dir = path.resolve(args.dir ?? ".");
const briefPath = path.join(dir, "brief.json");
if (!fs.existsSync(briefPath)) { console.error(`brief.json not found in ${dir}. Write it first, see SKILL.md step 1.`); process.exit(1); }
const brief = JSON.parse(fs.readFileSync(briefPath, "utf8"));
const only = args.only && args.only !== "true" ? domainOf(args.only) : "";
const sites = sitesOf(brief).filter((s) => !only || s.domain === only);
if (!sites.length) { console.error(only ? `${only} is not the own domain or a competitor in brief.json.` : "brief.json has no domain."); process.exit(1); }
const outDir = path.join(dir, "sivukartat");
const UA = "sisaltovertailu-skill (+https://github.com/rjdigital-fi/markkinointi-skillit)";
const today = new Date().toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/xml,text/xml,text/plain,text/html;q=0.8,*/*;q=0.5" }, redirect: "follow", signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let buf = Buffer.from(await res.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  return buf.subarray(0, 60_000_000).toString("utf8");
}

async function readSite(s, max) {
  const listFile = path.join(outDir, `${s.domain}.txt`);
  if (fs.existsSync(listFile)) {
    const urls = cleanUrls(parseSitemap(fs.readFileSync(listFile, "utf8")).urls, s.domain, s.part);
    return { status: urls.length ? "ok" : "not_read", reason: urls.length ? "" : "the list file has no page of this site", sources: [`${s.domain}.txt (list saved by hand)`], urls };
  }
  let start = [];
  let reason = "";
  for (const host of [`https://${s.domain}`, `https://www.${s.domain}`]) {
    try { start = robotsSitemaps(await get(`${host}/robots.txt`)); if (start.length) break; } catch (err) { reason = `robots.txt: ${err.message}`; }
  }
  const guesses = ["/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml"].flatMap((p) => [`https://${s.domain}${p}`, `https://www.${s.domain}${p}`]);
  const queue = start.length ? [...start] : [];
  const done = new Set();
  const sources = [];
  const rows = [];
  const take = async (url) => {
    if (done.has(url) || done.size >= 60) return false;
    done.add(url);
    try {
      const parsed = parseSitemap(await get(url));
      if (!parsed.sitemaps.length && !parsed.urls.length) { reason = `${url}: not a sitemap`; return false; }
      sources.push(url);
      queue.push(...parsed.sitemaps);
      rows.push(...parsed.urls);
      return true;
    } catch (err) { reason = `${url}: ${err.message}`; return false; }
  };
  if (!queue.length) for (const g of guesses) if (await take(g)) break;
  while (queue.length && rows.length < max * (s.part ? 30 : 3)) { await take(queue.shift()); await sleep(150); }
  const urls = cleanUrls(rows, s.domain, s.part);
  if (!urls.length) return { status: "not_read", reason: rows.length && s.part ? `the sitemap has no page under ${s.part}` : reason || "no sitemap found", sources, urls: [] };
  return { status: "ok", reason: "", sources, urls: urls.slice(0, max), ...(urls.length > max ? { capped: true, found: urls.length } : {}) };
}

if (cmd === "read") {
  fs.mkdirSync(outDir, { recursive: true });
  const max = Math.max(50, Math.min(20000, Number(args.max ?? brief.maxUrls ?? 3000) || 3000));
  for (const s of sites) {
    const r = await readSite(s, max);
    fs.writeFileSync(path.join(outDir, `${s.domain}.json`), JSON.stringify({ name: s.name, domain: s.domain, ...(s.part ? { part: s.part } : {}), read: today, ...r }, null, 2) + "\n");
    if (r.status === "ok") console.log(`${s.domain}${s.part}: ${r.urls.length} pages${r.capped ? ` (the sitemap has ${r.found}, the first ${max} are kept: raise --max to read more)` : ""}, ${r.urls.filter((u) => u.lastmod).length} with a date, from ${r.sources.length} file${r.sources.length === 1 ? "" : "s"}`);
    else console.log(`${s.domain}: NOT READ (${r.reason}). Mark it as not read, or save its page addresses one per line into ${path.join("sivukartat", s.domain + ".txt")} and run read again.`);
  }
  process.exit(0);
}

const load = (s) => { const f = path.join(outDir, `${s.domain}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null; };

if (cmd === "list") {
  // A compact view for the agent: every site's pages grouped by the first folder of the path.
  for (const s of sites) {
    const sm = load(s);
    if (!sm || sm.status !== "ok") { console.log(`\n# ${s.domain}: not read`); continue; }
    const groups = new Map();
    for (const u of sm.urls) { const p = pathOf(u.url); const seg = p.split("/")[1] ?? ""; const g = p.split("/").length > 2 ? `/${seg}/` : "/"; groups.set(g, [...(groups.get(g) ?? []), p]); }
    console.log(`\n# ${s.domain}: ${sm.urls.length} pages`);
    for (const [g, paths] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
      const show = Number(args.show ?? 40);
      console.log(`${g}  (${paths.length})`);
      for (const p of paths.slice(0, show)) console.log(`  ${p}`);
      if (paths.length > show) console.log(`  ... ${paths.length - show} more (--show ${paths.length} prints all)`);
    }
  }
  process.exit(0);
}

if (cmd === "titles") {
  const file = path.join(dir, "otsikot.json");
  const titles = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  const have = new Set(Object.keys(titles).map(pageKey));
  const perSite = Math.max(0, Math.min(500, Number(args["per-site"] ?? 60)));
  const named = args.urls && args.urls !== "true" ? args.urls.split(",").map((u) => u.trim()).filter(Boolean) : [];
  const readJson = (f) => (fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) : null);
  const traffic = readJson("sivuliikenne.json") ?? {};
  const links = readJson("linkit.json")?.pages ?? {};
  await Promise.all(sites.map(async (s) => {
    const sm = load(s);
    // First the pages that will be named in the report: those with traffic or links, then the rest of the sitemap.
    const withTraffic = (traffic[s.domain] ?? []).filter((p) => inPart(p.url, s.part)).slice().sort((a, b) => b.etv - a.etv).map((p) => p.url);
    const withLinks = Object.entries(links).filter(([u]) => onSite(u, s.domain) && inPart(u, s.part)).sort((a, b) => b[1] - a[1]).map(([u]) => u);
    const order = [...named.filter((u) => onSite(u, s.domain)), ...(named.length ? [] : [...withTraffic.slice(0, perSite), ...withLinks.slice(0, 10), ...(sm?.urls ?? []).map((u) => u.url)])];
    const todo = [];
    for (const u of order) { const k = pageKey(u); if (k && !have.has(k) && !todo.some((x) => pageKey(x) === k)) todo.push(u); if (!named.length && todo.length >= perSite) break; }
    let ok = 0;
    const failed = {};
    for (const u of todo) {
      try { const t = htmlTitle((await get(u)).slice(0, 400_000)); if (t) { titles[u] = t; ok++; } else failed["no title"] = (failed["no title"] ?? 0) + 1; }
      catch (err) { const why = err?.cause?.code ?? err?.message ?? "error"; failed[why] = (failed[why] ?? 0) + 1; }
      await sleep(250);
    }
    const why = Object.entries(failed).map(([k, n]) => `${n} × ${k}`).join(", ");
    console.log(`${s.domain}: ${ok} of ${todo.length} titles read${why ? ` (not read: ${why})` : ""}`);
  }));
  fs.writeFileSync(file, JSON.stringify(titles, null, 2) + "\n");
  console.log(`Saved ${Object.keys(titles).length} titles to otsikot.json.`);
}
