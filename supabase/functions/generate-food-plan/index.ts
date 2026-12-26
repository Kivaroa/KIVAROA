// Supabase Edge Function: generate-food-plan
// Required secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY
// Optional secrets: OPENAI_MODEL, ALLOWED_ORIGIN
const corsHeaders = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

const mealPlanSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    days: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          day: { type: "string" },
          meals: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                type: { type: "string", enum: ["breakfast", "lunch", "dinner", "snack"] },
                name: { type: "string" },
                ingredients: { type: "array", items: { type: "string" } },
                steps: { type: "array", items: { type: "string" } },
                estimated_cost_eur: { type: "number" },
              },
              required: ["type", "name", "ingredients", "steps", "estimated_cost_eur"],
            },
          },
        },
        required: ["day", "meals"],
      },
    },
    shopping_list: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          item: { type: "string" },
          quantity: { type: "string" },
          category: { type: "string" },
        },
        required: ["item", "quantity", "category"],
      },
    },
    estimated_total_eur: { type: "number" },
    budget_notes: { type: "string" },
    safety_notes: { type: "array", items: { type: "string" } },
  },
  required: ["title", "summary", "days", "shopping_list", "estimated_total_eur", "budget_notes", "safety_notes"],
};

function json(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, "Content-Type": "application/json" } });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? "";
  const corsOrigin = allowedOrigin && origin === allowedOrigin ? allowedOrigin : (allowedOrigin ? "null" : "*");
  const headers = corsHeaders(corsOrigin);

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, headers);
  if (allowedOrigin && origin !== allowedOrigin) return json({ error: "origin_not_allowed" }, 403, headers);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey || !openAiKey) {
    return json({ error: "server_not_configured" }, 503, headers);
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!accessToken) return json({ error: "authentication_required" }, 401, headers);

  // Validate the access token with Supabase Auth; never trust a user ID from the request body.
  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
  });
  if (!userResponse.ok) return json({ error: "invalid_session" }, 401, headers);
  const user = await userResponse.json();
  if (!user?.id) return json({ error: "invalid_session" }, 401, headers);

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return json({ error: "invalid_json" }, 400, headers);
  }

  const goal = typeof input.goal === "string" ? input.goal.trim() : "";
  const budget = Number(input.weekly_budget);
  const servings = Number(input.servings ?? 1);
  const currency = typeof input.currency === "string" ? input.currency : "EUR";
  const allergies = Array.isArray(input.allergies) ? input.allergies.filter((x) => typeof x === "string").slice(0, 20) : [];
  const preferences = Array.isArray(input.preferences) ? input.preferences.filter((x) => typeof x === "string").slice(0, 20) : [];
  const equipment = Array.isArray(input.equipment) ? input.equipment.filter((x) => typeof x === "string").slice(0, 20) : [];

  if (!goal || goal.length > 100 || !Number.isFinite(budget) || budget < 10 || budget > 1000 ||
      !Number.isInteger(servings) || servings < 1 || servings > 12 || !/^[A-Z]{3}$/.test(currency)) {
    return json({ error: "invalid_input", message: "Check goal, weekly_budget (10–1000), servings (1–12), and ISO currency." }, 400, headers);
  }

  // Charge 20 KIVAROA Credits for a weekly meal plan.
  const requestId = crypto.randomUUID();
  const creditCall = async (amount: number, type: "usage" | "refund", key: string) => {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/apply_kivaroa_credit_transaction`, {
      method: "POST",
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        p_user_id: user.id,
        p_amount: amount,
        p_type: type,
        p_idempotency_key: key,
        p_description: type === "usage" ? "Týždenný jedálniček" : "Vrátenie kreditov po chybe generovania",
        p_metadata: { request_id: requestId, module: "food" },
      }),
    });
    if (!response.ok) throw new Error("credit_transaction_failed");
    return await response.json();
  };

  let charged = false;
  try {
    const debit = await creditCall(-20, "usage", "food-week-" + requestId);
    const debitResult = Array.isArray(debit) ? debit[0] : debit;
    if (!debitResult?.applied) {
      return json({ error: "insufficient_credits", required: 20, balance: debitResult?.balance ?? 0 }, 402, headers);
    }
    charged = true;
  } catch (error) {
    console.error("Credit debit failed", error);
    return json({ error: "credit_service_unavailable" }, 503, headers);
  }

  const refund = async () => {
    if (!charged) return;
    try {
      await creditCall(20, "refund", "food-refund-" + requestId);
      charged = false;
    } catch (error) {
      console.error("Credit refund failed", error);
    }
  };

  const model = Deno.env.get("OPENAI_MODEL") ?? "gpt-6.3-astra";
  const prompt = {
    goal,
    weekly_budget: budget,
    currency,
    servings,
    allergies,
    preferences,
    equipment,
  };

  let aiResponse: Response;
  try {
    aiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${openAiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "system",
            content: "Create a practical 7-day meal plan. Respect every stated allergy as a strict exclusion, but explicitly warn that ingredient labels and cross-contamination must be checked. Do not provide medical advice or claim the plan treats a condition. Use common ingredients and realistic portions. Cost values are rough estimates, not live store prices; say so. If the budget is too low, explain the limitation rather than hiding it. Output only the required structured data.",
          },
          { role: "user", content: JSON.stringify(prompt) },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "kivaroa_food_plan",
            strict: true,
            schema: mealPlanSchema,
          },
        },
        max_output_tokens: 7000,
      }),
    });
  } catch (error) {
    console.error("AI provider request failed", error);
    await refund();
    return json({ error: "generation_unavailable" }, 502, headers);
  }

  if (!aiResponse.ok) {
    const errorText = await aiResponse.text();
    console.error("AI provider error", aiResponse.status, errorText.slice(0, 1000));
    await refund();
    return json({ error: "generation_failed" }, 502, headers);
  }

  let ai: Record<string, unknown>;
  try {
    ai = await aiResponse.json();
  } catch (error) {
    console.error("AI provider returned invalid JSON", error);
    await refund();
    return json({ error: "invalid_provider_response" }, 502, headers);
  }
  if (ai.status !== "completed") { await refund(); return json({ error: "generation_incomplete" }, 502, headers); }

  let outputText = "";
  for (const item of ai.output ?? []) {
    if (item.type === "message") {
      for (const part of item.content ?? []) {
        if (part.type === "output_text") outputText += part.text ?? "";
        if (part.type === "refusal") { await refund(); return json({ error: "generation_refused" }, 422, headers); }
      }
    }
  }

  let plan: Record<string, unknown>;
  try {
    plan = JSON.parse(outputText);
  } catch {
    await refund();
    return json({ error: "invalid_model_output" }, 502, headers);
  }

  if (!Array.isArray(plan.days) || plan.days.length !== 7 ||
      !Array.isArray(plan.shopping_list) || typeof plan.estimated_total_eur !== "number") {
    { await refund(); return json({ error: "invalid_plan_shape" }, 502, headers); }
  }

  // Persist only after the authenticated user and model output have been validated.
  const saveResponse = await fetch(`${supabaseUrl}/rest/v1/plans`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      user_id: user.id,
      module: "food",
      title: String(plan.title ?? "Týždenný jedálniček").slice(0, 160),
      input: prompt,
      content: plan,
      status: "active",
    }),
  });

  if (!saveResponse.ok) {
    const saveError = await saveResponse.text();
    console.error("Plan persistence failed", saveResponse.status, saveError.slice(0, 1000));
    await refund();
    return json({ error: "save_failed" }, 500, headers);
  }

  const saved = await saveResponse.json();
  return json({ plan: saved?.[0] ?? null, credits_charged: 20 }, 200, headers);
});
