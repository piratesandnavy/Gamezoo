import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("AI service not configured");

    const { prompt, level = 1 } = await req.json();
    if (!prompt || typeof prompt !== "string") {
      return new Response(JSON.stringify({ error: "prompt is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const intensity = Math.min(level, 20);

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        temperature: Math.min(0.7 + intensity * 0.08, 2.0),
        max_tokens: 300,
        messages: [
          {
            role: "system",
            content: `You are a game idea amplifier. The user gives you a game concept and you return a CRAZIER version of the SAME idea. Rules:
- Keep the core concept recognizable
- Make it more absurd, epic, over-the-top, or hilariously weird
- Do NOT make it longer than the original (keep roughly same length or shorter)
- Do NOT change the fundamental game type — just crank up the insanity
- Intensity level is ${intensity}/20 — the higher, the more unhinged and ridiculous
- At level 1-3: add fun twists. At 4-7: get weird. At 8-12: go full absurd. At 13+: completely unhinged but still the same game at its core
- Return ONLY the crazified prompt text, nothing else — no quotes, no explanation`,
          },
          { role: "user", content: prompt },
        ],
      }),
    });

    const data = await res.json();
    const crazified = data.choices?.[0]?.message?.content?.trim();
    if (!crazified) throw new Error("No response from AI");

    return new Response(JSON.stringify({ prompt: crazified }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
