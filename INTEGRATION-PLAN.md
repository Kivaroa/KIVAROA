# KIVAROA – integrácia cestovných dát

Aktuálny frontend je statická aplikácia hostovaná cez GitHub Pages. Nemá serverové prostredie, preto sa tajné API kľúče nesmú vložiť do `index.html`, JavaScriptu ani verejného repozitára.

## Aktuálny stav

- Spiatočné lety: odkaz na vyhľadávanie Google Flights; nie sú to vlastné cenové výsledky KIVAROA.
- Ubytovanie: odkaz na Booking.com; termín a dĺžku pobytu si používateľ zatiaľ nastavuje u poskytovateľa.
- Rozpočet a dĺžka pobytu: zatiaľ orientačné preferencie, nie živé filtre nad inventárom.
- Ceny sa nesmú zobrazovať, kým ich nepotvrdí dátový zdroj.

## Lety – realistická cesta

Travelpayouts rozlišuje:
1. **Aviasales Data API** – cache cien nájdených používateľmi v posledných 48 hodinách. Je použiteľná na orientačné cenové tipy, nie ako garantovaná živá dostupnosť.
2. **Aviasales Flights Search API** – živé vyhľadávanie po akcii používateľa. Prístup má aktuálne požiadavku na 50 000 overených mesačne aktívnych používateľov a projektovú kontrolu.

Pri Search API musia požiadavky ísť zo servera. Výsledky sa zobrazujú v plnom rozsahu; rezervačný odkaz sa vytvára až po kliknutí používateľa na konkrétnu ponuku. Nesmie sa automaticky scrapovať ani kombinovať s inými metavyhľadávacími API.

## Ubytovanie – realistická cesta

Booking.com Demand API vyžaduje schválené Managed Affiliate Partnerstvo, prístup do Partner Centre, API token a Affiliate ID. Kľúče sa ukladajú iba na serveri. Search/look/redirect integrácia vyžaduje schválenie a zmluvný prístup.

Kým prístup nie je udelený, bezpečný fallback je presmerovanie na Booking.com bez zobrazovania vlastných cien.

## Odporúčaná architektúra

1. Frontend: KIVAROA (GitHub Pages).
2. Serverová vrstva: Cloudflare Worker alebo Pages Functions.
3. Tajomstvá: environment secrets (nikdy nie Git).
4. Letecký provider: najprv schválená cache Data API na orientačné tipy; živé Search API až po splnení podmienok.
5. Ubytovanie: Booking Demand API po affiliate schválení.
6. Normalizovaný interný formát ponuky: provider, cena, mena, odlet, návrat, destinácia, počet prestupov, odkaz na rezerváciu, čas posledného overenia a stav ceny.

## Čo je potrebné pred zapnutím reálnych dát

- Travelpayouts účet a Aviasales program; požiadať o prístup k Data API.
- Pri živom vyhľadávaní overiť aktuálnu oprávnenosť KIVAROA podľa MAU a schválenia.
- Booking.com Managed Affiliate Partner schválenie a API credentials.
- Serverové prostredie a doména/HTTPS.
- Otestovať meny, krajiny odletu, spiatočné trasy, expirácie cien, dostupnosť a presmerovania.

## Bezpečnostné pravidlá

- Žiadne API kľúče v klientskom JavaScripte alebo GitHub repozitári.
- Neprezentovať cache ceny ako garantovanú aktuálnu cenu.
- Pri každej ponuke ukazovať zdroj a čas overenia.
- Ak cena alebo dostupnosť nie je potvrdená, zobrazovať „Overiť u predajcu“, nie vymyslenú sumu.
