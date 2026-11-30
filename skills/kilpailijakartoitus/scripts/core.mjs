// The engine of the competitor mapping: finds who shows up in the same Google searches and AI answers,
// reads what each company says in AI answers, and counts where each one is seen. Pure functions, no Node imports
// and no network, so the same file runs in a script, on a server and in a browser.

export const ENGINES = {
  chatgpt: { label: "ChatGPT" },
  gemini: { label: "Gemini" },
  aimode: { label: "Google AI Mode" },
  perplexity: { label: "Perplexity" },
  claude: { label: "Claude" },
  copilot: { label: "Copilot" },
};
export const engineLabel = (id) => ENGINES[id]?.label ?? String(id ?? "").replace(/^./, (c) => c.toUpperCase());

/** Host of a URL or a bare domain, lower case, without www. Returns "" when nothing usable is given. */
export function domainOf(value) {
  const s = String(value ?? "").trim().toLowerCase();
  if (!s) return "";
  const m = s.replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").match(/^[a-z0-9äöå.-]+\.[a-z]{2,}/);
  return m ? m[0].replace(/\.$/, "") : "";
}

const LEGAL = /\s+(oy|oyj|ab|ky|ay|tmi|ry|osk|ltd|inc|llc|gmbh|as|aps|oü)\.?$/i;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LETTER = "a-zà-öø-ÿ0-9";

/** Names a company can go by: the given name, the name without its legal form, aliases and the domain. */
export function nameForms(brief) {
  const out = new Set();
  const add = (v) => {
    const s = String(v ?? "").replace(/\s+/g, " ").trim();
    if (s.length >= 2) out.add(s);
  };
  for (const n of [brief.company, ...(brief.aliases ?? [])]) {
    add(n);
    add(String(n ?? "").replace(LEGAL, ""));
  }
  const d = domainOf(brief.domain);
  if (d) add(d);
  return [...out];
}

/** One regex for all name forms. A Finnish case ending after the name still matches ("Yrityksen" needs an alias). */
export function nameRegex(forms) {
  if (!forms.length) return null;
  const alt = [...forms].sort((a, b) => b.length - a.length).map((f) => esc(f).replace(/\s+/g, "[\\s-]?")).join("|");
  return new RegExp(`(^|[^${LETTER}])(${alt})(?=(?:[:'’]?[a-zäö]{1,6})?(?:[^${LETTER}]|$))`, "giu");
}

