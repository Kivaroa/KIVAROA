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

## Marketplace – smerovanie produktu

Tender Radar sa rozvíja ako hybridný marketplace: automaticky importované príležitosti z overených zdrojov sa budú zobrazovať vedľa ponúk pridávaných používateľmi. Používateľské návrhy pracovných ponúk, brigád a súkromných zákaziek sa pred publikovaním moderujú a označujú oddelene od importovaných verejných zákaziek.

- Pripravená je samostatná stránka `inzerat.html` pre pracovné ponuky, brigády a súkromné zákazky.
- Pripravená je stránka `moje-inzeraty.html` na zobrazenie vlastných inzerátov a mazanie čakajúcich/zamietnutých inzerátov.
- Verejný feed načíta schválené inzeráty zo Supabase, ak je databáza nakonfigurovaná.
- Pripravená je Supabase databázová schéma v `supabase/schema.sql`, registrácia/prihlásenie a odoslanie inzerátu do moderácie.
- Inzeráty sa ukladajú ako `pending`; verejne sa zobrazia až po manuálnom schválení moderátorom.
- Súkromné zákazky sa nezískavajú z externých inzertných portálov.
- Backend zatiaľ nie je aktívny: treba vytvoriť Supabase projekt, spustiť SQL schému a doplniť URL + publishable/anon key do `supabase-config.js`.

## Aktuálny stav

- Web: `index.html`.
- Overené produkčné zdroje: TED Search API pre verejné zákazky na Slovensku a v Česku; oficiálny denný JSON dataset MPSV/Úřadu práce ČR pre pracovné ponuky v Česku.
- MPSV importer `fetch_mpsv.py` úspešne prešiel GitHub Actions runom `51100240851`; vytvoril `jobs.json` s 38 966 záznamami pri overenom behu 22. 12. 2026.
- TED importer `fetch_tenders.py` vytvoril `tenders.json` s 998 oznámeniami; overené krajiny sú Slovensko a Česko.
- Web načítava TED, MPSV a NIPEZ feedy; pri nedostupnom alebo zatiaľ nevygenerovanom NIPEZ feede pokračuje bez neho. Zoznam používa stránkovanie po 50 výsledkoch, aby sa desaťtisíce ponúk nevykresľovali naraz.
- NIPEZ: pridaný streamovací importer `fetch_nipez.py` a samostatná mesačná GitHub Actions automatizácia. Import spracúva veľký JSON export postupne a ponecháva iba zákazky s aktívnou budúcou lehotou na podanie. Zdroj zostáva v stave testovania, kým neprejde prvým živým behom.
- Automatizácia: pracovné ponuky MPSV sa obnovujú každých 6 hodín; verejné obstarávania z TED majú samostatný plán každé 3 dni o 04:17 UTC. NIPEZ export sa zatiaľ obnovuje mesačne podľa periodicity zdroja; po úspešnej validácii sa vyhodnotí ďalšia frekvencia. Beh jednotlivých feedov je serializovaný.
- Poľsko a poľský BZP importer už nie sú súčasťou produktu ani automatizácie.
- Súkromné zákazky sa neimportujú z externých inzertných portálov; budú sa pridávať iba cez vlastnú inzerciu používateľov.

## Zdrojové pokrytie a obmedzenia

Kompletný pracovný register zdrojov je v [SOURCE_REGISTER.md](SOURCE_REGISTER.md), strojovo čitateľný zoznam v [sources.json](sources.json).

