// The engine of the content gap mapping: reads sitemaps, sorts pages into topics by the rules the agent wrote,
// and counts which topics the own site lacks. Pure functions, no Node imports and no network, so the same file
// runs in a script, on a server and in a browser.

export const ENGINES = { chatgpt: "ChatGPT", gemini: "Gemini", aimode: "Google AI Mode", perplexity: "Perplexity", claude: "Claude", copilot: "Copilot" };
export const engineLabel = (id) => ENGINES[id] ?? String(id ?? "").replace(/^./, (c) => c.toUpperCase());

/** Host of a URL or a bare domain, lower case, without www. Returns "" when nothing usable is given. */
export function domainOf(value) {
  const s = String(value ?? "").trim().toLowerCase();
  if (!s) return "";
  const m = s.replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").match(/^[a-z0-9äöå.-]+\.[a-z]{2,}/);
  return m ? m[0].replace(/\.$/, "") : "";
}

/** The part of a site to read, when only one folder of a domain is the company's site in this market:
 *  "big.com/fi-fi" → "/fi-fi". Returns "" for a whole domain. */
export function partOf(value) {
  const s = String(value ?? "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[?#].*$/, "");
  const i = s.indexOf("/");
  const p = i < 0 ? "" : s.slice(i).replace(/\/+$/, "");
  return p === "/" ? "" : p;
}
/** True when the page is inside the part ("/fi-fi" matches /fi-fi and /fi-fi/x, not /fi-fix). */
export const inPart = (url, part) => { if (!part) return true; const p = pathOf(url); return p === part || p.startsWith(part + "/"); };
/** The own site first, then the competitors: [{ name, domain, part, own }]. */
export const sitesOf = (brief) => [{ name: brief.company, domain: domainOf(brief.domain), part: partOf(brief.domain), own: true }, ...(brief.competitors ?? []).map((c) => ({ name: c.name || domainOf(c.domain), domain: domainOf(c.domain), part: partOf(c.domain) }))].filter((s) => s.domain);

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", auml: "ä", ouml: "ö", aring: "å", Auml: "Ä", Ouml: "Ö", Aring: "Å", euro: "€", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", copy: "©", shy: "" };
export const decode = (s) => String(s).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m);

/** The title of a page: <title>, else the first <h1>. */
export function htmlTitle(html) {
  const strip = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  return (t && strip(t[1])) || (h && strip(h[1])) || "";
}

/** Takes the site's own name off the end of its page titles ("Guide to X - Company" → "Guide to X"), so that the name
 *  neither fills the report nor matches a topic on every page. An ending is the site's name when at least half of the
 *  site's titles (and at least three) end with it. titles: { url: title } → the same shape. */
export function cleanTitles(titles) {
  const SEP = /\s+[-|–—·/:]\s+/g;
  const tail = (t) => { const m = [...String(t).matchAll(SEP)].pop(); return m ? { at: m.index, end: String(t).slice(m.index + m[0].length).trim().toLowerCase() } : null; };
  const host = (u) => pageKey(u).split("/")[0];
  const seen = new Map();
  for (const [u, t] of Object.entries(titles ?? {})) {
    const h = host(u), x = tail(t);
    if (!seen.has(h)) seen.set(h, { n: 0, ends: new Map() });
    const s = seen.get(h);
    s.n += 1;
    if (x?.end) s.ends.set(x.end, (s.ends.get(x.end) ?? 0) + 1);
  }
  const out = {};
  for (const [u, t] of Object.entries(titles ?? {})) {
    const s = seen.get(host(u));
    let text = String(t);
    for (let x = tail(text); x && x.at > 0 && (s.ends.get(x.end) ?? 0) >= Math.max(3, s.n / 2); x = tail(text)) text = text.slice(0, x.at).trim();
    out[u] = text;
  }
  return out;
}

// ---------- sitemaps ----------

/** Sitemap addresses named in robots.txt. */
export const robotsSitemaps = (txt) => [...String(txt).matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);

/** One sitemap file: either an index (addresses of more sitemaps) or a list of pages with their last change date. */
export function parseSitemap(xml) {
  const text = String(xml);
  const val = (block, tag) => { const m = block.match(new RegExp(`<${tag}\\b[^>]*>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${tag}>`, "i")); return m ? decode(m[1].trim()) : ""; };
  const blocks = (tag) => [...text.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "gi"))].map((m) => m[1]);
  if (/<sitemapindex\b/i.test(text)) return { sitemaps: blocks("sitemap").map((b) => val(b, "loc")).filter(Boolean), urls: [] };
  if (/<urlset\b/i.test(text)) return { sitemaps: [], urls: blocks("url").map((b) => ({ url: val(b, "loc"), lastmod: val(b, "lastmod").slice(0, 10) })).filter((u) => u.url) };
  // A plain text sitemap: one address per line.
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^https?:\/\/\S+$/.test(l));
  return { sitemaps: [], urls: lines.map((url) => ({ url, lastmod: "" })) };
}

