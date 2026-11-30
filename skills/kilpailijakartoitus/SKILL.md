---
name: kilpailijakartoitus
description: Competitor mapping from public data, step by step - builds a list of ten candidates from the Google results and AI answers the company competes in, lets the owner pick five or name their own, then reads each company's website (main message, services, prices as written, proof), counts who is in Google's first ten and who the AIs name, and collects the ads of the last 30 days from the ad libraries of Google, Meta and LinkedIn through the connection the user chooses, with screenshots when wanted. Ends in a slide report that states what each company says and where it is seen, plus the decisions the owner faces. Use when the user asks for kilpailijakartoitus, kilpailija-analyysi, kilpailijavertailu, competitor analysis, competitor mapping, competitive landscape, "keitä vastaan kilpailemme", "mitä kilpailijat mainostavat", competitor prices, competitor ads or a comparison of their company with named competitors.
---

# Kilpailijakartoitus (competitor mapping)

You compare one company with five others on what anyone can see from outside: what each says on its website,
what it charges in public, where it is seen in Google and in AI answers, and what it advertises. You hand back
a slide report and the decisions the result puts in front of the owner.

## Rules

- Answer in the user's language. The report language follows it (`--lang fi` or `--lang en`).
- Only public data: public web pages, Google result pages, AI answers, the ad libraries. No logging in, no
  paywalls, no private data. You never open LinkedIn or lnkd.in with a browser or a script.
- Every number and every quote comes from a saved file. A price is written exactly as the page says it, with
  the page address. If a page does not say a price, the cell says so. Never estimate a price, a budget,
  traffic or sales.
- Never judge, rank or criticise the companies. No "best", "worst", "weak", "behind". The report states what
  each says and where each is seen, in the same neutral words for everyone, the owner's company included.
- The owner chooses the competitors (Step 3). You suggest, they decide. The report marks each company as
  picked from the list or named by the owner.
- The result is a snapshot. Search results, AI answers and ads change. Say the date and the 30-day window.
- Paid calls: tell the user what the run will cost before the first paid call and what it cost at the end.
  Fetch once and reuse the saved files.
- Never print, log or commit API keys or tokens. They are read from the environment. If one is missing, tell
  the user which variable to set and let them set it themselves.
- The report ends in decisions, not in a to-do list of quick fixes. What to do about the result depends on the
  business and is a separate piece of work.
- The report is the user's to restyle. Tell them once that the look (name, colours, font, logo) lives in
  `brand.json`, and offer to set it to their own brand.
- If the project has a `yrityskonteksti/` folder (made with the `yrityskonteksti` skill of this plugin), read
  `yritys.md`, `kohderyhma.md` and `brandi.md` there before the brief and do not ask again what they answer.
  Facts marked `[auki]` are not known: ask. If the work folder has no `brand.json`, copy the one from
  `yrityskonteksti/` so the report gets the company's own look.

## Files

Work in one folder per mapping, by default `kilpailijakartoitus/<company-slug>/` in the current project.

| File | Content |
| --- | --- |
| `brief.json` | company, domain, market, keywords, AI questions, services to compare, chosen competitors |
| `serps.json` | Google's first ten results for each keyword |
| `answers.json` | every AI answer: question, engine, run, text, sources |
| `ehdokkaat.json` | the candidate list the owner picks from |
| `sivut/<domain>.json` | the text of the pages read from each site |
| `yritykset/<domain>.json` | what you found on each site: main message, audience, services, prices, proof (you write these) |
| `mainokset.json` | ads of the last 30 days per company: Google, Meta, LinkedIn |
| `mainoskuvat/` | optional screenshots of the ads, with `index.json` |
| `havainnot.json` | your findings: slide titles, three takes, differentiation, quotes, decisions (you write this) |
| `result.json` | the counts: Google's first ten, AI answers, ads |
| `report.html`, `report.md`, `hinnat.csv` | the result: slides in one HTML file, the same as text, and every price with its page and quote |
| `raw/` | raw responses, so a rerun costs nothing |
| `brand.json` | optional: the look of the report for this folder |

