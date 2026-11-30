#!/usr/bin/env node
// Builds report.html (slides), report.md and hinnat.csv from the work folder. Node 18+, no dependencies.
//   node report.mjs --dir <work folder> [--lang fi|en] [--note "..."] [--brand "NAME"] [--icons off|ai] [--out report.html]
// Reads result.json (analyze.mjs), brief.json, yritykset/<domain>.json and havainnot.json (written by the agent from
// the pages it read), and mainoskuvat/index.json (adshots.mjs) when it exists. A slide without data is left out.
// One HTML file with no scripts. Opens in any browser and prints to PDF one slide per page.
// The look (name, colours, font, logo) comes from brand.json: the one in the work folder, else the one in the skill folder.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rest = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) continue;
  const next = rest[i + 1];
  args[rest[i].slice(2)] = next !== undefined && !next.startsWith("--") ? rest[++i] : "true";
}
const dir = path.resolve(args.dir ?? ".");
const here = path.dirname(fileURLToPath(import.meta.url));
const has = (f) => fs.existsSync(path.join(dir, f));
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const read = (f, fallback) => (has(f) ? readJson(path.join(dir, f)) : fallback);
if (!has("result.json")) {
  console.error("result.json not found. Run analyze.mjs first.");
  process.exit(1);
}
const r = read("result.json");
const brief = read("brief.json", {});
const obs = read("havainnot.json", {});
const shots = read("mainoskuvat/index.json", []);
const brandFile = [path.join(dir, "brand.json"), path.join(here, "..", "brand.json")].find((f) => fs.existsSync(f));
const brand = brandFile ? readJson(brandFile) : {};
const col = { paper: "#ffffff", soft: "#f3f3f3", ink: "#141414", muted: "#6b6b6b", line: "#e2e2e2", accent: "#ff5a1f", night: "#000000", ...(brand.colors ?? {}) };
const font = brand.font || "Hanken Grotesk";
const lang = (args.lang ?? brief.lang ?? "fi") === "en" ? "en" : "fi";
const fi = lang === "fi";
// Site icons of companies and AIs come from Google's favicon service when the report is opened.
// "icons": false in brand.json or --icons off leaves them out, "icons": "ai" or --icons ai keeps only the icons of the AIs
// (for made-up companies).
const icons = args.icons === "off" || args.icons === "ai" ? args.icons : brand.icons === false ? "off" : brand.icons === "ai" ? "ai" : "all";
const ENGINE_SITE = { chatgpt: "chatgpt.com", gemini: "gemini.google.com", aimode: "google.com", aioverview: "google.com", perplexity: "perplexity.ai", copilot: "copilot.microsoft.com", claude: "claude.ai" };
const brandName = args.brand && args.brand !== "true" ? args.brand : brand.name ?? "";

// ---------- small helpers ----------
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Numbers stay on one line: 1 500 € and 25 % do not break in the middle.
const nb = (s) => String(s).replace(/(\d) (\d{3})/g, "$1 $2").replace(/(\d) (€|%)/g, "$1 $2");
const dt = (d) => (!d ? "" : fi ? String(d).slice(0, 10).split("-").reverse().map(Number).join(".") : String(d).slice(0, 10));
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const clip = (s, n) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n).replace(/\s\S*$/, "")} …` : t; };
const pathOf = (u) => String(u ?? "").replace(/^https?:\/\/[^/]+/, "") || "/";
const csv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const img = (domain) => `<img class="ico" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&amp;sz=64" alt="" width="20" height="20" loading="lazy" referrerpolicy="no-referrer">`;
const ico = (domain) => (icons === "all" && domain ? img(domain) : "");
const engIco = (id) => (icons !== "off" && ENGINE_SITE[id] ? img(ENGINE_SITE[id]) : "");
const gap = (t) => `<span class="gap">${esc(t)}</span>`;
const tag = (kind, text) => `<span class="v m-${kind}">${esc(text)}</span>`;

// ---------- the data ----------
const cos = r.companies.map((c) => ({ ...c, d: read(`yritykset/${c.domain}.json`, null), site: read(`sivut/${c.domain}.json`, null) }));
const own = cos.find((c) => c.own) ?? cos[0];
const others = cos.filter((c) => !c.own);
const N = cos.length;
const KW = r.google.checked;
const ANS = r.ai.answers;
const nm = (c) => ico(c.domain) + (c.own ? `<b class="own">${esc(c.name)}</b>` : esc(c.name));
const me = (c) => (c.own ? "me" : "");
const pagesOf = (c) => (c.d?.pages_read?.length ? c.d.pages_read.length : c.site?.pages?.length ?? 0);
const pagesRead = others.reduce((s, c) => s + pagesOf(c), 0);
const anyRead = cos.some((c) => c.d);
const services = (brief.services ?? []).map((s) => (typeof s === "string" ? { key: s, label: s } : { key: String(s.key), label: String(s.label ?? s.key) })).slice(0, 8);
const win = `${dt(r.window.from)}–${dt(r.window.to)}`;
const fetched = (ch) => cos.some((c) => c.ads[ch].status !== "not_fetched");
const adCount = (c, ch) => (c.ads[ch].status === "not_fetched" ? null : c.ads[ch].status === "no_ads" ? 0 : c.ads[ch].count);
const engines = r.ai.engines;
const market = brief.market?.label ?? (fi ? ((brief.market?.country ?? "FI") === "FI" ? "Suomi, suomenkieliset haut" : `${brief.market?.country ?? ""}, ${brief.market?.language_code ?? ""}`) : `${brief.market?.country ?? "FI"}, language ${brief.market?.language_code ?? "fi"}`);

