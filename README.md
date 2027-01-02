# KIVAROA

**CZ/SK platforma krátkych AI drám a audiopríbehov.**

KIVAROA spája krátke seriálové drámy, český dabing, české/slovenské titulky a samostatné audiopríbehy. Používa jednu kreditovú peňaženku pre video aj audio obsah.

## Produktové pravidlá

### Krátke drámy
- Jedna dráma má 10 epizód.
- Epizódy 1 a 2 sú bezplatné.
- Platená epizóda stojí 35 KC.
- Odomknutie celej drámy stojí 249 KC.
- Odomknutý obsah zostáva priradený k účtu.

### Audiopríbehy
- Jeden audiopríbeh stojí 120 KC (približne 1,60 € pri balíčku 300 KC za 3,99 €).
- Odomknutie je jednorazové a trvalé.
- Audio a drámy používajú rovnakú kreditovú peňaženku.
- Zvukové súbory sú v súkromnom Supabase Storage buckete a prehrávajú sa cez krátkodobé podpísané URL.
- Jazyk obsahu: český dabing/audio; titulky CZ/SK tam, kde sú relevantné.

## Kreditové balíčky

| Kredity | Cena |
|---:|---:|
| 300 KC | 3,99 € |
| 550 KC | 6,59 € |
| 840 KC | 8,79 € |
| 1 950 KC | 19,79 € |
| 3 750 KC | 32,99 € |
| 8 500 KC | 65,99 € |
| 20 000 KC | 109,99 € |

Kreditové ceny sa definujú výhradne na serveri. Frontend neposiela cenu ani počet kreditov pri nákupe.

## Technická architektúra

- **Frontend:** statická responzívna stránka/PWA v `index.html`.
- **Repozitár:** GitHub `Kivaroa/KIVAROA`.
- **Auth a databáza:** Supabase Auth + Postgres.
- **Platby:** Stripe Checkout + podpisom overený webhook.
- **Video:** Cloudflare Stream, krátkodobé playback tokeny.
- **Audio:** súkromný Supabase Storage bucket `kivaroa-audio`, krátkodobé podpísané URL.
- **Kreditová evidencia:** `drama_credit_wallets` a `drama_credit_transactions`.
- **Odomknutia:** samostatné tabuľky pre drámy a audiopríbehy.

## Aktuálny stav stagingu

- Databáza drám a 50 epizód existuje; 5 drám je zatiaľ v stave draft.
- Kreditové nákupy, webhook a odomykanie drám majú serverové funkcie.
- Audio katalóg, privátny storage bucket a audio unlock/playback funkcie sú pripravené.
- Frontend načítava publikovaný audio katalóg, zobrazuje stav odomknutia, volá audio unlock a signed playback.
- Frontend volá existujúce drama unlock a signed playback funkcie.
- Audio katalóg je zatiaľ prázdny a nie sú nahraté zvukové súbory.
- Drámy nemajú publikované epizódy ani pripravené video assety.
- Stripe end-to-end nákup nebol zatiaľ potvrdený.
- Produkčný Supabase projekt zostáva nedotknutý; vývoj prebieha v aktívnom staging projekte.

## Nasadené Edge Functions (staging)

- `create-drama-credit-checkout`
- `drama-credit-webhook`
- `unlock-drama-content`
- `get-drama-playback`
- `unlock-audio-story`
- `get-audio-playback`

## Bezpečnostné pravidlá

- Nikdy nevkladať Supabase service-role key, Stripe secret ani podpisové tokeny do frontendu alebo Git repozitára.
- Všetky kreditové operácie musia byť server-side, atomické a idempotentné.
- Media asset kľúče nesmú byť verejne čitateľné.
- Verejný katalóg zobrazuje iba publikovaný obsah.
- Audio bucket je privátny; playback URL má obmedzenú platnosť.
- Pred produkčným spustením treba otestovať Stripe test-mode round-trip, súbežné odomykanie, prístupové práva a mobilné prehrávanie.

## Najbližšie release kroky

1. Nahrať prvé licencované audio súbory do privátneho bucketu a priradiť ich k publikovaným audiopríbehom.
2. Pripraviť video súbory a Cloudflare Stream assety pre prvé drámy.
3. Doplniť admin rozhranie na tvorbu, publikovanie a správu obsahu.
4. Dokončiť Stripe testovací nákup, webhook, refundácie a predplatné.
5. Zapnúť ochranu proti kompromitovaným heslám.
6. Až po staging QA riešiť produkčné nasadenie.