/** Answer text as a person reads it: link targets, bare URLs and markdown marks removed. */
export function visibleText(md) {
  return String(md ?? "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\\([.\-()!#*_[\]|])/g, "$1")
    .replace(/[*_`#>]+/g, "")
    .replace(/[ \t]+/g, " ");
}

function collect(node, keys, out = []) {
  if (Array.isArray(node)) for (const v of node) collect(v, keys, out);
  else if (node && typeof node === "object")
    for (const [k, v] of Object.entries(node)) {
      if (keys.includes(k) && typeof v === "string") out.push(v);
      else collect(v, keys, out);
    }
  return out;
}

/**
 * Turns one raw DataForSEO result into the common answer shape.
 * engine: chatgpt | gemini (LLM Scraper), aimode (SERP AI Mode), perplexity (LLM Responses).
 */
export function parseDataforseo(engine, json) {
  const r = json?.tasks?.[0]?.result?.[0] ?? json?.result?.[0] ?? json ?? {};
  let text = "";
  let sources = [];
  let searches = [];
  let brands = [];
  if (engine === "aimode") {
    const ao = (r.items ?? []).find((i) => i.type === "ai_overview") ?? {};
    text = ao.markdown ?? "";
    sources = (ao.references ?? []).map((s) => ({ url: s.url, title: s.title ?? s.source ?? "" }));
  } else if (engine === "perplexity") {
    text = (r.items ?? []).flatMap((i) => (i.sections ?? []).map((s) => s.text ?? "")).join("\n\n");
    sources = [...new Set(collect(r.items ?? [], ["url"]))].map((url) => ({ url, title: "" }));
    searches = r.fan_out_queries ?? [];
  } else {
    text = r.markdown ?? "";
    sources = (r.sources ?? []).map((s) => ({ url: s.url, title: s.title ?? "" }));
    searches = r.fan_out_queries ?? [];
    brands = (r.brand_entities ?? []).filter((b) => !b.category || /company|brand|organi|business|product/i.test(b.category)).map((b) => b.markdown ?? b.title).filter(Boolean);
  }
  return normalizeAnswer({ engine, text, sources, searches, brands });
}

/** Fills in the fields every answer has, whatever tool it came from. */
export function normalizeAnswer(a) {
  const seen = new Set();
  const sources = [];
  for (const s of a.sources ?? []) {
    const url = typeof s === "string" ? s : s?.url ?? "";
    const domain = domainOf(typeof s === "string" ? s : s?.domain || url);
    if (!domain) continue;
    const key = url || domain;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({ domain, url, title: typeof s === "string" ? "" : String(s?.title ?? "") });
  }
  return {
    question: String(a.question ?? a.prompt ?? "").trim(),
    engine: String(a.engine ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") === "googleaimode" ? "aimode" : String(a.engine ?? "").toLowerCase().replace(/[^a-z0-9]/g, ""),
    run: Number(a.run) > 0 ? Number(a.run) : 1,
    text: String(a.text ?? a.answer ?? ""),
    sources,
    searches: [...new Set((a.searches ?? []).map((s) => String(s).trim()).filter(Boolean))],
    brands: [...new Set((a.brands ?? []).map((s) => String(s).trim()).filter(Boolean))],
    ...(a.date ? { date: a.date } : {}),
  };
}

/** Is the company named in the answer text, and is its site among the sources? A name only in a link does not count as named. */
export function detect(answer, brief) {
  const text = visibleText(answer.text);
  const re = nameRegex(nameForms(brief));
  const own = domainOf(brief.domain);
  let mentioned = false;
  let quote = "";
  let index = -1;
  if (re) {
    const m = re.exec(text);
    if (m) {
      mentioned = true;
      index = m.index + m[1].length;
      const from = Math.max(text.lastIndexOf("\n", index) + 1, index - 140);
      let to = text.indexOf("\n", index);
      let cut = false;
      if (to < 0 || to - index > 200) {
        cut = index + 200 < text.length;
        to = Math.min(text.length, index + 200);
      }
      quote = text.slice(from, to).replace(/\s+/g, " ").trim();
      if (cut) quote = quote.replace(/\s+\S*$/, "") + "…";
      // A heading or list title with only the name says nothing: take the lines after it along.
      if (quote.replace(/^\s*(?:[-•]|\d+[.)])\s*/, "").length < m[2].length + 25) {
        const rest = text.slice(to, to + 400).split("\n").map((l) => l.replace(/^\s*(?:[-•]|\d+[.)])\s*/, "").trim()).filter(Boolean);
        let more = "";
        for (const l of rest) {
          if (more.length >= 120) break;
          more += (more ? " " : "") + l;
        }
        if (more.length > 260) more = more.slice(0, 260).replace(/\s+\S*$/, "") + "…";
        if (more) quote = `${quote.replace(/[:–—-]\s*$/, "").trim()}: ${more}`;
      }
    }
  }
  const linkDomains = [...String(answer.text ?? "").matchAll(/\]\((https?:\/\/[^)\s]+)/g)].map((m) => domainOf(m[1]));
  const sameSite = (d) => !!own && (d === own || d.endsWith("." + own));
  const citedUrls = (answer.sources ?? []).filter((s) => sameSite(s.domain)).map((s) => s.url || s.domain);
  const cited = citedUrls.length > 0 || linkDomains.some(sameSite);
  return { mentioned, cited, quote, index, citedUrls };
}

// Words that open a bold line in an answer but are not company names.
const NOT_NAMES = new Set(
  ("hinta hinnat hinnoittelu yhteenveto huomio huom vinkki vinkit suositus suositukset kokemus referenssit palvelut palvelu sijainti " +
    "vahvuudet heikkoudet edut haitat plussat miinukset kenelle sopii soveltuu erikoisuus erikoistuminen erikoisosaaminen asiakkaat " +
    "lisätiedot yhteystiedot verkkosivut verkkosivu kotisivut osoite puhelin arvostelut arviot tärkeää muista valintakriteerit " +
    "kriteerit vertailu johtopäätös lopuksi seuraavaksi miksi mitä miten missä milloin kuka paras parhaat pros cons price pricing " +
    "summary note tip best why what how overview conclusion location services strengths focus toimiala koko tyyli lähestymistapa " +
    "fokus kohderyhmä painopiste profiili kuvaus tausta tiimi hintataso laatu nopeus luotettavuus asiakaspalvelu takuu toimitus").split(" "),
);

function cleanName(raw) {
  let s = String(raw ?? "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
  s = s.replace(/^\d+[.)]\s*/, "").replace(/\s*[:–—-]\s*$/, "").replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (s.length < 2 || s.length > 45) return "";
  if (s.split(" ").length > 5) return "";
  if (/[.!?]$/.test(s) && !/\.(fi|com|io|net|org|eu|ai)$/i.test(s)) return "";
  if (!/^[A-ZÅÄÖ0-9]/.test(s) && !/\.[a-z]{2,}$/.test(s)) return "";
  if (NOT_NAMES.has(s.toLowerCase()) || NOT_NAMES.has(s.toLowerCase().split(" ")[0])) return "";
  if (/^\d+([.,]\d+)?\s*(€|eur|e|%|kk|h)?$/i.test(s)) return "";
  // A Finnish compound with a loose hyphen ("Google Ads -optimointi") is a service or a topic, not a company.
  if (/\s-\p{L}/u.test(s)) return "";
  // A heading about companies in general ("Toimistojen tyypit Suomessa") is not a company.
  if (/(^|\s)(suomessa|tyypit|vaihtoehdot|yritykset|toimistot|toimijat|palveluntarjoajat|hinnat|kustannukset|hintaluokat|in finland|companies|agencies|providers|options)(\s|$)/i.test(s) && s.split(" ").length >= 2) return "";
  return s;
}

/** Names that look like companies in one answer, in reading order: the tool's own brand list, or bold and heading text. */
export function candidateNames(answer) {
  const md = String(answer.text ?? "");
  const found = [];
  const push = (raw, index) => {
    const name = cleanName(raw);
    if (name) found.push({ name, index });
  };
  // A tool can hand several names in one string ("Helen, Fortum, Vattenfall").
  for (const b of (answer.brands ?? []).flatMap((x) => String(x).split(/\s*[,;]\s+|\s+\/\s+/))) {
    const at = md.toLowerCase().indexOf(b.toLowerCase());
    push(b, at < 0 ? 1e9 : at);
  }
  if (!(answer.brands ?? []).length) {
    // One bold run can list several names ("Helen, Fortum, Vattenfall").
    for (const m of md.matchAll(/\*\*([^*\n]{2,60})\*\*/g)) for (const part of m[1].split(/\s*[,;]\s+|\s+\/\s+/)) push(part, m.index);
    for (const m of md.matchAll(/^#{2,4}\s+(?:\d+[.)]\s*)?([^\n]{2,60})$/gm)) for (const part of m[1].split(/\s+\/\s+/)) push(part, m.index);
  }
  const seen = new Set();
  return found
    .sort((a, b) => a.index - b.index)
    .filter((f) => {
      const k = keyOf(f.name);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((f) => f.name);
}

/** Same company under slightly different spellings gets one key. */
export function keyOf(name) {
  return String(name ?? "").toLowerCase().replace(LEGAL, "").replace(/\.(fi|com|io|net|org|eu|ai)$/, "").replace(/[^a-zà-öø-ÿ0-9]/g, "");
}

/** Letters without their marks and nothing but letters and digits: "LämpöYkkönen" and "lampoykkonen" meet. */
const fold = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

/** Share as a whole percent, 0 when there is nothing to divide by. */
export const pct = (part, whole) => (whole > 0 ? Math.round((100 * part) / whole) : 0);


// ---------- reading a website ----------
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", auml: "ä", ouml: "ö", aring: "å", Auml: "Ä", Ouml: "Ö", Aring: "Å", euro: "€", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", copy: "©", shy: "" };
export const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m);
const strip = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

export function htmlText(html) {
  const body = html.replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  const main = body.replace(/<(nav|footer|header)\b[\s\S]*?<\/\1>/gi, " ");
  const blocks = main.replace(/<\/(p|div|li|h[1-6]|section|article|tr|br|td|th)>|<br\s*\/?>/gi, "\n").split("\n").map(strip).filter(Boolean);
  return blocks.join("\n");
}
export function htmlMeta(html) {
  const pick = (re) => { const m = html.match(re); return m ? strip(m[1]) : ""; };
  const heads = (tag) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "gi"))].map((m) => strip(m[1])).filter(Boolean);
  return {
    title: pick(/<title[^>]*>([\s\S]*?)<\/title>/i),
    description: pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || pick(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i),
    lang: pick(/<html[^>]+lang=["']([^"']+)["']/i),
    h1: heads("h1").slice(0, 3),
    h2: heads("h2").slice(0, 20),
  };
}
export function htmlLinks(html, base) {
  const host = new URL(base).host.replace(/^www\./, "");
  const out = new Map();
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u;
    try { u = new URL(decode(m[1]), base); } catch { continue; }
    if (!/^https?:$/.test(u.protocol) || u.host.replace(/^www\./, "") !== host) continue;
    if (/\.(pdf|jpe?g|png|webp|svg|zip|xml|ics)$/i.test(u.pathname)) continue;
    u.hash = ""; u.search = "";
    const key = u.href.replace(/\/$/, "");
    if (!out.has(key)) out.set(key, strip(m[2]).slice(0, 80));
  }
  return [...out].map(([url, text]) => ({ url, text }));
}
// Pages that say the most about the business come first: prices, services, about, references, questions, contact.
const PAGE_HINTS = [/hinn|hinta|pric/i, /palvel|service|tuott|product|ratkaisu|solution/i, /meist|yrity|about|tarina|story|tiimi|team/i, /referenss|asiakk|case|customer|työmme|work/i, /ukk|faq|kysy/i, /yhtey|contact/i];
const PAGE_SKIP = /tietosuoj|privacy|rekisteriselos|ev[aä]ste|cookie|ehdot|terms|kirjaudu|login|ostoskori|cart|checkout|\/(en|sv|fi|de)$/i;
export function pickPages(links, max = 7) {
  const score = (l) => { const s = `${l.url} ${l.text}`; const i = PAGE_HINTS.findIndex((re) => re.test(s)); return i < 0 ? 99 : i; };
  const depth = (l) => new URL(l.url).pathname.split("/").filter(Boolean).length;
  const pages = links.filter((l) => new URL(l.url).pathname !== "/" && !PAGE_SKIP.test(new URL(l.url).pathname));
  const hinted = pages.filter((l) => score(l) < 99).sort((a, b) => depth(a) - depth(b) || score(a) - score(b));
  // Many sites name a service page after the service, with no hint word. Free places go to the other pages,
  // the shallowest first and otherwise in the order the site links to them (the menu comes first).
  const rest = pages.filter((l) => score(l) === 99).sort((a, b) => depth(a) - depth(b));
  return [...hinted, ...rest].slice(0, max).map((l) => l.url);
}

// ---------- Google result pages ----------
const sameSite = (d, base) => !!d && !!base && (d === base || d.endsWith("." + base));

/**
 * One raw DataForSEO organic result page → [{ rank, domain, url, title, crumb }], the first ten organic results.
 * Google sometimes hands a redirect (google.com/goto?...) instead of the page address. The site is then read
 * from the breadcrumb, and url stays empty: the report shows the breadcrumb instead of a wrong address.
 */
export function parseSerp(json) {
  const r = json?.tasks?.[0]?.result?.[0] ?? json?.result?.[0] ?? json ?? {};
  const out = [];
  for (const it of r.items ?? []) {
    if (it.type !== "organic") continue;
    let domain = domainOf(it.domain);
    let url = String(it.url ?? "");
    const crumb = String(it.breadcrumb ?? "").replace(/\s+/g, " ").trim();
    if (/^https?:\/\/(www\.)?google\.[a-z.]+\/(goto|url)\?/i.test(url)) {
      url = "";
      domain = domainOf(crumb.split("›")[0]);
    }
    if (!domain) continue;
    out.push({ rank: Number(it.rank_group) > 0 ? Number(it.rank_group) : out.length + 1, domain, url, title: String(it.title ?? ""), crumb });
  }
  return out.sort((a, b) => a.rank - b.rank).slice(0, 10);
}

// ---------- who shows up in the same searches and answers ----------
// Sites that turn up in results but are not companies to compare with. More go to "otherSites" in brief.json.
const OTHER_SITES = ("wikipedia.org facebook.com instagram.com linkedin.com youtube.com reddit.com x.com twitter.com tiktok.com pinterest.com " +
  "google.com google.fi apple.com trustpilot.com quora.com medium.com g2.com capterra.com capterra.fi clutch.co finder.fi fonecta.fi asiakastieto.fi " +
  "kauppalehti.fi talouselama.fi tivi.fi suomi24.fi vauva.fi yle.fi hs.fi is.fi iltalehti.fi mtvuutiset.fi yrittajat.fi suomi.fi vero.fi duunitori.fi").split(" ");
const siteLabel = (d) => keyOf(d.split(".").slice(-2)[0]);
const questionText = (q) => String(typeof q === "string" ? q : q?.text ?? "").trim();

/**
 * The list the owner picks from: companies seen most often in the top ten of the checked searches and named in
 * the AI answers. The order is by how often a company is seen, nothing else: it does not say who is good or bad.
 * brief: { company, domain, aliases?, known?: { name: domain }, otherSites?: [domain], notCompetitors?: [domain or name] }
 * Returns { keywords, answers, candidates, more, otherSites }.
 */
export function candidates(brief, serps, rawAnswers = [], max = 10) {
  const own = domainOf(brief.domain);
  const ownKeys = new Set(nameForms(brief).map(keyOf));
  const known = new Map();
  const knownName = new Map();
  for (const [n, d] of Object.entries(brief.known ?? {})) if (domainOf(d)) { known.set(keyOf(n), domainOf(d)); if (!knownName.has(domainOf(d))) knownName.set(domainOf(d), n); }
  for (const c of brief.competitors ?? []) for (const n of [c.name, ...(c.aliases ?? [])]) if (domainOf(c.domain)) known.set(keyOf(n), domainOf(c.domain));
  const dropped = new Set((brief.notCompetitors ?? []).flatMap((x) => [domainOf(x), keyOf(x)]).filter(Boolean));
  const other = [...OTHER_SITES, ...(brief.otherSites ?? []).map(domainOf).filter(Boolean)];
  const answers = rawAnswers.map(normalizeAnswer).filter((a) => a.text.trim());
  const kws = (serps?.keywords ?? []).filter((k) => (k.organic ?? []).length);

  const rows = new Map();
  const row = (key, domain) => {
    if (!rows.has(key)) rows.set(key, { domain, names: new Map(), keywords: [], ai: 0, engines: {}, guessed: false });
    return rows.get(key);
  };
  const labels = new Map();
  const learn = (d) => { if (d && !sameSite(d, own) && !labels.has(siteLabel(d))) labels.set(siteLabel(d), d); };

  for (const k of kws) {
    const seen = new Set();
    for (const o of k.organic) {
      const d = domainOf(o.domain);
      if (!d || o.rank > 10 || sameSite(d, own) || seen.has(d)) continue;
      seen.add(d);
      learn(d);
      row(d, d).keywords.push({ keyword: k.keyword, rank: o.rank });
    }
  }
  for (const a of answers) for (const s of a.sources) learn(s.domain);

  for (const a of answers) {
    const seen = new Set();
    for (const name of candidateNames(a)) {
      const key = keyOf(name);
      if (!key || ownKeys.has(key)) continue;
      let domain = known.get(key) ?? labels.get(key) ?? "";
      let guessed = false;
      if (!domain) {
        // "Wuohi Digital" and wuohi.fi: the first word of the name is often the site. A guess, shown as one.
        const first = keyOf(name.split(" ")[0]);
        if (first.length >= 4 && labels.has(first)) { domain = labels.get(first); guessed = true; }
      }
      const id = domain || `name:${key}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const r = row(id, domain);
      r.ai += 1;
      r.engines[a.engine] = (r.engines[a.engine] ?? 0) + 1;
      r.names.set(name, (r.names.get(name) ?? 0) + 1);
      if (guessed) r.guessed = true;
    }
  }

  const list = [...rows.values()]
    .map((r) => {
      const name = [...r.names].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0]?.[0] ?? knownName.get(r.domain) ?? r.domain;
      const google = r.keywords.length;
      return {
        name,
        domain: r.domain,
        google,
        best: google ? Math.min(...r.keywords.map((k) => k.rank)) : null,
        keywords: r.keywords.sort((a, b) => a.rank - b.rank),
        ai: r.ai,
        engines: r.engines,
        seen: google && r.ai ? "both" : google ? "google" : "ai",
        score: (kws.length ? google / kws.length : 0) + (answers.length ? r.ai / answers.length : 0),
        ...(r.domain ? {} : { needsDomain: true }),
        ...(r.guessed ? { domainGuessed: true } : {}),
      };
    })
    .filter((c) => !dropped.has(c.domain) && !dropped.has(keyOf(c.name)))
    .sort((a, b) => b.score - a.score || b.ai - a.ai || a.name.localeCompare(b.name));
  const isOther = (c) => c.domain && other.some((o) => sameSite(c.domain, o));
  const companies = list.filter((c) => !isOther(c));
  return {
    keywords: kws.length,
    answers: answers.length,
    candidates: companies.slice(0, max),
    more: companies.slice(max, max + 10),
    otherSites: list.filter(isOther).slice(0, 10),
  };
}

