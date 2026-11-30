# Esimerkkiraportti: kilpailijakartoitus

Tältä kilpailijakartoitus-skillin raportti näyttää. Raportti on yksi HTML-tiedosto, joka avautuu selaimessa ja tulostuu PDF:ksi dia kerrallaan. Alla ovat sen diat kuvina.

**Kuvitteellinen esimerkki.** Kuuranta IT Oy ja kaikki muut yritykset on keksitty, samoin hinnat, hakutulokset, tekoälyn vastaukset, lainaukset ja mainokset. Mainoskuvat on piirretty esimerkkiä varten ja merkitty tekstillä "Kuvitteellinen mainos". Oikeassa kartoituksessa ne ovat kuvankaappauksia Googlen ja Metan julkisista mainoskirjastoista. Raportin ulkoasu on RJ Digitalin, ja sen saa vaihtaa omaksi tiedostossa `brand.json`.

Tiedostot:

- [report.html](report.html): raportti dioina. Ladatkaa tiedosto ja avatkaa se selaimessa.
- [report.md](report.md): sama raportti tekstinä.
- [hinnat.csv](hinnat.csv): jokainen sivuilta löytynyt hinta, sen lainaus ja sivun osoite.
- [brief.json](brief.json): yritys, hakusanat, tekoälylle esitetyt kysymykset, verrattavat palvelut ja valitut kilpailijat.
- [ehdokkaat.json](ehdokkaat.json): kymmenen ehdokkaan lista, josta omistaja valitsi.
- [serps.json](serps.json) ja [answers.json](answers.json): Googlen tulossivut ja tekoälyn vastaukset.
- [yritykset/](yritykset/): mitä kunkin yrityksen sivuilta luettiin.
- [mainokset.json](mainokset.json) ja [mainoskuvat/](mainoskuvat/): 30 päivän mainokset ja niiden kuvat.
- [havainnot.json](havainnot.json): havainnot ja päätettävät asiat.
- [result.json](result.json): luvut, joista raportti on rakennettu.

## 1. Kansi

![Kansi: yritys, päivä ja verrattavien yritysten määrä](kuvat/dia-01.png)

## 2. Tilanne lyhyesti

![Kolme havaintoa: missä yritys näkyy, missä muut näkyvät ja mitä kukaan muu ei sano](kuvat/dia-02.png)

## 3. Keihin verrataan

![Viisi verrattavaa yritystä ja se, valittiinko kukin listalta vai nimesikö omistaja sen](kuvat/dia-03.png)

## 4. Pääviestit

![Kunkin yrityksen etusivun pääotsikko, alaotsikko ja painike sanasta sanaan](kuvat/dia-04.png)

## 5. Erottuminen

![Omat erottavat asiat ja se, mitkä yritykset sanovat saman sivuillaan](kuvat/dia-05.png)

## 6. Palvelut

![Taulukko: millä palveluilla on oma sivu, mitkä vain mainitaan ja mitä ei löytynyt](kuvat/dia-06.png)

## 7. Hinnat

![Sivuilla kerrotut hinnat palveluittain, sellaisina kuin ne on kirjoitettu](kuvat/dia-07.png)

## 8. Google aiheittain

![Kuinka monella hakusanalla kukin on Googlen kymmenen kärjessä, aiheittain](kuvat/dia-08.png)

## 9. Sivut kymmenen kärjessä

![Sivut, jotka ovat kymmenen kärjessä, hakusanoineen ja sijoineen](kuvat/dia-09.png)

## 10. Mainokset kanavittain

![Mainosten määrä 30 päivän ajalta: Google, Meta ja LinkedIn](kuvat/dia-10.png)

## 11. Meta-mainosten tekstit

![Meta-mainosten tekstit ja otsikot yrityksittäin](kuvat/dia-11.png)

## 12. Mainoskuvat: Google

![Enintään kaksi Google-mainosta yritystä kohden kuvina](kuvat/dia-12.png)

## 13. Mainoskuvat: Meta

![Enintään kaksi Meta-mainosta yritystä kohden kuvina](kuvat/dia-13.png)

## 14. Tekoälyn vastaukset

![Kuinka monessa tekoälyn vastauksessa kukin yritys nimetään, tekoälyittäin](kuvat/dia-14.png)

## 15. Kysymykset

![Missä kysymyksissä kukin yritys mainitaan](kuvat/dia-15.png)

## 16. Tekoälyn sanat

![Lainaus tekoälyn vastauksesta ja sanat, joilla se kuvaa kutakin yritystä](kuvat/dia-16.png)

## 17. Todisteet

![Asiakastarinat, sertifikaatit ja luvut, jotka kukin näyttää sivuillaan](kuvat/dia-17.png)

## 18. Päätettävät asiat

![Neljä asiaa, jotka omistaja päättää: mitä data näyttää ja mikä kysymys siitä seuraa](kuvat/dia-18.png)

## 19. Menetelmä

![Mitä luettiin, miten kilpailijat valittiin, mitä jäi tarkistamatta ja mitä kartoitus ei kerro](kuvat/dia-19.png)