Scripts are in `scripts/` next to this file. They need Node 18 or newer and nothing else (`adshots.mjs`: Node 22).

- `scripts/dataforseo.mjs` makes the paid lookups: `estimate`, `serps`, `answers`, `google-ads`.
- `scripts/candidates.mjs` builds the candidate list from `serps.json` and `answers.json`. Free.
- `scripts/site.mjs` reads the public pages of the chosen companies. Free.
- `scripts/meta.mjs` reads Meta's Ad Library API with the user's own token: `check`, `pages`, `fetch`. Free.
- `scripts/searchapi.mjs` fetches Meta and LinkedIn ads through a paid data service: `check`, `pages`, `fetch`.
- `scripts/adshots.mjs` takes screenshots of the ads with the Chrome on the user's computer. Optional, free.
- `scripts/analyze.mjs` counts everything into `result.json`.
- `scripts/report.mjs` builds the report. It makes no network calls.
- `scripts/core.mjs` is the shared logic.

`examples/kilpailijakartoitus/` in this repository is a made-up run with the files above filled in (all but
`sivut/` and `raw/`). Read its `brief.json`, one file in `yritykset/` and `havainnot.json` before you write your own.

## Data sources

| What | Source | Needs | Cost |
| --- | --- | --- | --- |
| Google results | DataForSEO, Google Organic live | `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` | about $0.002 per keyword |
| AI answers | DataForSEO, AI answers | same | about $0.004 per answer, Perplexity about $0.007 |
| Google ads | DataForSEO, Google Ads Transparency Center | same | about $0.002 per company (up to 40 ads) |
| Meta ads | the user chooses, see "Where the ad data comes from" | depends on the choice | free or paid |
| LinkedIn ads | the user chooses, same | depends on the choice | free or paid |
| Websites | read directly | nothing | free |

A typical run (25 keywords, 6 questions for three AIs twice, six companies) costs about $0.20.
`node scripts/dataforseo.mjs estimate --dir <folder>` prints the cost of this brief. Show it before fetching.

If the session has a DataForSEO MCP connection but no keys in the environment, fetch through the connection
and save the results in the same shapes (see the example files). If the user has another source for result
pages or AI answers, the same applies: the scripts from `candidates.mjs` on only read the saved files.

A source that is not connected is not a reason to stop. The channel is marked "not fetched" in the report and
the method slide says why. Never fill a missing channel from memory or by guessing.

### Where the ad data comes from (ask the user)

This skill has no ad data of its own and nothing runs through the skill's author: the user brings the
connection. Before Step 5, check which of `META_AD_LIBRARY_TOKEN` and `SEARCHAPI_API_KEY` are set in the
environment (never print them). If the choice is not already clear from that, ask once and offer these options:

| Option | Meta | LinkedIn | Google ads | Cost |
| --- | --- | --- | --- | --- |
| A. The platforms' own APIs | `meta.mjs` with the user's own token | the user's own access to LinkedIn's Ad Library API | DataForSEO as above, or the user's own source | free, setting up is the user's work |
| B. A paid API tool | `searchapi.mjs` | `searchapi.mjs` | DataForSEO as above | a few cents per mapping |
| C. No ads | not fetched | not fetched | not fetched | free |

Say plainly what each takes: A is free but the user sets up the access themselves and it can take days, B works
in minutes with an account and a key at the service, C leaves the ad slides out. The options can be mixed, for
example Meta from A and LinkedIn from B. A channel without a connection is marked "not fetched".

#### A. The platforms' own APIs

The user sorts out the access themselves. You help with what is written here and do not promise that the
platforms grant it.

**Meta.** `meta.mjs` uses Meta's official Ad Library API (`ads_archive` of the Graph API). The user makes the
token themselves, once. The steps below are collected from guides written by others, because Meta's own
instruction pages did not open for automated reading when this skill was written: tell the user that, and
follow what Meta's pages say if they differ.

1. Confirm identity and location at facebook.com/ID (Meta asks for this before the API opens; it can take a
   day or two).
