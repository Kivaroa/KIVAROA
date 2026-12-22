// KIVAROA one-time credit checkout. Amounts and credits are server-controlled.
const PACKS = {
  starter: { name: "Starter", credits: 80, amount: 599 },
  standard: { name: "Standard", credits: 220, amount: 1299 },
  premium: { name: "Premium", credits: 500, amount: 2499 },
  ultimate: { name: "Ultimate", credits: 1100, amount: 4999 },
} as const;

const json = (data: unknown, status = 200, origin = "*") =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });

Deno.serve(async (req: Request) => {
  const configuredOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? "";
  const requestOrigin = req.headers.get("origin") ?? "";
  const corsOrigin = configuredOrigin || "*";
  if (req.method === "OPTIONS") return new Response("ok", { headers: {
    "Access-Control-Allow-Origin": corsOrigin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  }});
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, corsOrigin);
  if (configuredOrigin && requestOrigin !== configuredOrigin) return json({ error: "origin_not_allowed" }, 403, corsOrigin);

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const appBaseUrl = Deno.env.get("APP_BASE_URL");
  if (!stripeKey || !supabaseUrl || !anonKey || !appBaseUrl) {
    return json({ error: "server_not_configured", required: ["STRIPE_SECRET_KEY", "SUPABASE_URL", "SUPABASE_ANON_KEY", "APP_BASE_URL"] }, 503, corsOrigin);
  }

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return json({ error: "authentication_required" }, 401, corsOrigin);

  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
  });
  if (!userResponse.ok) return json({ error: "invalid_session" }, 401, corsOrigin);
  const user = await userResponse.json();
  if (!user?.id) return json({ error: "invalid_session" }, 401, corsOrigin);

  let body: { pack_id?: unknown };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400, corsOrigin); }
  const packId = typeof body.pack_id === "string" ? body.pack_id : "";
  const pack = PACKS[packId as keyof typeof PACKS];
  if (!pack) return json({ error: "invalid_pack" }, 400, corsOrigin);

  let base: URL;
  try { base = new URL(appBaseUrl); } catch { return json({ error: "invalid_app_base_url" }, 503, corsOrigin); }
  if (base.protocol !== "https:" && base.hostname !== "localhost") {
    return json({ error: "app_base_url_must_use_https" }, 503, corsOrigin);
  }
  if (configuredOrigin && base.origin !== configuredOrigin) {
    return json({ error: "app_base_url_origin_mismatch" }, 503, corsOrigin);
  }

  const successUrl = new URL(base.toString());
  successUrl.searchParams.set("payment", "success");
  successUrl.searchParams.set("session_id", "{CHECKOUT_SESSION_ID}");
  const cancelUrl = new URL(base.toString());
  cancelUrl.searchParams.set("payment", "cancelled");

  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("success_url", successUrl.toString());
  form.set("cancel_url", cancelUrl.toString());
  form.set("client_reference_id", user.id);
  form.set("line_items[0][quantity]", "1");
  form.set("line_items[0][price_data][currency]", "eur");
  form.set("line_items[0][price_data][unit_amount]", String(pack.amount));
  form.set("line_items[0][price_data][product_data][name]", `KIVAROA ${pack.name} — ${pack.credits} KC`);
  form.set("line_items[0][price_data][product_data][description]", `Jednorazové dobitie ${pack.credits} KIVAROA kreditov`);
  form.set("metadata[user_id]", user.id);
  form.set("metadata[pack_id]", packId);
  form.set("metadata[credits]", String(pack.credits));
  form.set("payment_intent_data[metadata][user_id]", user.id);
  form.set("payment_intent_data[metadata][pack_id]", packId);
  form.set("payment_intent_data[metadata][credits]", String(pack.credits));
  if (typeof user.email === "string" && user.email.includes("@")) form.set("customer_email", user.email);

  const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form,
  });
  const session = await stripeResponse.json();
  if (!stripeResponse.ok || typeof session.url !== "string") {
    console.error("Stripe Checkout session creation failed", stripeResponse.status, session?.error?.type ?? "unknown");
    return json({ error: "checkout_creation_failed" }, 502, corsOrigin);
  }

  return json({ checkout_url: session.url, session_id: session.id }, 200, corsOrigin);
});
