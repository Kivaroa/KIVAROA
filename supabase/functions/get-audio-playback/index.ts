// Issues a short-lived signed URL for a purchased audio story.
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
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "server_not_configured" }, 503, corsOrigin);

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return json({ error: "authentication_required" }, 401, corsOrigin);
  const who = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
  });
  if (!who.ok) return json({ error: "invalid_session" }, 401, corsOrigin);
  const user = await who.json();
  if (!user?.id) return json({ error: "invalid_session" }, 401, corsOrigin);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400, corsOrigin); }
  const storyId = typeof body.audio_story_id === "string" ? body.audio_story_id : "";
  if (!uuid.test(storyId)) return json({ error: "invalid_audio_story_id" }, 400, corsOrigin);

  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const getOne = async (path: string) => {
    const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      headers: { ...headers, Accept: "application/vnd.pgrst.object+json" },
    });
    if (response.status === 406 || response.status === 404) return null;
    if (!response.ok) throw new Error("database_lookup_failed");
    return await response.json();
  };

  try {
    const story = await getOne(`audio_stories?select=id,status&id=eq.${storyId}&status=eq.published`);
    if (!story?.id) return json({ error: "audio_story_not_available" }, 404, corsOrigin);
    const unlock = await getOne(`audio_story_unlocks?select=id&user_id=eq.${user.id}&audio_story_id=eq.${storyId}`);
    if (!unlock?.id) return json({ error: "unlock_required" }, 402, corsOrigin);

    const asset = await getOne(`audio_media_assets?select=provider,provider_asset_key,playback_status&audio_story_id=eq.${storyId}`);
    if (!asset || asset.playback_status !== "ready") return json({ error: "audio_not_ready" }, 409, corsOrigin);
    if (asset.provider !== "supabase_storage") return json({ error: "unsupported_audio_provider" }, 501, corsOrigin);

    const path = asset.provider_asset_key;
    if (typeof path !== "string" || path.length > 500 || path.startsWith("/") ||
        path.split("/").some((part: string) => !part || part === "." || part === "..") ||
        !/^[a-zA-Z0-9/_ .-]+$/.test(path)) {
      return json({ error: "invalid_audio_asset" }, 500, corsOrigin);
    }

    const signed = await fetch(`${supabaseUrl}/storage/v1/object/sign/kivaroa-audio/${path.split("/").map(encodeURIComponent).join("/")}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: 1800 }),
    });
    const result = await signed.json();
    if (!signed.ok || typeof result?.signedURL !== "string") {
      console.error("Audio signed URL failed", signed.status);
      return json({ error: "audio_signing_failed" }, 502, corsOrigin);
    }
    const playbackUrl = result.signedURL.startsWith("http")
      ? result.signedURL
      : `${supabaseUrl}/storage/v1${result.signedURL.startsWith("/") ? "" : "/"}${result.signedURL}`;
    return json({ playback_url: playbackUrl, expires_in: 1800 }, 200, corsOrigin);
  } catch (error) {
    console.error("Audio playback authorization failed", error);
    return json({ error: "audio_playback_failed" }, 500, corsOrigin);
  }
});