// ---------- the words ----------
const T = fi
  ? {
      title: "Kilpailijakartoitus", credit: brand.credit?.fi ?? "", made: "Tehty", market: "Markkina", sources: "Lähteet", company: "Yritys", you: "te",
      sCompetitors: N - 1 === 1 ? "kilpailija" : "kilpailijaa", sPages: "kilpailijoiden sivua luettu", sKeywords: "hakusanaa tarkistettu", sAnswers: "tekoälyn vastausta",
      srcList: ["yritysten julkiset sivut", KW && "Googlen tulossivut", ANS && engines.map((e) => e.label).join(", "), (fetched("google") || fetched("meta")) && "julkiset mainoskirjastot"].filter(Boolean).join(", "),
      notRead: "sivuja ei luettu", notFetched: "ei haettu", noPrice: "ei hintaa sivulla", noService: "palvelua ei löytynyt sivuilta", notSaid: "ei mainittu", noAudience: "ei nimeä kohderyhmää luetuilla sivuilla", atLeast: "väh. ",
      k: { situation: "Tilannekuva", who: "Keitä verrataan", messages: "Viestit", difference: "Erottuminen", offering: "Tarjooma", prices: "Hinnat", google: "Google", pages: "Sivut", ads: "Mainokset", ai: "Tekoäly", proof: "Todisteet", decisions: "Mitä tästä seuraa", method: "Menetelmä" },
      h: {
        situation: "Missä kukin näkyy: Google, tekoäly ja hinnat", who: `${N - 1} yritystä, joihin teitä verrataan`, messages: "Mitä kukin lupaa etusivullaan", difference: "Kuka muu sanoo saman kuin te", offering: "Mitä kukin myy",
        prices: "Mitä hintoja kukin kertoo sivuillaan", google: "Kuka on Googlen kymmenen kärjessä missäkin aiheessa", pages: "Sivut, jotka ovat kymmenen kärjessä", ads: "Kuka mainostaa missäkin", adtexts: "Mitä Meta-mainoksissa sanotaan",
        adimages: (ch) => `Miltä mainokset näyttävät: ${ch}`, ai: "Kenet tekoäly nimeää", aiquestions: "Missä kysymyksissä kukin mainitaan", aiquotes: "Millä sanoilla tekoäly kuvaa kutakin", proof: "Mitä todisteita kukin näyttää sivuillaan",
        decisions: (n) => `${n} ${n === 1 ? "asia, jonka" : "asiaa, jotka"} omistaja päättää`, method: "Miten kartoitus tehtiin ja mitä se ei kerro",
      },
      s: {
        situation: "Yksi rivi yritystä kohden. Google = monellako tarkistetulla hakusanalla yritys on kymmenen kärjessä. Tekoäly = monessako vastauksessa yritys mainittiin nimeltä.",
        who: "Listalta = omistaja valitsi yrityksen ehdokaslistalta, joka koottiin Googlen tulossivuista ja tekoälyn vastauksista. Nimetty = omistaja nimesi yrityksen itse.",
        messages: "Pääotsikko ja painikkeen teksti on lainattu etusivulta sellaisenaan. Kohderyhmä on se, jonka yritys itse nimeää sivuillaan.",
        difference: "Jokaista teidän erottavaa asiaanne haettiin kilpailijoiden luetuilta sivuilta. Lainaukset ovat sanasta sanaan.",
        offering: "Luettu yritysten sivuilta. Täysi ympyrä = palvelulla on oma sivu. Puolikas = palvelu mainitaan, mutta omaa sivua ei luettu.",
        prices: "Vain hinnat, jotka lukevat yrityksen omalla sivulla. Palvelut eivät sisällä samoja asioita, joten rivit eivät ole suoraan vertailukelpoisia.",
        google: `Tulossivu luettiin ${KW} hakusanalle${r.google.dates.length ? ` ${r.google.dates[0] === r.google.dates[1] ? dt(r.google.dates[0]) : `${dt(r.google.dates[0])}–${dt(r.google.dates[1])}`}` : ""}. Ruutu kertoo, monellako aiheen hakusanalla yritys oli kymmenen kärjessä.`,
        pages: "Verrattavien yritysten sivut, jotka olivat kymmenen kärjessä jollakin tarkistetulla hakusanalla, parhaasta sijasta alkaen.",
        ads: `Mainokset, jotka näkyivät ${win}. Google: Ads Transparency Center (haku, YouTube ja display). Meta: mainoskirjasto (Facebook ja Instagram). Luku on eri mainosversioiden määrä, ei budjetti.`,
        adtexts: "Yksi mainos yritystä kohden: se, joka on näkynyt pisimpään. Teksti on lainattu mainoksesta sellaisenaan ja katkaistu, jos se on pitkä.",
        adimages: (lib) => `Kuvankaappaukset mainoksista, jotka näkyivät ${win}. Enintään kaksi mainosta yritystä kohden. Lähde: ${lib}. Kuvaa klikkaamalla mainos aukeaa kirjastossa.`,
        ai: `${r.ai.questions.length} ostajan kysymystä kysyttiin ${engines.length} tekoälyltä${r.ai.runs > 1 ? ` ${r.ai.runs} kertaa` : ""}, yhteensä ${ANS} vastausta. Luku kertoo, monessako vastauksessa yritys mainittiin nimeltä.`,
        aiquestions: "Luku kertoo, monessako kysymyksen vastauksessa yritys mainittiin.",
        aiquotes: "Yksi lause yritystä kohden, lainattu vastauksesta sellaisenaan.",
        proof: "Luettu yritysten omilta sivuilta. Luvut kertovat, mitä on julki, eivät sitä, kuka on paras.",
        decisions: "Kartoitus kertoo, mitä markkinassa näkyy. Se ei päätä puolestanne. Jokainen kohta on kysymys, johon vastaus muuttaa sitä, mitä seuraavaksi tehdään.",
      },
      th: {
        googleTop: "Google, kymmenen kärjessä", aiAnswers: "Tekoälyn vastaukset", pricesOnSite: "Hinnat verkkosivulla", h1: "Etusivun pääotsikko", why: "Miksi mukana", how: "Miten valittu", audience: "Kenelle", cta: "Mihin sivu ohjaa",
        claim: "Teidän erottava asianne", who: "Kuka muu sanoo saman", note: "Huomio", where: "Missä hinta lukee", total: "Yhteensä", page: "Sivu", keyword: "Hakusana", rank: "Sija", formats: "Googlen muodot",
        oldestG: "Vanhin yhä näkyvä, Google", oldestM: "Vanhin yhä näkyvä, Meta", answers: "Vastauksia", share: "Osuus", cases: "Asiakastarinoita", casesNum: "Joissa luku", badges: "Tunnustukset sivuilla", numbers: "Luvut, joilla yritys kuvaa itseään",
        topic: "Aihe", saw: "Mitä kartoitus näytti", ask: "Päätettävä",
      },
      list: "listalta", named: "nimetty", onlyYou: "vain te", someSay: "osa sanoo", nobody: "Ei kukaan",
      nPrices: (n) => `${n} ${n === 1 ? "hinta" : "hintaa"}`, noPrices: "ei hintoja sivulla", words: (n) => `${n} ${n === 1 ? "sana" : "sanaa"}`,
      legend: ["oma palvelusivu", "mainittu, omaa sivua ei luettu", "ei löytynyt luetuilta sivuilta"],
      fmt: { text: "teksti", image: "kuva", video: "video" }, noAds: "ei mainoksia", shownFrom: (d) => `näkynyt ${d} alkaen`, lastShown: (d) => `viimeksi ${d}`,
      alsoSeen: "Samoissa hauissa ja vastauksissa näkyivät usein myös nämä, mutta ne eivät ole tässä kartoituksessa: ", otherSites: "Hakemistot ja mediat samoissa hauissa: ",
      pagesMore: (n) => `Lisäksi ${n} muuta sivua, kaikki tiedostossa result.json.`, noUrl: "Osasta tuloksia Google antoi vain sivupolun, ei koko osoitetta: niissä näkyy polku sellaisenaan.",
      adNoText: "Google-mainosten tekstiä ei saada datana. Se näkyy mainosten kuvista, jos kuvat on otettu.", adNone: "Ei mainoksia tässä kanavassa: ",
      liNote: "LinkedInin mainoksia ei haettu tässä kartoituksessa.", liManual: "LinkedInin luvut on katsottu mainoskirjastosta käsin.",
      thin: "Näin pienellä vastausmäärällä alle noin 10 prosenttiyksikön ero on satunnaisvaihtelua.", notNamed: (n) => `Ei mainittu yhdessäkään ${n} vastauksesta.`, namedIn: (n) => `mainittu ${n} vastauksessa`, wordsUsed: "Sanat, joilla kuvataan: ",
      questionsVerbatim: "Kysymykset sanasta sanaan: ", pricesFile: "Jokaisen hinnan sivun osoite ja lainaus on tiedostossa hinnat.csv.", read: (d) => `Luettu ${d}.`,
      m: {
        what: "Mitä luettiin", notChecked: "Mitä jäi tarkistamatta", notTold: "Mitä kartoitus ei kerro", hLook: "Ilme", files: "Tiedostot", costs: "Kulut", hChoice: "Miten kilpailijat valittiin",
        sites: `${N} yrityksen julkiset sivut: etusivu sekä palvelu-, hinta-, asiakas- ja yrityssivuja. Kilpailijoilta ${pagesRead} sivua, ilman kirjautumista.`,
        google: `Googlen tulossivu ${KW} hakusanalle (${market}). Lähde: ${r.google.source || "DataForSEO"}.`,
        ai: `${ANS} tekoälyn vastausta: ${r.ai.questions.length} kysymystä, ${engines.map((e) => e.label).join(", ")}${r.ai.runs > 1 ? `, ${r.ai.runs} kertaa` : ""}.`,
        gads: `Google-mainokset Ads Transparency Centeristä, ${win}.`, mads: `Meta-mainokset Metan mainoskirjaston rajapinnasta, ${win}.`,
        choice: `Googlen tulossivuista ja tekoälyn vastauksista koottiin lista yrityksistä, jotka näkyivät niissä useimmin. Omistaja valitsi listalta ${others.filter((c) => c.source !== "named").length} ja nimesi itse ${others.filter((c) => c.source === "named").length}.`,
        failed: (n, list) => `${n} hakusanalle ei saatu tulossivua: ${list}.`, chNot: (ch) => `${ch}-mainokset: ei haettu.`,
        adText: "Google-mainosten tekstit datana: lähde ei palauta niitä.", capped: "Mainosten määrä on alaraja niillä, joilla luvun edessä lukee väh.: kirjastosta haettiin rajattu määrä.", unread: "Sama lupaus tai hinta voi olla sivulla, jota ei luettu.",
        told: ["Liikennettä, myyntiä, mainosbudjettia tai mainosten tuloksia. Niitä ei näe ulkoa.", "Hintoja, jotka annetaan vain tarjouksessa.", "Sitä, kuka on paras. Raportti kirjaa, mitä kukin sanoo ja missä näkyy."],
        look: `Raportti on tehty ${brand.name ? "nimellä " + brand.name : "oletusilmeellä"}. Sen saa muuttaa oman brändin näköiseksi: nimi, logo, fontti ja värit ovat tiedostossa brand.json.`,
      },
    }
  : {
      title: "Competitor mapping", credit: brand.credit?.en ?? "", made: "Made", market: "Market", sources: "Sources", company: "Company", you: "you",
      sCompetitors: N - 1 === 1 ? "competitor" : "competitors", sPages: "competitor pages read", sKeywords: "keywords checked", sAnswers: "AI answers",
      srcList: ["the companies' public websites", KW && "Google result pages", ANS && engines.map((e) => e.label).join(", "), (fetched("google") || fetched("meta")) && "public ad libraries"].filter(Boolean).join(", "),
      notRead: "pages not read", notFetched: "not fetched", noPrice: "no price on the site", noService: "service not found on the site", notSaid: "not mentioned", noAudience: "names no audience on the pages read", atLeast: "min. ",
      k: { situation: "Overview", who: "Who is compared", messages: "Messages", difference: "Differentiation", offering: "Offering", prices: "Prices", google: "Google", pages: "Pages", ads: "Ads", ai: "AI", proof: "Proof", decisions: "What follows", method: "Method" },
      h: {
        situation: "Where each company is seen: Google, AI and prices", who: `${N - 1} companies you are compared with`, messages: "What each promises on its front page", difference: "Who else says the same as you", offering: "What each sells",
        prices: "Which prices each shows on its site", google: "Who is in Google's top ten on each topic", pages: "Pages that are in the top ten", ads: "Who advertises where", adtexts: "What the Meta ads say",
        adimages: (ch) => `What the ads look like: ${ch}`, ai: "Who the AIs name", aiquestions: "In which questions each is named", aiquotes: "The words the AIs use for each", proof: "What proof each shows on its site",
        decisions: (n) => `${n} ${n === 1 ? "thing" : "things"} for the owner to decide`, method: "How the mapping was made and what it does not tell",
      },
      s: {
        situation: "One row per company. Google = on how many checked keywords the company is in the top ten. AI = in how many answers the company was named.",
        who: "From the list = the owner picked the company from the candidate list built from Google result pages and AI answers. Named = the owner named the company.",
        messages: "The headline and the button text are quoted from the front page as they are. The audience is the one the company itself names.",
        difference: "Each of your differentiators was looked for on the competitor pages that were read. Quotes are word for word.",
        offering: "Read from the companies' sites. Full circle = the service has its own page. Half = the service is mentioned, but no page of its own was read.",
        prices: "Only prices written on the company's own site. The services do not include the same things, so the rows are not directly comparable.",
        google: `The result page was read for ${KW} keywords${r.google.dates.length ? ` ${r.google.dates[0] === r.google.dates[1] ? dt(r.google.dates[0]) : `${dt(r.google.dates[0])} to ${dt(r.google.dates[1])}`}` : ""}. A cell tells on how many keywords of the topic the company was in the top ten.`,
        pages: "Pages of the compared companies that were in the top ten on a checked keyword, best rank first.",
        ads: `Ads shown ${win}. Google: Ads Transparency Center (search, YouTube and display). Meta: Ad Library (Facebook and Instagram). The number is the count of ad versions, not budget.`,
        adtexts: "One ad per company: the one that has run the longest. The text is quoted from the ad as it is and cut if long.",
        adimages: (lib) => `Screenshots of ads shown ${win}. At most two ads per company. Source: ${lib}. Click an image to open the ad in the library.`,
        ai: `${r.ai.questions.length} buyer questions were asked from ${engines.length} AIs${r.ai.runs > 1 ? ` ${r.ai.runs} times` : ""}, ${ANS} answers in all. The number tells in how many answers the company was named.`,
        aiquestions: "The number tells in how many answers to the question the company was named.",
        aiquotes: "One sentence per company, quoted from an answer as it is.",
        proof: "Read from the companies' own sites. The numbers tell what is public, not who is best.",
        decisions: "The mapping tells what is visible in the market. It does not decide for you. Each item is a question whose answer changes what is done next.",
      },
      th: {
        googleTop: "Google, in the top ten", aiAnswers: "AI answers", pricesOnSite: "Prices on the site", h1: "Front page headline", why: "Why included", how: "How chosen", audience: "For whom", cta: "Where the page leads",
        claim: "Your differentiator", who: "Who else says it", note: "Note", where: "Where the price is", total: "Total", page: "Page", keyword: "Keyword", rank: "Rank", formats: "Google formats",
        oldestG: "Oldest still shown, Google", oldestM: "Oldest still shown, Meta", answers: "Answers", share: "Share", cases: "Customer stories", casesNum: "With a number", badges: "Recognitions on the site", numbers: "Numbers the company uses of itself",
        topic: "Topic", saw: "What the mapping showed", ask: "To decide",
      },
      list: "from the list", named: "named", onlyYou: "only you", someSay: "some say it", nobody: "Nobody",
      nPrices: (n) => `${n} ${n === 1 ? "price" : "prices"}`, noPrices: "no prices on the site", words: (n) => `${n} ${n === 1 ? "keyword" : "keywords"}`,
      legend: ["own service page", "mentioned, no page of its own read", "not found on the pages read"],
      fmt: { text: "text", image: "image", video: "video" }, noAds: "no ads", shownFrom: (d) => `shown since ${d}`, lastShown: (d) => `last ${d}`,
      alsoSeen: "These were also seen often in the same searches and answers, but are not in this mapping: ", otherSites: "Directories and media in the same searches: ",
      pagesMore: (n) => `Plus ${n} more pages, all in result.json.`, noUrl: "For some results Google gave only the page path, not the full address: those show the path as it came.",
      adNoText: "The text of Google ads does not come as data. It shows in the ad images, if they were taken.", adNone: "No ads in this channel: ",
      liNote: "LinkedIn ads were not fetched in this mapping.", liManual: "The LinkedIn numbers were looked up in the ad library by hand.",
      thin: "With this few answers a difference under about 10 percentage points is random variation.", notNamed: (n) => `Not named in any of the ${n} answers.`, namedIn: (n) => `named in ${n} answers`, wordsUsed: "Words used: ",
      questionsVerbatim: "The questions word for word: ", pricesFile: "The page address and the quote of every price are in hinnat.csv.", read: (d) => `Read ${d}.`,
      m: {
        what: "What was read", notChecked: "What was not checked", notTold: "What the mapping does not tell", hLook: "Look", files: "Files", costs: "Costs", hChoice: "How the competitors were chosen",
        sites: `The public websites of ${N} companies: the front page and service, price, customer and company pages. ${pagesRead} competitor pages, without logging in.`,
        google: `Google's result page for ${KW} keywords (${market}). Source: ${r.google.source || "DataForSEO"}.`,
        ai: `${ANS} AI answers: ${r.ai.questions.length} questions, ${engines.map((e) => e.label).join(", ")}${r.ai.runs > 1 ? `, ${r.ai.runs} times` : ""}.`,
        gads: `Google ads from the Ads Transparency Center, ${win}.`, mads: `Meta ads from Meta's Ad Library API, ${win}.`,
        choice: `A list of the companies seen most often was built from Google result pages and AI answers. The owner picked ${others.filter((c) => c.source !== "named").length} from the list and named ${others.filter((c) => c.source === "named").length}.`,
        failed: (n, list) => `No result page for ${n} keywords: ${list}.`, chNot: (ch) => `${ch} ads: not fetched.`,
        adText: "The texts of Google ads as data: the source does not return them.", capped: "The ad count is a lower bound where it starts with min.: a limited number was fetched from the library.", unread: "The same promise or price may be on a page that was not read.",
        told: ["Traffic, sales, ad budgets or ad results. They cannot be seen from outside.", "Prices given only in a quote.", "Who is best. The report records what each says and where each is seen."],
        look: `The report uses ${brand.name ? "the " + brand.name + " theme" : "the default look"}. Restyle it to your own brand: the name, logo, font and colours are in brand.json.`,
      },
    };