2. Create a developer account and an app at developers.facebook.com.
3. Make a user access token for the app in the Graph API Explorer.
4. Set it in the environment as `META_AD_LIBRARY_TOKEN`. A token from the Explorer lasts an hour or two; a
   long-lived one about 60 days.

`node scripts/meta.mjs check --dir <folder>` tells whether Meta accepts the token. Without a token the script
stops with a message, Meta is marked "not fetched", and the mapping goes on. For ads shown in the EU the API
returns all ad types, not only political ones.

**LinkedIn.** LinkedIn's help pages name an "Ad Library API", and it is requested as its own product for a
developer app at linkedin.com/developers/apps (Products tab). LinkedIn reviews the request before it opens.
Its documentation page did not open when this skill was written, so this skill has no script for it. If the
user has the access, ask them for one sample response and fit the fields to `mainokset.json`
(`"linkedin": { "status": "ok", "count": 7, "ads": [...] }`).

**Google.** Google's Ads Transparency Center has no public API of its own that this skill knows of. Google ads
come through DataForSEO (`dataforseo.mjs google-ads`), which the mapping already uses for the result pages. If
the user has another source, save its results in the shape of `mainokset.json`.

#### B. A paid API tool

`searchapi.mjs` uses SearchApi (searchapi.io), a paid service that reads the public ad libraries of Meta and
LinkedIn. The user opens their own account there and sets the key in the environment as `SEARCHAPI_API_KEY`.
One search is one credit: a mapping makes one search per company to find the Facebook pages and at most two per
company to fetch the ads, so six companies take up to 18 searches. Check the price of a search on the
service's own pricing page and tell the user the number of searches before the first one.
`node scripts/searchapi.mjs check --dir <folder>` is free and tells how many searches the account has left.

Another service of the same kind works too, when the user already pays for one: fetch with it and save the
results in the shape of `mainokset.json` (see the example). The scripts from `analyze.mjs` on only read that file.

What this route gives: for Meta the library's own count of ads shown in the window and the first 30 ads with
text, dates and placements; for LinkedIn the ads of the window with their text and format. LinkedIn is
searched by the company name without the legal form, and only ads whose advertiser name matches are counted.
When a company has a common name, add `"linkedin_id"` (the number in the company's
linkedin.com/company/<number> address, which the owner gives) to the brief or the competitor for an exact match.

#### C. No ads, or LinkedIn by hand

Every channel without a connection is "not fetched". If the owner still wants LinkedIn in, they look each
company up at linkedin.com/ad-library themselves and tell you the number of ads shown in the last 30 days.
Write it into `mainokset.json` for that company as `"linkedin": { "status": "ok", "count": 7, "manual": true }`
(or `"status": "no_ads"`). You never open LinkedIn's pages yourself.

## Before the brief: fit to this company

Read `sovitus.md` next to this file and do what it says: find out from what you already know what kind of
company this is, write or read `yrityskonteksti/tilanne.md`, show the user in a few lines how you understood
their situation, and fit the mapping to it. The user does not need to make the full company context first.

What the fit changes in this skill:

| Situation | What changes |
| --- | --- |
| Local business or chain | Keywords and AI questions carry the town. With several towns, start with up to three the user picks and say in the report which were checked. |
| B2B with a long sales cycle | Prices are often not public: "no price on the site" is a finding, not a gap in the work. Proof (customer stories, certificates) carries more weight, read those pages first. |
| Online shop | Compare delivery, returns and price of the same or the closest product, not service pages. Use `services` in the brief for product groups. |
| Agency working for a client | Work in the client's folder. The brief is about the client's company. |

## Step 1: the brief

Ask only what you cannot see from the conversation or the project:

1. Company name and website, other names people use for it.
2. What it sells, to whom and where. Country and language of the buyers.
3. Who they already think of as competitors (names or domains). They may name none.
4. What they want to learn. This shapes the keywords and the questions.

Then write `brief.json` (see the example). Draft yourself:

- `keywords`: 15 to 30 searches a buyer types when looking for this kind of supplier, in groups by service
  (`{ "keyword": "...", "group": "..." }`). Buying searches ("tietoturvakartoitus", "it-tuki tampere",
  "it-ulkoistus hinta"), not general topic words. If the project has a keyword research (the
  `avainsanatutkimus` skill), take them from there.
