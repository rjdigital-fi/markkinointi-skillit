# RJ Digital skills

Free marketing skills for Finnish service companies. They work in Claude Code and other AI agents that read skills. A skill is a set of instructions an agent follows to do a job step by step.

Suomeksi: [README.md](README.md)

[![Example status slide: confirmed, derived and open facts in the three files](examples/yrityskonteksti/kuvat/dia-2.png)](examples/yrityskonteksti/)

Above is a slide from the example report of the company context skill. Every skill returns its result as slides like this, and the examples are in the folder [examples](examples/).

## Start here

There are five skills, and each one runs on its own. If you only need a keyword research, do only that.

If you are starting from nothing, do the [company context](#brändi-kohderyhmä-ja-yrityskonteksti-brand-target-group-and-company-context) first. It is free and needs no API keys or paid data. The agent reads your website and writes a first draft in a few minutes. After that the other skills know what you sell and to whom, and do not ask the same things again.

| Order | Skill | What it needs |
| --- | --- | --- |
| 1 | [Yrityskonteksti (company context)](#brändi-kohderyhmä-ja-yrityskonteksti-brand-target-group-and-company-context) | your website address |
| 2 | [Avainsanatutkimus (keyword research)](#avainsanatutkimus-keyword-research) | a source of search data: your own SEO tool, a CSV export or DataForSEO |
| 3 | [Tekoälynäkyvyys (AI visibility check)](#tekoälynäkyvyys-ai-visibility-check) | a source of AI answers, for example DataForSEO (about $0.004 per answer) |
| 4 | [Kilpailijakartoitus (competitor mapping)](#kilpailijakartoitus-competitor-mapping) | DataForSEO for search results, AI answers and Google ads (about $0.20 per mapping), your own connection for Meta and LinkedIn ads: the platforms' own APIs or a paid data service |
| 5 | [Sisältövertailu (content comparison)](#sisältövertailu-content-comparison) | the competitors' web addresses. DataForSEO is optional: the traffic estimate and links cost under one dollar per mapping |

Every skill first looks at what kind of company you are and fits the work to it: [fit to your own situation](#fit-to-your-own-situation).

## Install

In Claude Code:

```
/plugin marketplace add rjdigital-fi/markkinointi-skillit
/plugin install rjdigital@rjdigital-fi
```

Or without the plugin: copy the folder of the skill you want, for example `skills/yrityskonteksti`, into your `~/.claude/skills/`.

The scripts need Node.js 18 or newer and nothing else.

## Brändi, kohderyhmä ja yrityskonteksti (brand, target group and company context)

Writes down the basics of a business in three plain files that an AI reads before it does anything else: what the company sells and at what price, who it sells to and who it does not, and how it sounds and looks. After that you do not explain the same things again in every conversation. It is made for Finnish companies and works in other languages too: file names and headings are in Finnish by default and in English when you work in English.

The agent first reads your website and your own texts, and asks you only what they do not answer. Every fact gets a marker:

- **confirmed**: the owner's own word or decision
- **derived**: read from the website or other material, not confirmed by anyone yet
- **open**: missing. The item stays empty and becomes a question. Nothing is filled in by guessing.

The result:

| File | Content |
| --- | --- |
| `tilanne.md` / `situation.md` | what kind of company this is and how the work is fitted to it: who uses the skill, how a sale happens, market, advertising and the tools in use |
| `yritys.md` / `company.md` | what is sold, to whom, at what price, why customers buy, what you do not promise or do |
| `kohderyhma.md` / `audience.md` | who you do not sell to, customer groups, the customer's own words, best and worst customers |
| `brandi.md` / `brand.md` | voice rules with real example sentences, vocabulary, form of address, how colours, font and logo are used |
| `kuvataulu.html` / `image-board.html` | the image board: the agent collects your pictures from the website or a folder, you answer with numbers which ones look like you and which are not used, and the picture rule is written from your choices |
| `brand.json` | name, logo, font and colours in a form the other skills read |
| `report.html` | the same as slides in the company's own colours, for the owner to read and approve |

Two slides from the example (in Finnish); the whole example with its files is in [examples/yrityskonteksti](examples/yrityskonteksti/).

[![Example voice rules: what the rule means, what it does not, and a real example sentence](examples/yrityskonteksti/kuvat/dia-13.png)](examples/yrityskonteksti/)

[![Example picture choices: three good pictures, two that are not used and one the owner could not say](examples/yrityskonteksti/kuvat/dia-18.png)](examples/yrityskonteksti/)

The company, prices, numbers and customer sentences in the example are made up.

### Where the facts are read from

| Source | How |
| --- | --- |
| Website | A script reads the front page, up to seven key pages and the stylesheets. Public pages only, without logging in. |
| Own texts (optional) | Newsletters, offers, posts or emails as files. A script counts sentence length, form of address and common openings. |
| LinkedIn (optional) | Only from material you hand over: LinkedIn's own data export (`Shares.csv`), a profile saved as PDF, pasted text or direct links to single posts. The agent does not open LinkedIn in your logged-in browser. |
| You | An interview in batches of 3 to 5 questions. Dictated answers are fine, the agent sorts them. |

Nothing is sent to other services, and the skill needs no paid data.

### Use

```
Write the company context for Example Ltd, example.com. I approve the files.
```

Or call it directly: `/rjdigital:yrityskonteksti`. Install as above; the folder is `skills/yrityskonteksti`.

The files are saved in `yrityskonteksti/`. The first draft comes from the website in a few minutes, and most of it is still derived or open. The interview is what makes the files useful.

### Good to know

- The files are plain text. Git is not required: the folder can live on a shared drive.
- A fact read from the website is derived until the owner says it still holds. Websites go out of date.
- A voice rule needs a real sentence you have written yourselves. The agent does not invent examples or customer quotes.
- `check.mjs` checks the format of the files and reminds when the owner has not read a file for 180 days.
- The other skills read the folder first: keyword research and the AI visibility check do not ask again what the files already answer, and their reports get the same look.
- The look of the report comes from your own `brand.json`. The footer text can be changed or left empty in the same file.

### Where the ideas come from

Keeping the basics of a business in files that an AI reads before the work is an idea from the open [marketingskills](https://github.com/coreyhaines31/marketingskills) collection. What is my own here: the markers confirmed, derived and open, the check of the files, the owner and review date, and the report in the company's own colours. The code and the texts are my own.

## Avainsanatutkimus (keyword research)

Runs a keyword research for one topic with real data and returns a report you can act on: which pages to build and where an ad budget should go. It is made for the Finnish market and works in other languages and markets too. The agent answers in your language, and the report is written in Finnish or English.

The report holds:

- a topic map of the branches of the topic
- keywords in groups with search volume, click price, competition and search intent
- twelve months of seasonality for the main keyword
- a suggested budget split between the groups, in euros and for the budget range you give
- what AI assistants answer to a buyer's questions, which searches they run and which sources they use
- what the Google result page shows: AI Overview, People also ask and the top results
- where your own site stands, if you give Search Console or Bing Webmaster Tools data: the groups where the site already shows up, the groups where it does not, and the keywords at positions 5 to 15

The method is the one in the guide [Avainsanatutkimus](https://rjdigital.fi/oppaat/avainsanatutkimus) (in Finnish). 

The report comes as slides in one HTML file. Below are two slides from the example report (in Finnish); the whole example is in [examples/aurinkopaneelit](examples/aurinkopaneelit/).

[![Topic map of the example report: the topic in the middle, keyword groups around it](examples/aurinkopaneelit/kuvat/dia-02.png)](examples/aurinkopaneelit/)

[![Budget split of the example report across the groups, in euros](examples/aurinkopaneelit/kuvat/dia-06.png)](examples/aurinkopaneelit/)

The search data in the example is real, but the company, the budget and the weights are made up.

### Bring your own data source

The skill is not tied to one tool. The agent looks at what you have connected, tells you what each source covers and asks which to use. Sources can be mixed, for example volumes from Semrush and AI answers from Cloro.

| Source | What it gives | How to connect |
| --- | --- | --- |
| SEO tools: Semrush, Ahrefs, SE Ranking, Moz, Mangools, Ubersuggest, Serpstat, SISTRIX, Keywords Everywhere | keywords, volumes, click prices | the tool's MCP, API or a CSV export |
| DataForSEO | every part of the report | API login or MCP, a ready script is included |
| Ad platforms: Google Keyword Planner, Google Ads API, Microsoft Advertising | keywords, volumes, bid range or suggested bid | CSV export, API or MCP |
| Result page APIs: SearchApi, SerpApi, HasData, Serper, Bright Data | Google result pages and Google's AI answers | MCP or API |
| AI visibility tools: Cloro, Peec AI, Profound, Otterly, LLM Pulse, Nightwatch and others | answers from AI assistants with sources and the brands named | MCP, API or an export |
| Your site's own data: Google Search Console, Bing Webmaster Tools (optional) | the keywords the site already shows up for, at which position and with which page | MCP, API or a CSV export |
| Anything else | whatever the tool returns | the agent reads the tool's description and maps the fields |

Only keywords and volumes are required. Parts no source covers are left out of the report, and the agent says so.

Search Console and Bing Webmaster Tools are optional. The agent asks about them at the start. Their numbers are the site's own, so they are kept apart from market search volumes and shown in their own section of the report.

What has been tested: DataForSEO end to end with a real run in November 2026. The import for the other tools is tested with sample files built from each tool's column and field names. The tests are included: `node tests/run.mjs`. The Search Console and Bing Webmaster Tools import is tested the same way with sample files. Not every tool has been run with a real account, and tools change their exports, so the import always prints which fields it found and which it did not. Excel files are not read: export CSV. Please open an [issue](https://github.com/rjdigital-fi/markkinointi-skillit/issues) if something does not work.

### Use

```
Do a keyword research for solar panels. We install panels on houses in Tampere and Turku. The budget is 5,000–10,000 euros a month.
```

Or call it directly: `/rjdigital:avainsanatutkimus`. Install as above; the folder is `skills/avainsanatutkimus`.

The result is saved in `avainsanatutkimus/<topic>/`: `report.html` is the report as slides (opens in a browser and prints to PDF), `report.md` the same report as text and `keywords.csv` the full keyword list for a spreadsheet.

### Good to know

- Search volumes are estimates by the source. Tools give different numbers for the same keyword, so compare numbers within one source.
- Paid sources use credits or money. The agent gives an estimate before the first call and the real cost at the end. The calls for the example report cost about 0.15 US dollars in DataForSEO.
- API keys stay in environment variables or in the MCP connection. They are not written into the chat or into files.
- The budget split is a starting point from volume, click price and intent. Real campaign data replaces it after the first weeks.
- The agent first checks whether Google advertising is running, when it can see that from its own context or a connected Google Ads account. Otherwise it asks whether you spend money on Google advertising. If you do or plan to, it asks for a preliminary budget range. If not, the report is built without a budget. The report is in euros: when the source gives click prices in US dollars, they are converted with the European Central Bank's reference rate, and the rate and its date are shown in the report.

## Tekoälynäkyvyys (AI visibility check)

Finds out whether AI assistants name your company when a buyer asks for a recommendation. The agent asks the buyer's questions from ChatGPT, Gemini, Google AI Mode and, if you want, Perplexity, reads the answers and builds a report. It is made for the Finnish market and works in other languages and markets too, and the report is written in Finnish or English.

The report holds:

- a question by AI table: in which answers the company is named and where its own site is a source
- visibility per AI
- the companies the AI names for the same questions
- the sites the answers lean on
- quotes of what was said about the company
- where the result comes from: a rough check of three areas of work, the technical base, the content and mentions elsewhere. The agent reads the homepage, robots.txt and sitemap of your site and up to ten source pages of the answers. The check is free and indicative.
- the method: questions, runs and the limits of the result

Two slides from the example report (in Finnish); the whole example is in [examples/ilmalampopumput](examples/ilmalampopumput/).

[![Example report table: questions in rows, AIs in columns](examples/ilmalampopumput/kuvat/dia-2.png)](examples/ilmalampopumput/)

[![Example report: the companies the AI names](examples/ilmalampopumput/kuvat/dia-4.png)](examples/ilmalampopumput/)

The companies, sites and answers in the example are made up.

A quick three-question version runs in the browser: [tekoälynäkyvyyden testi](https://rjdigital.fi/tekoalynakyvyys-testi) (in Finnish).

### Data source

What matters is that the answers come from the real apps with web search on, with sources.

| Source | How to connect |
| --- | --- |
| DataForSEO | API login in environment variables, a ready script is included. About 0.004 US dollars per answer (Perplexity about 0.007). |
| AI visibility tools: Cloro, Peec AI, Profound, Otterly and others | MCP, API or an export. Answers are brought in with `answers.mjs`. |
| Result page APIs: SerpApi, SearchApi, HasData | Google AI Mode and AI Overviews, brought in with the same script |
| Anything else | the answer as a JSON or text file, the agent maps the fields |

What has been tested: DataForSEO with a real run in November 2026 (ChatGPT, Gemini and AI Mode). The import for other tools is tested with sample files, not with real accounts. The import always prints what it found.

### Use

```
Check the AI visibility of Example Ltd, example.com. We install heat pumps in houses around Tampere.
```

Or call it directly: `/rjdigital:tekoalynakyvyys`. Install as above; the folder is `skills/tekoalynakyvyys`.

The agent proposes the questions and you edit them to sound like your customers. It tells the cost before fetching. The result is saved in `tekoalynakyvyys/<company>/`.

### Good to know

- The result is a snapshot. An AI answers the same question differently each time, so every question is asked 2 to 3 times. With a small question set, a change under about 10 percentage points is noise.
- Keep the questions the same if you want to compare later. New questions are a new baseline.
- Questions are sent to the AIs without the company's name.
- "Named" means the company's name is in the answer text. "Cited" means the AI used the company's site as a source. They are counted separately.
- A script collects company names from the answers, and the agent reads the answers and confirms which of them are competitors.

### Credits

The method borrows ideas from open projects: a question set that follows the buying path, repeated runs and the caution about small changes ([geo-visibility-skill](https://github.com/thevibegarage/geo-visibility-skill)), telling a mention from a bare source link ([oneglanse](https://github.com/oneglanse/oneglanse)) and two-stage name detection ([elmo](https://github.com/elmohq/elmo)). The code is my own.

## Kilpailijakartoitus (competitor mapping)

Compares your company with five others on what anyone can see from outside: what each says on its website, which prices the sites state, who is in Google's first ten and who the AIs name, and what each has advertised in the last 30 days.

You choose the competitors. The skill first fetches the Google result pages and AI answers for the keywords and questions you approve, and builds a list of the ten companies seen in them most often. You pick five from the list, name your own by domain, or mix the two. The heavy work is done only for the chosen, and the report says for each whether it was picked from the list or named by you.

The report has:

- the situation in short: three findings
- who is compared and how each was chosen
- the main message of each front page, word for word
- the things that set you apart, and who else says the same
- services: which have a page of their own, which are only mentioned
- prices exactly as written on the sites, with the quote and the page address
- Google's first ten by topic, and the pages that are there
- ads of the last 30 days: Google, Meta and LinkedIn, the texts of the Meta ads and pictures of the ads
- AI answers: who is named, in which questions and in which words
- proof: customer stories, certificates and numbers
- the decisions the owner faces, as questions
- method: what was read, what was not checked and what the mapping does not tell

Two slides from the example report are below, the whole example is in [examples/kilpailijakartoitus](examples/kilpailijakartoitus/) (in Finnish).

[![Example price slide: prices stated on the sites, by service](examples/kilpailijakartoitus/kuvat/dia-07.png)](examples/kilpailijakartoitus/)

[![Example ad images: up to two Google ads per company](examples/kilpailijakartoitus/kuvat/dia-12.png)](examples/kilpailijakartoitus/)

The companies, prices, answers and ads in the example are made up.

### Data sources

Ads come from the platforms' own ad libraries, not from estimates.

| What | Source | Needs | Cost |
| --- | --- | --- | --- |
| Google result pages | DataForSEO | API login in environment variables, or MCP | about $0.002 per keyword |
| AI answers | DataForSEO | the same login | about $0.004 per answer (Perplexity about $0.007) |
| Google ads | Google Ads Transparency Center through DataForSEO | the same login | about $0.002 per company |
| Meta ads | your choice: Meta's own Ad Library API or a paid data service (SearchApi) | your own key in the environment variable `META_AD_LIBRARY_TOKEN` or `SEARCHAPI_API_KEY` | free, or the price of a search at the service |
| LinkedIn ads | your choice: LinkedIn's Ad Library API with your own access, a paid data service (SearchApi), or numbers you look up yourself | your own access, `SEARCHAPI_API_KEY`, or nothing | free, or the price of a search at the service |
| Websites | read directly | nothing | free |

A typical mapping (25 keywords, 6 questions for three AIs twice, six companies) costs about $0.20. The agent states the cost before fetching.

A channel that is not connected does not stop the work. The report says "not fetched" for it and the method slide says why.

Ad pictures are optional. If you want them, the agent opens the public page of at most two ads per company in the Chrome on your computer, without logging in, and saves a picture of the ad. If not, the report lists the ads as links to the libraries.

What has been tested: Google result pages, AI answers and Google ads were fetched with real data through DataForSEO's MCP connection in November 2026, and a picture was taken of one public Google ad. Meta and LinkedIn ads were fetched with real data through SearchApi in November 2026. The DataForSEO fetch script has not yet been run with API credentials: it is tested with sample responses. Meta's API has not been run with a real token: the script follows the API's description and is tested with sample responses. The steps for getting a token in SKILL.md are collected from guides written by others, so follow Meta's own pages if they differ.

### Use

```
Map the competitors of Example Ltd, example.fi. We sell IT support and security services to companies of 20 to 250 people.
```

Or call it directly: `/rjdigital:kilpailijakartoitus`. Install as above, the folder is `skills/kilpailijakartoitus`.

The agent suggests keywords and questions, states the cost, fetches the results and shows the candidate list. You choose the competitors. The result is saved in `kilpailijakartoitus/<company>/`.

### Good to know

- Public data only: public web pages, Google result pages, AI answers and the ad libraries. No logging in anywhere.
- A price is written exactly as the page says it. If a page states no price, the report says so. Prices, budgets and traffic are never estimated.
- The number of ads is the number of ad versions shown in 30 days. It does not tell how much is spent.
- The report does not rank the companies. It states what each says and where each is seen, in the same words for all.
- The report ends in questions for the owner to decide. What to do with the result is separate work.
- The result is a snapshot of one day. The same mapping can be run again later with the same keywords and questions.

## Sisältövertailu (content comparison)

The skill finds the topics your competitors have pages on and you do not. The agent reads the sitemaps (`sitemap.xml`) of your own site and of the competitors you name, sorts the pages into topics and compares. If you want, it also fetches an estimate of each site's search traffic, the number of referring sites, and which pages AI uses as sources.

The report has:

- the situation: number of pages, pages published or updated in 12 months, estimated search traffic and referring sites, one row per site
- the topic map: how many pages each site has on each topic
- the clearest gaps: topics you have no page on and at least two competitors have, and topics where you have clearly less
- the competitors' pages with the highest estimated search traffic
- the pages other sites link to
- topics that only you or only one competitor has pages on
- the decisions the owner faces, as questions
- method: what was read, how the traffic estimate is made, what the lookups cost and what the mapping does not tell

Two slides from the example report are below, the whole example is in [examples/sisaltovertailu](examples/sisaltovertailu/) (in Finnish).

[![Example topic map: the number of pages on each topic, per site](examples/sisaltovertailu/kuvat/dia-04.png)](examples/sisaltovertailu/)

[![Example gaps: topics where competitors have clearly more content](examples/sisaltovertailu/kuvat/dia-05.png)](examples/sisaltovertailu/)

The companies, pages and numbers in the example are made up.

### Traffic is an estimate

Search traffic in the report is an estimate, not a measured number. It is based on DataForSEO's data and the skill's own formula. DataForSEO counts for each page: rank in Google × monthly searches of the keyword × the average click share of that rank. The skill shows the figure as a range from half to double, for example 200–750 visits a month, and says on every slide that it is an estimate. Only the site's own analytics has the real number. The formula is in one place, `scripts/core.mjs`, and you can change it.

### Data sources

| What | Source | Needs | Cost |
| --- | --- | --- | --- |
| The pages of each site | the sites' own sitemaps | nothing | free |
| Estimated search traffic per site and per page | DataForSEO Labs | API login in environment variables, or MCP | about $0.01 for the whole list and about $0.02 per site for page-level figures |
| Referring sites | DataForSEO Backlinks, or an export from your own tool (Ahrefs, Semrush, Moz) | the same login, or the export file | about $0.02 per lookup and $0.04 per thousand pages |
| AI answers | DataForSEO, or answers already fetched by the AI visibility or competitor mapping skill | the same login, or the earlier work folder | about $0.004 per answer (Perplexity about $0.007) |

A typical mapping with five competitors costs under one dollar. The agent states the cost before fetching and the actual cost after.

Without DataForSEO the skill still works: the topic map and the gaps come from the sitemaps alone, and the report leaves out traffic and links.

What has been tested: the sitemap reader was run on real public sites in November 2026. The traffic estimate per site and per page and the referring sites were fetched with real data in November 2026, both through DataForSEO's MCP connection and with the skill's own fetch script using API credentials. The whole mapping was run from start to finish on five real sites: the price estimate was $0.31 and the actual cost $0.28. AI answers were also fetched with the skill's own script on real data from ChatGPT and Gemini in November 2026.

### Use

```
Run a content comparison for Example Ltd, example.fi. Competitors: competitor1.fi, competitor2.fi, competitor3.fi.
```

Or call it directly: `/rjdigital:sisaltovertailu`. Install as above, the folder is `skills/sisaltovertailu`.

If a competitor keeps several countries on one domain, give the address down to the folder, for example `competitor.com/fi-fi`.

The agent reads the sitemaps, suggests the topics and shows them to you before counting. It makes paid lookups only after you have accepted the cost. The result is saved in `sisaltovertailu/<company>/`.

### Good to know

- Public data only: sitemaps, page titles and DataForSEO's data. No logging in anywhere. If a site blocks reading, it is left out and the report says so.
- A gap is a topic you have no page on and at least two competitors have. A topic of one competitor is shown separately, not as a gap.
- A page that is not in the sitemap is not counted. That a page exists does not tell whether it is good.
- The report does not rank the companies and does not say whether a gap is worth filling. A topic may be missing because you do not sell it.
- The report ends in questions for the owner to decide.
- The result is a snapshot of one day. The same mapping can be run again later with the same topics.

## Fit to your own situation

The skills are made for Finnish service companies. Service companies still differ a lot: an installer with one town, a chain with twenty locations, a B2B firm where a sale takes months, or an agency doing the work for its clients.

So every skill starts with the same step. The agent looks at what it already knows about your company: its own instruction files (for example `CLAUDE.md`), its memory, the documents in the project and the connected tools. It tells you in a few lines how it understood your situation and what it changes because of it. You correct what is wrong. The result is saved in `yrityskonteksti/tilanne.md`, so you are asked only once. Example (in Finnish): [tilanne.md](examples/yrityskonteksti/tilanne.md).

Examples of what changes:

- **Chain:** town is its own branch in the keyword research, and AI visibility is checked for up to three towns first.
- **B2B firm:** the questions to the AIs are written by the buyer's role, and the report reminds that a small search volume is not the same as small demand.
- **Agency:** every client has its own folder and its own files.

The fit changes questions, vocabulary and emphasis. It does not change the rule that every number comes from the data and nothing is filled in by guessing.

You can also ask for the fit alone, before doing anything else:

```
Read the RJ Digital skills and tell me how you would fit them to our company.
```

## Make it look like yours

You can restyle every tool and report to your own brand: your own theme, fonts and colours. In every skill the look lives in one file, `brand.json` (for example `skills/avainsanatutkimus/brand.json`): name, logo, font and colours. A `brand.json` copied to the work folder overrides the skill's own, so each client can have a different look. Ask the agent to change the look, for example by giving it your website address, and it will do it for you. If you have made the company context, the other skills take the look from its `brand.json`.

The AI visibility, competitor mapping and content comparison reports show the icons of companies, source sites and AIs. They load from Google's favicon service when the report is opened. `"icons": false` turns them off.

## Author

Joonas Rotko, [RJ Digital](https://rjdigital.fi).

## License

MIT.
