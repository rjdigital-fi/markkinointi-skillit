#!/usr/bin/env node
// Builds report.html (slides) and report.md (the same as text) from the work folder. Node 18+, no dependencies.
//   node report.mjs --dir <work folder> [--lang fi|en] [--out report.html] [--note "text for the cover"] [--icons off]
// Reads result.json (the counts) and havainnot.json (written by the agent). Makes no network calls.
// The report shows each company's site icon. The icons load from Google's favicon service when the report is opened.
// "icons": false in brand.json or --icons off leaves them out. Made-up domains (.example, .test, .invalid) never get one.
// The look (name, colours, font, logo) comes from brand.json: the one in the work folder, else the one in the skill folder.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { trafficRange, kindOf, RANGE, GAP } from "./core.mjs";

const rest = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith("--")) args[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : "true";
const dir = path.resolve(args.dir ?? ".");
const here = path.dirname(fileURLToPath(import.meta.url));
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const read = (f, fallback) => (fs.existsSync(path.join(dir, f)) ? readJson(path.join(dir, f)) : fallback);
const r = read("result.json");
if (!r) { console.error("result.json not found."); process.exit(1); }
const obs = read("havainnot.json", {});
const brandFile = [path.join(dir, "brand.json"), path.join(here, "..", "brand.json")].find((f) => fs.existsSync(f));
const brand = brandFile ? readJson(brandFile) : {};
const col = { paper: "#ffffff", soft: "#f3f3f3", ink: "#141414", muted: "#6b6b6b", line: "#e2e2e2", accent: "#ff5a1f", night: "#000000", ...(brand.colors ?? {}) };
const font = brand.font || "Hanken Grotesk";

// ---------- helpers ----------
const lang = args.lang === "en" ? "en" : "fi";
const L = (fi, en) => (lang === "en" ? en : fi);
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nb = (s) => String(s).replace(/(\d) (\d{3})/g, "$1 $2").replace(/(\d) (€|%)/g, "$1 $2");
const num = (n) => (n == null ? "–" : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, lang === "en" ? "," : " "));
const dt = (d) => (lang === "en" ? String(d).slice(0, 10) : String(d).slice(0, 10).split("-").reverse().map(Number).join("."));
const icons = args.icons !== "off" && brand.icons !== false;
const ico = (domain) => (icons && domain && !/\.(example|test|invalid|localhost)$/.test(domain) ? `<img class="ico" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&amp;sz=64" alt="" width="20" height="20" loading="lazy" referrerpolicy="no-referrer">` : "");
const tag = (kind, text) => `<span class="v m-${kind}">${esc(text)}</span>`;
// No data is a dash. A zero is data: the estimate is under the floor.
const est = (etv) => { if (etv == null) return "–"; const t = trafficRange(etv) ?? { under: RANGE.floor }; return t.under ? L(`alle ${t.under}`, `under ${t.under}`) : `${num(t.low)}–${num(t.high)}`; };
const pl = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;

// ---------- the data ----------
const sites = r.sites;
const own = sites.findIndex((s) => s.own);
const N = sites.length - 1;
const hasT = r.hasTraffic ?? sites.some((s) => s.etv != null);
const hasL = r.hasLinks ?? sites.some((s) => s.rd != null);
const hasAI = r.answers > 0;
const topics = r.topics.map((t) => {
  const mine = t.pages[own];
  const others = t.pages.filter((_, i) => i !== own);
  return { ...t, mine, withPage: others.filter((n) => n > 0).length, theirs: others.reduce((a, b) => a + b, 0), kind: t.kind ?? kindOf(mine, others) };
});
const gaps = topics.filter((t) => t.kind === "missing" || t.kind === "thin").sort((a, b) => (hasT ? b.etv - a.etv : 0) || b.withPage - a.withPage || b.theirs - a.theirs);
const missing = topics.filter((t) => t.kind === "missing");
const totalUrls = sites.reduce((a, s) => a + s.urls, 0);
const KIND = { missing: ["open", L("puuttuu", "missing")], thin: ["derived", L("ohut", "thin")], single: ["derived", L("vain yhdellä", "one site only")], ownonly: ["confirmed", L("vain teillä", "only you")] };
const kindTag = (t) => (KIND[t.kind] ? tag(...KIND[t.kind]) : "");
const kindText = (t) => KIND[t.kind]?.[1] ?? "";
const TITLE = `${L("Sisältövertailu", "Content comparison")}: ${r.company}`;
const NOTE = L("Hakuliikenne on arvio, ei mitattu luku. Se perustuu DataForSEOn dataan ja omaan laskukaavaan, joka on kuvattu viimeisellä dialla.", "Search traffic is an estimate, not a measured number. It is based on DataForSEO data and our own formula, described on the last slide.");
const note = hasT ? `<p class="note below">${NOTE}</p>` : "";
const VISITS = L("käyntiä/kk", "visits/month");
const REF = L("Viittaavat sivustot", "Referring sites");
const credit = brand.credit?.[lang] ?? brand.credit?.fi ?? "";