- `questions`: 4 to 8 questions a buyer would ask an AI assistant, without any company's name, each with a
  short label (`{ "text": "...", "short": "..." }`).
- `engines` (default `chatgpt`, `gemini`, `aimode`; `perplexity` is possible) and `runs` (default 2).
- `services`: up to eight services or product groups to compare, each `{ "key": "...", "label": "..." }`.
- `differentiators`: three to five things the owner says set the company apart, in their own words. Ask if you
  cannot read them from the site.
- `market`: `{ "location_code": 2246, "language_code": "fi", "country": "FI" }` for Finland.
- `days`: 30.

Leave `competitors` empty for now.

## Step 2: Google results and AI answers

Show the keywords, the questions and the cost estimate, and get a yes. Then:

```
node scripts/dataforseo.mjs estimate --dir <folder>
node scripts/dataforseo.mjs serps --dir <folder>
node scripts/dataforseo.mjs answers --dir <folder>
node scripts/candidates.mjs --dir <folder>
```

`candidates.mjs` lists who is seen most often in the first ten results and in the answers. Clean the list
before the owner sees it: a directory, a comparison site, a marketplace or a news site goes to `otherSites`
in `brief.json`, a name that is not a company to `notCompetitors`, a company whose domain the script could not
find or only guessed goes to `known` as `"Name": "domain"`. Run `candidates.mjs` again. It is free.

## Step 3: the owner chooses