// ---------- the 30-day window and the ad libraries ----------
const day = (d) => new Date(d).toISOString().slice(0, 10);
/** { from, to } as yyyy-mm-dd: the last `days` days up to `today`. */
export function windowOf(today, days = 30) {
  const to = new Date(`${day(today ?? Date.now())}T12:00:00Z`);
  return { from: day(to.getTime() - Math.max(1, Number(days) || 30) * 86400000), to: day(to) };
}
const dateOf = (v) => (String(v ?? "").match(/\d{4}-\d{2}-\d{2}/) ?? [""])[0];

/**
 * Items of DataForSEO's Google Ads Transparency search → what the report needs.
 * The source gives no ad text: only the format, the dates and a link to the ad in the Transparency Center.
 */
export function summarizeGoogleAds(items, win, depth = 40) {
  const ads = (items ?? [])
    .filter((i) => i && (i.creative_id || i.url))
    .map((i) => ({
      id: String(i.creative_id ?? ""),
      advertiser_id: String(i.advertiser_id ?? ""),
      advertiser: String(i.title ?? ""),
      url: String(i.url ?? ""),
      format: String(i.format ?? "").toLowerCase(),
      first_shown: dateOf(i.first_shown),
      last_shown: dateOf(i.last_shown),
      ...(i.preview_image?.url ? { preview_image: i.preview_image.url } : {}),
    }))
    .filter((a) => !a.last_shown || !win?.from || a.last_shown >= win.from);
  const formats = {};
  for (const a of ads) if (a.format) formats[a.format] = (formats[a.format] ?? 0) + 1;
  const firsts = ads.map((a) => a.first_shown).filter(Boolean).sort();
  const advertisers = [...new Map(ads.map((a) => [a.advertiser_id, { id: a.advertiser_id, name: a.advertiser }])).values()].filter((a) => a.id);
  return { status: ads.length ? "ok" : "no_ads", count: ads.length, capped: ads.length >= depth, formats, oldest: firsts[0] ?? "", advertisers, ads };
}

