import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Map Stripe price IDs to gem amounts
const PRICE_TO_GEMS: Record<string, number> = {
  "price_1T9wRDJ1lLcvh7oPsA0a8729": 100,  // Small pack
  "price_1T9wRlJ1lLcvh7oP8tqB4Dlp": 500,  // Medium pack
  "price_1T9wSCJ1lLcvh7oP77yH7uXi": 1200, // Large pack
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return new Response(JSON.stringify({ error: "No signature" }), { status: 400 });
  }

  const body = await req.text();
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET not configured");
    return new Response(JSON.stringify({ error: "Webhook secret not configured" }), { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err.message);
    return new Response(JSON.stringify({ error: "Invalid signature" }), { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    // Only process gem pack payments
    if (session.metadata?.type !== "gem_pack") {
      return new Response(JSON.stringify({ received: true }), { status: 200 });
    }

    const userId = session.metadata?.user_id;
    if (!userId) {
      console.error("No user_id in session metadata");
      return new Response(JSON.stringify({ error: "Missing user_id" }), { status: 400 });
    }

    // Retrieve line items to get the price ID
    const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 1 });
    const priceId = lineItems.data[0]?.price?.id;
    if (!priceId) {
      console.error("No price ID found in line items");
      return new Response(JSON.stringify({ error: "Missing price" }), { status: 400 });
    }

    const gemsToAdd = PRICE_TO_GEMS[priceId];
    if (!gemsToAdd) {
      console.error("Unknown price ID:", priceId);
      return new Response(JSON.stringify({ error: "Unknown price" }), { status: 400 });
    }

    // Credit gems using service role
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get current gems
    const { data: profile, error: fetchError } = await supabaseAdmin
      .from("profiles")
      .select("gems")
      .eq("user_id", userId)
      .single();

    if (fetchError || !profile) {
      console.error("Failed to fetch profile:", fetchError?.message);
      return new Response(JSON.stringify({ error: "Profile not found" }), { status: 404 });
    }

    const newGems = (profile.gems ?? 0) + gemsToAdd;
    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({ gems: newGems })
      .eq("user_id", userId);

    if (updateError) {
      console.error("Failed to update gems:", updateError.message);
      return new Response(JSON.stringify({ error: "Failed to credit gems" }), { status: 500 });
    }

    console.log(`Credited ${gemsToAdd} gems to user ${userId}. New total: ${newGems}`);
  }

  return new Response(JSON.stringify({ received: true }), { status: 200 });
});