const TITLE = `${T.title}: ${r.company}`;
const title = (key, fallback) => esc(obs.titles?.[key] ?? fallback);
const note = (key, auto = "") => { const t = [obs.notes?.[key], auto].filter(Boolean); return t.length ? t.map((x) => `<p class="note below">${esc(x)}</p>`).join("") : ""; };

// ---------- slides ----------
let page = 1;
const slides = [];
let md = `# ${TITLE}\n\n${T.made} ${dt(r.date)} · ${market}\n`;
const mdTable = (head, rows) => `\n| ${head.join(" | ")} |\n|${head.map(() => " --- ").join("|")}|\n${rows.map((x) => `| ${x.map((v) => String(v ?? "").replace(/\|/g, "/").replace(/\s+/g, " ")).join(" | ")} |`).join("\n")}\n`;
function slide(key, kicker, h2, sub, body, mdBody = "") {
  page += 1;
  slides.push(`<section class="slide" id="${key}"><p class="kicker">${esc(kicker)}</p><h2>${h2}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}<div class="body">${body}</div><footer class="foot"><span>${esc(TITLE)}</span><span>${esc(T.credit)}</span><span>${page}</span></footer></section>`);
  md += `\n## ${h2.replace(/&amp;/g, "&").replace(/&quot;/g, '"')}\n${sub ? `\n${sub}\n` : ""}${mdBody}`;
  for (const x of [obs.notes?.[key]].filter(Boolean)) md += `\n${x}\n`;
}

