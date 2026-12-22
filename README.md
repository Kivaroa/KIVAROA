# Tender Radar CEE — MVP starter

## Čo je pripravené
- `docs/index.html`: bezplatná statická prezentačná stránka s filtrom krajiny a textovým vyhľadávaním.
- `fetch_tenders.py`: import HVAC oznámení z anonymného TED Search API.
- `.github/workflows/update.yml`: voliteľný denný import cez GitHub Actions.
- Predplatné Basic 7,99 € a Plus 14,99 € sú zobrazené ako návrh. Platobné odkazy zatiaľ nie sú zapojené.

## Dôležité obmedzenia prvej verzie
1. Tento import pokrýva len oznámenia publikované v TED, nie všetky národné zákazky pod európskymi limitmi.
2. Vyhľadávanie podľa CPV môže minúť zákazky opísané iba textom alebo klasifikované inými CPV kódmi.
3. Dátové polia TED sa môžu líšiť podľa typu formulára. Výsledky treba pred komerčným použitím validovať.
4. Slovenský, český a poľský národný zdroj ešte nie je napojený. Web preto nesmie tvrdiť, že má úplné pokrytie troch krajín.
5. Stripe odkazy a zákaznícke účty nie sú zapojené. Pred platbami treba doplniť skutočné Stripe Payment Links, obchodné údaje, obchodné podmienky, zásady ochrany osobných údajov a reklamačný proces.

## Lokálne spustenie
Vyžaduje Python 3.10+ a `requests`.

```bash
pip install requests
python fetch_tenders.py
```

Skript vytvorí `docs/tenders.json`. Potom otvorte `docs/index.html` cez lokálny webový server:

```bash
python -m http.server 8000 --directory docs
```

a navštívte `http://localhost:8000`.

## Bezplatné publikovanie cez GitHub Pages
1. Vytvorte nový verejný GitHub repository a nahrajte celý obsah projektu.
2. V Settings → Pages vyberte deploy from branch `main`, folder `/docs`.
3. Workflow `Update tender feed` môžete spustiť manuálne v Actions; následne sa bude spúšťať podľa plánu.
4. Pri verejnom repozitári sú GitHub Actions štandardne dostupné v rámci bezplatných limitov; skontrolujte aktuálne kvóty účtu.

## Stripe
Vytvorte dve opakované ceny (EUR mesačne) v Stripe Dashboard:
- Tender Radar Basic — 7,99 EUR / month
- Tender Radar Plus — 14,99 EUR / month

Skopírujte Payment Link pre každú cenu a nahraďte v `docs/index.html`:
- `BASIC_PAYMENT_LINK`
- `PLUS_PAYMENT_LINK`

Pozor: samotný payment link ešte neaktivuje prístup. Na reálne členstvo treba webhook, ktorý po úspešnej platbe priradí plán a po zrušení/nezaplatení ho odoberie. Tento krok je zámerne odložený, kým neoveríme kvalitu dát a prvých zákazníkov.

## Oficiálne technické zdroje
- TED Search API: https://docs.ted.europa.eu/api/latest/search.html
- TED API endpoint: https://api.ted.europa.eu/v3/notices/search
- TED developer corner: https://ted.europa.eu/en/simap/developers-corner-for-reusers
