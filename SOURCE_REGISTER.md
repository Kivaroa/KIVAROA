# Register verejných zdrojov – Slovensko a Česko

Posledná kontrola: 22. 12. 2026

Tento register je pracovný inventár zdrojov pre Tender Radar. Verejne viditeľný inzerát neznamená automaticky povolenie na hromadné sťahovanie alebo ďalšie publikovanie. Žiadny zdroj sa nepovažuje za integrovaný, kým nie je potvrdený spôsob prístupu, licenčné podmienky, technický test a kvalita dát.

## Legenda
- **OPEN_DATA** – oficiálne otvorené dáta; pred nasadením skontrolovať licenciu, schému, osobné údaje a atribúciu.
- **PARTNER_ACCESS** – export/API dostupné po dohode alebo v partnerskom režime.
- **PERMISSION_REQUIRED** – verejný web, ale automatizovaný zber alebo ďalšie použitie vyžaduje súhlas.
- **MANUAL_REVIEW** – zdroj vhodný na manuálnu validáciu; automatický import zatiaľ neschválený.
- **CONNECTED** – zdroj reálne používaný a otestovaný v produkčnom feede.

## Slovensko
| Zdroj | Typy príležitostí | Prístup | Priorita | Stav / ďalší krok |
|---|---|---|---|---|
| [TED Search API](https://api.ted.europa.eu/v3/notices/search) | Verejné zákazky | OPEN_DATA / API | P0 | CONNECTED; zachovať SK buyer filter a overovať dátum/uzávierku. |
| [Služby zamestnanosti](https://volnepracovnemiesta.gov.sk/) / [ÚPSVaR](https://www.upsvr.gov.sk/) | Práca, potenciálne brigády | PARTNER_ACCESS | P0 | Vyžiadať technickú špecifikáciu a dohodu/poverenie. ÚPSVaR uvádza technické API pre oprávnené pracovné portály; nescrapovať portál bez povolenia. |
| [Profesia](https://www.profesia.sk/praca/) | Práca, brigády | PARTNER_ACCESS | P1 | Profesia historicky ponúka partnerom RSS/HTML/XML exporty. Kontaktovať prevádzkovateľa a potvrdiť aktuálne podmienky a dostupnosť exportu. |
| [Brigada.sk](https://www.brigada.sk/) | Brigády, krátkodobá práca | PERMISSION_REQUIRED | P1 | Portál je relevantný pre brigády; vyžiadať feed/partnerstvo. Automatický scraping zatiaľ nenasadzovať. |
| [Bazoš.sk](https://www.bazos.sk/) | Práca, brigády, služby, dopyty a ponuky | PERMISSION_REQUIRED | P1 | Prevádzkovateľ uvádza, že priame API vyžaduje jeho súhlas. Vyžiadať povolenie; bez neho iba odkazovať používateľa na pôvodný inzerát, nie automaticky kopírovať obsah. |
| [123dopyt.sk](https://www.123dopyt.sk/) | Súkromné dopyty, služby, remeslá, B2B | PERMISSION_REQUIRED | P1 | Verejne zobrazované dopyty v mnohých kategóriách. Vyžiadať syndikáciu/feed a právo na ďalšie zobrazenie. |
| [MojeDopyty.sk](https://www.mojedopyty.sk/) | Súkromné dopyty, remeslá, stavebné zákazky, verejné zákazky | PERMISSION_REQUIRED | P1 | Agreguje dopyty z viacerých zdrojov vrátane 123dopyt/AAAdopyt/ÚradnáNástenka. Rokovať o licencovanom feede, nekopírovať chránenú databázu. |
| [ÚVO – Vestník a registre](https://portal.uvo.gov.sk/vestnik-a-registre) / [Národný katalóg otvorených dát](https://data.slovensko.sk/datasety) | Národné verejné zákazky | OPEN_DATA – testovanie | P1 | Jednotlivé vydania Vestníka sú publikované ako JSON v katalógu, s licenciou CC BY 4.0 a deklaráciou bez osobných údajov. Katalóg poskytuje SPARQL endpoint `https://data.slovensko.sk/api/sparql`; automatizované vyhľadanie distribúcií a kontrola štruktúry sú predmetom CI probe. Neoznačovať ako CONNECTED pred úspešným testom a normalizáciou lehôt. TED nepokrýva všetky národné záznamy. |

## Česko
| Zdroj | Typy príležitostí | Prístup | Priorita | Stav / ďalší krok |
|---|---|---|---|---|
| [TED Search API](https://api.ted.europa.eu/v3/notices/search) | Verejné zákazky | OPEN_DATA / API | P0 | CONNECTED; zachovať CZ buyer filter. |
| [MPSV – Národní katalog otevřených dat](https://data.gov.cz/) | Práca, voľné pracovné miesta | OPEN_DATA | P0 | Dataset „Volná místa v ČR“ má JSON distribúciu a dennú aktualizáciu. Overiť distribučnú URL, schému, licenciu, detailné odkazy a minimalizáciu osobných údajov. |
| [Práce.cz – brigády](https://www.prace.cz/nabidky/brigady/) | Brigády, dočasná práca | PARTNER_ACCESS | P1 | Ponuky sú verejne prehliadateľné. Zistiť partnerský export/API a podmienky ďalšieho zobrazovania. |
| [Jobs.cz](https://www.jobs.cz/) | Práca | PARTNER_ACCESS | P1 | Overiť možnosti distribúcie cez prevádzkovateľa/Alma Career. Nepovažovať verejný frontend za povolenie na scraping. |
| [Profesia.cz](https://www.profesia.cz/) | Práca, brigády | PARTNER_ACCESS | P1 | Vyžiadať export/partnerstvo v rámci Alma Career. |
| [Bazoš.cz](https://www.bazos.cz/) | Práca, brigády, služby, dopyty a ponuky | PERMISSION_REQUIRED | P1 | Priame API vyžaduje súhlas prevádzkovateľa. Bez súhlasu neimportovať. |
| [Sbazar.cz](https://www.sbazar.cz/) | Všeobecná inzercia, služby a ponuky | MANUAL_REVIEW | P2 | Overiť relevantné kategórie, pravidlá automatizovaného prístupu a práva na opätovné zobrazenie. |
| [ePoptávka.cz](https://www.epoptavka.cz/) | Súkromné dopyty, zákazky a subdodávky | PERMISSION_REQUIRED | P1 | Rokovať o licencovanom feede/syndikácii; verejná dostupnosť dopytu nie je licencia na agregáciu. |
| [AAAPoptávka.cz](https://www.aaapoptavka.cz/) | Súkromné dopyty a B2B zákazky | PERMISSION_REQUIRED | P1 | Vyžiadať partnerstvo a podmienky ďalšieho zobrazovania. |
| [NIPEZ Open Data](https://isvz.nipez.cz/opendata) | Verejné zákazky | OPEN_DATA | P1 | Používať iba oficiálne Open Data rozhranie a publikované dataset-y; nie automatizovať frontend API. Overiť exporty, licenciu a aktualizácie. |

## Dôležité produktové pravidlá
1. Rozlišovať **typ príležitosti** (job, brigade, public_tender, private_contract, subcontracting, freelance) od **cieľovej skupiny** (employee, student_or_part_time, self_employed, freelancer, company).
2. Klasifikovať ponuku ako brigádu len vtedy, keď to podporuje zdroj alebo text inzerátu (napr. DPP/DPČ, krátkodobý úväzok, sezónna práca). Neodvodzovať brigádu iba z názvu pozície.
3. Nezamieňať hodnotu verejnej zákazky s mzdou alebo hodinovou odmenou.
4. Zachovať pôvodný odkaz, zdroj, čas získania, dátum zverejnenia, termín ukončenia a stav overenia.
5. Deduplikovať podľa zdrojového ID, URL a normalizovaného názvu/lokality/zadávateľa.
6. Zobrazovať iba nevyhnutné údaje. Nekopírovať telefóny, e-maily, mená fyzických osôb ani celé chránené texty bez právneho základu.
7. Pri každom zdroji evidovať licenciu, robots/terms, limity, kontaktnú osobu, metódu prístupu a posledný úspešný test.
8. Ak nie je možné licencované získanie dát, ponúknuť používateľovi odkaz na pôvodný portál alebo vytvoriť vlastné pridávanie inzerátov. Neobchádzať CAPTCHA, login, paywall ani technické blokovanie.

## Implementačné poradie
- **Fáza 1:** potvrdiť a otestovať MPSV JSON dataset; pripraviť žiadosť o partner API ÚPSVaR.
- **Fáza 1B:** overiť ÚVO JSON distribúcie cez oficiálny SPARQL endpoint a vytvoriť normalizovaný import; zatiaľ iba diagnostický probe.
- **Fáza 2:** osloviť Profesia/Alma Career a Brigada.sk kvôli pracovným a brigádnickým feedom.
- **Fáza 3:** vyžiadať licencovaný feed od 123dopyt/MojeDopyty a českých dopytových portálov.
- **Fáza 4:** vyžiadať súhlas Bazoš SK/CZ; preveriť Sbazar.
- **Fáza 5:** dokončiť NIPEZ Open Data a preveriť ÚVO národné dáta.
- **Fáza 6:** pre zdroje bez feedu spustiť vlastné používateľské vkladanie ponúk a dopytov s moderáciou, expiráciou a nahlasovaním podvodov.

## Overené verejné podklady
- MPSV/Služby zamestnanosti: https://volnepracovnemiesta.gov.sk/
- Profesia copyright a partnerské exporty: https://www.profesia.sk/en/copyright a https://www.profesia.sk/documents/partnerships_sk.pdf
- Brigada.sk: https://www.brigada.sk/cms/ponukate-pracu
- Bazoš API podmienky: https://www.bazos.sk/napoveda.php
- 123dopyt: https://www.123dopyt.sk/ako-fungujeme
- MojeDopyty: https://www.mojedopyty.sk/ako-fungujeme
- Práce.cz brigády: https://www.prace.cz/nabidky/brigady/
- Alma Career job boards API: https://integrations.almacareer.com/job-boards/

## ÚVO / Národný katalóg otvorených dát – technické zistenia (22. 12. 2026)
- Katalóg eviduje samostatné datasety pre jednotlivé vydania Vestníka, napr. Vestník 253/2026 (11. 12. 2026).
- Pri vydaniach je uvedený formát JSON, licencia Creative Commons Attribution 4.0 International a deklarácia, že dataset neobsahuje osobné údaje.
- Oficiálna metodika opisuje SPARQL endpoint: `https://data.slovensko.sk/api/sparql?query={SPARQLQuery}`. Katalóg je založený na DCAT-AP-SK; staré CKAN API sa nemá považovať za primárne rozhranie.
- V repozitári je diagnostický skript `probe_uvo.py` a workflow `.github/workflows/uvo-probe.yml`. Ich úlohou je nájsť najnovšie vydania, získať `dcat:downloadURL` a vypísať štruktúru prvého JSON súboru. Produkčný importer sa vytvorí až po potvrdení reálneho payloadu a polí pre deadline, identifikátor, zadávateľa a pôvodný detailný odkaz.
- Metodika SPARQL: https://opendata.gov.sk/ (vyhľadanie „Poskytuje portál data.slovensko.sk API na strojové získavanie otvorených údajov?“).
