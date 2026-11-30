---
name: sisaltovertailu
description: Content comparison (content gap mapping) for SEO and GEO from public data - reads the sitemap.xml of the company's own site and of a given list of competitors, groups every page under a topic, and shows which topics at least two competitors have pages on and the company has none. Adds from DataForSEO an estimate of each site's and page's Google search traffic (shown as a range and always labelled as an estimate), the number of referring sites per site and per page, and optionally how often the competitors' pages are sources in AI answers. Ends in a slide report with a topic map, the clearest gaps and the decisions the owner faces. Use when the user asks for sisältövertailu, sisältöjen vertailu, sisältöaukot, sisältöaukkoanalyysi, aihepuutteet, content gap analysis, topic gap, sitemap comparison, "mistä aiheista kilpailijat kirjoittavat", "mitä sivuja meiltä puuttuu", "vertaa sivukarttoja", competitor content, competitor backlinks per page or competitor traffic estimate.
---

# Sisältövertailu (content comparison)

You compare the pages of one company's website with the pages of its competitors' websites. You read every
site's sitemap, group the pages under topics, and show the topics the competitors cover and the company does
not. You add how much search traffic and how many links the competitors' pages get, and hand back a slide
report and the decisions the result puts in front of the owner.

## Rules

- Answer in the user's language. The report language follows it (`--lang fi` or `--lang en`).
- Only public data: sitemaps, public pages, DataForSEO, AI answers. No logging in. A site that blocks reading
  or has no sitemap is marked as not read. Never work around a block.
- Every number comes from a saved file. Counting is done by the scripts, never in your head.
- **Traffic is only an estimate.** It is based on DataForSEO data and this skill's own formula, and it is
  shown as a range. Say this every time you mention a traffic figure, in the chat as well as in the report.
  Never present it as measured traffic and never turn it into sales or money. The real number is only in the
  site's own analytics.
- The gap rule is fixed and stated in the report: a topic is **missing** when the company has no page on it
  and at least two competitors have. A topic only one competitor has is listed separately and is not a gap.
- Never judge, rank or criticise the companies. No "best", "worst", "weak", "behind". The report states what
  each site has, in the same neutral words for everyone, the owner's company included.
- A gap is a finding, not a recommendation. A topic can be missing because the company does not sell it. The
  owner decides which gaps matter.
- The result is a snapshot. Sitemaps, search results and AI answers change. Say the date.
- Paid calls: tell the user what the run will cost before the first paid call and what it cost at the end.
  Fetch once and reuse the saved files.
- Never print, log or commit API keys or tokens. They are read from the environment. If one is missing, tell
  the user which variable to set and let them set it themselves.
- The report ends in decisions, not in a to-do list of quick fixes. What to write and how is a separate piece
  of work.
- The report is the user's to restyle. Tell them once that the look (name, colours, font, logo) lives in
  `brand.json`, and offer to set it to their own brand.
- If the project has a `yrityskonteksti/` folder (made with the `yrityskonteksti` skill of this plugin), read
  `yritys.md`, `kohderyhma.md` and `brandi.md` there before the brief and do not ask again what they answer.
  Facts marked `[auki]` are not known: ask. If the work folder has no `brand.json`, copy the one from
  `yrityskonteksti/` so the report gets the company's own look.

## Files

Work in one folder per mapping, by default `sisaltovertailu/<company-slug>/` in the current project.

| File | Content |
| --- | --- |
| `brief.json` | company, domain, competitors, market, optional AI questions |
| `sivukartat/<domain>.json` | the pages read from each site's sitemap, with the date of each page when the sitemap gives it |
| `sivukartat/<domain>.txt` | optional: page addresses saved by hand, one per line, for a site without a readable sitemap |
| `aiheet.json` | the topics and the rules that put a page under a topic (you write this) |
| `otsikot.json` | page titles, for the pages the report names |
| `liikenne.json` | DataForSEO's traffic estimate per site |
| `sivuliikenne.json` | DataForSEO's traffic estimate for each site's top pages |
| `linkit.json` | referring sites per site and per page |
| `answers.json` | optional AI answers: question, engine, run, text, sources |
| `kulut.json` | what the paid lookups have cost so far, in dollars |
| `havainnot.json` | your findings: three takes and the decisions (you write this) |
| `result.json` | the counts the report is built from |
| `report.html`, `report.md` | the result: slides in one HTML file, and the same as text |
| `raw/` | raw responses, so a rerun costs nothing |
| `brand.json` | optional: the look of the report for this folder |

Scripts are in `scripts/` next to this file. They need Node 18 or newer and nothing else.

- `scripts/sitemap.mjs` is free: `read` (sitemaps), `list` (pages by folder), `titles` (page titles).
- `scripts/dataforseo.mjs` makes the paid lookups: `estimate`, `traffic`, `pages`, `links`, `answers`.
- `scripts/analyze.mjs` counts everything into `result.json`. Free, no network.
- `scripts/report.mjs` builds the report. Free, no network.
- `scripts/core.mjs` holds the rules in one place: the gap rule (`GAP`) and the traffic formula (`RANGE`).

