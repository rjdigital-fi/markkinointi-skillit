#!/usr/bin/env node
// Meta and LinkedIn ads of the last 30 days through SearchApi (searchapi.io), a paid data service that reads
// the public ad libraries. The route for a user who chose "a paid API tool" in step 5 of SKILL.md.
//   node searchapi.mjs check --dir <work folder>     is the key set, and how many searches are left (free)
//   node searchapi.mjs pages --dir <work folder>     which Facebook pages go by each company's name (1 search per company)
//   node searchapi.mjs fetch --dir <work folder>     Meta and LinkedIn ads of each company  → mainokset.json
// The key comes from the environment: SEARCHAPI_API_KEY. Never write it into a file or the chat.
// "pages" only suggests: the page id of each company is confirmed and written into brief.json ("meta_page_id" on
// the brief and on each competitor) before "fetch". LinkedIn is searched by the plain company name, or by
// "linkedin_id" (the number in a linkedin.com/company/<id> link) when brief.json has it.
// One search is one credit: "fetch" makes at most two per company. Raw responses are cached in <dir>/raw, so a
// rerun is free. Node 18+, no dependencies.
import fs from "node:fs";
import path from "node:path";
import { domainOf, windowOf } from "./core.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) continue;
  const next = rest[i + 1];
  args[rest[i].slice(2)] = next !== undefined && !next.startsWith("--") ? rest[++i] : "true";
}
if (!["check", "pages", "fetch"].includes(cmd)) {
  console.error("Usage: node searchapi.mjs check|pages|fetch --dir <work folder>");
  process.exit(1);
}
const dir = path.resolve(args.dir ?? ".");
const briefPath = path.join(dir, "brief.json");
if (!fs.existsSync(briefPath)) { console.error(`brief.json not found in ${dir}`); process.exit(1); }
const brief = JSON.parse(fs.readFileSync(briefPath, "utf8"));
const key = process.env.SEARCHAPI_API_KEY;
if (!key) {
  console.error("SEARCHAPI_API_KEY is not set. Without it Meta and LinkedIn ads are marked as not fetched in the report.\nSet the key in the environment, see SKILL.md \"A paid API tool\". Never write it into a file or the chat.");
  process.exit(2);
}
const country = String(args.country ?? brief.market?.country ?? "FI").toUpperCase();
const win = windowOf(args.today, brief.days ?? 30);
const rawDir = path.join(dir, "raw");

