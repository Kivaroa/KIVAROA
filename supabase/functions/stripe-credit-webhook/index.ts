// KIVAROA Stripe webhook. Signature-verified purchases, cumulative refunds and lost disputes.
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
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const payload = new TextEncoder().encode(`${timestamp}.${rawBody}`);
  for (const signature of signatures) {
    try { if (await crypto.subtle.verify("HMAC", key, hexToBytes(signature), payload)) return true; } catch { /* continue */ }
  }
  return false;
}
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
async function stripeGet(url: string, key: string) {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
  if (!response.ok) throw new Error(`stripe_lookup_failed_${response.status}`);
  return await response.json();
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const expectedLiveMode = Deno.env.get("STRIPE_EXPECT_LIVEMODE") === "true";
  if (!webhookSecret || !stripeKey || !supabaseUrl || !serviceKey) return json({ error: "server_not_configured" }, 503);
  const rawBody = await req.text();
  let verified = false;
  try { verified = await verifyStripeSignature(rawBody, req.headers.get("stripe-signature") ?? "", webhookSecret); } catch { verified = false; }
  if (!verified) return json({ error: "invalid_signature" }, 400);
  let event: Record<string, any>;
  try { event = JSON.parse(rawBody); } catch { return json({ error: "invalid_json" }, 400); }
  if (event.livemode !== expectedLiveMode) return json({ error: "wrong_mode" }, 400);

  if (event.type === "checkout.session.completed") {
    const session = event.data?.object;
    if (!session || session.mode !== "payment" || session.payment_status !== "paid") return json({ received: true, ignored: true });
    const packId = session.metadata?.pack_id;
    const pack = typeof packId === "string" ? PACKS[packId as keyof typeof PACKS] : undefined;
    const userId = session.metadata?.user_id;
    if (!pack || typeof userId !== "string" || session.client_reference_id !== userId ||
        session.currency !== "eur" || session.amount_total !== pack.amount) return json({ error: "invalid_checkout_session" }, 400);
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/apply_kivaroa_credit_transaction`, {
      method: "POST",
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_user_id: userId, p_amount: pack.credits, p_type: "purchase",
        p_idempotency_key: `stripe-checkout-${session.id}`,
        p_description: `Dobitie KIVAROA kreditov — ${pack.credits} KC`,
        p_metadata: { provider: "stripe", stripe_event_id: event.id, checkout_session_id: session.id,
          payment_intent_id: session.payment_intent ?? null, pack_id: packId,
          amount_total: session.amount_total, currency: session.currency, livemode: event.livemode } }),
    });
    if (!response.ok) { console.error("Credit purchase RPC failed", response.status, (await response.text()).slice(0, 500)); return json({ error: "credit_allocation_failed" }, 500); }
    const result = await response.json(); const tx = Array.isArray(result) ? result[0] : result;
    return json({ received: true, applied: Boolean(tx?.applied), balance: tx?.balance ?? null });
  }

  let charge: Record<string, any> | null = null;
  let isLostDispute = false;
  if (event.type === "charge.refunded") {
    charge = event.data?.object ?? null;
  } else if (event.type === "charge.dispute.closed") {
    const dispute = event.data?.object;
    if (dispute?.status !== "lost") return json({ received: true, ignored: true, reason: "dispute_not_lost" });
    const chargeId = typeof dispute.charge === "string" ? dispute.charge : dispute.charge?.id;
    if (!chargeId) return json({ error: "dispute_charge_missing" }, 400);
    try { charge = await stripeGet(`https://api.stripe.com/v1/charges/${encodeURIComponent(chargeId)}`, stripeKey); }
    catch (error) { console.error(String(error)); return json({ error: "dispute_charge_lookup_failed" }, 500); }
    isLostDispute = true;
  } else {
    return json({ received: true, ignored: true });
  }

  const paymentIntentId = typeof charge?.payment_intent === "string" ? charge.payment_intent : charge?.payment_intent?.id;
  const amount = Number(charge?.amount);
  const amountRefunded = isLostDispute ? amount : Number(charge?.amount_refunded);
  if (!charge?.id || !paymentIntentId || !Number.isInteger(amount) || amount <= 0 ||
      !Number.isInteger(amountRefunded) || amountRefunded <= 0 || amountRefunded > amount || charge.currency !== "eur") {
    return json({ error: "invalid_refund_charge" }, 400);
  }
  let paymentIntent: Record<string, any>;
  try { paymentIntent = await stripeGet(`https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentIntentId)}`, stripeKey); }
  catch (error) { console.error(String(error)); return json({ error: "payment_intent_lookup_failed" }, 500); }
  const packId = paymentIntent.metadata?.pack_id;
  const pack = typeof packId === "string" ? PACKS[packId as keyof typeof PACKS] : undefined;
  const userId = paymentIntent.metadata?.user_id;
  if (!pack || typeof userId !== "string" || Number(paymentIntent.metadata?.credits) !== pack.credits ||
      paymentIntent.amount !== pack.amount || paymentIntent.currency !== "eur") return json({ error: "invalid_refund_payment_intent" }, 400);

  const cumulativeCredits = Math.min(pack.credits, Math.round(pack.credits * amountRefunded / amount));
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/apply_kivaroa_stripe_refund`, {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_user_id: userId, p_charge_id: charge.id,
      p_target_refunded_credits: cumulativeCredits, p_target_refunded_amount: amountRefunded,
      p_description: isLostDispute ? `Chargeback lost — odpočítanie ${cumulativeCredits} KC` : `Refund KIVAROA — odpočítanie do ${cumulativeCredits} KC`,
      p_metadata: { stripe_event_id: event.id, payment_intent_id: paymentIntentId,
        pack_id: packId, original_amount: amount, currency: "eur", livemode: event.livemode,
        reason_type: isLostDispute ? "lost_dispute" : "refund" } }),
  });
  if (!response.ok) { console.error("Credit reversal RPC failed", response.status, (await response.text()).slice(0, 500)); return json({ error: "credit_reversal_failed" }, 500); }
  const result = await response.json(); const tx = Array.isArray(result) ? result[0] : result;
  return json({ received: true, applied: Boolean(tx?.applied), reversed_credits: tx?.refunded_credits ?? 0, balance: tx?.balance ?? null });
});