## Data sources

| Data | Source | Cost |
| --- | --- | --- |
| Pages of each site | the site's own `sitemap.xml`, found through `robots.txt` | free |
| Traffic estimate per site | DataForSEO Labs, bulk traffic estimation | about $0.01 for the whole list |
| Traffic estimate per page | DataForSEO Labs, relevant pages | about $0.02 per site with 100 pages |
| Referring sites | DataForSEO Backlinks, bulk referring domains | about $0.02 per lookup + $0.04 per 1 000 pages |
| AI answers | DataForSEO: ChatGPT, Gemini, Google AI Mode, Perplexity | about $0.004–0.007 per answer |

`dataforseo.mjs estimate` prints the cost of this mapping from the brief. A typical run with five competitors
costs under one dollar. DataForSEO needs `DATAFORSEO_LOGIN` and `DATAFORSEO_PASSWORD` in the environment.

Without DataForSEO the skill still works: the topic map and the gaps come from the sitemaps alone, and the
report leaves out the traffic and link columns. Say so to the user and let them choose.

The link data is in DataForSEO's Backlinks API, which is a separate part of the account. If the lookup is
refused, leave the links out, or let the user export referring domains from the tool they have (Ahrefs,
Semrush, Moz, Search Console for their own site) and write `linkit.json` from it:
`{ "source": "...", "date": "YYYY-MM-DD", "domains": { "domain.fi": 120 }, "pages": { "https://domain.fi/page": 14 } }`.

### How the traffic estimate is made

DataForSEO counts for each page: the rank in Google × the monthly searches of the keyword × the average click
share of that rank, summed over every keyword the page is seen for. It covers Google's ordinary results in the
market of the brief. This skill turns the figure into a range from half to double, rounds it, and shows
anything under 20 visits as "under 20". The formula is `RANGE` in `core.mjs`. The report explains it on the
last slide and repeats on every slide with traffic that the figure is an estimate.

## Before the brief: fit to this company

Read `sovitus.md` next to this file and do what it says: find out from what you already know what kind of
company this is, ask only what is missing, and adapt the steps below. Do not run the same routine for every
company.

What the fit changes in this skill:

| Situation | What changes |
| --- | --- |
| Local business or chain | Town pages are their own topic, one per service ("Service + town"), not one topic per town. Compare with competitors in the same area. |
| B2B with a long sales cycle | Guides, customer stories and comparison pages matter more than the number of pages. Read titles for more pages (`titles --per-site 150`) so topics are recognised by content, not by folder. |
| Online shop | Product pages are excluded with a rule (`exclude`). Topics are product groups and guides. Raise `maxUrls` only for the category and guide sitemaps. |
| Large site (thousands of pages) | Read the first 3 000 pages and say so. The report marks the count with a plus sign. |
| Agency working for a client | Work in the client's folder. The brief is about the client's company. |

## Step 1: the brief

Find out, in this order, and ask only what you do not know:

1. The company and its domain.
2. The competitors: three to six sites. If the project has a `kilpailijakartoitus/<company>/brief.json`, take
   the competitors from there and show the list for a yes. Otherwise the user names them. Competitors here are
   sites that go after the same customers in search, so a guide site can be on the list.
3. The market: country and language of the searches. Finland and Finnish by default.

Write `brief.json`:

```json
{
  "company": "Company Oy",
  "domain": "company.fi",
  "competitors": [{ "name": "Other Oy", "domain": "other.fi" }],
  "market": { "location_code": 2246, "language_code": "fi", "country": "FI", "label": "Suomi, suomenkieliset haut" },
  "questions": [],
  "engines": ["chatgpt", "gemini", "aimode", "perplexity"],
  "runs": 1
}
```

`location_code` 2246 is Finland. For another market look up the code in DataForSEO's location list.

A `domain` may name one folder of a site: `"big.com/fi-fi"`. Use it when a company keeps several countries or
languages on one domain. Only pages in that folder are read and counted. The site's traffic estimate and
referring domains still cover the whole domain, and the report marks them with a star. If a competitor has
moved to a new domain (a new name, a merger), use the domain its pages are on today.

## Step 2: read the sitemaps (free)

```
node scripts/sitemap.mjs read --dir <folder>
```

The script prints how many pages each site has. For a site marked NOT READ: tell the user, and either leave it
out (the report says it was not read) or ask the user for a list of its page addresses and save it as
`sivukartat/<domain>.txt`, then run `read` again. If the own site cannot be read, the mapping cannot be made
without that list.

A sitemap with more pages than `--max` (3 000 by default) is cut. Raise `--max` only when the user wants it.

## Step 3: the topics

This is the step that needs your judgement. The scripts only count.

