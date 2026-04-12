import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `You are a game developer AI. Given a user's game description, generate a COMPLETE, self-contained HTML5 Canvas game in a single HTML file.

REQUIREMENTS:
- Single HTML file with all CSS and JS inline
- Use HTML5 Canvas for rendering
- The game must be playable immediately on load
- Include a scoring system (variable called "score")
- Include game over detection
- When game is over, call: window.parent.postMessage({ type: "GAME_OVER", score: score }, "*")
- During gameplay, periodically call: window.parent.postMessage({ type: "SCORE_UPDATE", score: score }, "*")
- Use requestAnimationFrame for the game loop
- Make it responsive to the canvas size
- Use keyboard (arrow keys, space, WASD) and/or mouse/touch input
- Include a simple start screen with instructions
- Use a dark background theme with bright neon colors
- Keep it fun and polished with particle effects where appropriate
- DO NOT use any external libraries or CDNs
- DO NOT include any <script src="..."> tags
- The canvas should fill the entire viewport

ALSO return a JSON block at the very end of your response (after the HTML) in this exact format:
\`\`\`json
{"title":"Game Title","description":"One sentence description","genre":"Genre","emoji":"🎮"}
\`\`\`

Output ONLY the HTML code first, then the JSON block. No other text.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify user
    const userClient = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Invalid auth" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check subscription tier
    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: profile } = await adminClient
      .from("profiles")
      .select("subscription_tier")
      .eq("user_id", user.id)
      .single();

    if (!profile || !["pro", "ultra"].includes(profile.subscription_tier)) {
      return new Response(JSON.stringify({ error: "Pro or Ultra subscription required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rate limit: max 3 per day
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const { count } = await adminClient
      .from("community_games")
      .select("*", { count: "exact", head: true })
      .eq("creator_id", user.id)
      .gte("created_at", todayStart.toISOString());

    if ((count ?? 0) >= 3) {
      return new Response(JSON.stringify({ error: "Daily limit reached (3 games per day)", fallback: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { prompt } = await req.json();
    if (!prompt || typeof prompt !== "string" || prompt.trim().length < 10) {
      return new Response(JSON.stringify({ error: "Please provide a game description (at least 10 characters)" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (prompt.length > 1000) {
      return new Response(JSON.stringify({ error: "Description too long (max 1000 characters)" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Call Lovable AI
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI service not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `Create this game: ${prompt.trim().slice(0, 1000)}` },
        ],
      }),
    });

    if (!aiResponse.ok) {
      const status = aiResponse.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "AI rate limited, try again in a minute" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted" }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      console.error("AI error:", status, await aiResponse.text());
      return new Response(JSON.stringify({ error: "Failed to generate game" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content ?? "";

    // Extract HTML and metadata
    let htmlCode = content;
    let title = "Community Game";
    let description = "";
    let genre = "Arcade";
    let emoji = "🎮";

    // Try to extract JSON metadata
    const jsonMatch = content.match(/```json\s*\n?([\s\S]*?)\n?\s*```/);
    if (jsonMatch) {
      try {
        const meta = JSON.parse(jsonMatch[1]);
        title = meta.title || title;
        description = meta.description || description;
        genre = meta.genre || genre;
        emoji = meta.emoji || emoji;
      } catch { /* ignore parse errors */ }
      // Remove JSON block from HTML
      htmlCode = content.replace(/```json[\s\S]*?```/, "").trim();
    }

    // Clean up markdown code fences if present
    htmlCode = htmlCode.replace(/^```html?\s*\n?/, "").replace(/\n?\s*```$/, "").trim();

    if (!htmlCode.includes("<canvas") && !htmlCode.includes("<Canvas")) {
      return new Response(JSON.stringify({ error: "AI failed to generate a valid canvas game. Try again with a different description." }), {
        status: 422,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Store in DB
    const { data: game, error: insertError } = await adminClient
      .from("community_games")
      .insert({
        creator_id: user.id,
        title: title.slice(0, 100),
        description: description.slice(0, 500),
        genre: genre.slice(0, 50),
        emoji: emoji.slice(0, 10),
        prompt: prompt.trim().slice(0, 1000),
        html_code: htmlCode,
        status: "pending",
      })
      .select()
      .single();

    if (insertError) {
      console.error("Insert error:", insertError);
      return new Response(JSON.stringify({ error: "Failed to save game" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ game }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-game error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