/**
 * Rows of Meta's Ad Library API (ads_archive) → what the report needs. The link to an ad is the public
 * library address built from the ad id: the API's own ad_snapshot_url carries the access token and is never kept.
 */
export function summarizeMetaAds(rows, win) {
  const ads = (rows ?? [])
    .map((r) => ({
      id: String(r.id ?? ""),
      url: r.id ? `https://www.facebook.com/ads/library/?id=${r.id}` : "",
      text: String(r.ad_creative_bodies?.[0] ?? "").trim(),
      headline: String(r.ad_creative_link_titles?.[0] ?? "").trim(),
      started: dateOf(r.ad_delivery_start_time ?? r.ad_creation_time),
      stopped: dateOf(r.ad_delivery_stop_time),
      platforms: (r.publisher_platforms ?? []).map((p) => String(p).toLowerCase()),
      page_id: String(r.page_id ?? ""),
      page_name: String(r.page_name ?? ""),
    }))
    .filter((a) => a.id && (!win || ((!a.started || a.started <= win.to) && (!a.stopped || a.stopped >= win.from))));
  const running = ads.filter((a) => !a.stopped || !win || a.stopped >= win.to).map((a) => a.started).filter(Boolean).sort();
  return { status: ads.length ? "ok" : "no_ads", count: ads.length, oldest: running[0] ?? "", page_id: ads[0]?.page_id ?? "", page_name: ads[0]?.page_name ?? "", ads };
}