const cover = `<section class="slide cover">${brand.logo ? `<img class="logo" src="${esc(brand.logo)}" alt="${esc(brandName)}">` : `<p class="brand">${esc(brandName)}</p>`}
<div class="cover-main"><p class="kicker">${T.title}</p><h1>${esc(r.company)}</h1>
<dl class="stats"><div><dt>${T.sCompetitors}</dt><dd>${N - 1}</dd></div>${pagesRead ? `<div><dt>${T.sPages}</dt><dd>${pagesRead}</dd></div>` : ""}${KW ? `<div><dt>${T.sKeywords}</dt><dd>${KW}</dd></div>` : ""}${ANS ? `<div><dt>${T.sAnswers}</dt><dd>${ANS}</dd></div>` : ""}</dl>
<div class="cover-meta"><span><b>${T.made}</b>${dt(r.date)}</span><span><b>${T.market}</b>${esc(market)}</span><span><b>${T.sources}</b>${esc(T.srcList)}</span>${args.note && args.note !== "true" ? `<span class="cover-note">${esc(args.note)}</span>` : ""}</div></div></section>`;

// Situation
{
  const price = (c) => (!c.d ? gap(T.notRead) : (c.d.prices ?? []).length ? esc(T.nPrices(c.d.prices.length)) : esc(T.noPrices));
  const priceTxt = (c) => (!c.d ? T.notRead : (c.d.prices ?? []).length ? T.nPrices(c.d.prices.length) : T.noPrices);
  const head = [T.company, KW && T.th.googleTop, ANS && T.th.aiAnswers, anyRead && T.th.pricesOnSite].filter(Boolean);
  const rows = cos.map((c) => `<tr class="${me(c)}"><td class="k">${nm(c)}</td>
${KW ? `<td class="barc"><span class="bar"><i style="width:${pct(c.google.top10, KW)}%"></i></span><span class="num">${c.google.top10} / ${KW}</span></td>` : ""}
${ANS ? `<td class="barc"><span class="bar"><i style="width:${c.ai.share}%"></i></span><span class="num">${c.ai.share} %</span></td>` : ""}
${anyRead ? `<td>${price(c)}</td>` : ""}</tr>`).join("");
  const takes = (obs.takes ?? []).slice(0, 3);
  slide("situation", T.k.situation, title("situation", T.h.situation), T.s.situation,
    `<table class="board"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
${takes.length ? `<div class="take">${takes.map((t) => `<div><b>${esc(t.title)}</b><p>${esc(t.text)}</p></div>`).join("")}</div>` : ""}${note("situation")}`,
    mdTable(head, cos.map((c) => [c.name + (c.own ? ` (${T.you})` : ""), KW && `${c.google.top10} / ${KW}`, ANS && `${c.ai.answers} / ${ANS} (${c.ai.share} %)`, anyRead && priceTxt(c)].filter((x) => x !== false && x !== 0))) + takes.map((t) => `\n**${t.title}.** ${t.text}\n`).join(""));
}

