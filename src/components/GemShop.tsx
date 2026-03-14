import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Diamond, Sparkles, ShoppingBag, Check, Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { toast } from "@/hooks/use-toast";
import {
  fetchStoreItems,
  fetchUserPurchases,
  purchaseItem,
  equipCosmetic,
  type StoreItem,
  type StoreCategory,
  type CosmeticSlot,
} from "@/lib/gem-store";

const CATEGORY_TABS: { key: StoreCategory | "all"; label: string; icon: string }[] = [
  { key: "all", label: "ALL", icon: "🏪" },
  { key: "cosmetic", label: "COSMETICS", icon: "✨" },
  { key: "consumable", label: "POWER-UPS", icon: "⚡" },
  { key: "convenience", label: "BOOSTS", icon: "🚀" },
  { key: "content_unlock", label: "UNLOCKS", icon: "🔓" },
];

const RARITY_COLORS: Record<string, { border: string; text: string; bg: string }> = {
  common: { border: "border-border", text: "text-muted-foreground", bg: "bg-muted/20" },
  rare: { border: "border-primary/40", text: "text-primary", bg: "bg-primary/10" },
  epic: { border: "border-secondary/40", text: "text-secondary", bg: "bg-secondary/10" },
  legendary: { border: "border-neon-yellow/50", text: "text-neon-yellow", bg: "bg-neon-yellow/10" },
};

interface GemShopProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function GemShop({ isOpen, onClose }: GemShopProps) {
  const { user, refreshProfile } = useAuth();
  const [items, setItems] = useState<StoreItem[]>([]);
  const [ownedIds, setOwnedIds] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<StoreCategory | "all">("all");
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    Promise.all([
      fetchStoreItems(),
      user ? fetchUserPurchases(user.id) : Promise.resolve([]),
    ]).then(([storeItems, purchases]) => {
      setItems(storeItems);
      setOwnedIds(new Set(purchases.filter(p => !p.session_id).map(p => p.item_id)));
      setLoading(false);
    });
  }, [isOpen, user]);

  const filtered = activeTab === "all" ? items : items.filter(i => i.category === activeTab);

  const handlePurchase = async (item: StoreItem) => {
    if (!user) { toast({ title: "Sign in required", description: "Log in to purchase items." }); return; }
    if (ownedIds.has(item.id)) { toast({ title: "Already owned!" }); return; }

    setPurchasing(item.id);
    const result = await purchaseItem(user.id, item, user.gems);
    setPurchasing(null);

    if (result.success) {
      toast({ title: `${item.icon} ${item.name} acquired!`, description: `−${item.cost} gems` });
      setOwnedIds(prev => new Set([...prev, item.id]));
      await refreshProfile();

      // Auto-equip cosmetics
      if (item.category === "cosmetic" && item.sub_category) {
        await equipCosmetic(user.id, item.id, item.sub_category as CosmeticSlot, item.game_id || undefined);
      }
    } else {
      toast({ title: "Purchase failed", description: result.error, variant: "destructive" });
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          onClick={e => e.stopPropagation()}
          className="relative w-full max-w-2xl max-h-[80vh] rounded-2xl border border-border bg-card overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-border">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-primary" />
              <h2 className="font-display text-lg font-bold tracking-wider text-foreground">GEM SHOP</h2>
            </div>
            <div className="flex items-center gap-3">
              {user && (
                <span className="flex items-center gap-1 rounded-full bg-neon-yellow/10 border border-neon-yellow/30 px-3 py-1 text-sm font-display text-neon-yellow">
                  <Diamond className="h-3.5 w-3.5" />
                  {user.gems.toLocaleString()}
                </span>
              )}
              <Button variant="ghost" size="icon" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Category tabs */}
          <div className="flex gap-1 p-3 overflow-x-auto scrollbar-thin scrollbar-thumb-border">
            {CATEGORY_TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`shrink-0 px-3 py-1.5 rounded-lg font-display text-[10px] tracking-widest transition-colors ${
                  activeTab === tab.key
                    ? "bg-primary/20 text-primary border border-primary/30"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50 border border-transparent"
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>

          {/* Items grid */}
          <div className="flex-1 overflow-y-auto p-3">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Sparkles className="h-6 w-6 text-primary animate-pulse" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-sm">
                <p>No items available yet.</p>
                <p className="text-xs mt-1">Check back soon — new items drop regularly!</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filtered.map((item, i) => {
                  const style = RARITY_COLORS[item.rarity] || RARITY_COLORS.common;
                  const owned = ownedIds.has(item.id);
                  const isPurchasing = purchasing === item.id;
                  const canAfford = (user?.gems ?? 0) >= item.cost;

                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className={`rounded-xl border ${style.border} bg-card p-3 space-y-2 transition-all hover:scale-[1.02] ${
                        owned ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-[9px] font-display tracking-[0.2em] uppercase ${style.text}`}>
                          {item.rarity}
                        </span>
                        {item.is_limited && (
                          <span className="text-[8px] font-display tracking-widest text-destructive">⏰ LIMITED</span>
                        )}
                      </div>

                      <div className="flex justify-center py-2">
                        <span className={`text-3xl select-none ${
                          item.rarity === "legendary" ? "animate-pulse drop-shadow-[0_0_10px_hsl(50_100%_55%/0.5)]" : ""
                        }`}>
                          {item.icon}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="font-display text-xs font-bold tracking-wide text-foreground truncate">{item.name}</h3>
                        <p className="text-[10px] text-muted-foreground leading-relaxed line-clamp-2">{item.description}</p>
                      </div>

                      {owned ? (
                        <div className="flex items-center gap-1.5 rounded-lg bg-neon-green/10 border border-neon-green/20 px-2 py-1.5 justify-center">
                          <Check className="h-3 w-3 text-neon-green" />
                          <span className="text-[10px] font-display tracking-widest text-neon-green">OWNED</span>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          disabled={!canAfford || isPurchasing}
                          onClick={() => handlePurchase(item)}
                          className={`w-full font-display text-[10px] tracking-widest ${
                            canAfford
                              ? `${style.bg} ${style.text} border ${style.border} hover:opacity-80 bg-transparent`
                              : "bg-muted text-muted-foreground border-border"
                          }`}
                        >
                          {isPurchasing ? (
                            "..."
                          ) : !canAfford ? (
                            <><Lock className="h-3 w-3 mr-1" />{item.cost} 💎</>
                          ) : (
                            <>{item.cost} 💎 — GET</>
                          )}
                        </Button>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
