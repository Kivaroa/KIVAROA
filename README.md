# Tender Radar CEE

Agregátor obchodných príležitostí pre Slovensko, Česko a Poľsko. Cieľom je postupne zhromažďovať verejné zákazky, súkromné dopyty, subdodávky a pracovné príležitosti.

## Aktuálny stav

- Web: `index.html` v koreňovom priečinku.
- Import: `fetch_tenders.py` získava aktívne verejné oznámenia z TED za posledných 45 dní.
- Krajiny v aktuálnom TED importe: Slovensko, Česko, Poľsko.
- Automatizácia: `.github/workflows/update.yml` je nastavená na spustenie každých 6 hodín.
- Výstup: `tenders.json` v koreňovom priečinku, ktorý načítava web.
- Platby ani používateľské účty nie sú zapojené.

## Dôležité obmedzenia

1. TED pokrýva európske verejné oznámenia, nie všetky národné zákazky ani súkromné dopyty.
2. Aktuálny import má limit 1 000 záznamov na jedno spustenie.
3. Súkromné zákazky, subdodávky a pracovné príležitosti zatiaľ nie sú napojené.
4. Údaje treba overiť v pôvodnom zdroji. Tender Radar negarantuje úplnosť ani výsledok obstarávania.
5. Pred komerčným spustením treba doplniť národné registre, ďalšie zdroje, právne dokumenty a používateľské účty.

## Lokálne spustenie

Vyžaduje Python 3.10+ a balík `requests`.

```bash
pip install requests
python fetch_tenders.py
python -m http.server 8000
```

Potom otvorte `http://localhost:8000`.

## Automatizácia

GitHub Actions spúšťa import podľa plánu v `.github/workflows/update.yml`. Workflow zapisuje výsledok do `tenders.json` a commitne zmeny, ak sa feed zmenil.

## Monetizácia — zatiaľ neaktívna

Plánované ceny:
- Basic: 7,99 € mesačne
- Plus: 14,99 € mesačne

Stripe, platobné odkazy a kontrola prístupu nie sú nastavené. Žiadne platby sa momentálne nevyberajú.

## Technické zdroje

- TED Search API: https://docs.ted.europa.eu/api/latest/search.html
- TED API endpoint: https://api.ted.europa.eu/v3/notices/search
- TED Developer Corner: https://ted.europa.eu/en/simap/developers-corner-for-reusers
