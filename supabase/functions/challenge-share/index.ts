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
  const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Fetch challenge by slug
  const { data: challenge } = await supabase
    .from("challenges")
    .select("*")
    .eq("challenge_slug", slug)
    .maybeSingle();

  if (!challenge) {
    return new Response("Challenge not found", { status: 404, headers: corsHeaders });
  }

  // Fetch challenger profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, avatar_url")
    .eq("user_id", challenge.challenger_id)
    .single();

  const username = profile?.username || "Someone";
  const score = challenge.challenger_score ?? "?";
  const gameId = challenge.game_id;
  const wagerLabel = challenge.wager_label || "";
  const wagerGems = challenge.wager_gems || 0;
  const message = challenge.challenger_message || "";

  // Build the SPA URL from the slug parts
  // slug format: {username}-{gameId}-{shortId}
  const spaUrl = `https://gamezoo.lovable.app/challenge/${username}/${gameId}`;

  const ogImageUrl = `${supabaseUrl}/functions/v1/challenge-og-image?slug=${encodeURIComponent(slug)}`;

  const title = `🎮 ${username} scored ${score} — can you beat it?`;
  const description = wagerLabel
    ? `Challenge in GameZoo! Wager: ${wagerLabel}${wagerGems > 0 ? ` + ${wagerGems} gems` : ""}. ${message}`
    : `Challenge in GameZoo!${wagerGems > 0 ? ` ${wagerGems} gems at stake.` : ""} ${message}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  
  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${ogImageUrl}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:url" content="${spaUrl}">
  <meta property="og:site_name" content="GameZoo">
  
  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${ogImageUrl}">
  
  <script>window.location.replace("${spaUrl}");</script>
</head>
<body>
  <noscript>
    <p>Redirecting to <a href="${spaUrl}">GameZoo Challenge</a>...</p>
  </noscript>
</body>
</html>`;

  return new Response(html, {
    headers: {
      ...corsHeaders,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
});

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