const FILE = /\.(jpe?g|png|gif|webp|svg|pdf|zip|mp4|mp3|docx?|xlsx?|pptx?|xml|json|css|js|ico)$/i;

/** One key per page whatever way its address is written: host without www, path without the last slash, no query. */
export function pageKey(url) {
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(url) ? url : `https://${url}`);
    let p = u.pathname.replace(/\/+$/, "");
    try { p = decodeURIComponent(p); } catch {}
    return u.hostname.toLowerCase().replace(/^www\./, "") + p.toLowerCase();
  } catch { return ""; }
}
export const pathOf = (url) => { const k = pageKey(url); const i = k.indexOf("/"); return i < 0 ? "/" : k.slice(i); };
export const onSite = (url, domain) => { const h = pageKey(url).split("/")[0]; return h === domain || h.endsWith("." + domain); };

/** Pages of one site out of raw sitemap rows: own domain only, no files, each page once. */
export function cleanUrls(rows, domain, part = "") {
  const seen = new Map();
  for (const r of rows) {
    const key = pageKey(r.url);
    if (!key || !onSite(r.url, domain) || !inPart(r.url, part) || FILE.test(key)) continue;
    const old = seen.get(key);
    if (!old) seen.set(key, { url: r.url.split("#")[0], lastmod: r.lastmod || "" });
    else if (r.lastmod > old.lastmod) old.lastmod = r.lastmod;
  }
  return [...seen.values()];
}

// ---------- topics ----------

const rule = (p) => {
  const s = String(p).trim();
  if (s.startsWith("re:")) { const re = new RegExp(s.slice(3), "i"); return (t) => re.test(t); }
  const low = s.toLowerCase();
  return (t) => t.includes(low);
};

/**
 * Compiles aiheet.json. Each topic has `match`: words looked for in the page's path and title (lower case,
 * "re:" starts a regular expression). The first topic that matches wins, so put the narrow topics first.
 * `exclude` drops pages from the whole count (other language versions, tag pages), `other` names the pages that are not content.
 */
export function topicRules(file) {
  const topics = (file?.topics ?? []).map((t) => ({ topic: String(t.topic), tests: (t.match ?? []).map(rule) })).filter((t) => t.topic && t.tests.length);
  const exclude = (file?.exclude ?? []).map(rule);
  const other = (file?.other ?? []).map(rule);
  return {
    names: topics.map((t) => t.topic),
    /** → topic name, "" for other pages, null for excluded pages, undefined when no rule matched. `home` is the folder of a site read in part: its front page. */
    of(path, title = "", home = "") {
      const text = `${path} ${String(title).toLowerCase()}`;
      if (exclude.some((f) => f(text))) return null;
      if (path === "/" || path === "" || (home && path === home)) return "";
      const hit = topics.find((t) => t.tests.some((f) => f(text)));
      if (hit) return hit.topic;
      return other.some((f) => f(text)) ? "" : undefined;
    },
  };
}

/** The rule of the mapping, in one place. */
export const GAP = { minCompetitors: 2, thinFactor: 5 };
export function kindOf(mine, others) {
  const withPage = others.filter((n) => n > 0).length;
  const max = Math.max(0, ...others);
  if (mine === 0) return withPage >= GAP.minCompetitors ? "missing" : withPage === 1 ? "single" : "none";
  if (withPage === 0) return "ownonly";
  return withPage >= GAP.minCompetitors && mine * GAP.thinFactor <= max ? "thin" : "shared";
}

// ---------- the traffic estimate ----------

// DataForSEO's figure (rank × monthly searches × average click share, Google's organic results) is turned into
// a range from half to double and rounded, so that nobody reads it as a measured number. Change the formula here.
export const RANGE = { low: 0.5, high: 2, floor: 20 };
const round = (n) => (n < 100 ? Math.round(n / 10) * 10 : n < 1000 ? Math.round(n / 50) * 50 : Math.round(n / 100) * 100);
/** → null (no data), { under: 20 } or { low, high }. */
export function trafficRange(etv) {
  if (etv == null || !(etv > 0)) return null;
  if (etv < RANGE.floor) return { under: RANGE.floor };
  return { low: round(etv * RANGE.low), high: round(etv * RANGE.high) };
}

