/**
 * KIVAROA – Cloudflare Worker API proxy
 *
 * Required secret:
 *   npx wrangler secret put TRAVELPAYOUTS_TOKEN
 *
 * Endpoint:
 *   GET /api/flights/cheap?origin=BTS&destination=-&currency=EUR
 *
 * Data API results are cached observations, NOT live availability.
 */
const ALLOWED_ORIGINS = new Set([
  "https://tender-radar-cee.github.io",
  "http://localhost:8787",
  "http://127.0.0.1:8787"
]);
const ALLOWED_AIRPORTS = new Set(["BTS", "VIE", "BUD", "PRG", "KSC"]);
const IATA = /^[A-Z]{3}$/;
const DATE = /^\d{4}-\d{2}(-\d{2})?$/;

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : "https://tender-radar-cee.github.io";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function json(data, status, origin, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(origin),
      ...extra
    }
  });
}
function validDate(value) {
  if (!value) return true;
  if (!DATE.test(value)) return false;
  const d = new Date(value.length === 7 ? value + "-01T00:00:00Z" : value + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}
function flattenPrices(payload, requestedOrigin, requestedCurrency) {
  const data = payload && payload.data;
  if (!data || typeof data !== "object") return [];
  const rows = [];
  for (const [destination, group] of Object.entries(data)) {
    if (!group || typeof group !== "object") continue;
    for (const item of Object.values(group)) {
      if (!item || typeof item !== "object" || !Number.isFinite(Number(item.price))) continue;
      rows.push({
        origin: item.origin || requestedOrigin,
        destination: item.destination || destination,
        price: Number(item.price),
        currency: item.currency || requestedCurrency,
        airline: item.airline || null,
        flightNumber: item.flight_number || null,
        departureAt: item.departure_at || null,
        returnAt: item.return_at || null,
        expiresAt: item.expires_at || null,
        stops: Number.isFinite(Number(item.number_of_changes)) ? Number(item.number_of_changes) : null,
        source: "Aviasales Data API",
        priceStatus: "cached_observation"
      });
    }
  }
  return rows.sort((a, b) => a.price - b.price);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const originHeader = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(originHeader) });
    }
    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405, originHeader);
    }
    if (url.pathname === "/health") {
      return json({ ok: true, service: "kivaroa-api", providerConfigured: Boolean(env.TRAVELPAYOUTS_TOKEN) }, 200, originHeader);
    }
    if (url.pathname !== "/api/flights/cheap") {
      return json({ error: "Not found" }, 404, originHeader);
    }
    if (!env.TRAVELPAYOUTS_TOKEN) {
      return json({
        error: "provider_not_configured",
        message: "Travelpayouts token is not configured on this Worker."
      }, 503, originHeader);
    }

    const origin = (url.searchParams.get("origin") || "").toUpperCase();
    const destinationRaw = (url.searchParams.get("destination") || "-").toUpperCase();
    const destination = destinationRaw === "ANY" ? "-" : destinationRaw;
    const currency = (url.searchParams.get("currency") || "EUR").toUpperCase();
    const departDate = url.searchParams.get("depart_date") || "";
    const returnDate = url.searchParams.get("return_date") || "";

    if (!ALLOWED_AIRPORTS.has(origin)) {
      return json({ error: "invalid_origin", message: "Supported origins: BTS, VIE, BUD, PRG, KSC." }, 400, originHeader);
    }
    if (destination !== "-" && !IATA.test(destination)) {
      return json({ error: "invalid_destination", message: "Destination must be a 3-letter IATA code or '-'" }, 400, originHeader);
    }
    if (!["EUR", "USD", "GBP"].includes(currency)) {
      return json({ error: "invalid_currency" }, 400, originHeader);
    }
    if (!validDate(departDate) || !validDate(returnDate)) {
      return json({ error: "invalid_date", message: "Use YYYY-MM or YYYY-MM-DD." }, 400, originHeader);
    }
    if (departDate && returnDate && returnDate < departDate) {
      return json({ error: "invalid_date_range", message: "Return date must not precede departure date." }, 400, originHeader);
    }

    const upstream = new URL("https://api.travelpayouts.com/v1/prices/cheap");
    upstream.searchParams.set("origin", origin);
    upstream.searchParams.set("destination", destination);
    upstream.searchParams.set("currency", currency);
    upstream.searchParams.set("market", "sk");
    if (departDate) upstream.searchParams.set("depart_date", departDate);
    if (returnDate) upstream.searchParams.set("return_date", returnDate);

    try {
      const response = await fetch(upstream.toString(), {
        headers: {
          "X-Access-Token": env.TRAVELPAYOUTS_TOKEN,
          "Accept": "application/json",
          "Accept-Encoding": "gzip, deflate"
        }
      });
      if (!response.ok) {
        return json({
          error: "provider_error",
          providerStatus: response.status,
          message: "Travelpayouts did not return a successful response."
        }, 502, originHeader);
      }
      const payload = await response.json();
      if (payload.success === false) {
        return json({ error: "provider_response_error", message: payload.error || "Provider returned an error." }, 502, originHeader);
      }
      const offers = flattenPrices(payload, origin, currency);
      const now = new Date().toISOString();
      return json({
        ok: true,
        source: "Aviasales Data API",
        priceStatus: "cached_observation",
        notice: "These are cached search observations, not live or guaranteed bookable prices. Confirm the final fare with the seller.",
        fetchedAt: now,
        query: { origin, destination, currency, departDate: departDate || null, returnDate: returnDate || null, market: "sk" },
        count: offers.length,
        offers
      }, 200, originHeader, { "Cache-Control": "public, max-age=300" });
    } catch (error) {
      return json({ error: "upstream_unavailable", message: "Could not reach the flight data provider." }, 502, originHeader);
    }
  }
};
