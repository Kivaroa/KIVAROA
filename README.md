# KIVAROA Drama

**Originálne krátke drámy. Päť epizód. Jeden príbeh.**

KIVAROA sa mení z osobného AI asistenta na mobilný streamingový portál pre krátke AI drámy.

## Produktový formát

- Jedna dráma má 5 epizód a približne 25–30 minút.
- Prvá epizóda každej drámy je bezplatná.
- Jedna platená epizóda: 59 KC.
- Odomknutie celej drámy (epizódy 2–5): 199 KC.
- Zakúpený obsah sa po implementácii backendu trvalo priradí k používateľskému účtu.

## Členstvá – aktuálny produktový návrh

| Plán | Cena | Reklamy |
|---|---:|---|
| Free | €0 | Reklamy medzi každou epizódou, náhodné reklamy pri browsovaní a bannery |
| Plus | €4.99 / mesiac | Reklama pred a po celej dráme; bez reklám medzi epizódami, random reklám a bannerov |
| Premium | €8.99 / mesiac | Bez reklám; prednostné premiéry; 10 % zľava na kreditové balíčky |
| VIP | €12.99 / mesiac | Bez reklám; VIP obsah a premiéry; 20 % zľava na kreditové balíčky |

Členstvo a kredity sú oddelené. Členstvá neobsahujú mesačný kreditový prídel.

## Kreditové balíčky – návrh na schválenie

| Kredity | Cena |
|---:|---:|
| 300 KC | €3.49 |
| 700 KC | €6.99 |
| 1,500 KC | €13.99 |
| 3,500 KC | €29.99 |

Cenník je produktový návrh. Pred zapnutím predaja sa musia aktualizovať Stripe Checkout, webhook, daňové spracovanie a testy.

## Aktuálny stav implementácie

- Nový responzívny frontend streamingového portálu v `index.html`.
- Katalóg ukážkových drám, žánrové filtre a detail drámy.
- Ukážkové rozhranie prehrávača a epizód.
- Zobrazenie cenníka členstiev a kreditových balíčkov.
- Existujúca Supabase konfigurácia a prihlásenie/registrácia sú zachované.
- Pracovná vetva: `feat/ai-drama-streaming-portal`.

## Čo ešte nie je aktívne

- Ukážkové tituly a plagáty nie sú reálne licencované vydania; video súbory nie sú pripojené.
- Kreditová peňaženka, nákup kreditov a odomykanie epizód ešte nie sú napojené na nový cenník.
- Stripe predplatné pre Plus/Premium/VIP ešte nie je implementované.
- Reklamný server, reklamné sloty a frekvenčné limity ešte nie sú implementované.
- Admin rozhranie na správu drám, epizód a video assetov ešte nie je implementované.
- Video hosting a bezpečné signed playback URL ešte nie sú pripojené.

## Ďalšie technické kroky

1. Pridať a otestovať databázový model pre drámy, epizódy, odomknutia, peňaženku a členstvá.
2. Implementovať serverové RPC/Edge Functions na nákup a odomykanie; klient nesmie určovať cenu ani meniť zostatok.
3. Aktualizovať Stripe produkty a webhook pre jednorazové kreditové balíčky a opakované členstvá.
4. Pripojiť video hosting s krátkodobými signed playback URL.
5. Implementovať reklamné pravidlá podľa členstva.
6. Vytvoriť admin panel a nahrať prvé vlastné AI drámy.
7. Otestovať RLS, duplicitné webhooky, refundácie, predplatné, odomykanie a mobilné prehrávanie pred produkčným spustením.

## Bezpečnostné pravidlá

- Nikdy nevkladať Stripe secret, Supabase service-role key ani AI API kľúče do frontendu alebo Git repozitára.
- Všetky kreditové operácie musia byť server-side, atomické a idempotentné.
- Video asset identifikátory a originálne stream URL nesmú byť verejne čitateľné.
- Používateľ môže čítať iba vlastné odomknutia, transakcie a členstvo.
- Verejný katalóg smie zobrazovať iba publikované drámy a epizódy.
- Reklamy nesmú prerušovať samotné prehrávanie epizódy.
