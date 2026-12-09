// Ports of the Supabase Edge Functions (supabase/functions/*) to PocketBase routes.
// External services are called over plain HTTPS ($http.send); no SDKs needed.

function env(k, d) { const v = $os.getenv(k); return v === "" || v === undefined || v === null ? (d === undefined ? "" : d) : v; }
function jsonResp(e, status, body) { return e.json(status, body); }
function uidOf(e) { return e.auth && e.auth.collection().name === "users" ? e.auth.id : ""; }

// ------------------------------------------------------------------ Stripe
const STRIPE_VERSION = "2025-08-27.basil";
// Map Stripe price IDs to gem amounts (unchanged from stripe-gem-webhook)
const PRICE_TO_GEMS = {
  "price_1T9wRDJ1lLcvh7oPsA0a8729": 100,
  "price_1T9wRlJ1lLcvh7oP8tqB4Dlp": 500,
  "price_1T9wSCJ1lLcvh7oP77yH7uXi": 1200,
};

function form(obj, prefix) {
  const out = [];
  for (const k in obj) {
    const v = obj[k];
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") out.push(form(v, key));
    else out.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(v)));
  }
  return out.filter(Boolean).join("&");
}

function stripe(method, path, params) {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY not configured");
  const qs = params && method === "GET" ? "?" + form(params) : "";
  const res = $http.send({
    url: "https://api.stripe.com/v1" + path + qs,
    method,
    body: params && method !== "GET" ? form(params) : "",
    headers: { Authorization: "Bearer " + key, "Stripe-Version": STRIPE_VERSION,
               "Content-Type": "application/x-www-form-urlencoded" },
    timeout: 30,
  });
  if (res.statusCode >= 400) throw new Error((res.json && res.json.error && res.json.error.message) || ("Stripe error " + res.statusCode));
  return res.json;
}

function allowedOrigin(origin) {
  const extra = env("CHECKOUT_ORIGINS").split(",").map((s) => s.trim()).filter(Boolean);
  return /^https:\/\/(www\.)?gamezoo\.app$/.test(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin) || extra.indexOf(origin) >= 0;
}

function createGemPayment(e) {
  try {
    const uid = uidOf(e);
    const email = uid ? e.auth.getString("email") : "";
    if (!uid || !email) throw new Error("User not authenticated");
    const body = e.requestInfo().body || {};
    const priceId = body.priceId;
    if (!priceId) throw new Error("Missing priceId");
    // Only allow same-site relative paths to avoid open redirects.
    const safePath = typeof body.returnPath === "string" && /^\/(?!\/)[^\s]*$/.test(body.returnPath) ? body.returnPath : "/vip-club";
    const sep = safePath.indexOf("?") >= 0 ? "&" : "?";
    const customers = stripe("GET", "/customers", { email, limit: 1 });
    const customerId = customers.data && customers.data.length ? customers.data[0].id : undefined;
    const requested = e.request.header.get("Origin") || "";
    const origin = allowedOrigin(requested) ? requested : "https://www.gamezoo.app";
    const session = stripe("POST", "/checkout/sessions", {
      customer: customerId,
      customer_email: customerId ? undefined : email,
      line_items: { 0: { price: priceId, quantity: 1 } },
      mode: "payment",
      success_url: `${origin}${safePath}${sep}gems=purchased`,
      cancel_url: `${origin}${safePath}`,
      metadata: { user_id: uid, type: "gem_pack" },
    });
    return jsonResp(e, 200, { url: session.url });
  } catch (err) {
    return jsonResp(e, 500, { error: String(err && err.message ? err.message : err) });
  }
}

function verifyStripeSignature(raw, header, secret) {
  const parts = {};
  for (const kv of String(header).split(",")) {
    const i = kv.indexOf("=");
    if (i > 0) (parts[kv.slice(0, i).trim()] = parts[kv.slice(0, i).trim()] || []).push(kv.slice(i + 1).trim());
  }
  const t = (parts.t || [])[0];
  if (!t || !(parts.v1 || []).length) return false;
  if (Math.abs(Date.now() / 1000 - parseInt(t, 10)) > 300) return false; // Stripe default tolerance
  const expected = $security.hs256(`${t}.${raw}`, secret);
  return parts.v1.some((sig) => $security.equal(sig, expected));
}