let page = 1;
const slides = [];
const md = [];
const slide = (key, kicker, h2, sub, body) => {
  page += 1;
  slides.push(`<section class="slide" id="${key}"><p class="kicker">${esc(kicker)}</p><h2>${esc(h2)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}<div class="body">${body}</div><footer class="foot"><span>${esc(TITLE)}</span><span>${esc(credit)}</span><span>${page}</span></footer></section>`);
};
const mdTable = (head, rows) => [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((c) => `| ${c.map((x) => String(x ?? "").replace(/\|/g, "/").replace(/\n/g, " ")).join(" | ")} |`)].join("\n");
const mdSection = (h, intro, table, after = "") => md.push(`## ${h}\n\n${intro ? intro + "\n\n" : ""}${table}${after ? "\n\n" + after : ""}`);
const nm = (s) => ico(s.domain) + (s.own ? `<b class="own">${esc(s.name)}</b>` : esc(s.name));
const icoOf = (name) => ico(sites.find((s) => s.name === name)?.domain);
const bar = (v, max, text) => `<td class="barc"><span class="bar"><i style="width:${max && v ? Math.max(2, Math.round((v / max) * 100)) : 0}%"></i></span><span class="num">${text}</span></td>`;
const pageCell = (p) => `${esc(p.title || p.path)}<span class="src">${icoOf(p.site)}${esc(p.site)}${p.title ? ` · ${esc(p.path)}` : ""}</span>`;
const pageText = (p) => `${p.title || p.path} (${p.site}${p.title ? `, ${p.path}` : ""})`;
const sources = [L("sivustojen sivukartat (sitemap.xml)", "the sites' sitemaps (sitemap.xml)"), ...(hasT || hasL ? ["DataForSEO"] : []), ...(hasAI ? [L("tekoälyn vastaukset", "AI answers")] : [])].join(", ");

const cover = `<section class="slide cover">${brand.logo ? `<img class="logo" src="${esc(brand.logo)}" alt="">` : `<p class="brand">${esc(brand.name ?? "")}</p>`}
<div class="cover-main"><p class="kicker">${L("Sisältövertailu", "Content comparison")}</p><h1>${esc(r.company)}</h1>
<dl class="stats"><div><dt>${N === 1 ? L("kilpailija", "competitor") : L("kilpailijaa", "competitors")}</dt><dd>${N}</dd></div><div><dt>${L("sivua luettu sivukartoista", "pages read from sitemaps")}</dt><dd>${num(totalUrls)}</dd></div><div><dt>${L("aihetta tunnistettu", "topics found")}</dt><dd>${topics.length}</dd></div><div><dt>${(missing.length === 1 ? L("aihe puuttuu teiltä", "topic you do not have") : L("aihetta puuttuu teiltä", "topics you do not have"))}</dt><dd>${missing.length}</dd></div></dl>
<div class="cover-meta"><span><b>${L("Tehty", "Date")}</b>${dt(r.date)}</span>${r.market ? `<span><b>${L("Markkina", "Market")}</b>${esc(r.market)}</span>` : ""}<span><b>${L("Lähteet", "Sources")}</b>${sources}</span>${args.note && args.note !== "true" ? `<span class="cover-note">${esc(args.note)}</span>` : ""}</div></div></section>`;
md.push(`# ${TITLE}\n\n${args.note && args.note !== "true" ? `**${args.note}**\n\n` : ""}${L("Tehty", "Date")} ${dt(r.date)}${r.market ? ` · ${r.market}` : ""} · ${L("Lähteet", "Sources")}: ${sources}\n\n${N} ${N === 1 ? L("kilpailija", "competitor") : L("kilpailijaa", "competitors")} · ${num(totalUrls)} ${L("sivua luettu sivukartoista", "pages read from sitemaps")} · ${topics.length} ${L("aihetta tunnistettu", "topics found")} · ${missing.length} ${(missing.length === 1 ? L("aihe puuttuu teiltä", "topic you do not have") : L("aihetta puuttuu teiltä", "topics you do not have"))}`);