// Who is compared
{
  const showH1 = others.some((c) => c.d?.home?.h1);
  const rows = others.map((c) => `<tr><td class="k">${ico(c.domain)}${esc(c.name)}<span class="src">${esc(c.domain)}</span></td>${showH1 ? `<td>${c.d?.home?.h1 ? esc(c.d.home.h1) : gap(T.notRead)}</td>` : ""}<td>${esc(c.why)}</td><td>${tag(c.source === "named" ? "confirmed" : "derived", c.source === "named" ? T.named : T.list)}</td></tr>`).join("");
  const also = r.alsoSeen?.length ? T.alsoSeen + r.alsoSeen.map((x) => x.name).join(", ") + "." : "";
  const dirs = r.otherSites?.length ? T.otherSites + r.otherSites.map((x) => x.domain).join(", ") + "." : "";
  slide("who", T.k.who, title("who", T.h.who), T.s.who,
    `<table class="facts"><thead><tr><th>${T.company}</th>${showH1 ? `<th>${T.th.h1}</th>` : ""}<th>${T.th.why}</th><th>${T.th.how}</th></tr></thead><tbody>${rows}</tbody></table>${note("who", [also, dirs].filter(Boolean).join(" "))}`,
    mdTable([T.company, T.th.why, T.th.how], others.map((c) => [`${c.name} (${c.domain})`, c.why, c.source === "named" ? T.named : T.list])) + (also ? `\n${also}\n` : ""));
}

// Messages
if (cos.some((c) => c.d?.home?.h1)) {
  const rows = cos.map((c) => `<tr class="${me(c)}"><td class="k">${nm(c)}</td><td class="q">${c.d?.home?.h1 ? `”${esc(c.d.home.h1)}”` : gap(T.notRead)}</td><td>${c.d?.audience?.text ? esc(c.d.audience.text) : gap(c.d ? T.noAudience : T.notRead)}</td><td>${esc(String(c.d?.home?.cta ?? "").replace(/\s*→$/, ""))}</td></tr>`).join("");
  slide("messages", T.k.messages, title("messages", T.h.messages), T.s.messages,
    `<table class="facts"><thead><tr><th>${T.company}</th><th>${T.th.h1}</th><th>${T.th.audience}</th><th>${T.th.cta}</th></tr></thead><tbody>${rows}</tbody></table>${note("messages")}<p class="src below">${esc(T.read(dt(own.d?.read ?? r.date)))}</p>`,
    mdTable([T.company, T.th.h1, T.th.audience, T.th.cta], cos.map((c) => [c.name, c.d?.home?.h1 ?? "", c.d?.audience?.text ?? "", c.d?.home?.cta ?? ""])));
}

// Differentiation
if ((obs.differentiation ?? []).length) {
  const rows = obs.differentiation.map((x) => `<tr><td class="k">${esc(x.claim)}</td><td>${esc(x.who || T.nobody)}</td><td>${esc(x.note)}</td><td>${tag(x.only ? "confirmed" : "derived", x.only ? T.onlyYou : T.someSay)}</td></tr>`).join("");
  slide("difference", T.k.difference, title("difference", T.h.difference), T.s.difference,
    `<table class="facts"><thead><tr><th>${T.th.claim}</th><th>${T.th.who}</th><th>${T.th.note}</th><th></th></tr></thead><tbody>${rows}</tbody></table>${note("difference", T.m.unread)}`,
    mdTable([T.th.claim, T.th.who, T.th.note, ""], obs.differentiation.map((x) => [x.claim, x.who || T.nobody, x.note, x.only ? T.onlyYou : T.someSay])));
}

