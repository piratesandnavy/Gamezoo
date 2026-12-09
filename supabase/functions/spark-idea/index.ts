import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

async function requireUser(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data, error } = await client.auth.getClaims(authHeader.replace("Bearer ", ""));
  if (error || !data?.claims?.sub || data.claims.role !== "authenticated") return null;
  return data.claims.sub as string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // AI generation costs credits, so it is reserved for signed-in players.
    if (!(await requireUser(req))) {
      return new Response(JSON.stringify({ error: "Sign in required" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { idea, iteration } = await req.json();
    if (!idea || typeof idea !== "string" || idea.trim().length < 5 || idea.length > 1000) {
      return new Response(JSON.stringify({ error: "Idea too short" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const wildness = Math.min((iteration || 0) + 1, 5);
    const systemPrompt = `You are a creative game designer. Make EXACTLY 3 word changes (add new words or replace existing words, totaling 3 changes) to add flavor/twist to the user's game idea.

CRITICAL RULE: NEVER change the core game type/genre/mechanic. If the user says "chess", it MUST stay chess — do NOT swap it for football, backgammon, or anything else. If they say "racing", it stays racing. If they say "platformer", it stays a platformer. The fundamental game noun and mechanic are SACRED and untouchable.

You may ONLY modify: themes, settings, adjectives, atmosphere, characters, environments, visual style, or flavor words around the core concept.

Wildness level: ${wildness}/5 (1=subtle polish on flavor, 5=bonkers flavor) — wildness controls ONLY how weird the flavor twist is, never the core game type.

Return ONLY the modified idea text — no quotes, no labels, no explanation.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: idea },
        ],
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const t = await response.text();
      console.error("AI gateway error:", status, t);
      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited, try again shortly" }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted" }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "AI error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim() || idea;

    return new Response(JSON.stringify({ idea: content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("spark-idea error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