// Situation
{
  const maxE = Math.max(0, ...sites.map((s) => s.etv ?? 0));
  const maxR = Math.max(0, ...sites.map((s) => s.rd ?? 0));
  const rows = sites.map((s) => `<tr class="${s.own ? "me" : ""}"><td class="k">${nm(s)}</td><td class="num">${num(s.urls)}${s.capped ? "+" : ""}</td><td class="num">${num(s.new12)}</td>${hasT ? bar(s.etv, maxE, est(s.etv)) : ""}${hasL ? bar(s.rd, maxR, num(s.rd) + (s.part ? "*" : "")) : ""}</tr>`).join("");
  const takes = (obs.takes ?? []).slice(0, 3);
  const notRead = r.notRead?.length ? L(`Ei luettu: ${r.notRead.map((s) => s.name).join(", ")} (sivukarttaa ei saatu luettua). Ne eivät ole mukana luvuissa.`, `Not read: ${r.notRead.map((s) => s.name).join(", ")} (the sitemap could not be read). They are not in the counts.`) : "";
  const head = [L("Sivusto", "Site"), L("Sivuja sivukartassa", "Pages in the sitemap"), L("Uusia tai päivitettyjä, 12 kk", "New or updated, 12 months"), ...(hasT ? [L(`Arvio hakuliikenteestä, ${VISITS}`, `Estimated search traffic, ${VISITS}`)] : []), ...(hasL ? [REF] : [])];
  const sub = L("Yksi rivi sivustoa kohden. Sivut on laskettu sivukartasta.", "One row per site. Pages are counted from the sitemap.") + (hasL ? L(" Viittaavat sivustot = kuinka monelta muulta sivustolta on linkki tälle sivustolle.", " Referring sites = how many other sites link to this site.") : "") + L(" Viiva = tietoa ei ole.", " A dash = no data.") + (sites.some((s) => s.part) && hasL ? L(" Tähti = luku koskee koko verkkotunnusta, josta luettiin vain osa.", " A star = the figure covers the whole domain, of which only a part was read.") : "");
  slide("situation", L("Tilannekuva", "Overview"), hasT || hasL ? L("Kuinka paljon sisältöä, hakuliikennettä ja linkkejä kullakin on", "How much content, search traffic and links each site has") : L("Kuinka paljon sisältöä kullakin on", "How much content each site has"), sub,
    `<table class="board sit"><thead><tr>${head.map((h, i) => `<th${i === 1 || i === 2 ? ' class="num"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
${takes.length ? `<div class="take">${takes.map((t) => `<div><b>${esc(t.title)}</b><p>${esc(t.text)}</p></div>`).join("")}</div>` : ""}${notRead ? `<p class="note below">${esc(notRead)}</p>` : ""}${note}`);
  mdSection(L("Tilannekuva", "Overview"), sub, mdTable(head, sites.map((s) => [s.own ? `**${s.name}**` : s.name, num(s.urls) + (s.capped ? "+" : ""), num(s.new12), ...(hasT ? [est(s.etv)] : []), ...(hasL ? [num(s.rd) + (s.part ? "*" : "")] : [])])), [takes.map((t) => `- **${t.title}** ${t.text}`).join("\n"), notRead, hasT ? NOTE : ""].filter(Boolean).join("\n\n"));
}

// Bubble map: one bubble per site, the area is the traffic estimate. With link data the bubbles sit on two axes
// (pages, referring domains), without it they stand in a row. No scripts: the tooltip is the SVG <title>.
if (hasT && sites.filter((s) => s.etv > 0).length >= 2) {
  const W = 1100, H = 450, m = { l: 74, r: 36, t: 34, b: 54 };
  const twoAxes = hasL && sites.every((s) => s.rd != null);
  const maxE = Math.max(...sites.map((s) => s.etv ?? 0));
  const rOf = (s) => (s.etv > 0 ? Math.max(7, 62 * Math.sqrt(s.etv / maxE)) : 7);
  const nice = (max) => { const raw = (max * 1.18) / 4; const p = 10 ** Math.floor(Math.log10(raw || 1)); const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw); return { step, top: step * 4 }; };
  const ax = nice(Math.max(...sites.map((s) => s.urls))), ay = twoAxes ? nice(Math.max(...sites.map((s) => s.rd))) : null;
  const bySize = [...sites].sort((a, b) => (b.etv ?? 0) - (a.etv ?? 0));
  const pts = bySize.map((s, i) => ({ s, r: rOf(s), x: twoAxes ? m.l + (s.urls / ax.top) * (W - m.l - m.r) : m.l + ((i + 0.5) / sites.length) * (W - m.l - m.r), y: twoAxes ? H - m.b - (s.rd / ay.top) * (H - m.t - m.b) : (H - m.b + m.t) / 2 + 10 }));
  // Labels: above the bubble when there is room, else below, right or left, so that no label covers another label or bubble.
  const placed = [];
  // With two axes a label stays right of the vertical axis, so it never covers the axis numbers.
  const minX = twoAxes ? m.l + 4 : 2;
  // A label is two centred lines of text, the name and the number. Two labels collide only when their lines do, not when their outer boxes do.
  const lines = (b) => [{ x: b.x + (b.w - b.nw) / 2, y: b.y, w: b.nw, h: b.h / 2 }, { x: b.x + (b.w - b.vw) / 2, y: b.y + b.h / 2, w: b.vw, h: b.h / 2 }];
  const hits = (b, self) => placed.some((q) => lines(b).some((u) => lines(q).some((v) => u.x < v.x + v.w && v.x < u.x + u.w && u.y < v.y + v.h && v.y < u.y + u.h))) || pts.some((p) => p !== self && Math.hypot(Math.max(b.x, Math.min(p.x, b.x + b.w)) - p.x, Math.max(b.y, Math.min(p.y, b.y + b.h)) - p.y) < p.r + 2) || b.y < 0 || b.y + b.h > H - m.b + 2 || b.x < minX || b.x + b.w > W - 2;
  for (const p of pts) {
    const name = p.s.name + (p.s.part ? "*" : ""), val = est(p.s.etv);
    const hasIco = !!ico(p.s.domain);
    const nw = name.length * 7.8 + (hasIco ? 22 : 0) + 10, vw = val.length * 6.8 + 10, w = Math.max(nw, vw), h = 36;
    const spots = [{ x: p.x - w / 2, y: p.y - p.r - h - 6 }, { x: p.x - w / 2, y: p.y + p.r + 6 }, { x: p.x + p.r + 8, y: p.y - h / 2 }, { x: p.x - p.r - 8 - w, y: p.y - h / 2 }].map((o) => ({ ...o, w, h, nw, vw }));
    // In a crowded corner the label moves further out, the nearest free place first, and a thin line ties it to its bubble.
    const far = [];
    for (let k = 1; k <= 8; k++) for (const dx of [0, w / 2 + 12, -w / 2 - 12, w + 24, -w - 24]) far.push({ x: Math.max(minX, Math.min(W - 2 - w, p.x - w / 2 + dx)), y: p.y - p.r - h - 6 - k * (h / 2 + 2), w, h, nw, vw, far: true });
    far.sort((a, b) => Math.hypot(a.x + w / 2 - p.x, a.y + h - p.y) - Math.hypot(b.x + w / 2 - p.x, b.y + h - p.y));
    const box = spots.find((b) => !hits(b, p)) ?? far.find((b) => !hits(b, p)) ?? spots[0];
    placed.push(box);
    Object.assign(p, { box, name, val, hasIco });
  }
  const grid = twoAxes ? [0, 1, 2, 3, 4].map((k) => { const y = H - m.b - (k / 4) * (H - m.t - m.b), x = m.l + (k / 4) * (W - m.l - m.r); return `<line class="g" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/><text class="t" x="${m.l - 10}" y="${y + 4}" text-anchor="end">${num(ay.step * k)}</text><text class="t" x="${x}" y="${H - m.b + 20}" text-anchor="middle">${num(ax.step * k)}</text>`; }).join("") + `<text class="at" x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle">${L("Sivuja sivukartassa", "Pages in the sitemap")}</text><text class="at" transform="translate(16 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${L("Viittaavat sivustot", "Referring domains")}</text>` : "";
  const marks = pts.map((p) => `<g><title>${esc(p.s.name)}: ${L("arviolta", "an estimated")} ${p.val} ${VISITS}, ${num(p.s.urls)} ${L("sivua", "pages")}${twoAxes ? `, ${num(p.s.rd)} ${L("viittaavaa sivustoa", "referring domains")}` : ""}</title><circle class="${p.s.own ? "b me" : "b"}${p.s.etv > 0 ? "" : " none"}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.r.toFixed(1)}"/></g>`).join("");
  const labels = pts.map((p) => { const tw = p.name.length * 7.8 + (p.hasIco ? 22 : 0), x0 = p.box.x + (p.box.w - tw) / 2; return `${p.box.far ? `<line class="lead" x1="${p.x.toFixed(1)}" y1="${(p.y - p.r).toFixed(1)}" x2="${Math.max(p.box.x + 8, Math.min(p.x, p.box.x + p.box.w - 8)).toFixed(1)}" y2="${(p.box.y + p.box.h).toFixed(1)}"/>` : ""}${p.hasIco ? `<image href="https://www.google.com/s2/favicons?domain=${encodeURIComponent(p.s.domain)}&amp;sz=64" x="${x0.toFixed(1)}" y="${(p.box.y + 1).toFixed(1)}" width="16" height="16"/>` : ""}<text class="n${p.s.own ? " me" : ""}" x="${(x0 + (p.hasIco ? 22 : 0)).toFixed(1)}" y="${(p.box.y + 14).toFixed(1)}">${esc(p.name)}</text><text class="t" x="${(p.box.x + p.box.w / 2).toFixed(1)}" y="${(p.box.y + 31).toFixed(1)}" text-anchor="middle">${p.val}</text>`; }).join("");
  const star = sites.some((s) => s.part) ? L(" Tähti = liikennearvio ja viittaavat sivustot koskevat koko verkkotunnusta, josta luettiin vain osa.", " Star = the traffic estimate and referring domains cover the whole domain, of which only a part was read.") : "";
  const sub = L(`Pallon pinta-ala on arvio hakuliikenteestä, ${VISITS}: mitä suurempi pallo, sitä suurempi arvio.`, `The area of a bubble is the estimated search traffic, ${VISITS}: the larger the bubble, the larger the estimate.`) + (twoAxes ? L(" Vaaka-akselilla on sivujen määrä sivukartassa ja pystyakselilla viittaavien sivustojen määrä.", " The horizontal axis is the number of pages in the sitemap, the vertical axis the number of referring domains.") : "") + star;
  slide("bubbles", L("Kilpailukartta", "Competitor map"), L("Arvio hakuliikenteestä palloina", "The traffic estimate as bubbles"), sub,
    `<svg class="bub" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L("Kuplakaavio: arvio hakuliikenteestä sivustoittain. Samat luvut ovat edellisen dian taulukossa.", "Bubble chart: the traffic estimate per site. The same numbers are in the table on the previous slide."))}">${grid}${marks}${labels}</svg>${note}`);
}

// Topic map
{
  const heat = (n) => `<span class="heat ${n === 0 ? "h0" : n <= 2 ? "h1" : n <= 6 ? "h2" : "h3"}">${n === 0 ? "–" : n}</span>`;
  const order = { missing: 0, thin: 1, single: 2, shared: 3, ownonly: 4 };
  const sorted = [...topics].sort((a, b) => order[a.kind] - order[b.kind] || b.theirs - a.theirs);
  const rows = sorted.map((t) => `<tr><td class="k">${esc(t.topic)}</td>${t.pages.map((n, i) => `<td class="c${i === own ? " mine" : ""}">${heat(n)}</td>`).join("")}<td>${kindTag(t)}</td></tr>`).join("");
  const otherLabel = L("Muut sivut (yritys, rekry, uutiset, tekniset)", "Other pages (company, careers, news, technical)");
  const other = r.other ? `<tr><td class="k s">${otherLabel}</td>${r.other.map((n, i) => `<td class="c s${i === own ? " mine" : ""}">${n}</td>`).join("")}<td></td></tr>` : "";
  const sub = L(`Luku on aiheen sivujen määrä sivustolla. Aiheet on tunnistettu sivujen osoitteista ja otsikoista. Puuttuu = teillä ei sivua, vähintään ${GAP.minCompetitors} kilpailijalla on. Ohut = teillä on sivu, mutta jollakin kilpailijalla vähintään ${GAP.thinFactor}-kertainen määrä.`, `The number is how many pages the site has on the topic. Topics are recognised from page addresses and titles. Missing = you have no page, at least ${GAP.minCompetitors} competitors have. Thin = you have a page, but a competitor has at least ${GAP.thinFactor} times as many.`);
  slide("map", L("Aihekartta", "Topic map"), L("Mistä aiheista kullakin on sivuja", "Which topics each site has pages on"), sub,
    `<table class="heatm compact map${sorted.length > 20 ? " dense" : ""}"><thead><tr><th>${L("Aihe", "Topic")}</th>${sites.map((s, i) => `<th class="c${i === own ? " mine" : ""}">${ico(s.domain)}${esc(s.name)}</th>`).join("")}<th>${L("Tila", "Status")}</th></tr></thead><tbody>${rows}${other}</tbody></table>`);
  mdSection(L("Aihekartta", "Topic map"), sub, mdTable([L("Aihe", "Topic"), ...sites.map((s) => s.name), L("Tila", "Status")], [...sorted.map((t) => [t.topic, ...t.pages, kindText(t)]), ...(r.other ? [[otherLabel, ...r.other, ""]] : [])]));
}

// The gaps
{
  const head = [L("Aihe", "Topic"), L("Kilpailijoita, joilla sivu", "Competitors with a page"), L("Sivuja: te / muut", "Pages: you / others"), ...(hasT ? [L(`Arvio hakuliikenteestä, ${VISITS}`, `Estimated search traffic, ${VISITS}`)] : []), ...(hasAI ? [L("Tekoälyn lähteenä", "Source in AI answers")] : []), L("Esimerkkisivu kilpailijalta", "Example page from a competitor")];
  const cells = (t) => [`${t.withPage} / ${N}`, `${t.mine} / ${t.theirs}`, ...(hasT ? [est(t.etv)] : []), ...(hasAI ? [t.ai ? `${t.ai} / ${r.answers}` : "–"] : [])];
  const rows = gaps.map((t) => `<tr><td class="k">${esc(t.topic)}<span class="src">${kindTag(t)}</span></td>${cells(t).map((c) => `<td class="num">${c}</td>`).join("")}<td>${t.example ? pageCell(t.example) : ""}</td></tr>`).join("");
  const sub = (hasT ? L("Järjestetty sen mukaan, kuinka paljon hakuliikennettä aiheen sivut arviolta tuovat kilpailijoille yhteensä.", "Ordered by how much search traffic the topic's pages are estimated to bring the competitors in total.") : L("Järjestetty sen mukaan, kuinka monella kilpailijalla aiheesta on sivu.", "Ordered by how many competitors have a page on the topic.")) + (hasAI ? L(" Tekoäly = monessako vastauksessa jokin kilpailijan aiheen sivuista oli lähteenä.", " AI = in how many answers a competitor's page on the topic was a source.") : "");
  const h2 = gaps.length ? L(`${pl(gaps.length, "aihe", "aihetta")}, joissa kilpailijoilla on selvästi enemmän sisältöä`, `${pl(gaps.length, "topic", "topics")} where the competitors have clearly more content`) : L("Säännön mukaisia aukkoja ei löytynyt", "No gaps by the rule were found");
  slide("gaps", L("Selkeimmät aukot", "The clearest gaps"), h2, sub, gaps.length ? `<table class="gaps"><thead><tr>${head.map((h, i) => `<th${i > 0 && i < head.length - 1 ? ' class="num"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>${note}` : `<p class="note">${L("Jokaisesta aiheesta, josta vähintään kahdella kilpailijalla on sivu, on sivu myös teillä.", "You have a page on every topic at least two competitors have a page on.")}</p>`);
  mdSection(L("Selkeimmät aukot", "The clearest gaps"), sub, mdTable(head, gaps.map((t) => [`${t.topic} (${kindText(t)})`, ...cells(t), t.example ? pageText(t.example) : ""])), hasT ? NOTE : "");
}

// Pages that bring the most
if (hasT && r.topPages?.length) {
  const kindOfTopic = (name) => topics.find((t) => t.topic === name);
  const mineText = (p) => { const t = kindOfTopic(p.topic); return t ? (t.mine ? pl(t.mine, L("sivu", "page"), L("sivua", "pages")) : L("ei sivua", "no page")) : ""; };
  const head = [L("Sivu", "Page"), L("Aihe", "Topic"), L(`Arvio, ${VISITS}`, `Estimate, ${VISITS}`), ...(hasL ? [REF] : []), L("Teillä samasta aiheesta", "You have on the topic")];
  const rows = r.topPages.map((p) => { const t = kindOfTopic(p.topic); return `<tr><td class="q">${pageCell(p)}</td><td>${esc(p.topic || L("Muu", "Other"))}</td><td class="num">${est(p.etv)}</td>${hasL ? `<td class="num">${num(p.rd ?? 0)}</td>` : ""}<td>${t && !t.mine ? tag("open", mineText(p)) : esc(mineText(p))}</td></tr>`; }).join("");
  const sub = L(`${pl(r.topPages.length, "sivu", "sivua")} suurimmasta arviosta alkaen, etusivut pois lukien. Viimeinen sarake kertoo, onko teillä samasta aiheesta sivua.`, `${pl(r.topPages.length, "page", "pages")} from the largest estimate down, front pages left out. The last column tells whether you have a page on the same topic.`);
  slide("pages", L("Sivut", "Pages"), L("Kilpailijoiden sivut, jotka tuovat arviolta eniten hakuliikennettä", "The competitors' pages estimated to bring the most search traffic"), sub,
    `<table><thead><tr>${head.map((h, i) => `<th${i === 2 || (hasL && i === 3) ? ' class="num"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>${note}`);
  mdSection(L("Sivut, jotka tuovat arviolta eniten hakuliikennettä", "Pages estimated to bring the most search traffic"), sub, mdTable(head, r.topPages.map((p) => [pageText(p), p.topic || L("Muu", "Other"), est(p.etv), ...(hasL ? [num(p.rd ?? 0)] : []), mineText(p)])), NOTE);
}

// Links
if (hasL && r.linked?.length) {
  const head = [L("Sivu", "Page"), L("Aihe", "Topic"), REF];
  const rows = r.linked.map((p) => `<tr><td class="q">${pageCell(p)}</td><td>${esc(p.topic || L("Muu", "Other"))}</td><td class="num">${num(p.rd)}</td></tr>`).join("");
  const sub = L(`${pl(r.linked.length, "sivu", "sivua")}, joihin viittaa eniten muita sivustoja. Etusivut on jätetty pois. Sivu, johon linkitetään, on usein opas, tutkimus tai työkalu.`, `${pl(r.linked.length, "page", "pages")} the most other sites refer to. Front pages are left out. A page that gets links is often a guide, a study or a tool.`);
  slide("links", L("Linkit", "Links"), L("Mihin kilpailijoiden sivuihin muut sivustot linkittävät", "Which of the competitors' pages other sites link to"), sub,
    `<table><thead><tr><th>${head[0]}</th><th>${head[1]}</th><th class="num">${head[2]}</th></tr></thead><tbody>${rows}</tbody></table>`);
  mdSection(L("Linkit", "Links"), sub, mdTable(head, r.linked.map((p) => [pageText(p), p.topic || L("Muu", "Other"), num(p.rd)])));
}

// Only one has it
{
  const mineOnly = topics.filter((t) => t.kind === "ownonly");
  const single = topics.filter((t) => t.kind === "single");
  const who = (t) => sites[t.pages.findIndex((n, i) => i !== own && n > 0)].name;
  const pagesOf = (n) => pl(n, L("sivu", "page"), L("sivua", "pages"));
  const a = (t) => `${t.topic}: ${pagesOf(t.mine)}`;
  const b = (t) => `${t.topic}: ${who(t)}, ${pagesOf(t.theirs)}${hasT && t.etv ? L(`, arvio hakuliikenteestä ${est(t.etv)} ${VISITS}`, `, estimated search traffic ${est(t.etv)} ${VISITS}`) : ""}`;
  const li = (list, f) => (list.length ? `<ul class="list">${list.map((t) => `<li>${esc(f(t))}</li>`).join("")}</ul>` : `<p class="note">${L("Ei yhtään.", "None.")}</p>`);
  const sub = L("Nämä eivät ole aukkoja säännön mukaan, koska aihe on vain yhdellä. Ne kertovat, millä kukin erottuu.", "These are not gaps by the rule, because only one site has the topic. They tell what sets each site apart.");
  const h = [L("Vain teillä", "Only you"), L("Vain yhdellä kilpailijalla", "Only one competitor")];
  if (mineOnly.length || single.length) {
    slide("single", L("Erottuvat aiheet", "Topics that stand out"), L("Aiheet, joista sivuja on vain yhdellä sivustolla", "Topics only one site has pages on"), sub,
      `<div class="cols"><div><p class="h3">${h[0]}</p>${li(mineOnly, a)}</div><div><p class="h3">${h[1]}</p>${li(single, b)}</div></div>`);
    md.push(`## ${L("Erottuvat aiheet", "Topics that stand out")}\n\n${sub}\n\n**${h[0]}**\n\n${mineOnly.map((t) => `- ${a(t)}`).join("\n") || L("Ei yhtään.", "None.")}\n\n**${h[1]}**\n\n${single.map((t) => `- ${b(t)}`).join("\n") || L("Ei yhtään.", "None.")}`);
  }
}

// Decisions
if (obs.decisions?.length) {
  const head = [L("Aihe", "Topic"), L("Mitä kartoitus näytti", "What the mapping showed"), L("Päätettävä", "To decide")];
  const sub = L("Kartoitus kertoo, mitä kilpailijoilla on. Se ei kerro, mitä teidän kannattaa tehdä: se riippuu siitä, mitä myytte ja kenelle.", "The mapping tells what the competitors have. It does not tell what you should do: that depends on what you sell and to whom.");
  slide("decisions", L("Mitä tästä seuraa", "What follows"), L(`${pl(obs.decisions.length, "asia", "asiaa")}, jotka omistaja päättää`, `${pl(obs.decisions.length, "thing", "things")} for the owner to decide`), sub,
    `<table><thead><tr>${head.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${obs.decisions.map((d) => `<tr><td class="k">${esc(d.topic)}</td><td>${esc(d.saw)}</td><td class="ask">${esc(d.ask)}</td></tr>`).join("")}</tbody></table>`);
  mdSection(L("Mitä tästä seuraa", "What follows"), sub, mdTable(head, obs.decisions.map((d) => [d.topic, d.saw, d.ask])));
}

// Method
{
  const ul = (a) => `<ul class="list">${a.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  const readList = [
    L(`${sites.length} sivuston sivukartat (sitemap.xml), yhteensä ${num(totalUrls)} sivua, ja sivujen otsikoita.`, `The sitemaps (sitemap.xml) of ${sites.length} sites, ${num(totalUrls)} pages in all, and page titles.`),
    ...(sites.some((s) => s.capped) ? [L("Plus-merkki sivumäärässä: sivukartassa on enemmän sivuja kuin luettiin.", "A plus sign after a page count: the sitemap has more pages than were read.")] : []),
    ...(hasT || hasL ? [L(`DataForSEOsta: ${[hasT ? "arvio Googlen hakuliikenteestä sivustoittain ja sivuittain" : "", hasL ? "viittaavien sivustojen määrä" : ""].filter(Boolean).join(" sekä ")}.`, `From DataForSEO: ${[hasT ? "the estimate of Google search traffic per site and per page" : "", hasL ? "the number of referring sites" : ""].filter(Boolean).join(" and ")}.`)] : []),
    ...(sites.some((s) => s.part) ? [L(`Vain osa verkkotunnuksesta luettiin: ${esc(sites.filter((s) => s.part).map((s) => `${s.name} (${s.domain}${s.part})`).join(", "))}. Näillä sivumäärä ja aiheet koskevat sitä osaa${hasT || hasL ? `. ${[hasT ? "Sivuston liikennearvio" : "", hasL ? "viittaavien sivustojen määrä" : ""].filter(Boolean).join(" ja ")} koskee koko verkkotunnusta${hasT ? ", liikenne tämän markkinan hauissa" : ""}` : ""}.`, `Only a part of the domain was read: ${esc(sites.filter((s) => s.part).map((s) => `${s.name} (${s.domain}${s.part})`).join(", "))}. For these the page count and the topics cover that part${hasT || hasL ? `. ${[hasT ? "The site's traffic estimate" : "", hasL ? "the number of referring sites" : ""].filter(Boolean).join(" and ")} cover the whole domain${hasT ? ", traffic in this market's searches" : ""}` : ""}.`)] : []),
    ...(hasAI ? [L(`${r.answers} tekoälyn vastauksen lähteet.`, `The sources of ${r.answers} AI answers.`)] : []),
    ...(r.notRead?.length ? [L(`Ei luettu: ${esc(r.notRead.map((s) => s.name).join(", "))}.`, `Not read: ${esc(r.notRead.map((s) => s.name).join(", "))}.`)] : []),
  ];
  const formula = hasT ? [
    L("DataForSEO arvioi käynnit näin: sivun sija Googlessa × hakusanan kuukausihaut × sijan keskimääräinen klikkausosuus, kaikilta hakusanoilta, joilla sivu näkyy.", "DataForSEO estimates visits like this: the page's rank in Google × the keyword's monthly searches × the average click share of the rank, over every keyword the page is seen for."),
    L(`Oma laskukaavamme muuttaa luvun haarukaksi: ${RANGE.low === 0.5 ? "puolet arviosta" : RANGE.low + " × arvio"} – ${RANGE.high === 2 ? "kaksi kertaa arvio" : RANGE.high + " × arvio"}, pyöristettynä. Alle ${RANGE.floor} käynnin arvio näytetään muodossa ”alle ${RANGE.floor}”.`, `Our own formula turns the figure into a range: ${RANGE.low} × the estimate to ${RANGE.high} × the estimate, rounded. An estimate under ${RANGE.floor} visits is shown as "under ${RANGE.floor}".`),
    L("Kaava on yhdessä paikassa tiedostossa <code>core.mjs</code>, ja sen saa muuttaa.", "The formula is in one place in <code>core.mjs</code> and can be changed."),
  ] : [];
  const cost = r.costUsd != null ? L(`DataForSEO-kulut tässä kartoituksessa: noin ${String(r.costUsd.toFixed(2)).replace(".", ",")} dollaria. Sivukarttojen luku on ilmaista.`, `DataForSEO cost of this mapping: about $${r.costUsd.toFixed(2)}. Reading the sitemaps is free.`) : r.cost ?? "";
  const notTold = [
    ...(hasT ? [L("<b>Liikenne on pelkkä arvio.</b> Oikean luvun näkee vain sivuston oma analytiikka. Pienillä sivustoilla arvio voi poiketa paljon todellisesta.", "<b>Traffic is only an estimate.</b> The real number is seen only in the site's own analytics. For small sites the estimate can be far from the real one."), L("Arviossa on vain Googlen tavalliset hakutulokset. Mainokset, some, uutiskirjeet, suorat käynnit ja tekoälystä tulevat käynnit puuttuvat.", "The estimate covers only Google's ordinary search results. Ads, social media, newsletters, direct visits and visits from AI are missing.")] : []),
    L("Sivua, joka ei ole sivukartassa, ei ole laskettu. Sivun olemassaolo ei kerro, onko se hyvä.", "A page that is not in the sitemap is not counted. That a page exists does not tell whether it is good."),
    L("Sitä, kannattaako aukko täyttää. Aihe voi puuttua, koska ette myy sitä.", "Whether a gap is worth filling. A topic can be missing because you do not sell it."),
    L("Tilanne on tämän päivän. Sivukartat, hakutulokset ja tekoälyn vastaukset muuttuvat.", "This is today's situation. Sitemaps, search results and AI answers change."),
  ];
  const look = L(`Raportti on tehty ${brand.name ? "nimellä " + esc(brand.name) : "oletusilmeellä"}. Nimi, logo, fontti ja värit vaihdetaan tiedostossa <code>brand.json</code>.`, `The report is built ${brand.name ? "under the name " + esc(brand.name) : "with the default look"}. The name, logo, font and colours are changed in <code>brand.json</code>.`);
  const H = { read: L("Mitä luettiin", "What was read"), formula: L("Miten liikennearvio lasketaan", "How the traffic estimate is counted"), cost: L("Kulut", "Costs"), not: L("Mitä kartoitus ei kerro", "What the mapping does not tell"), look: L("Ilme", "Look") };
  slide("method", L("Menetelmä", "Method"), L("Miten kartoitus tehtiin ja mitä se ei kerro", "How the mapping was made and what it does not tell"), "",
    `<div class="cols"><div><p class="h3">${H.read}</p>${ul(readList)}${formula.length ? `<p class="h3 h3-gap">${H.formula}</p>${ul(formula)}` : ""}${cost ? `<p class="h3 h3-gap">${H.cost}</p>${ul([esc(cost)])}` : ""}</div>
<div><p class="h3">${H.not}</p>${ul(notTold)}<p class="h3 h3-gap">${H.look}</p>${ul([look])}</div></div>`);
  const plain = (a) => a.map((x) => `- ${x.replace(/<\/?b>/g, "**").replace(/<\/?code>/g, "`")}`).join("\n");
  md.push(`## ${L("Menetelmä", "Method")}\n\n**${H.read}**\n\n${plain(readList)}${formula.length ? `\n\n**${H.formula}**\n\n${plain(formula)}` : ""}${cost ? `\n\n**${H.cost}**\n\n- ${cost}` : ""}\n\n**${H.not}**\n\n${plain(notTold)}${credit ? `\n\n${credit}` : ""}`);
}

const css = `${fs.readFileSync(path.join(here, "report.css"), "utf8")}
:root{${Object.entries(col).map(([k, v]) => `--${k}:${v}`).join(";")};--font:"${font}","Helvetica Neue",Arial,system-ui,sans-serif}
.logo{max-height:40px;max-width:220px;align-self:flex-start}
.compact td{padding-top:6px;padding-bottom:6px;font-size:14px}
.sit .barc{width:27%}.sit .barc .bar{width:calc(100% - 112px)}.sit .barc .num{width:104px}
.ico{display:inline-block;width:20px;height:20px;border-radius:5px;vertical-align:-4px;margin-right:10px;object-fit:contain;background:#fff}
.src .ico{width:14px;height:14px;border-radius:3px;margin-right:6px;vertical-align:-2px}
.map th.c .ico{display:block;width:16px;height:16px;margin:0 auto 5px}
.bub{display:block;width:100%;height:auto;font-family:var(--font);overflow:visible}
.bub .g{stroke:var(--line);stroke-width:1}.bub .t{font-size:12px;fill:var(--muted)}.bub .at{font-size:12px;fill:var(--muted);letter-spacing:.02em}
.bub .n{font-size:13.5px;font-weight:600;fill:var(--ink)}.bub .n.me{fill:var(--accent)}
.bub .b{fill:var(--muted);fill-opacity:.82;stroke:var(--paper);stroke-width:2}.bub .b.me{fill:var(--accent);fill-opacity:.9}
.bub .b.none{fill:none;stroke:var(--muted);stroke-dasharray:3 3}
.bub .lead{stroke:var(--muted);stroke-width:1}
@media (max-width:860px){.bub{min-width:680px}}
.map th.c{width:10%;font-size:11.5px}.map td.k{width:24%}
.map .mine{background:color-mix(in srgb,var(--accent) 7%,var(--paper))}
.map th.mine{color:var(--accent);font-weight:600}
.map td.mine .h1{background:color-mix(in srgb,var(--accent) 18%,var(--paper))}
.map td.mine .h2{background:color-mix(in srgb,var(--accent) 45%,var(--paper))}
.map td.mine .heat.h3{background:var(--accent);color:#fff}
.map .heat{min-width:38px;padding:3px 0;font-size:14px}
.gaps td.k{width:22%}.gaps td.k .src{margin-top:6px}
.gaps th.num{white-space:normal;width:11%}
td.q{width:40%}
.dense td{padding-top:3px;padding-bottom:3px;font-size:12.5px}`;

const html = `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(TITLE)}</title>
${brand.fontUrl ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="${esc(brand.fontUrl)}" rel="stylesheet">` : ""}
<style>${css}</style></head>
<body><main class="deck">
${nb(cover)}
${nb(slides.join("\n"))}
</main></body></html>`;
const outFile = path.resolve(dir, args.out && args.out !== "true" ? args.out : "report.html");
fs.writeFileSync(outFile, html);
const mdFile = outFile.replace(/\.html?$/i, "") + ".md";
fs.writeFileSync(mdFile, md.join("\n\n") + "\n");
console.log(`${outFile}: ${page} slides, ${(html.length / 1024).toFixed(0)} kB\n${mdFile}`);