/** The name without the legal form: the ad libraries find "Yritys", not "Yritys Oy". */
const plainName = (name) =>
  String(name ?? "")
    .replace(/[,\s]+(oyj|oy|ab|ky|ay|osk|tmi|ry|rf|as|aps|a\/s|oü|ltd|inc|gmbh|llc)\.?(?=[,\s]|$)/gi, " ")
    .replace(/^(oy|ab|as|oü)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
const companies = [
  { name: brief.company, domain: domainOf(brief.domain), page: brief.meta_page_id, linkedin: brief.linkedin_id },
  ...(brief.competitors ?? []).map((c) => ({ name: c.name, domain: domainOf(c.domain), page: c.meta_page_id, linkedin: c.linkedin_id })),
].filter((c) => c.domain);

let searches = 0;
/** One search, cached in raw/ by its parameters. */
async function search(label, params) {
  fs.mkdirSync(rawDir, { recursive: true });
  const file = path.join(rawDir, `searchapi-${label}.json`);
  if (fs.existsSync(file) && args.fresh !== "true") {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    if (JSON.stringify(saved.params) === JSON.stringify(params)) return saved.json;
  }
  searches++;
  const res = await fetch("https://www.searchapi.io/api/v1/search?" + new URLSearchParams(params), { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(60000) });
  const json = await res.json().catch(() => ({}));
  const error = typeof json.error === "string" ? json.error : "";
  // An empty result comes back as an error text from some engines.
  const empty = /didn't return any results|no results/i.test(error);
  if ((!res.ok || error) && !empty) {
    const hint = res.status === 401 ? "The key is not accepted: check SEARCHAPI_API_KEY." : res.status === 429 ? "The searches of this plan are used up, or too many at once: wait or check the account." : "";
    throw new Error(`SearchApi error ${res.status}: ${error}${hint ? `\n${hint}` : ""}`);
  }
  const out = empty ? {} : json;
  fs.writeFileSync(file, JSON.stringify({ params, json: out }));
  return out;
}

const dateOf = (v) => {
  if (typeof v === "number" || /^\d{9,}$/.test(String(v ?? ""))) return new Date(Number(v) * (Number(v) < 1e12 ? 1000 : 1)).toISOString().slice(0, 10);
  return (String(v ?? "").match(/\d{4}-\d{2}-\d{2}/) ?? [""])[0];
};
// A catalogue ad carries a placeholder such as {{product.name}} in place of text: that is not the ad's wording.
const text = (v) => { const t = String((v && typeof v === "object" ? v.text : v) ?? "").replace(/\s+/g, " ").trim(); return t.includes("{{") ? "" : t; };

/** Rows of the Meta ad library → the shape meta.mjs writes, so the report reads both the same way. */
function summarizeMeta(json, pageId) {
  const rows = Array.isArray(json.ads) ? json.ads : [];
  const ads = rows
    .map((r) => {
      const snap = r.snapshot ?? {};
      const id = String(r.ad_archive_id ?? r.id ?? "");
      return {
        id,
        url: id ? `https://www.facebook.com/ads/library/?id=${id}` : "",
        text: text(snap.body) || text(snap.cards?.[0]?.body),
        headline: text(snap.title) || text(snap.cards?.[0]?.title),
        started: dateOf(r.start_date),
        stopped: r.is_active === false ? dateOf(r.end_date) : "",
        platforms: (r.publisher_platform ?? r.publisher_platforms ?? []).map((p) => String(p).toLowerCase()),
        page_id: String(r.page_id ?? pageId),
        page_name: String(r.page_name ?? snap.page_name ?? ""),
      };
    })
    .filter((a) => a.id && (!a.started || a.started <= win.to) && (!a.stopped || a.stopped >= win.from));
  const total = Math.max(Number(json.search_information?.total_results ?? 0) || 0, ads.length);
  const running = ads.filter((a) => !a.stopped).map((a) => a.started).filter(Boolean).sort();
  // The library returns one page of ads per search: the count is the library's own total, the list is that page.
  return { status: total ? "ok" : "no_ads", count: total, capped: false, oldest: running[0] ?? "", page_id: String(pageId), page_name: ads[0]?.page_name ?? "", ads };
}

/** Rows of the LinkedIn ad library. The library matches names loosely, so only rows of this company count. */
function summarizeLinkedin(json, company) {
  const rows = Array.isArray(json.ads) ? json.ads : [];
  const wanted = norm(plainName(company.name));
  const ours = company.linkedin ? rows : rows.filter((r) => norm(r.advertiser?.promotor ?? r.advertiser?.name) === wanted);
  const total = Number(json.search_information?.total_results ?? 0) || 0;
  // When every returned row is the company's own, the library's total is theirs too.
  const count = rows.length && ours.length === rows.length ? Math.max(total, ours.length) : ours.length;
  const ads = ours.map((r) => ({
    id: String(r.id ?? ""),
    url: /^https:\/\/www\.linkedin\.com\/ad-library\//.test(String(r.link ?? "")) ? String(r.link).split("?")[0] : "",
    format: String(r.ad_type ?? "").toLowerCase(),
    text: text(r.content?.headline) || text(r.content?.description),
    advertiser: String(r.advertiser?.promotor ?? r.advertiser?.name ?? ""),
  }));
  const formats = {};
  for (const a of ads) if (a.format) formats[a.format] = (formats[a.format] ?? 0) + 1;
  return { status: count ? "ok" : "no_ads", count, formats, ads };
}

try {
  if (cmd === "check") {
    const res = await fetch("https://www.searchapi.io/api/v1/me", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30000) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`SearchApi error ${res.status}: the key is not accepted. Check SEARCHAPI_API_KEY.`);
    const left = json.account?.remaining_credits ?? json.remaining_credits;
    console.log(`SearchApi answers. The key works.${left !== undefined ? ` Searches left: ${left}.` : ""}`);
    console.log(`This brief: ${companies.length} companies, at most ${companies.length} searches for "pages" and ${companies.length * 2} for "fetch".`);
  }

  if (cmd === "pages") {
    console.log(`Facebook pages by each company's name (${country}). Pick the company's own page and write its id as "meta_page_id" in brief.json:`);
    for (const c of companies) {
      const json = await search(`pages-${c.domain}`, { engine: "meta_ad_library_page_search", q: plainName(c.name), country });
      const list = (json.page_results ?? []).slice(0, 6);
      console.log(`\n${c.name} (${c.domain})${c.page ? `  · in brief.json: ${c.page}` : ""}`);
      console.log(list.length ? list.map((p) => `  ${p.page_id}  ${p.name}${p.page_alias ? `  facebook.com/${p.page_alias}` : ""}${p.ig_username ? `  instagram: ${p.ig_username}` : ""}${p.likes ? `  (${p.likes} likes)` : ""}`).join("\n") : "  no page found with this name: check the page name by hand at facebook.com/ads/library, or leave Meta as \"no page found\"");
    }
    console.log(`\nSearches made now: ${searches}.`);
  }

  if (cmd === "fetch") {
    const file = path.join(dir, "mainokset.json");
    const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    out.window = win;
    out.country = country;
    out.companies ??= [];
    const today = new Date().toISOString().slice(0, 10);
    // LinkedIn takes a range that ends before today.
    const until = new Date(new Date(`${win.to}T12:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10);
    for (const c of companies) {
      let row = out.companies.find((x) => domainOf(x.domain) === c.domain);
      if (!row) out.companies.push((row = { domain: c.domain }));

      if (!c.page) {
        row.meta = { status: "not_fetched", reason: "no page id in brief.json" };
      } else {
        const json = await search(`meta-${c.domain}`, { engine: "meta_ad_library", page_id: String(c.page), country, active_status: "all", start_date: win.from, end_date: win.to });
        row.meta = { ...summarizeMeta(json, c.page), fetched: today, source: "SearchApi (Meta Ad Library)" };
      }

      const li = await search(`linkedin-${c.domain}`, { engine: "linkedin_ad_library", ...(c.linkedin ? { advertiser_id: String(c.linkedin) } : { advertiser: plainName(c.name) }), country, time_period: `${win.from}..${until}` });
      row.linkedin = { ...summarizeLinkedin(li, c), fetched: today, source: "SearchApi (LinkedIn Ad Library)" };

      const say = (v) => (v.status === "not_fetched" ? "not fetched (no meta_page_id)" : v.count ? `${v.count} ads` : "no ads in the window");
      console.log(`  ${c.domain}: Meta ${say(row.meta)}, LinkedIn ${say(row.linkedin)}`);
    }
    out.companies.sort((a, b) => companies.findIndex((c) => c.domain === domainOf(a.domain)) - companies.findIndex((c) => c.domain === domainOf(b.domain)));
    fs.writeFileSync(file, JSON.stringify(out, null, 2));
    console.log(`Saved to mainokset.json (${win.from} to ${win.to}). Searches made now: ${searches} (cached ones cost nothing).`);
  }
} catch (err) {
  console.error(String(err?.message ?? err));
  process.exit(1);
}
