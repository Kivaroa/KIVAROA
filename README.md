# Trip Radar

**Objav viac. Cestuj za menej.**

Trip Radar je nový projekt na vyhľadávanie cenovo dostupných výletov a krátkych dovoleniek. Používateľ si vyberie miesto odchodu, rozpočet na osobu, dĺžku pobytu a flexibilitu termínu. Cieľom je nájsť kombinácie dopravy a ubytovania, ktoré sa zmestia do zadaného rozpočtu.

## Produktový smer

- Lacné city breaky, víkendové výlety a krátke dovolenky.
- Primárny štartovací trh: Slovensko, Česko a okolité odletové/odchodové uzly (Bratislava, Viedeň, Budapešť, Praha, Košice).
- Vyhľadávanie podľa celkového rozpočtu, nie iba podľa destinácie.
- Kombinácie leteckej, autobusovej a železničnej dopravy s ubytovaním.
- Flexibilné dátumy a dĺžka pobytu.
- Rezervácia a platba sa v MVP dokončujú priamo u externých partnerov; Trip Radar nebude na začiatku predávať vlastné balíky zájazdov.
- Monetizácia: affiliate provízie a neskôr sponzorované umiestnenia alebo prémiové upozornenia.

## Aktuálny stav

- Pôvodná domovská stránka pracovných ponúk bola nahradená novou responzívnou landing page Trip Radar.
- Pripravené je prvé rozhranie vyhľadávania podľa odchodu, rozpočtu, dĺžky a termínu.
- Zatiaľ nie sú pripojené živé ceny, inventár letov, autobusov, vlakov ani hotelov. Web to jasne komunikuje a nezobrazuje fiktívne ponuky.
- Ďalšia technická fáza je výber a integrácia dátových/affiliate partnerov, normalizácia cien a výpočet celkovej ceny tripu.

## Produktové pravidlá

1. Nikdy nezobrazovať odhadovanú alebo starú cenu ako aktuálne dostupnú ponuku.
2. Pri každej ponuke uvádzať dátum a čas poslednej kontroly ceny.
3. Zobrazovať cenu na osobu aj celkovú cenu pre zadaný počet cestujúcich.
4. Oddeliť cenu dopravy, ubytovania a prípadné povinné poplatky.
5. Jasne uviesť, čo je zahrnuté a čo nie (batožina, transfer, raňajky, dane).
6. Používateľa presmerovať na externého poskytovateľa na rezerváciu; neinkasovať platbu za zájazd v prvej verzii.
7. Dodržiavať podmienky API a affiliate partnerov; neobchádzať blokovanie, CAPTCHA ani prístupové obmedzenia.

## Plán

### Fáza 1 — produktové MVP
- Dokončiť špecifikáciu vyhľadávania a výsledkov.
- Vybrať dostupné affiliate/API zdroje pre lety, autobusy/vlaky a ubytovanie.
- Overiť, ktoré zdroje umožňujú vyhľadávanie cien a komerčné zobrazovanie.
- Navrhnúť dátový model tripu a cache cien.

### Fáza 2 — živé vyhľadávanie
- Napojenie zdrojov.
- Kombinovanie dopravy a ubytovania.
- Filtrovanie podľa rozpočtu, termínu a dĺžky.
- Označenie poslednej kontroly cien a presmerovanie na rezerváciu.

### Fáza 3 — rast a monetizácia
- Affiliate tracking.
- Upozornenia na pokles cien.
- Uložené vyhľadávania a personalizované odporúčania.

## Vývoj

Web je statická stránka hostovaná cez GitHub Pages. Zatiaľ nie je potrebný používateľský účet ani databáza. Backend sa doplní až vtedy, keď bude jasný zdroj živých cien a spôsob ich licencovaného použitia.
