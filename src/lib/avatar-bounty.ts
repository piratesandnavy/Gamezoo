import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { emitQuestComplete } from "@/hooks/use-quest-tracker";

/**
 * Claims the one-time "Snap Your Arcade ID" bounty (+25 gems, +50 XP).
 * Server validates the avatar and the one-time claim. Returns whether the
 * quest is complete. `celebrate` = true returns true only on a fresh claim.
 */
export async function claimAvatarBounty(hasAvatar: boolean, celebrate = false): Promise<boolean> {
  if (!hasAvatar) return false;
  const { data, error } = await (supabase as any).rpc("claim_avatar_quest");
  if (error || !data) return false;
  if (data.claimed) {
    toast.success("📸 Arcade ID snapped! +25 💎 · +50 XP");
    emitQuestComplete("rung1b_avatar", "+25 💎 + 50 XP");
    return true;
  }
  return celebrate ? false : data.reason === "already";
}