- TED a české MPSV sú aktuálne overené zdroje produkčného feedu. TED sa obnovuje každé 3 dni. Slovenský ÚVO Open Data má potvrdený SPARQL katalóg a funkčné JSON distribúcie; eForms parser a výber otvorených lehôt sa ešte pripravujú. NIPEZ importer je implementovaný, čaká na prvú živú validáciu.
- České MPSV/Národní katalog otevřených dat: oficiálny JSON dataset bol úspešne importovaný a overený. Záznamy sa odkazujú na portál Úradu práce, pretože export neposkytuje overený stabilný detailný odkaz na každú ponuku.
- Slovenské Služby zamestnanosti/ÚPSVaR: vyžiadať technickú špecifikáciu a dohodu/poverenie pre API.
- Profesia, Brigada.sk, Práce.cz a Jobs.cz: preveriť partnerské exporty alebo API.
- Bazoš SK/CZ, Sbazar, 123dopyt, MojeDopyty, ePoptávka a AAAPoptávka: potenciálne zdroje inzerátov a dopytov; automatický import až po potvrdení súhlasu/licencie a podmienok ďalšieho zobrazovania.
- České NIPEZ Open Data: importér používa oficiálny mesačný JSON export; strojové spracovanie je smerované na Open Data, nie na používateľské API. Zdrojový export sa publikuje mesačne, preto je aktuálne plánovaný mesačný import. Export agreguje verejné údaje z VVZ, NEN, Tender arena a TENDERMARKET.
- Verejná dostupnosť stránky nie je automatickým povolením na scraping alebo ďalšie publikovanie. Neobchádzať CAPTCHA, prihlásenie ani technické obmedzenia.
- Neoznačovať zdroj ako napojený, kým import neprejde testom a údaje nie sú overené.



- TED pokrýva európske verejné oznámenia, nie všetky národné zákazky. NIPEZ má doplniť časť českých národných zákaziek, ale nebude označený za produkčný zdroj pred úspešným importom a kontrolou výsledkov.
- České pracovné ponuky: oficiálny JSON export MPSV je identifikovaný a jeho schéma aj podmienky užitia sú verejné. Dataset sa aktualizuje denne; obsahuje len schválené, zverejňované a neexpirované miesta. Importer používa referenčné číslo, profesiu, zamestnávateľa, lokalitu, mzdu, typ vzťahu a expiráciu; nezískava kontaktné údaje fyzických osôb. Detail sa otvára na pôvodnom portáli Úradu práce. Produkčný feed bol potvrdený úspešným CI testom 22. 12. 2026.
- Slovenské pracovné ponuky: portál Služby zamestnanosti je identifikovaný; automatizované rozhranie pre pracovné portály je viazané na dohodu/poverenie s ÚPSVaR. Pred importom treba potvrdiť legálny a technický prístup.
- Súkromné zákazky sa nebudú agregovať z externých portálov. Budú pochádzať iba z používateľských inzerátov, s moderáciou, expiráciou a nahlasovaním podvodov.
- Neoznačovať zdroj ako napojený, kým import neprejde testom a údaje nie sú overené.

## Lokálne spustenie

Vyžaduje Python 3.10+ a balík `requests`; pre NIPEZ import aj `ijson`.

```bash
pip install requests ijson
python fetch_tenders.py
python fetch_nipez.py
python -m http.server 8000
```

Potom otvorte `http://localhost:8000`.

## Monetizácia — zatiaľ neaktívna

Plánované úrovne na webe: FREE 0 €, PRO 9,90 €/mesiac, BUSINESS 24,90 €/mesiac. Účty a platby nie sú nastavené; nič sa neúčtuje.


## Aktivácia používateľskej inzercie

1. Vytvoriť Supabase projekt.
2. V Supabase SQL Editor spustiť obsah `supabase/schema.sql`.
3. V Authentication nastaviť povolené e-mailové registrácie a URL webu `https://tender-radar-cee.github.io`.
4. Do `supabase-config.js` doplniť Project URL a verejný publishable/anon key. Nikdy nevkladať service-role key.
5. Moderátor schvaľuje ponuky z `pending` na `published` v Supabase Table Editor.

Kým sa tieto kroky nevykonajú, stránka inzercie zobrazuje stav „pripravuje sa“ a neukladá údaje.