function stripeWebhook(e) {
  const signature = e.request.header.get("Stripe-Signature");
  if (!signature) return jsonResp(e, 400, { error: "No signature" });
  const raw = toString(e.request.body);
  const secret = env("STRIPE_WEBHOOK_SECRET");
  if (!secret) return jsonResp(e, 500, { error: "Webhook secret not configured" });
  if (!verifyStripeSignature(raw, signature, secret)) return jsonResp(e, 400, { error: "Invalid signature" });
  const event = JSON.parse(raw);
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    if (!session.metadata || session.metadata.type !== "gem_pack") return jsonResp(e, 200, { received: true });
    const userId = session.metadata.user_id;
    if (!userId) return jsonResp(e, 400, { error: "Missing user_id" });
    const items = stripe("GET", `/checkout/sessions/${session.id}/line_items`, { limit: 1 });
    const priceId = items.data && items.data[0] && items.data[0].price ? items.data[0].price.id : "";
    if (!priceId) return jsonResp(e, 400, { error: "Missing price" });
    const gems = PRICE_TO_GEMS[priceId];
    if (!gems) return jsonResp(e, 400, { error: "Unknown price" });
    let found = true;
    $app.runInTransaction((tx) => {
      let p;
      try { p = tx.findFirstRecordByFilter("profiles", "user_id = {:u}", { u: userId }); } catch (_) { found = false; return; }
      p.set("gems", p.getInt("gems") + gems);
      tx.save(p);
    });
    if (!found) return jsonResp(e, 404, { error: "Profile not found" });
    console.log(`Credited ${gems} gems to user ${userId}`);
  }
  return jsonResp(e, 200, { received: true });
}

// ------------------------------------------------------------------ AI (any OpenAI-compatible provider)
// AI_BASE_URL examples: https://generativelanguage.googleapis.com/v1beta/openai  (Google Gemini)
// Shown to players when AI_API_KEY is empty (AI switched off).
const AI_OFF = "AI features are temporarily unavailable. Please try again later.";
function aiChat(body, timeout) {
  const key = env("AI_API_KEY");
  if (!key) return { notConfigured: true };
  const res = $http.send({
    url: env("AI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai") + "/chat/completions",
    method: "POST",
    body: JSON.stringify(body),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    timeout: timeout || 60,
  });
  return { status: res.statusCode, json: res.json, raw: toString(res.body) };
}

function sparkIdea(e) {
  try {
    if (!uidOf(e)) return jsonResp(e, 401, { error: "Sign in required" });
    const b = e.requestInfo().body || {};
    const idea = b.idea;
    if (!idea || typeof idea !== "string" || idea.trim().length < 5 || idea.length > 1000) return jsonResp(e, 400, { error: "Idea too short" });
    const wildness = Math.min((b.iteration || 0) + 1, 5);
    const systemPrompt = `You are a creative game designer. Make EXACTLY 3 word changes (add new words or replace existing words, totaling 3 changes) to add flavor/twist to the user's game idea.

CRITICAL RULE: NEVER change the core game type/genre/mechanic. If the user says "chess", it MUST stay chess — do NOT swap it for football, backgammon, or anything else. If they say "racing", it stays racing. If they say "platformer", it stays a platformer. The fundamental game noun and mechanic are SACRED and untouchable.

You may ONLY modify: themes, settings, adjectives, atmosphere, characters, environments, visual style, or flavor words around the core concept.

Wildness level: ${wildness}/5 (1=subtle polish on flavor, 5=bonkers flavor) — wildness controls ONLY how weird the flavor twist is, never the core game type.

Return ONLY the modified idea text — no quotes, no labels, no explanation.`;
    const r = aiChat({ model: env("AI_MODEL_TEXT", "gemini-2.5-flash"),
      messages: [{ role: "system", content: systemPrompt }, { role: "user", content: idea }] });
    if (r.notConfigured) return jsonResp(e, 503, { error: AI_OFF });
    if (r.status === 429) return jsonResp(e, 429, { error: "Rate limited, try again shortly" });
    if (r.status === 402) return jsonResp(e, 402, { error: "AI credits exhausted" });
    if (r.status >= 400) { console.error("AI error:", r.status, r.raw); return jsonResp(e, 500, { error: "AI error" }); }
    const content = (r.json.choices && r.json.choices[0] && r.json.choices[0].message && r.json.choices[0].message.content || "").trim() || idea;
    return jsonResp(e, 200, { idea: content });
  } catch (err) {
    return jsonResp(e, 500, { error: String(err && err.message ? err.message : err) });
  }
}

