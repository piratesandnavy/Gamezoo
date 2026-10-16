import { supabase } from "@/integrations/supabase/client";

/* ── Item type definitions ── */
export type StoreCategory = "consumable" | "cosmetic" | "convenience" | "content_unlock";
export type ItemRarity = "common" | "rare" | "epic" | "legendary";

export interface StoreItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: StoreCategory;
  sub_category: string;
  game_id: string | null;
  cost: number;
  rarity: ItemRarity;
  is_limited: boolean;
  available_until: string | null;
  metadata: Record<string, unknown>;
}

export interface UserPurchase {
  id: string;
  item_id: string;
  purchased_at: string;
  gems_spent: number;
  session_id: string | null;
}

export interface ActiveCosmetic {
  id: string;
  slot: string;
  item_id: string;
  game_id: string | null;
}

/* ── Consumable definitions (client-side catalog for contextual prompts) ── */
export const CONSUMABLES = {
  revive: { name: "Revive", icon: "💚", cost: 15, description: "Continue from where you died (1 per session)" },
  score_shield: { name: "Score Shield", icon: "🛡️", cost: 10, description: "Protect your combo — next death won't reset it" },
  slow_time: { name: "Slow Time", icon: "⏳", cost: 20, description: "5-second slow-motion for breathing room" },
  hint: { name: "Hint Token", icon: "💡", cost: 5, description: "Reveals one answer or highlights the next move" },
} as const;

export type ConsumableKey = keyof typeof CONSUMABLES;

/* ── Cosmetic slot types ── */
export const COSMETIC_SLOTS = [
  "snake_skin", "ball_skin", "paddle_theme",
  "death_effect", "victory_effect",
  "profile_frame", "profile_badge",
  "zoo_accessory",
  "pet_head", "pet_face", "pet_backdrop", "pet_aura",
  "flap_trail",
] as const;

export type CosmeticSlot = (typeof COSMETIC_SLOTS)[number];

/* ── Fetch store items ── */
export async function fetchStoreItems(category?: StoreCategory): Promise<StoreItem[]> {
  let query = supabase.from("gem_store_items").select("*").eq("is_active", true);
  if (category) query = query.eq("category", category);
  const { data, error } = await query.order("cost", { ascending: true });
  if (error) { console.error("Failed to fetch store items:", error); return []; }
  return (data || []) as unknown as StoreItem[];
}

/* ── Fetch user's purchases ── */
export async function fetchUserPurchases(userId: string): Promise<UserPurchase[]> {
  const { data, error } = await supabase
    .from("user_purchases")
    .select("*")
    .eq("user_id", userId);
  if (error) { console.error("Failed to fetch purchases:", error); return []; }
  return (data || []) as unknown as UserPurchase[];
}

/* ── Fetch user's equipped cosmetics ── */
export async function fetchActiveCosmetics(userId: string): Promise<ActiveCosmetic[]> {
  const { data, error } = await supabase
    .from("user_active_cosmetics")
    .select("*")
    .eq("user_id", userId);
  if (error) { console.error("Failed to fetch cosmetics:", error); return []; }
  return (data || []) as unknown as ActiveCosmetic[];
}

/* ── Purchase an item (deducts gems, records purchase) ── */
export async function purchaseItem(
  userId: string,
  item: StoreItem,
  currentGems: number
): Promise<{ success: boolean; error?: string }> {
  if (currentGems < item.cost) {
    return { success: false, error: "Not enough gems" };
  }

  // For cosmetics, check if already owned
  if (item.category === "cosmetic") {
    const { data: existing } = await supabase
      .from("user_purchases")
      .select("id")
      .eq("user_id", userId)
      .eq("item_id", item.id)
      .is("session_id", null)
      .limit(1);
    if (existing && existing.length > 0) {
      return { success: false, error: "Already owned" };
    }
  }

  // Deduct gems
  const { error: gemError } = await supabase
    .from("profiles")
    .update({ gems: currentGems - item.cost })
    .eq("user_id", userId);
  if (gemError) return { success: false, error: "Failed to deduct gems" };

  // Record purchase
  const { error: purchaseError } = await supabase
    .from("user_purchases")
    .insert({ user_id: userId, item_id: item.id, gems_spent: item.cost });
  if (purchaseError) {
    // Refund on failure
    await supabase.from("profiles").update({ gems: currentGems }).eq("user_id", userId);
    return { success: false, error: "Purchase failed" };
  }

  return { success: true };
}

/* ── Spend gems on a consumable (no store item required — direct gem deduction) ── */
export async function spendGemsOnConsumable(
  userId: string,
  consumableKey: ConsumableKey,
  currentGems: number
): Promise<{ success: boolean; error?: string }> {
  const consumable = CONSUMABLES[consumableKey];
  if (currentGems < consumable.cost) {
    return { success: false, error: "Not enough gems" };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ gems: currentGems - consumable.cost })
    .eq("user_id", userId);

  if (error) return { success: false, error: "Failed to deduct gems" };
  return { success: true };
}

/* ── Equip a cosmetic ── */
export async function equipCosmetic(
  userId: string,
  itemId: string,
  slot: CosmeticSlot,
  gameId?: string
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from("user_active_cosmetics")
    .upsert(
      { user_id: userId, item_id: itemId, slot, game_id: gameId || null, equipped_at: new Date().toISOString() },
      { onConflict: "user_id,slot,game_id" }
    );
  if (error) return { success: false, error: "Failed to equip" };
  return { success: true };
}

/* ── Unequip a cosmetic ── */
export async function unequipCosmetic(
  userId: string,
  slot: CosmeticSlot,
  gameId?: string
): Promise<void> {
  let query = supabase
    .from("user_active_cosmetics")
    .delete()
    .eq("user_id", userId)
    .eq("slot", slot);
  if (gameId) query = query.eq("game_id", gameId);
  else query = query.is("game_id", null);
  await query;
}

/* ── Check if user owns an item ── */
export async function userOwnsItem(userId: string, itemId: string): Promise<boolean> {
  const { data } = await supabase
    .from("user_purchases")
    .select("id")
    .eq("user_id", userId)
    .eq("item_id", itemId)
    .is("session_id", null)
    .limit(1);
  return (data?.length ?? 0) > 0;
}
