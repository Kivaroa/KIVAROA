// Signature-verified KIVAROA Drama credit purchase webhook.
const PACKS = {
  kc300: { credits: 300, amount: 399 },
  kc550: { credits: 550, amount: 659 },
  kc840: { credits: 840, amount: 879 },
  kc1950: { credits: 1950, amount: 1979 },
  kc3750: { credits: 3750, amount: 3299 },
  kc8500: { credits: 8500, amount: 6599 },
  kc20000: { credits: 20000, amount: 10999 },
} as const;
function hexToBytes(hex: string): Uint8Array {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error("invalid_signature");
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
async function verify(raw: string, header: string, secret: string): Promise<boolean> {
  const parts = header.split(",").map(x => x.trim());
  const timestamp = parts.find(x => x.startsWith("t="))?.slice(2);
  const signatures = parts.filter(x => x.startsWith("v1=")).map(x => x.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length ||
      Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const payload = new TextEncoder().encode(`${timestamp}.${raw}`);
  for (const sig of signatures) {
    try { if (await crypto.subtle.verify("HMAC", key, hexToBytes(sig), payload)) return true; } catch { /* try next */ }
  }
  return false;
}
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const expectedLiveMode = Deno.env.get("STRIPE_EXPECT_LIVEMODE") === "true";
  if (!secret || !stripeKey || !supabaseUrl || !serviceKey) return json({ error: "server_not_configured" }, 503);
  const raw = await req.text();
  let valid = false;
  try { valid = await verify(raw, req.headers.get("stripe-signature") ?? "", secret); } catch { valid = false; }
  if (!valid) return json({ error: "invalid_signature" }, 400);
  let event: Record<string, any>;
  try { event = JSON.parse(raw); } catch { return json({ error: "invalid_json" }, 400); }
  if (event.livemode !== expectedLiveMode) return json({ error: "wrong_mode" }, 400);
  if (event.type !== "checkout.session.completed") return json({ received: true, ignored: true });

  const session = event.data?.object;
  if (!session || session.mode !== "payment" || session.payment_status !== "paid")
    return json({ received: true, ignored: true });
  const packId = session.metadata?.pack_id;
  const pack = typeof packId === "string" ? PACKS[packId as keyof typeof PACKS] : undefined;
  const userId = session.metadata?.user_id;
  if (!pack || typeof userId !== "string" || session.client_reference_id !== userId ||
      session.currency !== "eur" || session.amount_total !== pack.amount)
    return json({ error: "invalid_checkout_session" }, 400);

  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/apply_drama_credit_purchase`, {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      p_user_id: userId, p_credits: pack.credits, p_stripe_session_id: session.id,
      p_idempotency_key: `drama-stripe-checkout-${session.id}`,
      p_metadata: { stripe_event_id: event.id, pack_id: packId, amount_total: session.amount_total,
        currency: session.currency, livemode: event.livemode },
    }),
  });
  if (!response.ok) {
    console.error("Drama credit allocation failed", response.status, (await response.text()).slice(0, 400));
    return json({ error: "credit_allocation_failed" }, 500);
  }
  const result = await response.json();
  const tx = Array.isArray(result) ? result[0] : result;
  return json({ received: true, applied: Boolean(tx?.applied), balance: tx?.balance ?? null });
});