function generateQuiz(e) {
  try {
    if (!uidOf(e)) return jsonResp(e, 401, { error: "Sign in required" });
    const b = e.requestInfo().body || {};
    const count = Math.min(10, Math.max(1, Math.floor(Number(b.count) || 10)));
    const categories = Array.isArray(b.categories)
      ? b.categories.filter((c) => typeof c === "string").slice(0, 10)
          .map((c) => c.replace(/[^\p{L}\p{N} &-]/gu, "").slice(0, 40)).filter(Boolean) : [];
    const hint = categories.length ? `Focus on these categories: ${categories.join(", ")}.`
      : "Mix categories: Gaming, Anime, K-Pop, Tech, Food, Movies, Music, Science, Sports, Internet Culture.";
    const r = aiChat({
      model: env("AI_MODEL_TEXT", "gemini-2.5-flash"),
      messages: [
        { role: "system", content: "You are a trivia question generator for a Gen-Z gaming platform. Generate fun, trendy trivia questions. Each question must have exactly 4 options with one correct answer. Questions should be challenging but fair, covering pop culture, gaming, tech, anime, and trending topics." },
        { role: "user", content: `Generate ${count} unique trivia questions. ${hint} Make them fresh and surprising — avoid obvious or overused questions.` },
      ],
      tools: [{ type: "function", function: { name: "return_questions", description: "Return the generated trivia questions.",
        parameters: { type: "object", properties: { questions: { type: "array", items: { type: "object", properties: {
          question: { type: "string" }, options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
          correct: { type: "integer", description: "Zero-based index of the correct answer" }, category: { type: "string" } },
          required: ["question", "options", "correct", "category"], additionalProperties: false } } },
          required: ["questions"], additionalProperties: false } } }],
      tool_choice: { type: "function", function: { name: "return_questions" } },
    });
    if (r.notConfigured) return jsonResp(e, 503, { error: AI_OFF });
    if (r.status === 429) return jsonResp(e, 429, { error: "Rate limited, please try again shortly." });
    if (r.status === 402) return jsonResp(e, 402, { error: "AI usage limit reached." });
    if (r.status >= 400) throw new Error(`AI gateway error: ${r.status}`);
    const call = r.json.choices && r.json.choices[0] && r.json.choices[0].message && r.json.choices[0].message.tool_calls && r.json.choices[0].message.tool_calls[0];
    if (!call || !call.function || !call.function.arguments) throw new Error("No tool call in response");
    const questions = JSON.parse(call.function.arguments).questions;
    if (!Array.isArray(questions) || !questions.length) throw new Error("Invalid questions array");
    for (const q of questions) {
      if (typeof q.question !== "string" || !Array.isArray(q.options) || q.options.length !== 4 ||
          typeof q.correct !== "number" || q.correct < 0 || q.correct > 3) throw new Error("Invalid question structure");
    }
    return jsonResp(e, 200, { questions });
  } catch (err) {
    return jsonResp(e, 500, { error: String(err && err.message ? err.message : err) });
  }
}

