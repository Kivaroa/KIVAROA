# Tender Radar

Platforma na vyhľadávanie práce, brigád a obchodných príležitostí na Slovensku a v Česku.

## Produktový zámer

Jedno miesto, kde si používateľ vyberie podľa toho, čo hľadá a v akej pozícii vystupuje:

- Práca – plný a skrátený úväzok.
- Brigády – krátkodobá, sezónna a príležitostná práca.
- Verejné zákazky – obstarávania a výzvy.
- Súkromné zákazky – dopyty firiem a zákazníkov na dodanie služby alebo realizáciu.
- Subdodávky – firmy hľadajúce živnostníkov a dodávateľov.
- Externá spolupráca – freelance a B2B spolupráce.

Cieľové roly: zamestnanec/uchádzač, brigádnik, živnostník, freelancer a firma.

## Aktuálny stav

- Web: `index.html`.
- Aktuálne živý dátový zdroj: TED Search API pre verejné zákazky so slovenským alebo českým kupujúcim.
- Import: `fetch_tenders.py`.
- Výstup: `tenders.json`.
- Automatizácia: GitHub Actions každých 6 hodín; behy sú serializované.
- Poľsko a poľský BZP importer už nie sú súčasťou produktu ani automatizácie.
- Pracovné ponuky, brigády, súkromné zákazky a subdodávky zatiaľ nie sú v live feede.

## Zdrojové pokrytie a obmedzenia

- TED pokrýva európske verejné oznámenia, nie všetky národné zákazky.
- České pracovné ponuky: oficiálny dataset MPSV/Národného katalógu otvorených dát je identifikovaný; treba overiť strojové sťahovanie, schému, licenciu a individuálne odkazy.
- Slovenské pracovné ponuky: portál Služby zamestnanosti je identifikovaný; automatizované rozhranie pre pracovné portály je viazané na dohodu/poverenie s ÚPSVaR. Pred importom treba potvrdiť legálny a technický prístup.
- Súkromné zákazky a subdodávky vyžadujú samostatné zdroje, licenčnú kontrolu a pravidlá proti duplicitám a podvodným inzerátom.
- Neoznačovať zdroj ako napojený, kým import neprejde testom a údaje nie sú overené.

## Lokálne spustenie

Vyžaduje Python 3.10+ a balík `requests`.

```bash
pip install requests
python fetch_tenders.py
python -m http.server 8000
```

Potom otvorte `http://localhost:8000`.

## Monetizácia — zatiaľ neaktívna

Plánované úrovne na webe: FREE 0 €, PRO 9,90 €/mesiac, BUSINESS 24,90 €/mesiac. Účty a platby nie sú nastavené; nič sa neúčtuje.
