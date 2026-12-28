// Returns a short-lived Cloudflare Stream playback URL only after entitlement checks.
const json = (data: unknown, status = 200, origin = "*") => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" },
});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
Deno.serve(async (req: Request) => {
  const configuredOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? "";
  const origin = req.headers.get("origin") ?? "";
  const cors = configuredOrigin || "*";
  if (req.method === "OPTIONS") return new Response("ok", { headers: {
    "Access-Control-Allow-Origin": cors, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
  }});
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, cors);
  if (configuredOrigin && origin !== configuredOrigin) return json({ error: "origin_not_allowed" }, 403, cors);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "server_not_configured" }, 503, cors);
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return json({ error: "authentication_required" }, 401, cors);
  const who = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } });
  if (!who.ok) return json({ error: "invalid_session" }, 401, cors);
  const user = await who.json();
  if (!user?.id) return json({ error: "invalid_session" }, 401, cors);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400, cors); }
  const dramaId = typeof body.drama_id === "string" ? body.drama_id : "";
  const episodeNumber = Number(body.episode_number);
  if (!uuid.test(dramaId) || !Number.isInteger(episodeNumber) || episodeNumber < 1 || episodeNumber > 10)
    return json({ error: "invalid_playback_request" }, 400, cors);

  // Do not charge a user if the streaming provider is not configured.
  const accountId = Deno.env.get("CLOUDFLARE_STREAM_ACCOUNT_ID");
  const cfToken = Deno.env.get("CLOUDFLARE_STREAM_API_TOKEN");
  if (!accountId || !cfToken) return json({ error: "playback_provider_not_configured" }, 503, cors);

  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const getOne = async (path: string) => {
    const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, { headers: { ...headers, Accept: "application/vnd.pgrst.object+json" } });
    if (response.status === 406 || response.status === 404) return null;
    if (!response.ok) throw new Error("database_lookup_failed");
    return await response.json();
  };
  try {
    const episode = await getOne(`drama_episodes?select=id,drama_id,episode_number,is_free,status&drama_id=eq.${dramaId}&episode_number=eq.${episodeNumber}&status=eq.published`);
    if (!episode?.id) return json({ error: "episode_not_available" }, 404, cors);
    const drama = await getOne(`dramas?select=id,status& id=eq.${dramaId}&status=eq.published`.replace("& id", "&id"));
    if (!drama?.id) return json({ error: "drama_not_available" }, 404, cors);
    const asset = await getOne(`drama_media_assets?select=provider,provider_asset_key,playback_status&episode_id=eq.${episode.id}`);
    if (!asset || asset.playback_status !== "ready") return json({ error: "video_not_ready" }, 409, cors);
    if (asset.provider !== "cloudflare_stream") return json({ error: "unsupported_video_provider" }, 501, cors);
    if (!asset.provider_asset_key || !/^[a-zA-Z0-9_-]{10,80}$/.test(asset.provider_asset_key))
      return json({ error: "invalid_video_asset" }, 500, cors);

    if (!episode.is_free) {
      const unlock = await getOne(`drama_unlocks?select=id&user_id=eq.${user.id}&drama_id=eq.${dramaId}&or=(unlock_type.eq.full_drama,and(unlock_type.eq.episode,episode_number.eq.${episodeNumber}))`);
      if (!unlock?.id) return json({ error: "unlock_required" }, 402, cors);
    }
    const cf = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/${asset.provider_asset_key}/token`, {
      method: "POST", headers: { Authorization: `Bearer ${cfToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 1800 }),
    });
    const result = await cf.json();
    if (!cf.ok || !result?.success || typeof result?.result?.token !== "string") {
      console.error("Cloudflare Stream token creation failed", cf.status);
      return json({ error: "playback_token_failed" }, 502, cors);
    }
    const signedToken = result.result.token;
    return json({ playback_url: `https://videodelivery.net/${signedToken}/iframe`, expires_in: 1800 }, 200, cors);
  } catch (error) {
    console.error("Playback authorization failed", error);
    return json({ error: "playback_authorization_failed" }, 500, cors);
  }
});