1. Look at what the sites have: `node scripts/sitemap.mjs list --dir <folder>` prints every site's pages by folder.
2. Read titles when addresses do not tell the topic (`/blogi/12345`, `/p/abc`, or customer stories that sit at
   the root under the customer's name):
   `node scripts/sitemap.mjs titles --dir <folder> --per-site 60`.
3. Write `aiheet.json`:

```json
{
  "topics": [
    { "topic": "Hinnat ja hinnoittelu", "match": ["re:/(hinta|hinnat|hinnoittelu)( |$)"] },
    { "topic": "NIS2", "match": ["nis2"] },
    { "topic": "IT-ulkoistus", "match": ["/it-ulkoistus"] }
  ],
  "exclude": ["/tietosuoja", "/tag/", "/author/"],
  "other": ["/yritys", "/rekry", "/uutiset/", "/blogi/"]
}
```

   - A rule is a piece of text looked for in the page's path and title, in lower case. `re:` starts a regular
     expression. The path and the title are joined with a space, so `( |$)` matches the end of the path.
   - The first topic that matches wins. Put narrow topics before broad ones.
   - `exclude` drops pages from every count (privacy policy, tag and author archives, paging, products in a shop).
   - `other` names pages that are not content topics: company, careers, news, contact.
   - A topic is something a buyer would search for or ask about: a service, a problem, a regulation, a
     comparison, a price. Not a page type ("blog") and not the site's own menu.
   - Name topics in the user's language. Aim for 12–25 topics. One page belongs to one topic.
   - Use the same rule for every site. Never write a rule that names one site.

4. Run `node scripts/analyze.mjs --dir <folder>`. It prints the pages no rule matched. Read them: if a topic
   hides there, add it; put the rest under `other`. Repeat until the unmatched pages are few and none of them
   is a topic. Check a sample of each topic's pages too: a rule that catches wrong pages gives a wrong map.
5. Show the user the topic list with page counts and ask if a topic is missing or wrongly cut. They know
   their field.

## Step 4: traffic and links (paid, ask first)

Run `node scripts/dataforseo.mjs estimate --dir <folder>`, tell the user the cost and what each part gives,
and get a yes. Then:

```
node scripts/dataforseo.mjs traffic --dir <folder>
node scripts/dataforseo.mjs pages --dir <folder>
node scripts/dataforseo.mjs links --dir <folder>
```

`links` is optional and needs the Backlinks API (see Data sources). If the credentials are missing the script
stops and says which variables to set. The user sets them. Do not ask for them in the chat.

## Step 5: AI answers (optional, ask first)

The report can show in how many AI answers a competitor's page on each topic was a source. Two ways:

- **Answers already exist.** If the project has a `tekoalynakyvyys/<company>/answers.json` or a
  `kilpailijakartoitus/<company>/answers.json`, copy it into this folder. It costs nothing.
- **This skill asks.** Write 8–12 questions into `brief.questions`: the questions a buyer would ask an AI
  about the topics found in Step 3, in the buyer's words, without company names. Tell the cost
  (`estimate`), get a yes, and run `node scripts/dataforseo.mjs answers --dir <folder>`.

Answers from another tool work too: `answers.json` is a list of
`{ "engine": "chatgpt", "question": "...", "text": "...", "sources": [{ "url": "https://..." }] }`.

If the user wants neither, skip this. The report leaves the column out.

## Step 6: count, then read

```
node scripts/sitemap.mjs titles --dir <folder>
node scripts/analyze.mjs --dir <folder>
```

`titles` now reads the titles of the pages with the most traffic and links, so the report can name them.
Run `analyze` again after it, because titles can change a page's topic.

Read `result.json` and write `havainnot.json`:

```json
{
  "takes": [{ "title": "Seitsemän aihetta puuttuu kokonaan", "text": "One or two sentences with the numbers from result.json." }],
  "decisions": [{ "topic": "NIS2", "saw": "What the mapping showed, with numbers.", "ask": "The decision as a question for the owner?" }]
}
```

- Three takes: what is missing, what is thin, what only the company has.
- Three to five decisions. Each is a question the owner answers, not an instruction. Include at least one
  that asks whether a gap belongs to what the company sells.
- Every number is copied from `result.json`. Traffic is written as "arviolta" / "an estimated".
- Same neutral words for every company. Describe what a site has, not how good it is.

## Step 7: the report

```
node scripts/report.mjs --dir <folder> --lang fi
```

Open `report.html` and check it before you hand it over: the topic map reads right, the gaps are real topics,
every traffic slide carries the estimate note. Then tell the user:

- where the report is (`report.html`, and `report.md` as text),
- the two or three main findings, with the estimate caveat when you mention traffic,
- which sites were not read, if any,
- what the paid lookups cost (`kulut.json`),
- that the look can be changed in `brand.json`.

The report shows the site icon of each company. The icons load from Google's favicon service when the report
is opened, so the reader's browser contacts Google. `"icons": false` in `brand.json` or `--icons off` leaves
them out. Made-up domains (`.example`) get no icon.

The slides: cover, overview of the sites, competitor map (a bubble per site, sized by the traffic estimate; only
with traffic data), topic map, the clearest gaps, the pages with the most estimated
traffic, the pages that get links, topics only one site has, decisions, method.
