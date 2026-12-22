# KIVAROA – integrácia cestovných dát

Aktuálny frontend je statická aplikácia hostovaná cez GitHub Pages. Nemá serverové prostredie, preto sa tajné API kľúče nesmú vložiť do `index.html`, JavaScriptu ani verejného repozitára.

## Aktuálny stav

- Spiatočné lety: odkaz na vyhľadávanie Google Flights; nie sú to vlastné cenové výsledky KIVAROA.
- Ubytovanie: odkaz na Booking.com; termín a dĺžku pobytu si používateľ zatiaľ nastavuje u poskytovateľa.
- Rozpočet a dĺžka pobytu: zatiaľ orientačné preferencie, nie živé filtre nad inventárom.
- Ceny sa nesmú zobrazovať, kým ich nepotvrdí dátový zdroj.

## Lety – realistická cesta

Travelpayouts rozlišuje:
1. **Aviasales Data API** – cache cien z predchádzajúcich vyhľadávaní; vek dát závisí od konkrétnej metódy a môže byť približne 2 až 7 dní. Je použiteľná na orientačné cenové tipy, nie ako garantovaná živá dostupnosť.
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

- Vytvoriť Travelpayouts účet, pripojiť Aviasales program a získať Data API token v profile.
- Overiť, ktoré Data API endpointy a polia pokrývajú odletiská a destinácie, ktoré KIVAROA zobrazuje; výsledky musia niesť čas poslednej aktualizácie a označenie cache ceny.
- Pri živom vyhľadávaní overiť aktuálnu oprávnenosť KIVAROA podľa MAU a schválenia.
- Booking.com Managed Affiliate Partner schválenie a API credentials.
- Serverové prostredie a doména/HTTPS.
- Otestovať meny, krajiny odletu, spiatočné trasy, expirácie cien, dostupnosť a presmerovania.

## Bezpečnostné pravidlá

- Žiadne API kľúče v klientskom JavaScripte alebo GitHub repozitári.
- Neprezentovať cache ceny ako garantovanú aktuálnu cenu.
- Pri každej ponuke ukazovať zdroj a čas overenia.
- Ak cena alebo dostupnosť nie je potvrdená, zobrazovať „Overiť u predajcu“, nie vymyslenú sumu.


## Aktualizácia podmienok – 22. 12. 2026

- Travelpayouts uvádza pre Aviasales Data API dostupnosť po registrácii a pripojení Aviasales programu; ceny pochádzajú z cache a ich vek závisí od typu dopytu (približne 2–7 dní).
- Aviasales Flights Search API vyžaduje minimálne 50 000 aktuálne overených MAU; samotné splnenie hranice nezaručuje schválenie.
- Booking.com Demand API vyžaduje Managed Affiliate Partner status, Partner Centre, API token a Affiliate ID. Bez týchto údajov nemožno vykonávať autentifikované volania.
- Do získania prístupov zostáva frontend v režime externých presmerovaní; nesmie zobrazovať odhadované ani vymyslené ceny ako ponuky.

## Implementačné poradie

1. Získať Travelpayouts Data API token a pripojiť Aviasales program.
2. Pripraviť Cloudflare Worker endpoint a uložiť token ako Worker secret.
3. Implementovať iba tie Data API dopyty, ktorých parametre a pokrytie sú potvrdené v dokumentácii; ukladať čas načítania a časovú platnosť cache.
4. Zobraziť cenové tipy oddelene od live výsledkov a vždy označiť „orientačná cena z cache“.
5. Až po schválení Booking.com partnerstva pridať ubytovacie vyhľadávanie cez Demand API.


## Backend scaffold

- Pridaný `worker.js`: Cloudflare Worker proxy pre `GET /api/flights/cheap`, Health endpoint `/health`, validácia vstupov, normalizácia cien a explicitný stav `cached_observation`.
- Pridaný `wrangler.toml` pre nasadenie Workeru.
- Pridaný `API-DEPLOY.md` s postupom nasadenia a uloženia tokenu cez `wrangler secret put TRAVELPAYOUTS_TOKEN`.
- Worker zatiaľ nie je nasadený a bez secretu vracia `provider_not_configured`; verejný frontend zatiaľ nie je pripojený na Worker.
- Zdroj dát je cache Aviasales Data API. Prázdna cache neznamená, že lety neexistujú; zobrazená cena nie je garantovaná dostupná tarifa.


## Priame odkazy na poskytovateľov – 22. 12. 2026

- Výsledky vyhľadávania v režime „Let + ubytovanie“ zobrazujú samostatné priame odkazy na Google Flights, Booking.com a Airbnb.
- Odkazy prenášajú destináciu a počet cestujúcich; pri voľbe „Najbližší víkend“ prenášajú aj vypočítaný piatkový check-in a checkout podľa zvolenej dĺžky pobytu.
- Pri flexibilnom termíne, aktuálnom mesiaci a budúcom mesiaci sa presné dátumy zatiaľ nenastavujú; používateľ ich vyberie priamo u poskytovateľa.
- Ide o externé vyhľadávacie odkazy, nie o affiliate deep linky ani rezervácie uskutočnené v KIVAROA. Affiliate tracking sa doplní až po schválení príslušných partnerských programov.
