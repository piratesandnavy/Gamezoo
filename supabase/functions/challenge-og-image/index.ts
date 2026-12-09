import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const slug = url.searchParams.get("slug");

  if (!slug) {
    return new Response("Missing slug", { status: 400, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  if (slug.length > 160) {
    return new Response("Challenge not found", { status: 404, headers: corsHeaders });
  }

  // The challenge must still exist before anything is served or generated.
  const { data: challenge } = await supabase
    .from("challenges")
    .select("*")
    .eq("challenge_slug", slug)
    .maybeSingle();

  const cachedPath = `${slug}.png`;
  if (!challenge) {
    // Deleted challenge: drop any cached scorecard so it stops being served.
    await supabase.storage.from("challenge-og").remove([cachedPath]).catch(() => {});
    return new Response("Challenge not found", { status: 404, headers: corsHeaders });
  }

  const { data: existing } = await supabase.storage
    .from("challenge-og")
    .createSignedUrl(cachedPath, 86400);

  if (existing?.signedUrl) {
    return new Response(null, {
      status: 302,
      headers: { ...corsHeaders, Location: existing.signedUrl, "Cache-Control": "public, max-age=86400" },
    });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, avatar_url")
    .eq("user_id", challenge.challenger_id)
    .single();

  const username = profile?.username || "Someone";
  const score = challenge.challenger_score ?? 0;
  const gameId = challenge.game_id;
  const wagerLabel = challenge.wager_label || "";
  const wagerGems = challenge.wager_gems || 0;

  // Generate OG image using Lovable AI
  const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
  // Artwork is generated once per live duel; settled or expired duels get the plain card.
  const live = ["open", "accepted"].includes(challenge.status) && new Date(challenge.expires_at).getTime() > Date.now();
  if (!lovableApiKey || !live) {
    return generateFallbackImage(username, score, gameId, wagerLabel, wagerGems, corsHeaders);
  }

  try {
    const { data: pet } = await supabase
      .from("home_pets")
      .select("name, species, rarity, bond_level")
      .eq("user_id", challenge.challenger_id)
      .eq("is_active", true)
      .maybeSingle();
    let wearing = "";
    if (pet) {
      const { data: cosmetics } = await supabase
        .from("user_active_cosmetics")
        .select("slot, gem_store_items(name)")
        .eq("user_id", challenge.challenger_id)
        .in("slot", ["pet_head", "pet_face"]);
      const names = (cosmetics ?? [])
        .map((c: any) => c.gem_store_items?.name)
        .filter(Boolean);
      if (names.length) wearing = ` wearing a ${names.join(" and ")}`;
    }
    const petLine = pet
      ? `- A cute 32x32 pixel-art ${pet.species} companion${wearing} (named "${pet.name || pet.species}", ${pet.rarity} rarity, level ${pet.bond_level ?? 1}) standing on a glowing neon cyan pedestal beside the score, with a speech bubble saying "My human is unbeatable. Try us."`
      : "";
    const prompt = `Create a gaming challenge scorecard image, 1200x630 pixels, dark gaming aesthetic with neon accents. 
    Show prominently:
    - "@${username}" as the challenger name in bold neon yellow text
    - Score: "${score}" in very large bold text
    - Game: "${gameId}" 
    ${wagerLabel ? `- Wager: "${wagerLabel}"` : ""}
    ${wagerGems > 0 ? `- "${wagerGems} gems at stake"` : ""}
    ${petLine}
    ${challenge.challenger_message ? `- Trash talk quote in a speech bubble: "${String(challenge.challenger_message).slice(0, 80)}"` : ""}
    - "CAN YOU BEAT THIS?" as a call to action
    - "GameZoo" branding in the corner
    Dark background with neon cyan/magenta accents, gaming/arcade style. Clean and readable text.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3.1-flash-image-preview",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
    });

    const data = await response.json();
    const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (imageUrl && imageUrl.startsWith("data:image/")) {
      // Extract base64 data
      const base64Data = imageUrl.split(",")[1];
      const imageBytes = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));

      // Upload to storage cache
      await supabase.storage
        .from("challenge-og")
        .upload(cachedPath, imageBytes, { contentType: "image/png", upsert: true });

      return new Response(imageBytes, {
        headers: { ...corsHeaders, "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
      });
    }
  } catch (e) {
    console.error("AI image generation failed:", e);
  }

  // Fallback: generate a simple SVG-based image
  return generateFallbackImage(username, score, gameId, wagerLabel, wagerGems, corsHeaders);
});

function generateFallbackImage(
  username: string, score: number, gameId: string,
  wagerLabel: string, wagerGems: number,
  headers: Record<string, string>
): Response {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="#0a0a0a"/>
    <rect x="40" y="40" width="1120" height="550" rx="24" fill="#111" stroke="#4ade80" stroke-width="2"/>
    
    <text x="600" y="120" text-anchor="middle" fill="#4ade80" font-family="monospace" font-size="28" font-weight="bold">🎮 GAMEZOO CHALLENGE</text>
    
    <text x="600" y="200" text-anchor="middle" fill="#facc15" font-family="monospace" font-size="24">@${escSvg(username)} challenges you!</text>
    
    <text x="600" y="310" text-anchor="middle" fill="#ffffff" font-family="monospace" font-size="80" font-weight="bold">${score}</text>
    <text x="600" y="360" text-anchor="middle" fill="#888" font-family="monospace" font-size="20">SCORE TO BEAT in ${escSvg(gameId)}</text>
    
    ${wagerLabel ? `<text x="600" y="420" text-anchor="middle" fill="#f472b6" font-family="monospace" font-size="22">${escSvg(wagerLabel)}</text>` : ""}
    ${wagerGems > 0 ? `<text x="600" y="460" text-anchor="middle" fill="#facc15" font-family="monospace" font-size="18">💎 ${wagerGems} gems at stake</text>` : ""}
    
    <text x="600" y="540" text-anchor="middle" fill="#4ade80" font-family="monospace" font-size="32" font-weight="bold">CAN YOU BEAT THIS?</text>
    
    <text x="1140" y="600" text-anchor="end" fill="#555" font-family="monospace" font-size="14">www.gamezoo.app</text>
  </svg>`;

  return new Response(svg, {
    headers: { ...headers, "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" },
  });
}

function escSvg(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
