import { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, Lock, Diamond } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

interface RewardItem {
  id: string;
  name: string;
  icon: string;
  rarity: "rare" | "epic" | "legendary";
  type: "avatar" | "badge" | "cosmetic";
  cost: number | null; // null = spin/milestone only
  description: string;
}

const REWARDS: RewardItem[] = [
  { id: "r1", name: "Neon Phantom", icon: "👻", rarity: "legendary", type: "avatar", cost: null, description: "Animated avatar with a spectral glow trail. Spin exclusive." },
  { id: "r2", name: "Dragon Lord", icon: "🐉", rarity: "legendary", type: "avatar", cost: null, description: "Legendary dragon avatar with fire breathing animation." },
  { id: "r3", name: "Cyber Crown", icon: "👑", rarity: "legendary", type: "badge", cost: null, description: "Holographic crown badge. Only from 30-day spin streaks." },
  { id: "r4", name: "Plasma Shield", icon: "🛡️", rarity: "epic", type: "cosmetic", cost: 5000, description: "Glowing shield effect on your game profile." },
  { id: "r5", name: "Shadow Wings", icon: "🦇", rarity: "epic", type: "avatar", cost: 3000, description: "Dark ethereal wings avatar with floating particles." },
  { id: "r6", name: "Star Trail", icon: "⭐", rarity: "rare", type: "cosmetic", cost: 1500, description: "Sparkling trail effect that follows your cursor in-game." },
  { id: "r7", name: "Crystal Orb", icon: "🔮", rarity: "epic", type: "badge", cost: 4000, description: "Mystical orb badge with swirling animation." },
  { id: "r8", name: "Frost Blade", icon: "❄️", rarity: "rare", type: "cosmetic", cost: 2000, description: "Ice-themed weapon skin for compatible games." },
];

const rarityStyles: Record<string, { border: string; glow: string; text: string; bg: string }> = {
  legendary: { border: "border-neon-yellow/50", glow: "glow-cyan", text: "text-neon-yellow", bg: "bg-neon-yellow/10" },
  epic: { border: "neon-border-magenta", glow: "glow-magenta", text: "text-secondary", bg: "bg-secondary/10" },
  rare: { border: "neon-border", glow: "", text: "text-primary", bg: "bg-primary/10" },
};

const typeLabels: Record<string, string> = {
  avatar: "🖼️ AVATAR",
  badge: "🏅 BADGE",
  cosmetic: "✨ COSMETIC",
};

export default function LegendaryRewardsShop() {
  const { user, refreshProfile } = useAuth();
  const [buying, setBuying] = useState<string | null>(null);

  const handleRedeem = async (item: RewardItem) => {
    if (!user) { toast({ title: "Sign in required" }); return; }
    if (!item.cost) return;
    if (user.gems < item.cost) {
      toast({ title: "Not enough gems", description: `You need ${item.cost - user.gems} more gems.`, variant: "destructive" });
      return;
    }

    setBuying(item.id);
    const { error } = await supabase
      .from("profiles")
      .update({ gems: user.gems - item.cost })
      .eq("user_id", user.id);

    if (error) {
      toast({ title: "Purchase failed", variant: "destructive" });
    } else {
      toast({ title: `${item.icon} ${item.name} acquired!`, description: `−${item.cost.toLocaleString()} gems` });
      await refreshProfile();
    }
    setBuying(null);
  };

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-foreground flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-neon-yellow" /> LEGENDARY REWARDS
        </h2>
        <p className="text-sm text-muted-foreground">
          Equip rare avatars, badges, and cosmetics. Legendary items are{" "}
          <span className="text-neon-yellow font-semibold">spin & milestone exclusive</span> — they can't be bought.
        </p>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
        {REWARDS.map((item, i) => {
          const style = rarityStyles[item.rarity];
          const isLocked = item.cost === null;
          const canAfford = user ? user.gems >= (item.cost || Infinity) : false;

          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`relative rounded-xl gradient-card ${style.border} ${style.glow} p-5 space-y-3 group transition-all duration-300 hover:scale-[1.02] min-w-[260px] max-w-[280px] flex-shrink-0 snap-start`}
            >
              {/* Rarity badge */}
              <div className="flex items-center justify-between">
                <span className={`text-[9px] font-display tracking-[0.2em] uppercase ${style.text}`}>
                  {item.rarity}
                </span>
                <span className="text-[9px] font-display tracking-widest text-muted-foreground">
                  {typeLabels[item.type]}
                </span>
              </div>

              {/* Icon with animation for legendary */}
              <div className="flex justify-center py-3">
                <span
                  className={`text-5xl select-none ${
                    item.rarity === "legendary" ? "animate-pulse drop-shadow-[0_0_15px_hsl(50_100%_55%/0.6)]" : ""
                  }`}
                >
                  {item.icon}
                </span>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-sm font-bold tracking-wide text-foreground">{item.name}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{item.description}</p>
              </div>

              {isLocked ? (
                <div className="flex items-center gap-2 rounded-lg bg-neon-yellow/5 border border-neon-yellow/20 px-3 py-2">
                  <Lock className="h-3 w-3 text-neon-yellow" />
                  <span className="text-[10px] font-display tracking-widest text-neon-yellow">SPIN / MILESTONE ONLY</span>
                </div>
              ) : (
                <Button
                  size="sm"
                  disabled={buying === item.id || !canAfford}
                  onClick={() => handleRedeem(item)}
                  className={`w-full font-display text-[10px] tracking-widest ${style.bg} ${style.text} border ${style.border} hover:opacity-80 bg-transparent`}
                >
                  {buying === item.id ? "..." : (
                    <><Diamond className="h-3 w-3 mr-1" />{item.cost?.toLocaleString()} — REDEEM</>
                  )}
                </Button>
              )}
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
