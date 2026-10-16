import { useState } from "react";
import { Gem, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";

export const GEM_PACKS = [
  { amount: 100, price: "$0.99", priceId: "price_1T9wRDJ1lLcvh7oPsA0a8729", popular: false, emoji: "💎" },
  { amount: 500, price: "$3.99", priceId: "price_1T9wRlJ1lLcvh7oP8tqB4Dlp", popular: true, emoji: "💎💎" },
  { amount: 1200, price: "$7.99", priceId: "price_1T9wSCJ1lLcvh7oP77yH7uXi", popular: false, emoji: "💎💎💎" },
];

export default function GemPurchaseDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { user, isAuthenticated } = useAuth();
  const [purchasing, setPurchasing] = useState<string | null>(null);

  const handleBuyGems = async (priceId: string) => {
    if (!isAuthenticated) {
      toast.error("Log in to purchase gems");
      return;
    }
    setPurchasing(priceId);
    try {
      const returnPath = window.location.pathname + window.location.search;
      const { data, error } = await supabase.functions.invoke("create-gem-payment", { body: { priceId, returnPath } });
      if (error) throw error;
      if (data?.url) window.location.href = data.url;
    } catch {
      toast.error("Failed to start purchase");
    } finally {
      setPurchasing(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl gradient-card neon-border p-5 text-center shadow-[0_0_28px_hsl(var(--primary)/0.12)]">
        <DialogHeader className="text-center sm:text-center">
          <DialogTitle className="flex items-center justify-center gap-2 font-display text-sm tracking-widest text-primary">
            <Gem className="h-4 w-4" aria-hidden="true" /> GEM SHOP
          </DialogTitle>
        </DialogHeader>

        {/* Balance */}
        <div className="rounded-2xl border border-neon-yellow/25 bg-muted/20 p-4 shadow-[inset_0_0_18px_hsl(var(--neon-yellow)/0.06)]">
          <p className="font-display text-[10px] uppercase tracking-widest text-muted-foreground">Your balance</p>
          <p className="mt-1 font-display text-3xl font-black text-neon-yellow drop-shadow-[0_0_12px_hsl(var(--neon-yellow)/0.45)]">
            {(user?.gems ?? 0).toLocaleString()} 💎
          </p>
        </div>

        {/* Packs */}
        <div className="space-y-2">
          {GEM_PACKS.map((pack, i) => (
            <motion.button
              key={pack.priceId}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => handleBuyGems(pack.priceId)}
              disabled={purchasing === pack.priceId}
              className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 transition-all active:scale-[0.98] ${
                pack.popular
                  ? "border-2 border-neon-yellow/50 bg-neon-yellow/10 shadow-[0_0_18px_hsl(var(--neon-yellow)/0.15)] hover:bg-neon-yellow/20"
                  : "border border-border/50 bg-muted/20 hover:border-primary/40 hover:bg-muted/40"
              } disabled:opacity-50`}
            >
              <span className="shrink-0 text-2xl">{pack.emoji}</span>
              <div className="flex-1 text-left">
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg font-black text-foreground">{pack.amount.toLocaleString()}</span>
                  <span className="text-xs text-muted-foreground">gems</span>
                  {pack.popular && (
                    <span className="rounded-full bg-neon-yellow/20 px-1.5 py-0.5 font-display text-[9px] tracking-wider text-neon-yellow">
                      BEST VALUE
                    </span>
                  )}
                </div>
              </div>
              <span className="shrink-0 font-display text-sm font-bold text-primary">
                {purchasing === pack.priceId ? "..." : pack.price}
              </span>
            </motion.button>
          ))}
        </div>

        <p className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          Gems can be used for power-ups, collectibles & more!
        </p>
      </DialogContent>
    </Dialog>
  );
}
