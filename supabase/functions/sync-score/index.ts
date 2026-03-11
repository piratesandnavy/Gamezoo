import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify the user's JWT
    const supabaseUser = createClient(supabaseUrl, Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await supabaseUser.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { game_id, score, duration_seconds, metadata, collectibles } = body;

    if (!game_id || score === undefined) {
      return new Response(JSON.stringify({ error: "game_id and score are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Record the game session
    const { error: sessionError } = await supabaseAdmin
      .from("game_sessions")
      .insert({
        user_id: user.id,
        game_id,
        score: Number(score),
        duration_seconds: Number(duration_seconds || 0),
        metadata: metadata || {},
      });

    if (sessionError) {
      console.error("Session insert error:", sessionError);
      return new Response(JSON.stringify({ error: "Failed to record session" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Add points to profile
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("points, streak, level")
      .eq("user_id", user.id)
      .single();

    if (profile) {
      const newPoints = profile.points + Number(score);
      const newLevel = Math.floor(newPoints / 1000) + 1;
      await supabaseAdmin
        .from("profiles")
        .update({
          points: newPoints,
          level: newLevel,
          streak: profile.streak + 1,
        })
        .eq("user_id", user.id);
    }

    // Insert any collectibles earned
    if (collectibles && Array.isArray(collectibles)) {
      for (const c of collectibles) {
        await supabaseAdmin.from("collectibles").insert({
          user_id: user.id,
          game_id,
          name: c.name,
          icon: c.icon,
          rarity: c.rarity || "common",
        });
      }
    }

    return new Response(
      JSON.stringify({ success: true, points_added: Number(score) }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Sync error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