const GAME_SYSTEM_PROMPT = `You are a game developer AI. Given a user's game description, generate a COMPLETE, self-contained HTML5 Canvas game in a single HTML file.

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

function generateGame(e) {
  try {
    const uid = uidOf(e);
    if (!uid) return jsonResp(e, 401, { error: "Not authenticated" });
    let prof = null;
    try { prof = $app.findFirstRecordByFilter("profiles", "user_id = {:u}", { u: uid }); } catch (_) {}
    if (!prof || ["pro", "ultra"].indexOf(prof.getString("subscription_tier")) < 0) {
      return jsonResp(e, 403, { error: "Pro or Ultra subscription required" });
    }
    const today = new Date().toISOString().slice(0, 10) + " 00:00:00.000Z";
    if ($app.countRecords("community_games", $dbx.exp("creator_id = {:u} AND created_at >= {:t}", { u: uid, t: today })) >= 3) {
      return jsonResp(e, 429, { error: "Daily limit reached (3 games per day)" });
    }
    const prompt = (e.requestInfo().body || {}).prompt;
    if (!prompt || typeof prompt !== "string" || prompt.trim().length < 10) {
      return jsonResp(e, 400, { error: "Please provide a game description (at least 10 characters)" });
    }
    if (prompt.length > 1000) return jsonResp(e, 400, { error: "Description too long (max 1000 characters)" });
    const r = aiChat({ model: env("AI_MODEL_GAME", "gemini-2.5-pro"),
      messages: [{ role: "system", content: GAME_SYSTEM_PROMPT }, { role: "user", content: `Create this game: ${prompt.trim().slice(0, 1000)}` }] }, 240);
    if (r.notConfigured) return jsonResp(e, 503, { error: AI_OFF });
    if (r.status === 429) return jsonResp(e, 429, { error: "AI rate limited, try again in a minute" });
    if (r.status === 402) return jsonResp(e, 402, { error: "AI credits exhausted" });
    if (r.status >= 400) { console.error("AI error:", r.status, r.raw); return jsonResp(e, 500, { error: "Failed to generate game" }); }
    const content = (r.json.choices && r.json.choices[0] && r.json.choices[0].message && r.json.choices[0].message.content) || "";
    let html = content, title = "Community Game", description = "", genre = "Arcade", emoji = "🎮";
    const m = content.match(/```json\s*\n?([\s\S]*?)\n?\s*```/);
    if (m) {
      try { const meta = JSON.parse(m[1]); title = meta.title || title; description = meta.description || description;
            genre = meta.genre || genre; emoji = meta.emoji || emoji; } catch (_) {}
      html = content.replace(/```json[\s\S]*?```/, "").trim();
    }
    html = html.replace(/^```html?\s*\n?/, "").replace(/\n?\s*```$/, "").trim();
    if (html.indexOf("<canvas") < 0 && html.indexOf("<Canvas") < 0) {
      return jsonResp(e, 422, { error: "AI failed to generate a valid canvas game. Try again with a different description." });
    }
    const U = require(`${__hooks}/lib/util.js`);
    const { out } = require(`${__hooks}/lib/rpc.js`);
    const rec = new Record($app.findCollectionByNameOrId("community_games"));
    U.applyDefaults(rec, [], "");
    rec.set("creator_id", uid); rec.set("title", title.slice(0, 100)); rec.set("description", description.slice(0, 500));
    rec.set("genre", genre.slice(0, 50)); rec.set("emoji", emoji.slice(0, 10)); rec.set("prompt", prompt.trim().slice(0, 1000));
    rec.set("html_code", html); rec.set("status", "pending");
    $app.save(rec);
    return jsonResp(e, 200, { game: out(rec) });
  } catch (err) {
    return jsonResp(e, 500, { error: String(err && err.message ? err.message : err) });
  }
}

// ------------------------------------------------------------------ challenge share page + image
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

function challengeBySlug(slug) {
  if (!slug || slug.length > 160) return null;
  try { return $app.findFirstRecordByFilter("challenges", "challenge_slug = {:s}", { s: slug }); } catch (_) { return null; }
}
function challengerName(ch) {
  try { return $app.findFirstRecordByFilter("profiles", "user_id = {:u}", { u: ch.getString("challenger_id") }).getString("username") || "Someone"; }
  catch (_) { return "Someone"; }
}

function challengeShare(e) {
  const slug = e.request.url.query().get("slug");
  if (!slug) return e.string(400, "Missing slug");
  const ch = challengeBySlug(slug);
  if (!ch) return e.string(404, "Challenge not found");
  const username = challengerName(ch);
  const score = ch.getBool("challenger_scored") ? ch.getInt("challenger_score") : "?";
  const gameId = ch.getString("game_id");
  const wagerLabel = ch.getString("wager_label"), wagerGems = ch.getInt("wager_gems"), message = ch.getString("challenger_message");
  const spaUrl = `https://www.gamezoo.app/challenge/${encodeURIComponent(username)}/${encodeURIComponent(gameId)}`;
  const ogImageUrl = `${env("PUBLIC_API_URL", "https://api.gamezoo.app")}/api/gz/fn/challenge-og-image?slug=${encodeURIComponent(slug)}`;
  const title = `🎮 ${username} scored ${score} — can you beat it?`;
  const description = wagerLabel
    ? `Challenge in GameZoo! Wager: ${wagerLabel}${wagerGems > 0 ? ` + ${wagerGems} gems` : ""}. ${message}`
    : `Challenge in GameZoo!${wagerGems > 0 ? ` ${wagerGems} gems at stake.` : ""} ${message}`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${esc(ogImageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:url" content="${esc(spaUrl)}">
  <meta property="og:site_name" content="GameZoo">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(ogImageUrl)}">
  <script>window.location.replace(${JSON.stringify(spaUrl).replace(/</g, "\\u003c")});</script>
</head>
<body>
  <noscript><p>Redirecting to <a href="${esc(spaUrl)}">GameZoo Challenge</a>...</p></noscript>
</body>
</html>`;
  e.response.header().set("Cache-Control", "public, max-age=3600");
  return e.html(200, html);
}

function challengeOgImage(e) {
  const slug = e.request.url.query().get("slug");
  if (!slug) return e.string(400, "Missing slug");
  const ch = challengeBySlug(slug);
  if (!ch) return e.string(404, "Challenge not found");
  const username = challengerName(ch);
  const score = ch.getInt("challenger_score");
  const gameId = ch.getString("game_id"), wagerLabel = ch.getString("wager_label"), wagerGems = ch.getInt("wager_gems");
  // Plain scorecard (the original function's fallback). AI artwork is pending the AI-provider decision.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="#0a0a0a"/>
    <rect x="40" y="40" width="1120" height="550" rx="24" fill="#111" stroke="#4ade80" stroke-width="2"/>
    <text x="600" y="120" text-anchor="middle" fill="#4ade80" font-family="monospace" font-size="28" font-weight="bold">🎮 GAMEZOO CHALLENGE</text>
    <text x="600" y="200" text-anchor="middle" fill="#facc15" font-family="monospace" font-size="24">@${esc(username)} challenges you!</text>
    <text x="600" y="310" text-anchor="middle" fill="#ffffff" font-family="monospace" font-size="80" font-weight="bold">${score}</text>
    <text x="600" y="360" text-anchor="middle" fill="#888" font-family="monospace" font-size="20">SCORE TO BEAT in ${esc(gameId)}</text>
    ${wagerLabel ? `<text x="600" y="420" text-anchor="middle" fill="#f472b6" font-family="monospace" font-size="22">${esc(wagerLabel)}</text>` : ""}
    ${wagerGems > 0 ? `<text x="600" y="460" text-anchor="middle" fill="#facc15" font-family="monospace" font-size="18">💎 ${wagerGems} gems at stake</text>` : ""}
    <text x="600" y="540" text-anchor="middle" fill="#4ade80" font-family="monospace" font-size="32" font-weight="bold">CAN YOU BEAT THIS?</text>
    <text x="1140" y="600" text-anchor="end" fill="#555" font-family="monospace" font-size="14">www.gamezoo.app</text>
  </svg>`;
  e.response.header().set("Content-Type", "image/svg+xml");
  e.response.header().set("Cache-Control", "public, max-age=3600");
  return e.blob(200, "image/svg+xml", svg);
}

// ------------------------------------------------------------------ daily push reminder
const PUSH_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)\//;