/** A copy of an API response without anything that carries an access token. */
export function withoutTokens(node) {
  if (Array.isArray(node)) return node.map(withoutTokens);
  if (node && typeof node === "object") {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "ad_snapshot_url" || k === "paging") continue;
      out[k] = withoutTokens(v);
    }
    return out;
  }
  return typeof node === "string" ? node.replace(/access_token=[^&\s"]+/g, "access_token=…") : node;
}

// ---------- the whole comparison ----------
/**
 * Counts, for the own company and every chosen competitor, where each is seen.
 * brief: { company, domain, aliases?, keywords, questions, engines?, runs?, days?, competitors: [{ name, domain, aliases?, source, why? }] }
 * data:  { serps, answers, ads, today }
 * The order of companies is the order in brief.json. Nothing here ranks them.
 */
export function analyze(brief, { serps = null, answers: rawAnswers = [], ads = null, today } = {}) {
  const answers = rawAnswers.map(normalizeAnswer).filter((a) => a.text.trim());
  const cos = [
    { name: brief.company, domain: domainOf(brief.domain), aliases: brief.aliases ?? [], own: true },
    ...(brief.competitors ?? []).map((c) => ({
      name: c.name,
      domain: domainOf(c.domain),
      aliases: c.aliases ?? [],
      own: false,
      source: /^(nimetty|named)$/i.test(String(c.source ?? "")) ? "named" : "list",
      why: String(c.why ?? ""),
    })),
  ];

  const all = serps?.keywords ?? [];
  const kws = all.filter((k) => (k.organic ?? []).length);
  const groupNames = [...new Set(kws.map((k) => String(k.group ?? "")))];
  const dates = kws.map((k) => k.date).filter(Boolean).sort();

  const engineIds = [...new Set([...(brief.engines ?? []), ...answers.map((a) => a.engine)])].filter((e) => answers.some((a) => a.engine === e));
  const briefQs = (brief.questions ?? []).map((q) => ({ text: questionText(q), short: typeof q === "string" ? "" : String(q?.short ?? "") })).filter((q) => q.text);
  const qTexts = [...new Set([...briefQs.map((q) => q.text), ...answers.map((a) => a.question)])].filter((q) => answers.some((a) => a.question === q));
  const questions = qTexts.map((text) => ({ text, short: briefQs.find((q) => q.text === text)?.short ?? "", answers: answers.filter((a) => a.question === text).length }));

  const companies = cos.map((c) => {
    const hits = kws.flatMap((k) => {
      const o = k.organic.find((x) => x.rank <= 10 && sameSite(domainOf(x.domain), c.domain));
      return o ? [{ keyword: k.keyword, group: String(k.group ?? ""), rank: o.rank, url: o.url ?? "", crumb: o.crumb ?? "", title: o.title ?? "" }] : [];
    });
    const seen = answers.map((a) => ({ a, d: detect(a, { company: c.name, domain: c.domain, aliases: c.aliases }) }));
    const named = seen.filter((x) => x.d.mentioned);
    const adRow = (ads?.companies ?? []).find((x) => domainOf(x.domain) === c.domain) ?? {};
    const channel = (ch) => {
      const v = adRow[ch];
      if (!v || !v.status || v.status === "not_fetched") return { status: "not_fetched", ...(v?.reason ? { reason: v.reason } : {}) };
      const { ads: list = [], ...rest } = v;
      return { ...rest, count: Number(v.count ?? list.length) || 0, ads: list };
    };
    return {
      name: c.name,
      domain: c.domain,
      own: c.own,
      ...(c.own ? {} : { source: c.source, why: c.why }),
      google: { top10: hits.length, byGroup: groupNames.map((g) => hits.filter((h) => h.group === g).length), hits: hits.sort((a, b) => a.rank - b.rank) },
      ai: {
        answers: named.length,
        share: pct(named.length, answers.length),
        cited: seen.filter((x) => x.d.cited).length,
        byEngine: Object.fromEntries(engineIds.map((e) => [e, named.filter((x) => x.a.engine === e).length])),
        byQuestion: qTexts.map((q) => named.filter((x) => x.a.question === q).length),
        quotes: named.filter((x) => x.d.quote).slice(0, 4).map((x) => ({ engine: x.a.engine, question: x.a.question, quote: x.d.quote })),
      },
      ads: { google: channel("google"), meta: channel("meta"), linkedin: channel("linkedin") },
    };
  });

  const srcCount = new Map();
  for (const a of answers) for (const d of new Set(a.sources.map((s) => s.domain))) srcCount.set(d, (srcCount.get(d) ?? 0) + 1);
  const sources = [...srcCount].map(([domain, n]) => ({ domain, answers: n, company: cos.find((c) => sameSite(domain, c.domain))?.name ?? "" })).sort((a, b) => b.answers - a.answers).slice(0, 15);

  const picked = (x) => cos.some((c) => (x.domain && sameSite(x.domain, c.domain)) || keyOf(x.name) === keyOf(c.name) || c.aliases.some((al) => keyOf(al) === keyOf(x.name)));
  const pool = candidates(brief, serps, answers, 40);
  const slim = (x) => ({ name: x.name, domain: x.domain, google: x.google, ai: x.ai });
  const days = Math.max(1, Number(brief.days) || 30);

  return {
    company: brief.company,
    domain: domainOf(brief.domain),
    date: day(today ?? Date.now()),
    market: brief.market ?? {},
    days,
    window: ads?.window ?? windowOf(today, days),
    google: {
      checked: kws.length,
      failed: all.filter((k) => !(k.organic ?? []).length).map((k) => k.keyword),
      groups: groupNames.map((name) => ({ name, count: kws.filter((k) => String(k.group ?? "") === name).length })),
      dates: dates.length ? [dates[0], dates[dates.length - 1]] : [],
      source: serps?.source ?? "",
    },
    ai: {
      answers: answers.length,
      runs: Math.max(1, ...answers.map((a) => a.run)),
      engines: engineIds.map((id) => ({ id, label: engineLabel(id), answers: answers.filter((a) => a.engine === id).length })),
      questions,
    },
    companies,
    alsoSeen: pool.candidates.filter((x) => !picked(x)).slice(0, 6).map(slim),
    otherSites: pool.otherSites.slice(0, 5).map(slim),
    sources,
  };
}
