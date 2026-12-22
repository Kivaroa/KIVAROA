// KIVAROA Stripe webhook. Verifies Stripe's signature over the raw body.
const PACKS = {
  starter: { credits: 80, amount: 599 },
  standard: { credits: 220, amount: 1299 },
  premium: { credits: 500, amount: 2499 },
  ultimate: { credits: 1100, amount: 4999 },
} as const;

function hexToBytes(hex: string): Uint8Array {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error("invalid_signature");
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

async function verifyStripeSignature(rawBody: string, header: string, secret: string): Promise<boolean> {
  const parts = header.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signedPayload = new TextEncoder().encode(`${timestamp}.${rawBody}`);
  for (const signature of signatures) {
    try {
      if (await crypto.subtle.verify("HMAC", key, hexToBytes(signature), signedPayload)) return true;
    } catch { /* try the next v1 signature */ }
  }
  return false;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const stripeSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const expectedLiveMode = Deno.env.get("STRIPE_EXPECT_LIVEMODE") === "true";
  if (!stripeSecret || !supabaseUrl || !serviceKey) {
    console.error("Stripe webhook is missing required server secrets");
    return json({ error: "server_not_configured" }, 503);
  }

  const signature = req.headers.get("stripe-signature") ?? "";
  const rawBody = await req.text();
  let verified = false;
  try { verified = await verifyStripeSignature(rawBody, signature, stripeSecret); } catch { verified = false; }
  if (!verified) return json({ error: "invalid_signature" }, 400);

  let event: Record<string, any>;
  try { event = JSON.parse(rawBody); } catch { return json({ error: "invalid_json" }, 400); }
  if (event.livemode !== expectedLiveMode) return json({ error: "wrong_mode" }, 400);

  // Other Stripe events are intentionally acknowledged without side effects.
  if (event.type !== "checkout.session.completed") return json({ received: true, ignored: true });
  const session = event.data?.object;
  if (!session || session.mode !== "payment" || session.payment_status !== "paid") {
    return json({ received: true, ignored: true });
  }

  const packId = session.metadata?.pack_id;
  const pack = typeof packId === "string" ? PACKS[packId as keyof typeof PACKS] : undefined;
  const userId = session.metadata?.user_id;
  if (!pack || typeof userId !== "string" || session.client_reference_id !== userId ||
      session.currency !== "eur" || session.amount_total !== pack.amount) {
    console.error("Stripe checkout session failed server-side validation", session?.id ?? "unknown");
    return json({ error: "invalid_checkout_session" }, 400);
  }

  const rpcResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/apply_kivaroa_credit_transaction`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_user_id: userId,
      p_amount: pack.credits,
      p_type: "purchase",
      p_idempotency_key: `stripe-checkout-${session.id}`,
      p_description: `Dobitie KIVAROA kreditov — ${pack.credits} KC`,
      p_metadata: {
        provider: "stripe",
        stripe_event_id: event.id,
        checkout_session_id: session.id,
        payment_intent_id: session.payment_intent ?? null,
        pack_id: packId,
        amount_total: session.amount_total,
        currency: session.currency,
        livemode: event.livemode,
      },
    }),
  });
  if (!rpcResponse.ok) {
    const errorText = await rpcResponse.text();
    console.error("Credit purchase RPC failed", rpcResponse.status, errorText.slice(0, 500));
    return json({ error: "credit_allocation_failed" }, 500);
  }
  const result = await rpcResponse.json();
  const transaction = Array.isArray(result) ? result[0] : result;
  return json({
    received: true,
    applied: Boolean(transaction?.applied),
    balance: transaction?.balance ?? null,
  });
});
