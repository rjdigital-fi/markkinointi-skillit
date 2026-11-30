# RJ Digitalin skillit

Ilmaisia markkinoinnin skillejä suomalaisille palveluyrityksille. Ne toimivat Claude Codessa ja muissa tekoälyagenteissa, jotka osaavat lukea skillejä. Skilli on ohje, jonka mukaan agentti tekee työn vaihe vaiheelta. Tein nämä omaan käyttööni ja jaan ne, koska samalla menetelmällä pääsee alkuun kuka tahansa.

In English: [README.en.md](README.en.md)

[![Esimerkin tilannekuva: kolmen tiedoston vahvistetut, päätellyt ja avoimet tiedot](examples/yrityskonteksti/kuvat/dia-2.png)](examples/yrityskonteksti/)

Yllä on dia yrityskontekstin esimerkkiraportista. Jokainen skilli palauttaa tuloksen tällaisina dioina, ja esimerkit ovat kansiossa [examples](examples/).

## Aloita tästä

Skillejä on viisi, ja jokaisen voi ajaa yksinään. Jos tarvitsette vain avainsanatutkimuksen, tehkää vain se.

Jos aloitatte alusta, tehkää ensin [yrityskonteksti](#brändi-kohderyhmä-ja-yrityskonteksti). Se on ilmainen eikä tarvitse rajapinta-avaimia tai maksullista dataa. Agentti lukee verkkosivunne ja tekee ensimmäisen luonnoksen muutamassa minuutissa. Sen jälkeen muut skillit tietävät, mitä myytte ja kenelle, eivätkä kysy samoja asioita uudelleen.

| Järjestys | Skilli | Mitä tarvitaan |
| --- | --- | --- |
| 1 | [Yrityskonteksti](#brändi-kohderyhmä-ja-yrityskonteksti) | verkkosivun osoite |
| 2 | [Avainsanatutkimus](#avainsanatutkimus) | hakudatan lähde: oma SEO-työkalunne, CSV-vienti tai DataForSEO |
| 3 | [Tekoälynäkyvyys](#tekoälynäkyvyys) | tekoälyn vastausten lähde, esimerkiksi DataForSEO (noin 0,004 dollaria vastaukselta) |
| 4 | [Kilpailijakartoitus](#kilpailijakartoitus) | DataForSEO hakutuloksiin, tekoälyn vastauksiin ja Google-mainoksiin (noin 0,20 dollaria kartoitukselta), Meta- ja LinkedIn-mainoksiin oma yhteys: alustojen omat rajapinnat tai maksullinen datapalvelu |
| 5 | [Sisältövertailu](#sisältövertailu) | kilpailijoiden verkko-osoitteet. DataForSEO on vapaaehtoinen: liikennearvio ja linkit maksavat alle dollarin kartoitukselta |

Jokainen skilli katsoo aluksi, millainen yritys teillä on, ja sovittaa työn siihen: [sovitus omaan tilanteeseen](#sovitus-omaan-tilanteeseen).

## Asennus

Claude Codessa:

```
/plugin marketplace add rjdigital-fi/markkinointi-skillit
/plugin install rjdigital@rjdigital-fi
```

Tai ilman pluginia: kopioikaa haluamanne skillin kansio, esimerkiksi `skills/yrityskonteksti`, omaan `~/.claude/skills/`-kansioonne.

Skriptit tarvitsevat Node.js-version 18 tai uudemman. Muita asennuksia ei tarvita.

## Brändi, kohderyhmä ja yrityskonteksti

Skilli kirjoittaa yrityksen perustiedot kolmeen tekstitiedostoon, jotka tekoäly lukee ennen kuin se tekee mitään muuta: mitä yritys myy ja mihin hintaan, kenelle se myy ja kenelle ei, ja miltä se kuulostaa ja näyttää. Sen jälkeen samoja asioita ei tarvitse selittää jokaisessa keskustelussa uudelleen.

Agentti lukee ensin verkkosivunne ja omat tekstinne ja kysyy teiltä vain sen, mitä niistä ei selviä. Jokainen tieto saa merkinnän:

- **vahvistettu**: omistajan oma sana tai päätös
- **päätelty**: luettu verkkosivulta tai muusta aineistosta, eikä kukaan ole vielä vahvistanut sitä
- **auki**: tieto puuttuu. Kohta jää tyhjäksi ja se kysytään. Mitään ei täytetä arvaamalla.

Tulos:

| Tiedosto | Sisältö |
| --- | --- |
| `tilanne.md` | millainen yritys on kyseessä ja miten työ sovitetaan siihen: kuka skilliä käyttää, miten kauppa syntyy, markkina, mainonta ja käytössä olevat työkalut |
| `yritys.md` | mitä myydään, kenelle, mihin hintaan, miksi teiltä ostetaan, mitä ette lupaa ettekä tee |
| `kohderyhma.md` | kenelle ette myy, asiakasryhmät, asiakkaan omat sanat, parhaat ja huonoimmat asiakkaat |
| `brandi.md` | äänen säännöt oikeine esimerkkilauseineen, sanasto, puhuttelu, värien, fontin ja logon käyttö |
| `kuvataulu.html` | kuvataulu: agentti kerää kuvanne verkkosivulta tai kansiosta, te vastaatte numeroilla, mitkä ovat teidän näköisiänne ja mitä ei käytetä, ja kuvasääntö kirjoitetaan valinnoistanne |
| `brand.json` | nimi, logo, fontti ja värit muodossa, jonka muut skillit lukevat |
| `report.html` | sama diaesityksenä yrityksenne omissa väreissä, omistajan luettavaksi ja hyväksyttäväksi |

Alla on kaksi diaa esimerkistä, koko esimerkki tiedostoineen on kansiossa [examples/yrityskonteksti](examples/yrityskonteksti/).

[![Esimerkin äänen säännöt: mitä sääntö tarkoittaa, mitä ei, ja oikea esimerkkilause](examples/yrityskonteksti/kuvat/dia-13.png)](examples/yrityskonteksti/)

[![Esimerkin kuvavalinnat: kolme hyvää kuvaa, kaksi joita ei käytetä ja yksi, josta omistaja ei osannut sanoa](examples/yrityskonteksti/kuvat/dia-18.png)](examples/yrityskonteksti/)

Esimerkin yritys, hinnat, luvut ja asiakkaiden lauseet ovat keksittyjä: kuvitteellinen esimerkki.

### Mistä tiedot luetaan

| Lähde | Miten |
| --- | --- |
| Verkkosivu | Skripti lukee etusivun, enintään seitsemän tärkeintä sivua ja tyylitiedostot. Vain julkiset sivut, ilman kirjautumista. |
| Omat tekstit (vapaaehtoinen) | Uutiskirjeet, tarjoukset, julkaisut tai sähköpostit tiedostoina. Skripti laskee niistä lauseiden pituuden, puhuttelun ja tavalliset aloitukset. |
| LinkedIn (vapaaehtoinen) | Vain aineistosta, jonka annatte itse: LinkedInin oma datavienti (`Shares.csv`), profiili PDF:nä, liitetty teksti tai suorat linkit yksittäisiin julkaisuihin. Agentti ei avaa LinkedIniä kirjautuneella selaimellanne. |
| Te itse | Haastattelu 3–5 kysymyksen erissä. Vastaukset saa sanella, agentti järjestää ne. |

Mitään ei lähetetä muihin palveluihin, eikä skilli tarvitse maksullista dataa.

### Käyttö

```
Tee yrityskonteksti yritykselle Esimerkki Oy, esimerkki.fi. Minä hyväksyn tiedostot.
```

Tai kutsukaa suoraan: `/rjdigital:yrityskonteksti`. Asennus on sama kuin yllä, kansio on `skills/yrityskonteksti`.

Tiedostot tallentuvat kansioon `yrityskonteksti/`. Ensimmäinen luonnos syntyy verkkosivusta muutamassa minuutissa, ja suurin osa siitä on vielä pääteltyä tai auki. Haastattelu tekee tiedostoista käyttökelpoiset.

### Hyvä tietää

- Tiedostot ovat tavallista tekstiä. Git ei ole pakollinen: kansio voi olla myös jaetulla levyllä.
- Verkkosivulta luettu tieto on pääteltyä, kunnes omistaja sanoo sen pitävän yhä paikkansa. Verkkosivut vanhenevat.
- Äänen sääntö tarvitsee oikean lauseen, jonka olette itse kirjoittaneet. Agentti ei keksi esimerkkejä eikä asiakkaiden lainauksia.
- Skripti `check.mjs` tarkistaa tiedostojen muodon ja muistuttaa, kun omistaja ei ole lukenut tiedostoa 180 päivään.
- Muut skillit lukevat kansion ensin: avainsanatutkimus ja tekoälynäkyvyys eivät kysy uudelleen sitä, mikä tiedostoissa jo on, ja niiden raportit saavat saman ilmeen.
- Raportin ilme tulee omasta `brand.json`-tiedostostanne. Alatunnisteen tekstin voi vaihtaa tai jättää tyhjäksi samassa tiedostossa.

### Mistä ideat ovat

Ajatus yrityksen perustiedoista tiedostoina, jotka tekoäly lukee ennen työtä, on avoimessa [marketingskills](https://github.com/coreyhaines31/marketingskills)-kokoelmassa. Omaa tässä ovat merkinnät vahvistettu, päätelty ja auki, tiedostojen tarkistus, omistaja ja lukupäivä sekä raportti yrityksen omissa väreissä. Koodi ja tekstit ovat omia.

## Avainsanatutkimus

Skilli tekee avainsanatutkimuksen yhdestä aiheesta oikealla datalla ja palauttaa raportin, jonka pohjalta voitte päättää, mitä sivuja teette ja mihin mainosbudjetti kannattaa laittaa.

Raportissa on:

- aihekartta, josta näkee aiheen haarat yhdellä silmäyksellä
- hakusanat ryhmiteltyinä: hakumäärä, klikkaushinta, kilpailu ja hakuaikomus
- pääsanan kausivaihtelu 12 kuukaudelta
- ehdotus budjetin jaosta ryhmien kesken, euroina antamanne budjettihaarukan mukaan
- mitä tekoäly vastaa ostajan kysymyksiin, mitä hakuja se tekee ja mihin lähteisiin se nojaa
- mitä Googlen tulossivulla näkyy: tekoälykatsaus, "Muut kysyvät myös" ja kärkitulokset
- oman sivustonne tilanne, jos annatte Search Consolen tai Bing Webmaster Toolsin datan: missä ryhmissä sivusto jo näkyy, missä ei vielä ja mitkä hakusanat ovat sijoilla 5–15

Menetelmä on sama kuin oppaassani [Avainsanatutkimus](https://rjdigital.fi/oppaat/avainsanatutkimus).

Raportti tulee dioina yhtenä HTML-tiedostona. Alla on kaksi diaa esimerkkiraportista, koko esimerkki on kansiossa [examples/aurinkopaneelit](examples/aurinkopaneelit/).

[![Esimerkkiraportin aihekartta: aihe keskellä ja hakusanaryhmät ympärillä](examples/aurinkopaneelit/kuvat/dia-02.png)](examples/aurinkopaneelit/)

[![Esimerkkiraportin budjetin jako ryhmille euroina](examples/aurinkopaneelit/kuvat/dia-06.png)](examples/aurinkopaneelit/)

Esimerkin hakudata on oikeaa, mutta yritys, budjetti ja painot ovat keksittyjä: kuvitteellinen esimerkki.

### Valitkaa datalähde itse

Skilli ei ole sidottu yhteen työkaluun. Käyttäkää sitä, mikä teillä on jo käytössä. Agentti katsoo alussa, mitä on kytketty, kertoo, mihin kukin lähde riittää, ja kysyy, mitä käytetään. Lähteitä voi yhdistää: hakumäärät esimerkiksi Semrushista ja tekoälyn vastaukset Clorosta. Excel-tiedostoja skilli ei lue, joten viekää tiedot CSV-muodossa.

| Lähde | Mitä siitä saa | Miten kytketään |
| --- | --- | --- |
| SEO-työkalut: Semrush, Ahrefs, SE Ranking, Moz, Mangools, Ubersuggest, Serpstat, SISTRIX, Keywords Everywhere | hakusanat, hakumäärät, klikkaushinnat | työkalun oma MCP, rajapinta tai CSV-vienti |
| DataForSEO | kaikki raportin osat | rajapinnan tunnukset tai MCP, mukana valmis skripti |
| Mainosalustat: Google Keyword Planner, Google Ads -rajapinta, Microsoft Advertising | hakusanat, hakumäärät, hintahaarukka tai hintaehdotus | CSV-vienti, rajapinta tai MCP |
| Tulossivurajapinnat: SearchApi, SerpApi, HasData, Serper, Bright Data | Googlen tulossivut ja Googlen tekoälyvastaukset | MCP tai rajapinta |
| Tekoälynäkyvyyden työkalut: Cloro, Peec AI, Profound, Otterly, LLM Pulse, Nightwatch ja muut | tekoälyjen vastaukset lähteineen ja mainittuine brändeineen | MCP, rajapinta tai vienti |
| Oman sivuston data: Google Search Console, Bing Webmaster Tools (valinnainen) | millä hakusanoilla sivusto jo näkyy, millä sijalla ja millä sivulla | MCP, rajapinta tai CSV-vienti |
| Jokin muu | sen mukaan, mitä työkalu antaa | agentti lukee työkalun kuvauksen ja sovittaa kentät |

Pakollisia ovat vain hakusanat ja hakumäärät. Jos lähteestä ei saa tekoälyn vastauksia tai tulossivuja, ne osat jäävät raportista pois ja agentti sanoo sen.

Search Console ja Bing Webmaster Tools ovat valinnaisia. Agentti kysyy niistä alussa. Niiden luvut ovat sivuston omia lukuja, joten ne pidetään erillään markkinan hakumääristä ja näytetään raportissa omassa osiossaan.

Mitä on testattu: DataForSEO kokonaan oikealla ajolla marraskuussa 2026. Muiden työkalujen tuonti on testattu mallitiedostoilla, jotka on rakennettu kunkin työkalun sarakkeiden ja kenttien nimillä. Testit ovat mukana, ja ne voi ajaa komennolla `node tests/run.mjs`. Search Consolen ja Bing Webmaster Toolsin tuonti on testattu samalla tavalla mallitiedostoilla. Jokaista työkalua en ole ajanut oikealla tilillä. Työkalut myös muuttavat vientejään, joten tuonti tulostaa aina, mitkä kentät se löysi ja mitkä jäivät löytymättä. Kertokaa [issuessa](https://github.com/rjdigital-fi/markkinointi-skillit/issues), jos jokin ei toimi.

### Käyttö

Kirjoittakaa Claude Codessa esimerkiksi:

```
Tee avainsanatutkimus aiheesta aurinkopaneelit. Asennamme paneeleita omakotitaloihin Tampereella ja Turussa. Budjetti on 5 000–10 000 euroa kuukaudessa.
```

Tai kutsukaa suoraan: `/rjdigital:avainsanatutkimus`. Asennus on sama kuin yllä, kansio on `skills/avainsanatutkimus`.

Agentti käy työn läpi vaiheittain: lähteen valinta, aihekartta, hakumäärät ja hinnat, ryhmittely ja hakuaikomus, tekoälyn kysymykset, oman sivuston tilanne ja lopuksi raportti. Se kysyy teiltä ne asiat, jotka vain te tiedätte: mitä myytte, mitä ette myy ja millä alueella.

Tulos tallentuu kansioon `avainsanatutkimus/<aihe>/`: `report.html` on raportti dioina (avautuu selaimessa ja tulostuu PDF:ksi), `report.md` sama raportti tekstinä ja `keywords.csv` koko hakusanalista taulukkolaskentaan.

### Hyvä tietää

- Hakumäärät ovat lähteen arvioita. Eri työkalut antavat samalle hakusanalle eri luvun, joten vertailkaa lukuja saman lähteen sisällä.
- Maksullisissa lähteissä haut kuluttavat krediittejä tai rahaa. Agentti kertoo arvion ennen ensimmäistä hakua ja toteutuneen kulun lopuksi. Esimerkkiraportin haut maksoivat DataForSEO:ssa yhteensä noin 0,15 dollaria.
- Rajapinnan avaimet pidetään ympäristömuuttujissa tai MCP-yhteydessä. Niitä ei kirjoiteta keskusteluun eikä tiedostoihin.
- Budjetin jako on lähtökohta, joka lasketaan hakumääristä, klikkaushinnoista ja hakuaikomuksesta. Oikea mainosdata tarkentaa sen ensimmäisten viikkojen jälkeen.
- Agentti katsoo ensin itse, onko Google-mainonta päällä, jos se näkyy sen tiedoista tai kytketystä Google Ads -tilistä. Muuten se kysyy, käytättekö Google-mainontaan rahaa. Jos käytätte tai aiotte käyttää, se pyytää alustavan budjettihaarukan. Jos ette, raportti tehdään ilman budjettia. Raportti on euroissa: jos lähteen klikkaushinnat ovat dollareissa, ne muunnetaan Euroopan keskuspankin viitekurssilla, ja kurssi päivämäärineen näkyy raportissa.

## Tekoälynäkyvyys

Skilli selvittää, mainitseeko tekoäly yrityksenne, kun ostaja pyytää suositusta. Agentti kysyy ostajan kysymykset ChatGPT:ltä, Geminiltä, Googlen AI Modelta ja halutessanne Perplexityltä, lukee vastaukset ja tekee niistä raportin.

Raportissa on:

- taulukko kysymyksistä ja tekoälyistä: missä vastauksissa yrityksenne mainitaan ja missä oma sivustonne on lähteenä
- näkyvyys tekoälyittäin
- yritykset, jotka tekoäly nimeää samoihin kysymyksiin
- sivustot, joihin vastaukset nojaavat
- lainaukset siitä, mitä yrityksestänne sanottiin
- mistä tulos syntyy: pikatarkistus kolmesta työalueesta eli teknisestä pohjasta, sisällöstä ja maininnoista muualla. Agentti lukee sivustonne etusivun, robots.txt-tiedoston ja sivukartan sekä enintään kymmenen vastausten lähdesivua. Tarkistus on ilmainen ja suuntaa antava.
- menetelmä: kysymykset, ajokerrat ja tuloksen rajat

Alla on kaksi diaa esimerkkiraportista, koko esimerkki on kansiossa [examples/ilmalampopumput](examples/ilmalampopumput/).

[![Esimerkkiraportin taulukko: kysymykset riveillä, tekoälyt sarakkeissa](examples/ilmalampopumput/kuvat/dia-2.png)](examples/ilmalampopumput/)

[![Esimerkkiraportin lista yrityksistä, jotka tekoäly nimeää](examples/ilmalampopumput/kuvat/dia-4.png)](examples/ilmalampopumput/)

Esimerkin yritykset, sivustot ja vastaukset ovat keksittyjä: kuvitteellinen esimerkki.

Nopean kolmen kysymyksen version voi kokeilla selaimessa: [tekoälynäkyvyyden testi](https://rjdigital.fi/tekoalynakyvyys-testi). Skilli on sama asia laajempana: kysymyksiä on niin monta kuin tarvitaan, ja jokainen kysytään useaan kertaan.

### Datalähde

Tärkeintä on, että vastaukset tulevat oikeista sovelluksista verkkohaku päällä ja lähteet mukana.

| Lähde | Miten kytketään |
| --- | --- |
| DataForSEO | rajapinnan tunnukset ympäristömuuttujissa, mukana valmis skripti. Yksi vastaus maksaa noin 0,004 dollaria (Perplexity noin 0,007). |
| Tekoälynäkyvyyden työkalut: Cloro, Peec AI, Profound, Otterly ja muut | MCP, rajapinta tai vienti. Vastaukset tuodaan skriptillä `answers.mjs`. |
| Tulossivurajapinnat: SerpApi, SearchApi, HasData | Googlen AI Mode ja tekoälykatsaukset, tuodaan samalla skriptillä |
| Jokin muu | vastaus JSON- tai tekstitiedostona, agentti sovittaa kentät |

Mitä on testattu: DataForSEO oikealla ajolla marraskuussa 2026 (ChatGPT, Gemini ja AI Mode). Muiden työkalujen tuonti on testattu mallitiedostoilla, ei oikeilla tileillä. Tuonti tulostaa aina, mitä se löysi.

### Käyttö

```
Kartoita tekoälynäkyvyys yritykselle Esimerkki Oy, esimerkki.fi. Asennamme ilmalämpöpumppuja omakotitaloihin Tampereen seudulla.
```

Tai kutsukaa suoraan: `/rjdigital:tekoalynakyvyys`. Asennus on sama kuin yllä, kansio on `skills/tekoalynakyvyys`.

Agentti ehdottaa kysymykset, ja te muokkaatte ne sellaisiksi, kuin asiakkaanne ne kirjoittaisi. Ennen hakua agentti kertoo hinnan. Tulos tallentuu kansioon `tekoalynakyvyys/<yritys>/`.

### Hyvä tietää

- Tulos on tilannekuva. Tekoäly vastaa samaan kysymykseen eri kerroilla eri tavalla, joten jokainen kysymys kysytään 2–3 kertaa. Pienellä kysymysmäärällä alle noin 10 prosenttiyksikön muutos on satunnaisvaihtelua.
- Pitäkää kysymykset samoina, jos haluatte verrata tulosta myöhemmin. Uudet kysymykset ovat uusi lähtötaso.
- Kysymykset lähetetään tekoälyille ilman yrityksen nimeä.
- "Mainittu" tarkoittaa, että yrityksen nimi on vastauksen tekstissä. "Lähteenä" tarkoittaa, että tekoäly nojasi yrityksen sivustoon. Ne lasketaan erikseen.
- Skripti poimii vastauksista yritysten nimiä, ja agentti lukee vastaukset ja varmistaa, mitkä nimistä ovat oikeasti kilpailijoita.

### Kiitokset

Menetelmässä on ideoita avoimista projekteista: ostopolun mukainen kysymysjoukko, toistetut ajot ja varoitus pienistä muutoksista ([geo-visibility-skill](https://github.com/thevibegarage/geo-visibility-skill)), maininnan ja pelkän lähdelinkin erottaminen ([oneglanse](https://github.com/oneglanse/oneglanse)) ja kaksivaiheinen nimien tunnistus ([elmo](https://github.com/elmohq/elmo)). Koodi on omaa.

## Kilpailijakartoitus

Skilli vertaa yritystänne viiteen muuhun sen perusteella, minkä kuka tahansa näkee ulkoa: mitä kukin sanoo verkkosivuillaan, mitä hintoja sivuilla kerrotaan, kuka on Googlen kymmenen kärjessä ja kenet tekoäly nimeää, ja mitä kukin on mainostanut viimeisen 30 päivän aikana.

Kilpailijat valitsette te. Skilli hakee ensin Googlen tulossivut ja tekoälyn vastaukset hakusanoille ja kysymyksille, jotka hyväksytte, ja kokoaa niistä listan kymmenestä yrityksestä, jotka näkyvät niissä useimmin. Valitsette listalta viisi, nimeätte omanne verkkotunnuksella tai teette molempia. Raskas työ tehdään vain valituille, ja raportti kertoo jokaisesta, valittiinko se listalta vai nimesittekö sen itse.

Raportissa on:

- tilanne lyhyesti: kolme havaintoa
- keihin verrataan ja miten kukin valittiin
- kunkin etusivun pääviesti sanasta sanaan
- omat erottavat asianne ja se, ketkä muut sanovat saman
- palvelut: millä on oma sivu, mikä vain mainitaan
- hinnat sellaisina kuin ne on sivuilla kirjoitettu, lainaus ja sivun osoite mukana
- Googlen kymmenen kärki aiheittain ja sivut, jotka siellä ovat
- mainokset 30 päivän ajalta: Google, Meta ja LinkedIn, Meta-mainosten tekstit ja kuvat mainoksista
- tekoälyn vastaukset: kenet nimetään, missä kysymyksissä ja millä sanoilla
- todisteet: asiakastarinat, sertifikaatit ja luvut
- asiat, jotka omistaja päättää, kysymyksinä
- menetelmä: mitä luettiin, mitä jäi tarkistamatta ja mitä kartoitus ei kerro

Alla on kaksi diaa esimerkkiraportista, koko esimerkki on kansiossa [examples/kilpailijakartoitus](examples/kilpailijakartoitus/).

[![Esimerkkiraportin hintadia: sivuilla kerrotut hinnat palveluittain](examples/kilpailijakartoitus/kuvat/dia-07.png)](examples/kilpailijakartoitus/)

[![Esimerkkiraportin mainoskuvat: enintään kaksi Google-mainosta yritystä kohden](examples/kilpailijakartoitus/kuvat/dia-12.png)](examples/kilpailijakartoitus/)

Esimerkin yritykset, hinnat, vastaukset ja mainokset ovat keksittyjä: kuvitteellinen esimerkki.

### Datalähteet

Mainokset haetaan alustojen omista mainoskirjastoista, ei arvioista. Agentti kysyy ennen mainosten hakua, mistä data haetaan, ja antaa vaihtoehdot: alustojen omat rajapinnat, joihin hankitte pääsyn itse, maksullinen datapalvelu omalla avaimellanne tai ei mainoksia. Mikään ei kulje skillin tekijän kautta.

| Mitä | Lähde | Mitä tarvitaan | Hinta |
| --- | --- | --- | --- |
| Googlen tulossivut | DataForSEO | rajapinnan tunnukset ympäristömuuttujissa tai MCP | noin 0,002 dollaria hakusanalta |
| Tekoälyn vastaukset | DataForSEO | samat tunnukset | noin 0,004 dollaria vastaukselta (Perplexity noin 0,007) |
| Google-mainokset | Google Ads Transparency Center DataForSEO:n kautta | samat tunnukset | noin 0,002 dollaria yritykseltä |
| Meta-mainokset | valitsette itse: Metan oma mainoskirjaston rajapinta tai maksullinen datapalvelu (SearchApi) | oma avain ympäristömuuttujassa `META_AD_LIBRARY_TOKEN` tai `SEARCHAPI_API_KEY` | ilmainen tai haun hinta palvelussa |
| LinkedIn-mainokset | valitsette itse: LinkedInin mainoskirjaston rajapinta omalla pääsyllänne, maksullinen datapalvelu (SearchApi) tai luvut itse katsottuna | oma pääsy, `SEARCHAPI_API_KEY` tai ei mitään | ilmainen tai haun hinta palvelussa |
| Verkkosivut | luetaan suoraan | ei mitään | ilmainen |

Tavallinen kartoitus (25 hakusanaa, 6 kysymystä kolmelle tekoälylle kahdesti, kuusi yritystä) maksaa noin 0,20 dollaria. Agentti kertoo hinnan ennen hakua.

Kanava, jota ei ole kytketty, ei pysäytä työtä. Raporttiin tulee sen kohdalle "ei haettu" ja menetelmädiaan syy.

Mainoskuvat ovat vapaaehtoisia. Jos haluatte ne, agentti avaa enintään kahden mainoksen julkisen sivun yritystä kohden koneenne omalla Chromella, ilman kirjautumista, ja tallentaa kuvan mainoksesta. Jos ette halua, raportti näyttää mainokset linkkeinä kirjastoihin.

Mitä on testattu: Googlen tulossivut, tekoälyn vastaukset ja Google-mainokset on haettu oikealla datalla DataForSEO:n MCP-yhteyden kautta marraskuussa 2026, ja mainoskuva on otettu yhdestä julkisesta Google-mainoksesta. Meta- ja LinkedIn-mainokset on haettu oikealla datalla SearchApin kautta marraskuussa 2026. DataForSEO-hakuskriptiä ei ole vielä ajettu rajapinnan tunnuksilla, vaan se on testattu mallivastauksilla. Metan rajapintaa ei ole ajettu oikealla avaimella: skripti on tehty Metan rajapinnan kuvauksen mukaan ja testattu mallivastauksilla. Avaimen hankinnan vaiheet SKILL.md:ssä on koottu muiden kirjoittamista ohjeista, joten seuratkaa Metan omia sivuja, jos ne eroavat.

### Käyttö

```
Tee kilpailijakartoitus yritykselle Esimerkki Oy, esimerkki.fi. Myymme IT-tukea ja tietoturvapalveluja 20–250 hengen yrityksille.
```

Tai kutsukaa suoraan: `/rjdigital:kilpailijakartoitus`. Asennus on sama kuin yllä, kansio on `skills/kilpailijakartoitus`.

Agentti ehdottaa hakusanat ja kysymykset, kertoo hinnan, hakee tulokset ja näyttää ehdokaslistan. Te valitsette kilpailijat. Tulos tallentuu kansioon `kilpailijakartoitus/<yritys>/`.

### Hyvä tietää

- Vain julkista tietoa: julkiset verkkosivut, Googlen tulossivut, tekoälyn vastaukset ja mainoskirjastot. Ei kirjautumista mihinkään.
- Hinta kirjataan täsmälleen niin kuin sivu sen sanoo. Jos sivu ei kerro hintaa, raportti sanoo sen. Hintoja, budjetteja tai liikennettä ei arvioida.
- Mainosten määrä on mainosversioiden määrä 30 päivän ajalta. Se ei kerro, paljonko mainontaan käytetään rahaa.
- Raportti ei pane yrityksiä paremmuusjärjestykseen. Se kirjaa, mitä kukin sanoo ja missä kukin näkyy, samoilla sanoilla kaikista.
- Raportti päättyy kysymyksiin, jotka omistaja päättää. Se, mitä tuloksella tehdään, on oma työnsä.
- Tulos on yhden päivän tilannekuva. Saman kartoituksen voi ajaa myöhemmin uudelleen samoilla hakusanoilla ja kysymyksillä.

## Sisältövertailu

Skilli selvittää, mistä aiheista kilpailijoilla on sivuja ja teillä ei. Agentti lukee oman sivustonne ja nimeämienne kilpailijoiden sivukartat (`sitemap.xml`), jakaa sivut aiheisiin ja vertaa. Halutessanne se hakee lisäksi arvion kunkin sivuston hakuliikenteestä, viittaavien sivustojen määrän ja sen, mitä sivuja tekoäly käyttää lähteenä.

Raportissa on:

- tilannekuva: sivujen määrä, 12 kuukauden aikana julkaistut tai päivitetyt sivut, arvio hakuliikenteestä ja viittaavat sivustot, yksi rivi sivustoa kohden
- aihekartta: montako sivua kullakin on mistäkin aiheesta
- selkeimmät aukot: aiheet, joista teillä ei ole sivua ja vähintään kahdella kilpailijalla on, sekä aiheet, joista teillä on selvästi vähemmän
- kilpailijoiden sivut, jotka tuovat arviolta eniten hakuliikennettä
- sivut, joihin muut sivustot linkittävät
- aiheet, joista sivuja on vain teillä tai vain yhdellä kilpailijalla
- asiat, jotka omistaja päättää, kysymyksinä
- menetelmä: mitä luettiin, miten liikennearvio lasketaan, mitä haku maksoi ja mitä kartoitus ei kerro

Alla on kaksi diaa esimerkkiraportista, koko esimerkki on kansiossa [examples/sisaltovertailu](examples/sisaltovertailu/).

[![Esimerkkiraportin aihekartta: aiheen sivujen määrä jokaisella sivustolla](examples/sisaltovertailu/kuvat/dia-04.png)](examples/sisaltovertailu/)

[![Esimerkkiraportin aukot: aiheet, joista kilpailijoilla on selvästi enemmän sisältöä](examples/sisaltovertailu/kuvat/dia-05.png)](examples/sisaltovertailu/)

Esimerkin yritykset, sivut ja luvut ovat keksittyjä: kuvitteellinen esimerkki.

### Liikenne on arvio

Hakuliikenne on raportissa arvio, ei mitattu luku. Se perustuu DataForSEOn dataan ja skillin omaan laskukaavaan. DataForSEO laskee jokaiselle sivulle: sija Googlessa × hakusanan kuukausihaut × sijan keskimääräinen klikkausosuus. Skilli näyttää luvun haarukkana puolesta kaksinkertaiseen, esimerkiksi 200–750 käyntiä kuukaudessa, ja sanoo jokaisella dialla, että kyse on arviosta. Oikean luvun näkee vain sivuston oma analytiikka. Kaava on yhdessä paikassa tiedostossa `scripts/core.mjs`, ja sen saa muuttaa.

### Datalähteet

| Mitä | Lähde | Mitä tarvitaan | Hinta |
| --- | --- | --- | --- |
| Sivustojen sivut | sivustojen omat sivukartat | ei mitään | ilmainen |
| Arvio hakuliikenteestä sivustoittain ja sivuittain | DataForSEO Labs | rajapinnan tunnukset ympäristömuuttujissa tai MCP | noin 0,01 dollaria koko listalta ja noin 0,02 dollaria sivustolta sivukohtaisiin lukuihin |
| Viittaavat sivustot | DataForSEO Backlinks tai vienti omasta työkalustanne (Ahrefs, Semrush, Moz) | samat tunnukset tai vientitiedosto | noin 0,02 dollaria haulta ja 0,04 dollaria tuhannelta sivulta |
| Tekoälyn vastaukset | DataForSEO, tai valmiit vastaukset tekoälynäkyvyys- tai kilpailijakartoitus-skillistä | samat tunnukset tai aiempi työkansio | noin 0,004 dollaria vastaukselta (Perplexity noin 0,007) |

Tavallinen kartoitus viidellä kilpailijalla maksaa alle dollarin. Agentti kertoo hinnan ennen hakua ja toteutuneen hinnan sen jälkeen.

Ilman DataForSEOa skilli toimii silti: aihekartta ja aukot syntyvät pelkistä sivukartoista, ja raportista jäävät pois liikenne ja linkit.

Mitä on testattu: sivukarttojen lukija on ajettu oikeilla julkisilla sivustoilla marraskuussa 2026. Liikennearvio sivustoittain ja sivuittain sekä viittaavat sivustot on haettu oikealla datalla marraskuussa 2026 sekä DataForSEOn MCP-yhteyden kautta että skillin omalla hakuskriptillä rajapinnan tunnuksilla. Koko kartoitus on ajettu alusta loppuun viidellä oikealla sivustolla: hinta-arvio oli 0,31 dollaria ja toteutunut hinta 0,28 dollaria. Myös tekoälyn vastaukset on haettu skillin omalla skriptillä oikealla datalla ChatGPT:stä ja Geministä marraskuussa 2026.

### Käyttö

```
Tee sisältövertailu yritykselle Esimerkki Oy, esimerkki.fi. Kilpailijat: kilpailija1.fi, kilpailija2.fi, kilpailija3.fi.
```

Tai kutsukaa suoraan: `/rjdigital:sisaltovertailu`. Asennus on sama kuin yllä, kansio on `skills/sisaltovertailu`.

Jos kilpailijalla on monta maata samassa verkkotunnuksessa, antakaa osoite kansion tarkkuudella, esimerkiksi `kilpailija.com/fi-fi`.

Agentti lukee sivukartat, ehdottaa aiheet ja näyttää ne teille ennen laskentaa. Maksulliset haut se tekee vasta, kun olette hyväksyneet hinnan. Tulos tallentuu kansioon `sisaltovertailu/<yritys>/`.

### Hyvä tietää

- Vain julkista tietoa: sivukartat, sivujen otsikot ja DataForSEOn data. Ei kirjautumista mihinkään. Jos sivusto estää lukemisen, se jää pois ja raportti sanoo sen.
- Aukko on aihe, josta teillä ei ole sivua ja vähintään kahdella kilpailijalla on. Yhden kilpailijan aihe näytetään erikseen, ei aukkona.
- Sivua, joka ei ole sivukartassa, ei lasketa. Sivun olemassaolo ei kerro, onko se hyvä.
- Raportti ei pane yrityksiä paremmuusjärjestykseen eikä sano, kannattaako aukko täyttää. Aihe voi puuttua, koska ette myy sitä.
- Raportti päättyy kysymyksiin, jotka omistaja päättää.
- Tulos on yhden päivän tilannekuva. Saman kartoituksen voi ajaa myöhemmin uudelleen samoilla aiheilla.

## Sovitus omaan tilanteeseen

Skillit on tehty suomalaisille palveluyrityksille. Palveluyritykset ovat silti keskenään erilaisia: yhden paikkakunnan asentaja, ketju, jolla on kaksikymmentä toimipistettä, B2B-yritys, jonka kauppa syntyy kuukausien päästä, tai toimisto, joka tekee työn asiakkailleen.

Siksi jokainen skilli alkaa samalla vaiheella. Agentti katsoo, mitä se tietää yrityksestänne jo: omat ohjetiedostonsa (esimerkiksi `CLAUDE.md`), muistinsa, projektin dokumentit ja kytketyt työkalut. Se kertoo muutamalla rivillä, millaiseksi se tilanteenne ymmärsi ja mitä se sen takia muuttaa. Te korjaatte, jos jokin on väärin. Tulos tallentuu tiedostoon `yrityskonteksti/tilanne.md`, joten sama kysytään vain kerran. Esimerkki: [tilanne.md](examples/yrityskonteksti/tilanne.md).

Esimerkkejä siitä, mikä muuttuu:

- **Ketju:** paikkakunta on avainsanatutkimuksessa oma haaransa, ja tekoälynäkyvyys tarkistetaan ensin enintään kolmesta kaupungista.
- **B2B-yritys:** kysymykset tekoälylle kirjoitetaan ostajan roolin mukaan, ja raportti muistuttaa, ettei pieni hakumäärä tarkoita pientä kysyntää.
- **Toimisto:** jokaisella asiakkaalla on oma kansionsa ja omat tiedostonsa.

Sovitus muuttaa kysymyksiä, sanastoa ja painotuksia. Se ei muuta sitä, että jokainen luku tulee datasta eikä mitään täytetä arvaamalla.

Voitte pyytää sovitusta myös erikseen, ennen kuin teette mitään muuta:

```
Lue RJ Digitalin skillit ja kerro, miten sovittaisit ne meidän yrityksellemme.
```

## Oma ilme

Kaikki työkalut ja raportit saa muuttaa oman brändin näköisiksi: oma teema, omat fontit ja omat värit. Jokaisessa skillissä ilme on yhdessä tiedostossa, `brand.json` (esimerkiksi `skills/avainsanatutkimus/brand.json`): nimi, logo, fontti ja värit. Työkansioon kopioitu `brand.json` ohittaa skillin oman, joten eri asiakkaille voi tehdä eri ilmeen. Pyytäkää agenttia vaihtamaan ilme, vaikka antamalla verkkosivunne osoite, niin se tekee sen puolestanne. Jos olette tehneet yrityskontekstin, muut skillit ottavat ilmeen sen `brand.json`-tiedostosta.

Tekoälynäkyvyyden, kilpailijakartoituksen ja sisältövertailun raportit näyttävät yritysten, lähdesivustojen ja tekoälyjen kuvakkeet. Ne haetaan Googlen kuvakepalvelusta, kun raportti avataan. Kuvakkeet saa pois asetuksella `"icons": false`.

## Tekijä

Joonas Rotko, [RJ Digital](https://rjdigital.fi). Teen hakukoneoptimointia, tekoälynäkyvyyttä ja hakumainontaa.

## Lisenssi

MIT. Saatte käyttää, muokata ja jakaa vapaasti.
