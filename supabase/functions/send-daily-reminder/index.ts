import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import webpush from "npm:web-push@3.6.7";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";

// Only real browser push services may receive notifications.
const PUSH_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)\//;

// Must match the applicationServerKey used in src/hooks/use-push-notifications.ts
const CLIENT_VAPID_PUBLIC_KEY =
  "BIAf_jiAsxdOeenq2kb5GF4JUXJoCX7-fRpA5SOw-1GdCWQOqd1aJ0eQyVNFV361zauPkhEEaVG13JozIx_1mUo";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  // Only the scheduled job may trigger a broadcast.
  const denied = authenticateCronRequest(req);
  if (denied) return denied;

  try {
    const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY")?.trim();
    if (!vapidPrivateKey) return json({ error: "VAPID_PRIVATE_KEY missing" }, 500);

    // Always use the exact public key the client subscribed with — the stored
    // VAPID_PUBLIC_KEY secret has been misconfigured before and 403s every send.
    const vapidPublicKey = CLIENT_VAPID_PUBLIC_KEY;
    const keyMatches = true;

    try {
      webpush.setVapidDetails("mailto:purmehdi@gmail.com", vapidPublicKey, vapidPrivateKey);
    } catch (e: any) {
      console.error("setVapidDetails failed:", e?.message ?? e);
      return json({ error: `VAPID key invalid: ${e?.message ?? e}` }, 500);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: subscriptions, error } = await supabase.from("push_subscriptions").select("*");
    if (error) throw error;
    if (!subscriptions?.length) return json({ message: "No subscriptions found", keyMatches });

    const payload = JSON.stringify({
      title: "🎮 Daily Challenge is Live!",
      body: "Today's challenge is waiting — can you beat it?",
      url: "/?daily=true",
    });

    let sent = 0;
    let failed = 0;
    const staleIds: string[] = [];

    for (const sub of subscriptions) {
      if (typeof sub.endpoint !== "string" || !PUSH_HOSTS.test(sub.endpoint)) {
        failed++;
        staleIds.push(sub.id);
        continue;
      }
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
          { TTL: 86400 },
        );
        sent++;
      } catch (e: any) {
        failed++;
        const status = e?.statusCode;
        const body = String(e?.body ?? "");
        // 404/410 = expired; 403 or 400 VapidPkHashMismatch = subscribed with a different VAPID key (unrecoverable)
        if (status === 404 || status === 410 || (keyMatches && (status === 403 || body.includes("VapidPkHashMismatch")))) staleIds.push(sub.id);
        console.error(`Push failed for ${sub.id}: ${status ?? ""} ${e?.body ?? e?.message ?? e}`);
      }
    }

    if (staleIds.length) await supabase.from("push_subscriptions").delete().in("id", staleIds);

    const result = { sent, failed, cleaned: staleIds.length, keyMatches };
    return json(result, sent === 0 && failed > 0 ? 500 : 200);
  } catch (err: any) {
    console.error("send-daily-reminder error:", err);
    return json({ error: err?.message ?? String(err) }, 500);
  }
});