Show the ten candidates as a numbered list, each with how often it was seen ("in the first ten on 10 of 23
keywords, named in 16 of 36 answers") and one line on what the company is. The order is by how often a company
is seen: do not call anyone the worst, the hardest or the best. Show directories and media separately, as
"also in the same searches".

Then ask the owner to choose five:

- pick from the list by number,
- or name their own by domain,
- or mix the two.

Fewer than five is fine. More than five makes the report hard to read: say so, and if they insist, go up to
seven. Ask in the same message whether any keyword or question should change, because after this point a
change means fetching again.

Write the chosen into `brief.competitors`: `{ "name", "domain", "aliases", "source": "lista" | "nimetty",
"why" }`. `why` is one neutral sentence on why this company is in: the owner's reason for a named one, the
counts for a listed one. The heavy work from here on is done only for the chosen.

## Step 4: read the sites

```
node scripts/site.mjs --dir <folder>
```

It reads the front page and up to eight pages per site (prices, customers and services first) into `sivut/`.
If a price list or a service page was missed, add it: `--only <domain> --pages <url>,<url>`. A site that
blocks reading is marked not read; do not work around the block.

Then read the saved text and write `yritykset/<domain>.json` for each company, the owner's included:

```json
{ "domain": "", "name": "", "read": "2026-11-26",
  "home": { "h1": "", "sub": "", "cta": "" },
  "audience": { "text": "", "url": "" },
  "services": { "<key from brief.services>": { "level": "page" | "mentioned", "url": "" } },
  "prices": [{ "service": "<key>", "what": "", "price": "", "quote": "", "url": "" }],
  "proof": { "cases": 0, "cases_with_numbers": 0, "badges": [], "numbers": [{ "claim": "", "url": "" }] },
  "pages_read": [] }
```

- `home`: the main heading, the line under it and the main button, word for word.
- `services`: `page` when the service has its own page, `mentioned` when it is only named. Leave out what you
  did not find. Not found on the pages read is not the same as not sold: the report says "not found on the
  site".
- `prices`: only prices written on the site, with the sentence around it as `quote` and the page as `url`.
- `proof`: customer stories counted, how many of them give a number, certificates and badges by name, and
  the numbers the company states about itself.

## Step 5: the ads

First settle where the ad data comes from (see "Where the ad data comes from" above): ask the user and offer
the options. Then run the lines of the chosen route. Google ads are the same in every route:

```
node scripts/dataforseo.mjs google-ads --dir <folder>
```

Route A, Meta's own API:

```
node scripts/meta.mjs check --dir <folder>
node scripts/meta.mjs pages --dir <folder>
node scripts/meta.mjs fetch --dir <folder>
```

Route B, the paid API tool (Meta and LinkedIn):

```
node scripts/searchapi.mjs check --dir <folder>
node scripts/searchapi.mjs pages --dir <folder>
node scripts/searchapi.mjs fetch --dir <folder>
```

`google-ads` looks each domain up in Google's Ads Transparency Center and counts the ads shown in the window.
It returns up to 40 ads per company by default: a company at the limit shows as "at least 40". `--depth 80` or
`120` raises the limit and the cost. The source gives the format and the dates of each ad and its public
address, not its text.

`pages` (in both scripts) suggests the Facebook page of each company by name. Confirm each from the page name
(ask the owner when two look alike), write the id as `meta_page_id` on the brief and on each competitor, then
`fetch`. A company with no advertising page stays without an id and is marked "not fetched". Use one route per
channel: a later `fetch` replaces the earlier result of the same channel in `mainokset.json`.

The count is the number of ad versions shown in the window, never money. Say this when you talk about ads.

### Screenshots of the ads (ask first)

Ask the owner: "Do you want pictures of the ads in the report? I open the public pages of at most two ads
per company in the Chrome on this computer, without logging in, and save a picture of each." Only after a yes:

```
node scripts/adshots.mjs --dir <folder>
```

Look at every image it saved. One that shows something else than the ad is deleted from `mainoskuvat/` and
from `index.json`. If Chrome is missing, the user says no, or a page will not open, leave the pictures out:
the report then lists the ads with links to the libraries.

## Step 6: count, then read

```
node scripts/analyze.mjs --dir <folder>
```

Read `result.json` and the saved answers, then write `havainnot.json` (see the example for the full shape):

- `takes`: three short findings for the first slide: where the owner's company is seen, where others are seen
  and it is not, and what nobody else says. Each rests on numbers in the files.
- `differentiation`: for each of the owner's `differentiators`, which other companies say the same on their
  sites (`who`), a note, and `only: true` when no one else does.
- `quotes`: one sentence per company from the AI answers, word for word, with the engine and two or three
  `words` the answers use for it. `result.json` has ready quotes under each company's `ai.quotes`.
- `titles`: optional slide titles that state the finding ("Five of six state a price"). Counts, not
  judgements.
- `notes`: optional one-line notes under a slide.
- `decisions`: three or four. `topic`, `saw` (what the data shows, with numbers) and `ask` (the question the
  owner has to answer). Not instructions: "Is the NIS2 assessment sold at a fixed price?" not "write a NIS2
  guide".
- `notChecked`: what this mapping left out.
- `costs`: what the run cost.

Check every claim against the files once more before the report. With under ten AI answers or under ten
keywords, say that the sample is thin and do not read differences into it.

## Step 7: the report

```
node scripts/report.mjs --dir <folder> --lang fi
```

Options: `--note "..."` adds a line to the cover, `--brand "NAME"` overrides the name for one run, `--out`
changes the file name. Slides without data are left out.

The look comes from `brand.json`: first the one in the work folder, else the one in the skill folder, which is
RJ Digital's. To restyle, copy the skill's `brand.json` to the work folder and change the name, colours, font
(`font` and the web font address `fontUrl`) and logo, then run `report.mjs` again. Offer this to the user. If
they give a website, read its colours and font from there and confirm before you save.

The report shows the site icon of each company and AI. The icons load from Google's favicon service when the
report is opened, so the reader's browser contacts Google. `"icons": false` in `brand.json` or `--icons off`
leaves them out. `"icons": "ai"` or `--icons ai` keeps only the icons of the AIs: use it when the companies
are made up.

Open the report and look at it before you hand it over. Then tell the user, in a few sentences:

- who was compared and how each was chosen
- where the company is seen and where it is not, in Google and in AI answers
- what the prices slide shows, and that it holds only prices written on the sites
- what the ads slide shows, which channels were not fetched and why
- the decisions, as questions
- that this is a snapshot of one day and a 30-day window, and what the run cost
- that the same mapping can be run again later with the same keywords and questions for comparison
