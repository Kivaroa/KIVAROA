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
- Aktuálne overený produkčný zdroj: TED Search API pre verejné zákazky so slovenským alebo českým kupujúcim.
- Pridaný importer `fetch_mpsv.py` pre oficiálny denný JSON export voľných pracovných miest MPSV/Úřadu práce ČR (`volna-mista.json.gz`); nasadenie čaká na úspešný beh GitHub Actions a kontrolu `jobs.json`.
- Import: `fetch_tenders.py`.
- Výstup: `tenders.json`.
- Automatizácia: GitHub Actions každých 6 hodín; behy sú serializované.
- Poľsko a poľský BZP importer už nie sú súčasťou produktu ani automatizácie.
- Pracovné ponuky, brigády, súkromné zákazky a subdodávky zatiaľ nie sú v live feede.

## Zdrojové pokrytie a obmedzenia

Kompletný pracovný register zdrojov je v [SOURCE_REGISTER.md](SOURCE_REGISTER.md), strojovo čitateľný zoznam v [sources.json](sources.json).

- TED je jediný aktuálne pripojený a používaný zdroj produkčného feedu.
- České MPSV/Národní katalog otevřených dat: identifikovaný JSON dataset pracovných miest; pred importom overiť distribúciu, schému, licenciu, detailné odkazy a minimalizáciu osobných údajov.
- Slovenské Služby zamestnanosti/ÚPSVaR: vyžiadať technickú špecifikáciu a dohodu/poverenie pre API.
- Profesia, Brigada.sk, Práce.cz a Jobs.cz: preveriť partnerské exporty alebo API.
- Bazoš SK/CZ, Sbazar, 123dopyt, MojeDopyty, ePoptávka a AAAPoptávka: potenciálne zdroje inzerátov a dopytov; automatický import až po potvrdení súhlasu/licencie a podmienok ďalšieho zobrazovania.
- ÚVO a NIPEZ: preveriť národné otvorené dáta a strojovo čitateľné exporty.
- Verejná dostupnosť stránky nie je automatickým povolením na scraping alebo ďalšie publikovanie. Neobchádzať CAPTCHA, prihlásenie ani technické obmedzenia.
- Neoznačovať zdroj ako napojený, kým import neprejde testom a údaje nie sú overené.



- TED pokrýva európske verejné oznámenia, nie všetky národné zákazky.
- České pracovné ponuky: oficiálny JSON export MPSV je identifikovaný a jeho schéma aj podmienky užitia sú verejné. Dataset sa aktualizuje denne; obsahuje len schválené, zverejňované a neexpirované miesta. Importer používa referenčné číslo, profesiu, zamestnávateľa, lokalitu, mzdu, typ vzťahu a expiráciu; nezískava kontaktné údaje fyzických osôb. Detail sa otvára na pôvodnom portáli Úradu práce. Produkčný feed sa potvrdí až po úspešnom CI teste.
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
