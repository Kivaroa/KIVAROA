# KIVAROA API – Cloudflare Worker

This Worker is a server-side proxy for the Aviasales/Travelpayouts **cached Data API**. It does not provide live flight search.

## 1. Prerequisites

- A Cloudflare account.
- Node.js and npm.
- Travelpayouts account with the Aviasales program connected.
- Data API token from your Travelpayouts profile.

## 2. Install and deploy

From this directory:

```bash
npm install --global wrangler
npx wrangler login
npx wrangler secret put TRAVELPAYOUTS_TOKEN
npx wrangler deploy
```

When prompted for the secret, paste the token into the terminal prompt. Do not commit it, put it in frontend code, or send it in chat.

The deployment prints a Worker URL similar to:

`https://kivaroa-api.<your-account>.workers.dev`

## 3. Test

Health check:

```bash
curl https://kivaroa-api.<your-account>.workers.dev/health
```

Flight data example:

```bash
curl "https://kivaroa-api.<your-account>.workers.dev/api/flights/cheap?origin=BTS&destination=-&currency=EUR"
```

Supported origins: BTS, VIE, BUD, PRG, KSC. Destination is a 3-letter IATA code or `-` for any destination. Optional dates use `YYYY-MM` or `YYYY-MM-DD`.

## 4. Important data semantics

- Data API responses come from cached observations of prior Aviasales user searches.
- An empty response means there is no matching observation in the cache; it does not mean there are no flights.
- A returned price is not a guaranteed current or bookable fare.
- The API returns the provider's currency values. The Worker requests EUR and does not invent or convert prices.
- The response labels every result as `cached_observation`; the UI must show the cache notice and the provider's expiry timestamp when available.

## 5. Frontend connection

After deployment, copy the Worker URL. The frontend can then call:

`{WORKER_URL}/api/flights/cheap?origin=BTS&destination=-&currency=EUR`

The GitHub Pages frontend should use the Worker URL as a public endpoint only. The Travelpayouts token remains a Worker secret.