// ---------- AI answers ----------

function collect(node, keys, out = []) {
  if (Array.isArray(node)) for (const x of node) collect(x, keys, out);
  else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) { if (keys.includes(k) && typeof v === "string") out.push(v); else collect(v, keys, out); }
  return out;
}
/** Turns one raw DataForSEO result into the common answer shape: { engine, text, sources: [{ url, title }] }. */
export function parseDataforseo(engine, json) {
  const r = json?.tasks?.[0]?.result?.[0] ?? json?.result?.[0] ?? json ?? {};
  let text = "";
  let sources = [];
  if (engine === "aimode") {
    const ao = (r.items ?? []).find((i) => i.type === "ai_overview") ?? {};
    text = ao.markdown ?? "";
    sources = (ao.references ?? []).map((s) => ({ url: s.url, title: s.title ?? s.source ?? "" }));
  } else if (engine === "perplexity") {
    text = (r.items ?? []).flatMap((i) => (i.sections ?? []).map((s) => s.text ?? "")).join("\n\n");
    sources = [...new Set(collect(r.items ?? [], ["url"]))].map((url) => ({ url, title: "" }));
  } else {
    text = r.markdown ?? "";
    sources = (r.sources ?? []).map((s) => ({ url: s.url, title: s.title ?? "" }));
  }
  return { engine, text, sources: sources.filter((s) => s.url) };
}
/** Source addresses of an answer saved by this skill, by the tekoalynakyvyys or kilpailijakartoitus skill, or by another tool. */
export const sourceUrls = (a) => [...new Set((a?.sources ?? a?.citations ?? []).map((s) => (typeof s === "string" ? s : s?.url ?? "")).filter((u) => /^https?:\/\//.test(u)))];

// ---------- the count ----------

const DAY = 86400000;

/**
 * Counts everything into the result the report is built from.
 * sitemaps: { domain: { status, urls: [{ url, lastmod }], capped } }   topics: aiheet.json
 * traffic: { domain: { etv, keywords } }   pageTraffic: { domain: [{ url, etv }] }
 * links: { domains: { domain: n }, pages: { url: n } }   titles: { url: title }   answers: []
 */
export function analyze(brief, { sitemaps = {}, topics: topicFile = {}, traffic = null, pageTraffic = null, links = null, titles = {}, answers = [], today, costUsd = null } = {}) {
  const date = today ?? new Date().toISOString().slice(0, 10);
  const all = sitesOf(brief);
  const read = (s) => sitemaps[s.domain]?.status === "ok" && sitemaps[s.domain].urls?.length > 0;
  if (!all[0]?.own || !read(all[0])) throw new Error("The own site's pages are not read. Run sitemap.mjs, or save the page addresses into sivukartat/<domain>.txt.");
  const notRead = all.filter((s) => !read(s)).map((s) => ({ name: s.name, domain: s.domain, reason: sitemaps[s.domain]?.reason ?? "sitemap not read" }));
  const sites = all.filter(read);
  if (sites.length < 2) throw new Error("No competitor's pages are read.");
  const rules = topicRules(topicFile);
  const titleOf = new Map(Object.entries(cleanTitles(titles)).map(([u, t]) => [pageKey(u), t]));
  const rdOf = new Map(Object.entries(links?.pages ?? {}).map(([u, n]) => [pageKey(u), Number(n)]));
  const yearAgo = new Date(new Date(date).getTime() - 365 * DAY).toISOString().slice(0, 10);

  const counts = new Map(rules.names.map((t) => [t, { pages: sites.map(() => 0), etv: 0, ai: 0, best: null }]));
  const other = sites.map(() => 0);
  const unmatched = [];
  const pages = []; // every competitor page with a topic, for the page lists
  sites.forEach((s, i) => {
    const sm = sitemaps[s.domain];
    const byKey = new Map();
    for (const u of sm.urls) {
      const key = pageKey(u.url);
      const topic = rules.of(pathOf(u.url), titleOf.get(key) ?? "", s.part);
      if (topic === null) continue;
      byKey.set(key, { site: s.name, own: !!s.own, url: u.url, path: pathOf(u.url), title: titleOf.get(key) ?? "", topic: topic ?? "", lastmod: u.lastmod, etv: 0, rd: rdOf.get(key) ?? null, inMap: true });
      if (topic === undefined) unmatched.push({ site: s.domain, path: pathOf(u.url) });
      if (topic) counts.get(topic).pages[i] += 1; else other[i] += 1;
    }
    // Pages DataForSEO knows that the sitemap does not list: counted in traffic, not in the number of pages.
    for (const p of pageTraffic?.[s.domain] ?? []) {
      const key = pageKey(p.url);
      if (!key || !onSite(p.url, s.domain) || !inPart(p.url, s.part)) continue;
      let row = byKey.get(key);
      if (!row) {
        const topic = rules.of(pathOf(p.url), titleOf.get(key) ?? "", s.part);
        if (topic === null) continue;
        byKey.set(key, (row = { site: s.name, own: !!s.own, url: p.url, path: pathOf(p.url), title: titleOf.get(key) ?? "", topic: topic ?? "", lastmod: "", etv: 0, rd: rdOf.get(key) ?? null, inMap: false }));
      }
      row.etv += Number(p.etv) || 0;
    }
    const rows = [...byKey.values()];
    const dated = rows.filter((r) => r.inMap && r.lastmod);
    const days = new Map();
    for (const r of dated) days.set(r.lastmod, (days.get(r.lastmod) ?? 0) + 1);
    // Dates are used only when most pages have one and they are not all the same day (a site that stamps every page on each build).
    const usable = dated.length >= rows.filter((r) => r.inMap).length / 2 && Math.max(0, ...days.values()) <= dated.length * 0.8;
    s.urls = rows.filter((r) => r.inMap).length;
    s.new12 = usable ? dated.filter((r) => r.lastmod >= yearAgo).length : null;
    s.capped = !!sm.capped;
    s.etv = traffic ? traffic[s.domain]?.etv ?? null : null;
    s.rd = links?.domains ? links.domains[s.domain] ?? null : null;
    if (!s.own) for (const r of rows) {
      r.front = r.path === "/" || (!!s.part && r.path === s.part);
      pages.push(r);
      if (!r.topic) continue;
      const c = counts.get(r.topic);
      c.etv += r.etv;
      if (r.path !== "/" && (!c.best || r.etv > c.best.etv || (r.etv === c.best.etv && (r.rd ?? 0) > (c.best.rd ?? 0)))) c.best = r;
    }
  });

  // AI answers: in how many answers a competitor's page of the topic was a source.
  const competitors = sites.filter((s) => !s.own);
  for (const a of answers) {
    const hit = new Set();
    for (const u of sourceUrls(a)) {
      if (!competitors.some((s) => onSite(u, s.domain) && inPart(u, s.part))) continue;
      const t = rules.of(pathOf(u), titleOf.get(pageKey(u)) ?? "");
      if (t) hit.add(t);
    }
    for (const t of hit) counts.get(t).ai += 1;
  }

  const ownIdx = sites.findIndex((s) => s.own);
  const brief1 = (r) => ({ site: r.site, path: r.path, title: r.title, topic: r.topic, etv: Math.round(r.etv), rd: r.rd });
  const topics = rules.names.map((name) => {
    const c = counts.get(name);
    const others = c.pages.filter((_, i) => i !== ownIdx);
    const kind = kindOf(c.pages[ownIdx], others);
    return { topic: name, pages: c.pages, kind, etv: Math.round(c.etv), ai: c.ai, ...(c.best && (kind === "missing" || kind === "thin" || kind === "single") ? { example: { site: c.best.site, path: c.best.path, title: c.best.title } } : {}) };
  }).filter((t) => t.kind !== "none");
  const inner = pages.filter((p) => !p.front);
  return {
    date,
    company: brief.company,
    market: brief.market?.label ?? "",
    answers: answers.length,
    hasTraffic: !!traffic,
    hasLinks: !!links?.domains,
    sites: sites.map(({ name, domain, part, own, urls, new12, etv, rd, capped }) => ({ name, domain, ...(part ? { part } : {}), ...(own ? { own: true } : {}), urls, new12, etv: etv == null ? null : Math.round(etv), rd, ...(capped ? { capped: true } : {}) })),
    notRead,
    topics,
    other,
    unmatched: unmatched.length,
    topPages: pageTraffic ? inner.filter((p) => p.etv > 0).sort((a, b) => b.etv - a.etv).slice(0, 8).map(brief1) : [],
    linked: links?.pages ? inner.filter((p) => p.rd > 0).sort((a, b) => b.rd - a.rd).slice(0, 5).map(brief1) : [],
    ...(costUsd != null ? { costUsd: Math.round(costUsd * 100) / 100 } : {}),
    _unmatched: unmatched,
  };
}