function sendDailyReminder() {
  const pushUrl = env("PUSH_URL", "http://push:8787");
  const secret = env("PUSH_SHARED_SECRET");
  if (!secret) return { error: "PUSH_SHARED_SECRET missing" };
  const subs = $app.findAllRecords("push_subscriptions");
  if (!subs.length) return { message: "No subscriptions found" };
  const list = [], stale = [];
  for (const s of subs) {
    if (!PUSH_HOSTS.test(s.getString("endpoint"))) { stale.push(s.id); continue; }
    list.push({ id: s.id, endpoint: s.getString("endpoint"), p256dh: s.getString("p256dh"), auth: s.getString("auth") });
  }
  let sent = 0, failed = stale.length;
  if (list.length) {
    const res = $http.send({
      url: pushUrl + "/broadcast", method: "POST", timeout: 300,
      headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
      body: JSON.stringify({ subscriptions: list, ttl: 86400,
        payload: JSON.stringify({ title: "🎮 Daily Challenge is Live!", body: "Today's challenge is waiting — can you beat it?", url: "/?daily=true" }) }),
    });
    if (res.statusCode !== 200) return { error: "push service error " + res.statusCode };
    sent = res.json.sent; failed += res.json.failed;
    for (const id of res.json.staleIds || []) stale.push(id);
  }
  for (const id of stale) { try { $app.delete($app.findRecordById("push_subscriptions", id)); } catch (_) {} }
  return { sent, failed, cleaned: stale.length };
}

module.exports = { createGemPayment, stripeWebhook, sparkIdea, generateQuiz, generateGame, challengeShare, challengeOgImage,
                   sendDailyReminder, verifyStripeSignature };
