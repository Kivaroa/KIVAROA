// Authenticated entry point for audio story unlocks.
// The client never supplies the user ID or the KC price.
const json = (data: unknown, status = 200, origin = "*") => new Response(JSON.stringify(data), {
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

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: {
      "Access-Control-Allow-Origin": corsOrigin,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    }});
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, corsOrigin);
  if (configuredOrigin && requestOrigin !== configuredOrigin) {
    return json({ error: "origin_not_allowed" }, 403, corsOrigin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: "server_not_configured" }, 503, corsOrigin);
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

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch {
    return json({ error: "invalid_json" }, 400, corsOrigin);
  }
  const storyId = typeof body.audio_story_id === "string" ? body.audio_story_id : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(storyId)) {
    return json({ error: "invalid_audio_story_id" }, 400, corsOrigin);
  }

  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/unlock_audio_story`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_user_id: user.id, p_audio_story_id: storyId }),
  });

  if (!response.ok) {
    const message = (await response.text()).slice(0, 300);
    if (message.includes("insufficient_credits")) {
      return json({ error: "insufficient_credits" }, 402, corsOrigin);
    }
    if (message.includes("not_available")) {
      return json({ error: "audio_story_not_available" }, 404, corsOrigin);
    }
    console.error("Audio unlock RPC failed", response.status, message);
    return json({ error: "unlock_failed" }, 500, corsOrigin);
  }

  return json(await response.json(), 200, corsOrigin);
});
