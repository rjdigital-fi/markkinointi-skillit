# Esimerkkiraportti: sisältövertailu

Tältä sisältövertailu-skillin raportti näyttää. Raportti on yksi HTML-tiedosto, joka avautuu selaimessa ja tulostuu PDF:ksi dia kerrallaan. Alla ovat sen diat kuvina.

**Kuvitteellinen esimerkki.** Kuuranta IT Oy ja kaikki muut yritykset on keksitty, samoin sivukartat, sivujen otsikot, liikennearviot, linkkien määrät ja tekoälyn vastaukset. Raportin ulkoasu on RJ Digitalin, ja sen saa vaihtaa omaksi tiedostossa `brand.json`.

Hakuliikenne on raportissa aina arvio, ei mitattu luku. Se perustuu DataForSEOn dataan ja omaan laskukaavaan, joka on kuvattu raportin viimeisellä dialla.

Tiedostot:

- [report.html](report.html): raportti dioina. Ladatkaa tiedosto ja avatkaa se selaimessa.
- [report.md](report.md): sama raportti tekstinä.
- [brief.json](brief.json): yritys, kilpailijat ja tekoälylle esitetyt kysymykset.
- [sivukartat/](sivukartat/): kunkin sivuston sivukartasta luetut sivut.
- [aiheet.json](aiheet.json): säännöt, joilla sivut on jaettu aiheisiin.
- [otsikot.json](otsikot.json): raportissa nimettyjen sivujen otsikot.
- [liikenne.json](liikenne.json) ja [sivuliikenne.json](sivuliikenne.json): arvio hakuliikenteestä sivustoittain ja sivuittain.
- [linkit.json](linkit.json): viittaavien sivustojen määrä sivustoittain ja sivuittain.
- [answers.json](answers.json): tekoälyn vastaukset ja niiden lähteet.
- [kulut.json](kulut.json): maksullisten hakujen hinta.
- [havainnot.json](havainnot.json): havainnot ja päätettävät asiat.
- [result.json](result.json): luvut, joista raportti on rakennettu.

## 1. Kansi

![Kansi: yritys, päivä, kilpailijoiden, sivujen ja aiheiden määrä](kuvat/dia-01.png)

## 2. Tilannekuva

![Yksi rivi sivustoa kohden: sivujen määrä, uudet sivut, arvio hakuliikenteestä ja viittaavat sivustot](kuvat/dia-02.png)

## 3. Kilpailukartta

![Kuplakaavio: jokainen sivusto on pallo, jonka koko on arvio hakuliikenteestä](kuvat/dia-03.png)

## 4. Aihekartta

![Taulukko, jossa on aiheen sivujen määrä jokaisella sivustolla ja aiheen tila](kuvat/dia-04.png)

## 5. Selkeimmät aukot

![Aiheet, joista omalla sivustolla ei ole sivua tai on vain vähän, ja esimerkkisivu kilpailijalta](kuvat/dia-05.png)

## 6. Sivut, jotka tuovat arviolta eniten hakuliikennettä

![Kilpailijoiden sivut suurimmasta liikennearviosta alkaen ja se, onko omalla sivustolla samasta aiheesta sivua](kuvat/dia-06.png)

## 7. Linkit

![Kilpailijoiden sivut, joihin viittaa eniten muita sivustoja](kuvat/dia-07.png)

## 8. Erottuvat aiheet

![Aiheet, joista sivuja on vain omalla sivustolla tai vain yhdellä kilpailijalla](kuvat/dia-08.png)

## 9. Mitä tästä seuraa

![Neljä asiaa, jotka omistaja päättää, kysymyksinä](kuvat/dia-09.png)

## 10. Menetelmä

![Mitä luettiin, miten liikennearvio lasketaan, kulut ja mitä kartoitus ei kerro](kuvat/dia-10.png)