// Offering
if (services.length && anyRead) {
  const level = (c, k) => { const s = c.d?.services?.[k]; return !s ? 0 : s === true || s.level === "page" ? 2 : 1; };
  const rows = cos.map((c) => `<tr class="${me(c)}"><td class="k">${nm(c)}</td>${services.map((s) => `<td class="c">${c.d ? `<span class="dot d${level(c, s.key)}"></span>` : gap("–")}</td>`).join("")}</tr>`).join("");
  slide("offering", T.k.offering, title("offering", T.h.offering), T.s.offering,
    `<table class="matrix"><thead><tr><th>${T.company}</th>${services.map((s) => `<th class="c">${esc(s.label)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
<div class="legend"><span><span class="dot d2"></span>${T.legend[0]}</span><span><span class="dot d1"></span>${T.legend[1]}</span><span><span class="dot d0"></span>${T.legend[2]}</span></div>${note("offering")}`,
    mdTable([T.company, ...services.map((s) => s.label)], cos.map((c) => [c.name, ...services.map((s) => ["–", "◐", "●"][level(c, s.key)])])) + `\n● ${T.legend[0]} · ◐ ${T.legend[1]} · – ${T.legend[2]}\n`);
}

// Prices
const priceRows = cos.flatMap((c) => (c.d?.prices ?? []).map((p) => ({ c, ...p })));
if (anyRead && priceRows.length) {
  const label = (k) => services.find((s) => s.key === k)?.label ?? k;
  const keys = [...new Set(priceRows.map((p) => p.service).filter(Boolean))].map((k) => [k, new Set(priceRows.filter((p) => p.service === k).map((p) => p.c.domain)).size]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k);
  const cellTxt = (c, k) => { const p = (c.d?.prices ?? []).filter((x) => x.service === k); return p.length ? p.map((x) => x.price).join("; ") : !c.d ? T.notRead : c.d.services?.[k] ? T.noPrice : T.noService; };
  const where = (c) => [...new Set((c.d?.prices ?? []).map((p) => pathOf(p.url)))].slice(0, 3).join(", ");
  const rows = cos.map((c) => `<tr class="${me(c)}"><td class="k">${nm(c)}</td>${keys.map((k) => { const has = (c.d?.prices ?? []).some((x) => x.service === k); return `<td>${has ? esc(cellTxt(c, k)) : gap(cellTxt(c, k))}</td>`; }).join("")}<td class="s">${esc(where(c))}</td></tr>`).join("");
  const rest = priceRows.filter((p) => !keys.includes(p.service));
  slide("prices", T.k.prices, title("prices", T.h.prices), T.s.prices,
    `<table class="facts"><thead><tr><th>${T.company}</th>${keys.map((k) => `<th>${esc(label(k))}</th>`).join("")}<th>${T.th.where}</th></tr></thead><tbody>${rows}</tbody></table>${note("prices", rest.length ? rest.slice(0, 4).map((p) => `${p.c.name}: ${p.what || label(p.service)} ${p.price}`).join(" · ") + "." : "")}<p class="src below">${esc(T.pricesFile)}</p>`,
    mdTable([T.company, ...keys.map(label), T.th.where], cos.map((c) => [c.name, ...keys.map((k) => cellTxt(c, k)), where(c)])));
}

// Google
const heat = (v, of) => { const x = of ? v / of : 0; return `<span class="heat h${v === 0 ? 0 : x < 0.34 ? 1 : x < 0.67 ? 2 : 3}">${v}</span>`; };
if (KW) {
  const groups = r.google.groups.slice(0, 8);
  const grouped = groups.length > 1 || groups[0]?.name;
  const head = grouped ? groups.map((g) => `<th class="c">${esc(g.name || "–")}<span class="src">${T.words(g.count)}</span></th>`).join("") : "";
  const rows = cos.map((c) => `<tr class="${me(c)}"><td class="k">${nm(c)}</td>${grouped ? groups.map((g, i) => `<td class="c">${heat(c.google.byGroup[i], g.count)}</td>`).join("") : ""}<td class="c tot">${grouped ? c.google.top10 : heat(c.google.top10, KW)}</td></tr>`).join("");
  const failed = r.google.failed.length ? T.m.failed(r.google.failed.length, r.google.failed.join(", ")) : "";
  slide("google", T.k.google, title("google", T.h.google), T.s.google,
    `<table class="matrix heatm"><thead><tr><th>${T.company}</th>${head}<th class="c">${T.th.total}</th></tr></thead><tbody>${rows}</tbody></table>${note("google")}${failed ? `<p class="src below">${esc(failed)}</p>` : ""}`,
    mdTable([T.company, ...(grouped ? groups.map((g) => `${g.name} (${g.count})`) : []), T.th.total], cos.map((c) => [c.name, ...(grouped ? c.google.byGroup.slice(0, 8) : []), c.google.top10])));

  // Pages
  const all = cos.flatMap((c) => c.google.hits.map((h) => ({ c, ...h }))).sort((a, b) => a.rank - b.rank);
  if (all.length) {
    const shown = all.slice(0, 14);
    const where = (h) => (h.url ? pathOf(h.url) : h.crumb.replace(/^https?:\/\//, "") || "–");
    const rows = shown.map((h) => `<tr class="${me(h.c)}"><td class="k">${nm(h.c)}</td><td><code>${esc(where(h))}</code></td><td>${esc(h.keyword)}</td><td class="num">${h.rank}.</td></tr>`).join("");
    const auto = [all.length > shown.length ? T.pagesMore(all.length - shown.length) : "", shown.some((h) => !h.url) ? T.noUrl : ""].filter(Boolean).join(" ");
    slide("pages", T.k.pages, title("pages", T.h.pages), T.s.pages,
      `<table class="facts compact"><thead><tr><th>${T.company}</th><th>${T.th.page}</th><th>${T.th.keyword}</th><th class="num">${T.th.rank}</th></tr></thead><tbody>${rows}</tbody></table>${note("pages", auto)}`,
      mdTable([T.company, T.th.page, T.th.keyword, T.th.rank], all.map((h) => [h.c.name, where(h), h.keyword, h.rank])));
  }
}

// Ads
// LinkedIn: fetched through a data service, looked up by hand by the owner, or not fetched at all.
const liShown = cos.some((c) => c.ads.linkedin.status !== "not_fetched");
const liText = cos.some((c) => c.ads.linkedin.manual) ? T.liManual : liShown ? "" : T.liNote;
if (fetched("google") || fetched("meta") || liShown) {
  const cellTxt = (c, ch) => { const v = adCount(c, ch); return v === null ? T.notFetched : `${c.ads[ch].capped ? T.atLeast : ""}${v}`; };
  const cell = (c, ch) => (adCount(c, ch) === null ? `<td class="c">${gap(T.notFetched)}</td>` : `<td class="c"><span class="heat h${adCount(c, ch) ? 2 : 0}">${esc(cellTxt(c, ch))}</span></td>`);
  const fmTxt = (c) => { const f = c.ads.google.formats ?? {}; return Object.entries(f).filter(([, n]) => n).map(([k, n]) => `${T.fmt[k] ?? k} ${n}`).join(", "); };
  const fm = (c) => (c.ads.google.status === "not_fetched" ? "" : fmTxt(c) ? esc(fmTxt(c)) : gap(T.noAds));
  const rows = cos.map((c) => `<tr class="${me(c)}"><td class="k">${nm(c)}</td>${cell(c, "google")}${cell(c, "meta")}${cell(c, "linkedin")}<td>${fm(c)}</td><td>${dt(c.ads.google.oldest)}</td><td>${dt(c.ads.meta.oldest)}</td></tr>`).join("");
  const capped = cos.some((c) => c.ads.google.capped || c.ads.meta.capped);
  slide("ads", T.k.ads, title("ads", T.h.ads), T.s.ads,
    `<table class="matrix heatm ads"><thead><tr><th>${T.company}</th><th class="c">Google</th><th class="c">Meta</th><th class="c">LinkedIn</th><th>${T.th.formats}</th><th>${T.th.oldestG}</th><th>${T.th.oldestM}</th></tr></thead><tbody>${rows}</tbody></table>${note("ads", [capped ? T.m.capped : "", liText].filter(Boolean).join(" "))}`,
    mdTable([T.company, "Google", "Meta", "LinkedIn", T.th.formats], cos.map((c) => [c.name, cellTxt(c, "google"), cellTxt(c, "meta"), cellTxt(c, "linkedin"), fmTxt(c)])));

  // What the Meta ads say (Google gives no ad text)
  const tiles = cos.filter((c) => (c.ads.meta.ads ?? []).some((a) => a.text)).map((c) => {
    const a = c.ads.meta.ads.filter((x) => x.text).sort((x, y) => (x.started || "9").localeCompare(y.started || "9"))[0];
    return { c, a, html: `<section class="tile quote${c.own ? " me" : ""}"><h3>${ico(c.domain)}${esc(c.name)}</h3><p class="meta">Meta${a.platforms?.length ? ` · ${esc(a.platforms.join(", "))}` : ""}</p><p class="qt">”${esc(clip(a.text, 210))}”</p>${a.headline ? `<p class="meta"><b>${esc(a.headline)}</b></p>` : ""}${a.started ? `<p class="meta">${esc(T.shownFrom(dt(a.started)))}</p>` : ""}</section>` };
  });
  if (tiles.length)
    slide("adtexts", T.k.ads, title("adtexts", T.h.adtexts), T.s.adtexts, `<div class="quotes">${tiles.map((t) => t.html).join("")}</div>${note("adtexts", T.adNoText)}`,
      tiles.map((t) => `\n**${t.c.name}:** ”${clip(t.a.text, 210)}”${t.a.url ? ` (${t.a.url})` : ""}\n`).join(""));

  // What the ads look like (adshots.mjs → mainoskuvat/index.json)
  for (const [ch, label, lib] of [["google", "Google", "Google Ads Transparency Center"], ["meta", "Meta", fi ? "Metan mainoskirjasto" : "Meta Ad Library"]]) {
    const of = (c) => shots.filter((x) => x.domain === c.domain && x.channel === ch && fs.existsSync(path.join(dir, "mainoskuvat", x.file))).slice(0, 2);
    const withShots = cos.filter((c) => of(c).length);
    if (!withShots.length) continue;
    const cap = (x) => [T.fmt[x.format] ?? x.format, x.started && T.shownFrom(dt(x.started)), x.last && T.lastShown(dt(x.last))].filter(Boolean).join(" · ");
    const tiles2 = withShots.map((c) => `<section class="adco${c.own ? " me" : ""}"><h3>${ico(c.domain)}${esc(c.name)}</h3><div class="adimgs">${of(c).map((x) => `<figure>${x.url ? `<a href="${esc(x.url)}"><img src="mainoskuvat/${esc(x.file)}" alt="${esc(c.name)}, ${label}" loading="lazy"></a>` : `<img src="mainoskuvat/${esc(x.file)}" alt="${esc(c.name)}, ${label}" loading="lazy">`}<figcaption>${esc(cap(x))}</figcaption></figure>`).join("")}</div></section>`);
    const none = cos.filter((c) => !of(c).length).map((c) => c.name);
    slide(`adimages-${ch}`, T.k.ads, esc(obs.titles?.[`adimages-${ch}`] ?? T.h.adimages(label)), T.s.adimages(lib), `<div class="adgrid">${tiles2.join("")}</div>${none.length ? `<p class="note below">${esc(T.adNone + none.join(", "))}.</p>` : ""}`,
      withShots.map((c) => of(c).map((x) => `\n![${c.name}, ${label}](mainoskuvat/${x.file})\n`).join("")).join(""));
  }
}

// AI
if (ANS) {
  const rows = cos.map((c) => `<tr class="${me(c)}"><td class="k">${nm(c)}</td><td class="barc wide"><span class="bar"><i style="width:${c.ai.share}%"></i></span></td><td class="num">${c.ai.answers}</td><td class="num">${c.ai.share} %</td>${engines.map((e) => `<td class="num">${c.ai.byEngine[e.id] ?? 0} / ${e.answers}</td>`).join("")}</tr>`).join("");
  slide("ai", T.k.ai, title("ai", T.h.ai), T.s.ai,
    `<table class="board"><thead><tr><th>${T.company}</th><th></th><th class="num">${T.th.answers}</th><th class="num">${T.th.share}</th>${engines.map((e) => `<th class="num eng">${engIco(e.id)}${esc(e.label)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>${note("ai", ANS < 80 ? T.thin : "")}`,
    mdTable([T.company, T.th.answers, T.th.share, ...engines.map((e) => e.label)], cos.map((c) => [c.name, c.ai.answers, `${c.ai.share} %`, ...engines.map((e) => `${c.ai.byEngine[e.id] ?? 0} / ${e.answers}`)])));

  const qs = r.ai.questions.slice(0, 10);
  if (qs.length > 1) {
    const short = (q, i) => q.short || `${i + 1}.`;
    const rows2 = cos.map((c) => `<tr class="${me(c)}"><td class="k">${nm(c)}</td>${qs.map((q, i) => `<td class="c">${heat(c.ai.byQuestion[i], q.answers)}</td>`).join("")}</tr>`).join("");
    slide("aiquestions", T.k.ai, title("aiquestions", T.h.aiquestions), T.s.aiquestions,
      `<table class="matrix heatm q8"><thead><tr><th>${T.company}</th>${qs.map((q, i) => `<th class="c">${esc(short(q, i))}</th>`).join("")}</tr></thead><tbody>${rows2}</tbody></table>${note("aiquestions")}
<p class="src below">${esc(T.questionsVerbatim + qs.map((q, i) => `${i + 1}. ${q.text}`).join(" "))}</p>`,
      mdTable([T.company, ...qs.map((q, i) => short(q, i))], cos.map((c) => [c.name, ...c.ai.byQuestion.slice(0, 10)])) + `\n${T.questionsVerbatim}\n\n${qs.map((q, i) => `${i + 1}. ${q.text}`).join("\n")}\n`);
  }

  const picked = (c) => { const q = (obs.quotes ?? []).find((x) => x.domain === c.domain); if (q) return { text: q.text, engine: q.engine, words: q.words }; const a = c.ai.quotes?.[0]; return a ? { text: a.quote, engine: engines.find((e) => e.id === a.engine)?.label ?? a.engine } : null; };
  if (cos.some((c) => picked(c))) {
    const tiles = cos.map((c) => { const q = picked(c); return q ? `<section class="tile quote${c.own ? " me" : ""}"><h3>${ico(c.domain)}${esc(c.name)}</h3><p class="qt">”${esc(clip(q.text, 240))}”</p><p class="meta"><b>${esc(q.engine ?? "")}${q.engine ? " · " : ""}${esc(T.namedIn(c.ai.answers))}</b></p>${q.words ? `<p class="meta">${esc(T.wordsUsed + q.words)}</p>` : ""}</section>` : `<section class="tile quote${c.own ? " me" : ""}"><h3>${ico(c.domain)}${esc(c.name)}</h3><p class="qt gap">${esc(T.notNamed(ANS))}</p></section>`; }).join("");
    slide("aiquotes", T.k.ai, title("aiquotes", T.h.aiquotes), T.s.aiquotes, `<div class="quotes">${tiles}</div>${note("aiquotes")}`,
      cos.map((c) => { const q = picked(c); return `\n**${c.name}:** ${q ? `”${clip(q.text, 240)}” (${q.engine ?? ""})` : T.notNamed(ANS)}\n`; }).join(""));
  }
}

// Proof
if (cos.some((c) => c.d?.proof)) {
  const p = (c) => c.d?.proof ?? {};
  const numTxt = (c) => (p(c).numbers ?? []).map((x) => (typeof x === "string" ? x : x.claim)).filter(Boolean).join(" · ");
  const rows = cos.map((c) => `<tr class="${me(c)}"><td class="k">${nm(c)}</td><td class="num">${c.d ? esc(p(c).cases ?? "–") : ""}</td><td class="num">${c.d ? esc(p(c).cases_with_numbers ?? "–") : ""}</td><td>${(p(c).badges ?? []).length ? esc(p(c).badges.join(", ")) : gap(c.d ? T.notSaid : T.notRead)}</td><td>${esc(numTxt(c))}</td></tr>`).join("");
  slide("proof", T.k.proof, title("proof", T.h.proof), T.s.proof,
    `<table class="facts"><thead><tr><th>${T.company}</th><th class="num">${T.th.cases}</th><th class="num">${T.th.casesNum}</th><th>${T.th.badges}</th><th>${T.th.numbers}</th></tr></thead><tbody>${rows}</tbody></table>${note("proof")}`,
    mdTable([T.company, T.th.cases, T.th.casesNum, T.th.badges, T.th.numbers], cos.map((c) => [c.name, p(c).cases ?? "", p(c).cases_with_numbers ?? "", (p(c).badges ?? []).join(", "), numTxt(c)])));
}

// Decisions
if ((obs.decisions ?? []).length) {
  const items = obs.decisions.map((x, i) => `<tr><td class="k">${i + 1}. ${esc(x.topic)}</td><td>${esc(x.saw)}</td><td class="ask">${esc(x.ask)}</td></tr>`).join("");
  slide("decisions", T.k.decisions, title("decisions", T.h.decisions(obs.decisions.length)), T.s.decisions,
    `<table class="facts"><thead><tr><th>${T.th.topic}</th><th>${T.th.saw}</th><th>${T.th.ask}</th></tr></thead><tbody>${items}</tbody></table>${note("decisions")}`,
    mdTable([T.th.topic, T.th.saw, T.th.ask], obs.decisions.map((x, i) => [`${i + 1}. ${x.topic}`, x.saw, x.ask])));
}

// Method
{
  const what = [anyRead || pagesRead ? T.m.sites : "", KW ? T.m.google : "", ANS ? T.m.ai : "", fetched("google") ? T.m.gads : "", fetched("meta") ? T.m.mads : ""].filter(Boolean);
  const notChecked = [
    r.google.failed.length ? T.m.failed(r.google.failed.length, r.google.failed.join(", ")) : "",
    !fetched("google") ? T.m.chNot("Google") : T.m.adText,
    !fetched("meta") ? T.m.chNot("Meta") : "",
    liShown ? "" : T.liNote,
    cos.some((c) => c.ads.google.capped || c.ads.meta.capped) ? T.m.capped : "",
    anyRead ? T.m.unread : "",
    ...(obs.notChecked ?? []),
  ].filter(Boolean);
  const files = ["result.json", "ehdokkaat.json", "hinnat.csv", "mainokset.json", "mainoskuvat/", "sivut/", "yritykset/", "serps.json", "answers.json"].filter((f) => has(f.replace(/\/$/, "")) || f === "hinnat.csv");
  const ul = (a) => `<ul class="list">${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const block = (h, a, first) => (a.length ? `<p class="h3${first ? "" : " h3-gap"}">${h}</p>${ul(a)}` : "");
  slide("method", T.k.method, title("method", T.h.method), "",
    `<div class="cols"><div>${block(T.m.what, what, true)}${block(T.m.hChoice, [T.m.choice].filter(() => others.length), false)}${block(T.m.costs, obs.costs ? [obs.costs] : [], false)}${block(T.m.hLook, [T.m.look], false)}</div>
<div>${block(T.m.notChecked, notChecked, true)}${block(T.m.notTold, T.m.told, false)}<p class="h3 h3-gap">${T.m.files}</p><ul class="list"><li>${files.map((f) => `<code>${f}</code>`).join(", ")}</li></ul></div></div>`,
    `\n**${T.m.what}**\n\n${what.map((x) => `- ${x}`).join("\n")}\n\n**${T.m.notChecked}**\n\n${notChecked.map((x) => `- ${x}`).join("\n")}\n\n**${T.m.notTold}**\n\n${T.m.told.map((x) => `- ${x}`).join("\n")}\n`);
}

// ---------- files ----------
fs.writeFileSync(path.join(dir, "report.md"), nb(md).replace(/\n{3,}/g, "\n\n") + "\n");
fs.writeFileSync(path.join(dir, "hinnat.csv"), [fi ? "yritys,palvelu,mitä,hinta,lainaus,sivu,luettu" : "company,service,what,price,quote,page,read", ...priceRows.map((p) => [p.c.name, services.find((s) => s.key === p.service)?.label ?? p.service, p.what, p.price, p.quote, p.url, p.c.d.read ?? r.date].map(csv).join(","))].join("\n") + "\n");

// The look. Colours and font come from brand.json; change them there, not here.
const css = `${fs.readFileSync(path.join(here, "report.css"), "utf8")}
:root{${Object.entries(col).map(([k, v]) => `--${k}:${v}`).join(";")};--font:"${font}","Helvetica Neue",Arial,system-ui,sans-serif}
.logo{max-height:40px;max-width:220px;align-self:flex-start}
.compact td{padding-top:7px;padding-bottom:7px;font-size:14px}
.ads th.c{width:9%}.ads .heat{min-width:44px!important;width:auto!important;padding:0 10px!important;white-space:nowrap}
.q8 th.c{width:${Math.max(6, Math.min(10, Math.floor(78 / Math.max(1, Math.min(10, r.ai.questions.length)))))}%;font-size:11.5px}
.qt.gap{font-style:italic}
.ico{display:inline-block;width:20px;height:20px;border-radius:5px;vertical-align:-4px;margin-right:10px;object-fit:contain;background:#fff}
.eng .ico{width:16px;height:16px;margin-right:6px;vertical-align:-3px}
.adgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}
.adco{background:var(--soft);border-radius:14px;padding:16px 18px 14px}
.adco.me{outline:1.5px solid var(--accent)}
.adco h3{font-size:16px;font-weight:600;margin-bottom:10px}
.adimgs{display:grid;gap:14px}
.adimgs figure{margin:0;flex:1;min-width:0}
.adimgs img{display:block;width:100%;height:auto;max-height:360px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:8px}
.adimgs figcaption{margin-top:6px;font-size:12px;color:var(--muted)}
@media(max-width:1311px){.adgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){.adgrid{grid-template-columns:1fr}}`;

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
console.log(`${outFile}: ${page} slides, ${(html.length / 1024).toFixed(0)} kB\n${path.join(dir, "report.md")}\n${path.join(dir, "hinnat.csv")}`);
