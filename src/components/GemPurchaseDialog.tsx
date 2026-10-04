import { useState } from "react";
import { Gem } from "lucide-react";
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
      const { data, error } = await supabase.functions.invoke("create-gem-payment", { body: { priceId } });
      if (error) throw error;
      if (data?.url) window.open(data.url, "_blank");
    } catch {
      toast.error("Failed to start purchase");
    } finally {
      setPurchasing(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm bg-background border-neon-yellow/30">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl text-foreground flex items-center gap-2">
            <Gem className="h-6 w-6 text-neon-yellow" /> Gem Shop
          </DialogTitle>
        </DialogHeader>

        <div className="rounded-lg bg-muted/50 border border-neon-yellow/20 p-3 text-center">
          <p className="text-xs text-muted-foreground font-display tracking-wider">YOUR BALANCE</p>
          <p className="font-display text-3xl font-black text-neon-yellow mt-1">{(user?.gems ?? 0).toLocaleString()} 💎</p>
        </div>

        <div className="space-y-2 mt-2">
          {GEM_PACKS.map((pack) => (
            <motion.button
              key={pack.priceId}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => handleBuyGems(pack.priceId)}
              disabled={purchasing === pack.priceId}
              className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 transition-colors ${
                pack.popular
                  ? "bg-neon-yellow/15 border-2 border-neon-yellow/40 hover:bg-neon-yellow/25"
                  : "bg-muted/40 border border-border/50 hover:bg-muted/60"
              } disabled:opacity-50`}
            >
              <span className="text-2xl shrink-0">{pack.emoji}</span>
              <div className="flex-1 text-left">
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg font-black text-foreground">{pack.amount.toLocaleString()}</span>
                  <span className="text-xs text-muted-foreground">gems</span>
                  {pack.popular && (
                    <span className="text-[9px] font-display bg-neon-yellow/20 text-neon-yellow px-1.5 py-0.5 rounded-full tracking-wider">BEST VALUE</span>
                  )}
                </div>
              </div>
              <span className="font-display text-sm font-bold text-primary shrink-0">
                {purchasing === pack.priceId ? "..." : pack.price}
              </span>
            </motion.button>
          ))}
        </div>

        <p className="text-[10px] text-muted-foreground/60 text-center mt-1">
          Gems can be used for undo/redo, power-ups & more!
        </p>
      </DialogContent>
    </Dialog>
  );
}
