#!/usr/bin/env node
// Meta ads (Facebook, Instagram) of the last 30 days from Meta's own Ad Library API. Free, needs the user's own access token.
//   node meta.mjs check --dir <work folder>                 is the token set and does Meta accept it
//   node meta.mjs pages --dir <work folder>                 which Facebook pages advertise under each company's name
//   node meta.mjs fetch --dir <work folder>                 ads of the pages given in brief.json  → mainokset.json
// The token comes from the environment: META_AD_LIBRARY_TOKEN. Never write it into a file or the chat.
// "pages" searches by name and only suggests: the page id of each company is confirmed and written into brief.json
// ("meta_page_id" on the brief and on each competitor) before "fetch". Node 18+, no dependencies.
// Nothing that carries the token is saved: the API's ad_snapshot_url is dropped and each ad links to the public library.
import fs from "node:fs";
import path from "node:path";
import { domainOf, windowOf, summarizeMetaAds, withoutTokens } from "./core.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) continue;
  const next = rest[i + 1];
  args[rest[i].slice(2)] = next !== undefined && !next.startsWith("--") ? rest[++i] : "true";
}
if (!["check", "pages", "fetch"].includes(cmd)) {
  console.error("Usage: node meta.mjs check|pages|fetch --dir <work folder>");
  process.exit(1);
}
const dir = path.resolve(args.dir ?? ".");
const briefPath = path.join(dir, "brief.json");
if (!fs.existsSync(briefPath)) { console.error(`brief.json not found in ${dir}`); process.exit(1); }
const brief = JSON.parse(fs.readFileSync(briefPath, "utf8"));
const token = process.env.META_AD_LIBRARY_TOKEN;
if (!token) {
  console.error("META_AD_LIBRARY_TOKEN is not set. Without it Meta ads are marked as not fetched in the report.\nSet the token in the environment, see SKILL.md \"Meta's Ad Library\". Never write it into a file or the chat.");
  process.exit(2);
}
const version = String(args.version ?? process.env.META_GRAPH_VERSION ?? "v27.0");
const country = String(args.country ?? brief.market?.country ?? "FI").toUpperCase();
const win = windowOf(args.today, brief.days ?? 30);
const FIELDS = "id,ad_creation_time,ad_delivery_start_time,ad_delivery_stop_time,ad_creative_bodies,ad_creative_link_titles,ad_creative_link_captions,ad_creative_link_descriptions,page_id,page_name,publisher_platforms,languages";
const companies = [{ name: brief.company, domain: domainOf(brief.domain), page: brief.meta_page_id }, ...(brief.competitors ?? []).map((c) => ({ name: c.name, domain: domainOf(c.domain), page: c.meta_page_id }))].filter((c) => c.domain);

/** One request to ads_archive. The token goes in the Authorization header, so it is in no address or log. */
async function archive(params, pages = 1) {
  const rows = [];
  let url = `https://graph.facebook.com/${version}/ads_archive?` + new URLSearchParams({ ad_reached_countries: JSON.stringify([country]), ad_type: "ALL", limit: "100", ...params });
  for (let i = 0; i < pages && url; i++) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30000) });
    const json = await res.json().catch(() => ({}));
    if (json.error) {
      const e = json.error;
      const hint = e.code === 190 ? "The token is not valid or has run out: make a new one." : e.code === 613 || e.code === 4 ? "Meta's rate limit: wait a while and run again." : e.code === 10 || e.code === 200 || e.code === 2332002 ? "The account has no access to the Ad Library API yet: finish the identity confirmation and accept the terms, see SKILL.md." : "";
      throw new Error(`Meta error ${e.code ?? res.status}: ${String(e.message ?? "").replace(/access_token=[^&\s"]+/g, "access_token=…")}${hint ? `\n${hint}` : ""}`);
    }
    rows.push(...(json.data ?? []));
    const nextUrl = json.paging?.next;
    // The "next" address repeats the token as a parameter: take it out, the header carries it.
    url = nextUrl ? nextUrl.replace(/([?&])access_token=[^&]+&?/, "$1").replace(/[?&]$/, "") : "";
  }
  return rows;
}

try {
  if (cmd === "check") {
    await archive({ search_terms: brief.company, fields: "id,page_name", limit: "1" });
    console.log(`Meta's Ad Library API answers (Graph API ${version}, country ${country}). The token works.`);
  }

  if (cmd === "pages") {
    console.log(`Pages that have shown ads in ${country} under each name. Pick the company's own page and write its id as "meta_page_id" in brief.json:`);
    for (const c of companies) {
      const rows = await archive({ search_terms: c.name, ad_active_status: "ALL", fields: "page_id,page_name" }, 2);
      const count = new Map();
      for (const r of rows) if (r.page_id) count.set(r.page_id, { name: r.page_name, n: (count.get(r.page_id)?.n ?? 0) + 1 });
      const list = [...count].sort((a, b) => b[1].n - a[1].n).slice(0, 5);
      console.log(`\n${c.name} (${c.domain})${c.page ? `  · in brief.json: ${c.page}` : ""}`);
      console.log(list.length ? list.map(([id, v]) => `  ${id}  ${v.name}  (${v.n} ads found)`).join("\n") : "  no advertising page found with this name: check the page name by hand at facebook.com/ads/library, or leave Meta as \"no page found\"");
    }
  }

  if (cmd === "fetch") {
    const file = path.join(dir, "mainokset.json");
    const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    out.window = win;
    out.country = country;
    out.companies ??= [];
    const rawDir = path.join(dir, "raw");
    fs.mkdirSync(rawDir, { recursive: true });
    const today = new Date().toISOString().slice(0, 10);
    for (const c of companies) {
      let row = out.companies.find((x) => domainOf(x.domain) === c.domain);
      if (!row) out.companies.push((row = { domain: c.domain }));
      if (!c.page) { row.meta = { status: "not_fetched", reason: "no page id in brief.json" }; console.log(`  ${c.domain}: no meta_page_id in brief.json, not fetched`); continue; }
      const rows = await archive({ search_page_ids: JSON.stringify([String(c.page)]), ad_active_status: "ALL", ad_delivery_date_min: win.from, ad_delivery_date_max: win.to, fields: FIELDS }, 2);
      fs.writeFileSync(path.join(rawDir, `meta-${c.domain}.json`), JSON.stringify(withoutTokens(rows)));
      const sum = summarizeMetaAds(rows, win);
      row.meta = { ...sum, page_id: String(c.page), capped: rows.length >= 200, fetched: today, source: "Meta Ad Library API" };
      console.log(`  ${c.domain}: ${sum.count ? `${sum.count} ads` : "no ads shown in the window"}${sum.page_name ? ` (${sum.page_name})` : ""}`);
    }
    out.companies.sort((a, b) => companies.findIndex((c) => c.domain === domainOf(a.domain)) - companies.findIndex((c) => c.domain === domainOf(b.domain)));
    fs.writeFileSync(file, JSON.stringify(out, null, 2));
    console.log(`Saved to mainokset.json (${win.from} to ${win.to}).`);
  }
} catch (err) {
  console.error(String(err?.message ?? err));
  process.exit(1);
}
