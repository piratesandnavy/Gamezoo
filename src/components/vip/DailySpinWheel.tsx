import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, Gift, Star, Flame, Check, RotateCw, Gem, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";

const SEGMENTS = [
  { label: "+100 pts", color: "hsl(185 100% 50%)", icon: "⚡", rarity: "common" },
  { label: "+250 pts", color: "hsl(270 100% 65%)", icon: "⚡", rarity: "rare" },
  { label: "Rare Collectible", color: "hsl(320 100% 60%)", icon: "🏆", rarity: "rare" },
  { label: "+500 pts", color: "hsl(50 100% 55%)", icon: "🔥", rarity: "epic" },
  { label: "Legendary!", color: "hsl(150 100% 45%)", icon: "✨", rarity: "legendary" },
  { label: "+50 pts", color: "hsl(185 100% 50%)", icon: "🎯", rarity: "common" },
  { label: "2x Boost (1hr)", color: "hsl(270 100% 65%)", icon: "🚀", rarity: "epic" },
  { label: "+150 pts", color: "hsl(320 100% 60%)", icon: "⚡", rarity: "common" },
];

const EXTRA_SPIN_COST = 10;

const GEM_PACKS = [
  { amount: 100, price: "$0.99", priceId: "price_1T9wRDJ1lLcvh7oPsA0a8729", popular: false },
  { amount: 500, price: "$3.99", priceId: "price_1T9wRlJ1lLcvh7oP8tqB4Dlp", popular: true },
  { amount: 1200, price: "$7.99", priceId: "price_1T9wSCJ1lLcvh7oP77yH7uXi", popular: false },
];

export default function DailySpinWheel({ userPoints, userGems, userId, multiplier }: { userPoints: number; userGems: number; userId: string; multiplier: number }) {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<typeof SEGMENTS[0] | null>(null);
  const [rotation, setRotation] = useState(0);
  const [hasSpun, setHasSpun] = useState(false);
  const [collected, setCollected] = useState(false);
  const [extraSpins, setExtraSpins] = useState(0);
  const [showGemShop, setShowGemShop] = useState(false);
  const [selectedPack, setSelectedPack] = useState<typeof GEM_PACKS[0] | null>(null);
  const wheelRef = useRef<HTMLDivElement>(null);

  const gems = userGems;

  const spin = () => {
    if (spinning) return;
    setSpinning(true);
    setResult(null);
    setCollected(false);

    const segmentAngle = 360 / SEGMENTS.length;
    const winIndex = Math.floor(Math.random() * SEGMENTS.length);
    // The wheel renders segment i rotated by i*segmentAngle, with labels at the top.
    // Pointer is at top (0°). To land on winIndex, we need that segment's center at 0°.
    // Segment i center is at i*segmentAngle + segmentAngle/2.
    // So we rotate by -(winIndex*segmentAngle + segmentAngle/2) + full spins.
    const targetAngle = rotation + 360 * 5 + (360 - (winIndex * segmentAngle + segmentAngle / 2));
    setRotation(targetAngle);

    setTimeout(() => {
      setSpinning(false);
      setResult(SEGMENTS[winIndex]);
      setHasSpun(true);
    }, 4000);
  };

  const handleCollect = useCallback(() => {
    setCollected(true);
  }, []);

  const handleSpinAgain = useCallback(async () => {
    if (extraSpins >= 3) return;
    if (gems < EXTRA_SPIN_COST) {
      setShowGemShop(true);
      return;
    }
    // Deduct gems
    const newGems = gems - EXTRA_SPIN_COST;
    await supabase.from("profiles").update({ gems: newGems } as any).eq("user_id", userId);
    await refreshProfile();
    setExtraSpins((p) => p + 1);
    setHasSpun(false);
    setResult(null);
    setCollected(false);
    setShowGemShop(false);
    toast.success(`-${EXTRA_SPIN_COST} gems`, { description: `${newGems} gems remaining` });
  }, [extraSpins, gems, userId, refreshProfile]);

  const rarityColors: Record<string, string> = {
    common: "text-muted-foreground",
    rare: "text-primary text-glow-cyan",
    epic: "text-secondary text-glow-magenta",
    legendary: "text-neon-yellow",
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col items-center text-center gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-foreground flex items-center justify-center gap-2">
            <Gift className="h-5 w-5 text-accent" /> DAILY SPIN
          </h2>
          <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
            Spin once per day for exclusive rewards.
          </p>
        </div>
        <button
          onClick={() => setShowGemShop(true)}
          className="flex items-center gap-1.5 rounded-full bg-neon-yellow/10 border border-neon-yellow/30 px-3 py-1 text-xs font-display tracking-wider text-neon-yellow hover:bg-neon-yellow/20 transition-colors cursor-pointer"
        >
          <Gem className="h-3.5 w-3.5" /> {gems} gems
          <ShoppingCart className="h-3 w-3 ml-1 opacity-60" />
        </button>
      </div>

      <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12">
        {/* Wheel */}
        <div className="relative w-64 h-64 md:w-80 md:h-80 shrink-0">
          {/* Pointer */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 z-20">
            <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-accent" />
          </div>

          {/* Wheel body */}
          <div
            ref={wheelRef}
            className="w-full h-full rounded-full border-4 border-accent/40 glow-purple overflow-hidden relative"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? "transform 4s cubic-bezier(0.17, 0.67, 0.12, 0.99)" : undefined,
            }}
          >
            {SEGMENTS.map((seg, i) => {
              const angle = (360 / SEGMENTS.length) * i;
              return (
                <div
                  key={i}
                  className="absolute w-full h-full"
                  style={{ transform: `rotate(${angle}deg)` }}
                >
                  <div
                    className="absolute left-1/2 top-0 -translate-x-1/2 origin-bottom h-1/2 flex flex-col items-center justify-start pt-4 gap-1"
                    style={{ width: "60px" }}
                  >
                    <span className="text-lg">{seg.icon}</span>
                    <span className="text-[8px] font-display tracking-wider text-foreground/80 text-center leading-tight whitespace-nowrap">
                      {seg.label}
                    </span>
                  </div>
                </div>
              );
            })}
            {/* Center circle */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-background border-2 border-accent/50 flex items-center justify-center">
                <Star className="h-6 w-6 text-accent" />
              </div>
            </div>
            {/* Segment lines */}
            {SEGMENTS.map((_, i) => {
              const angle = (360 / SEGMENTS.length) * i;
              return (
                <div
                  key={`line-${i}`}
                  className="absolute left-1/2 top-0 origin-bottom h-1/2 w-px bg-border/40"
                  style={{ transform: `rotate(${angle}deg)` }}
                />
              );
            })}
          </div>
        </div>

        {/* Controls & result */}
        <div className="space-y-6 text-center md:text-left">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-neon-yellow/10 border border-neon-yellow/30 px-2 py-0.5 text-[10px] font-display tracking-widest text-neon-yellow">
              <Zap className="h-2.5 w-2.5" /> {multiplier}x APPLIES TO POINT REWARDS
            </span>
          </div>
          <Button
            size="lg"
            disabled={spinning || (hasSpun && !collected)}
            onClick={spin}
            className="font-display text-sm tracking-wider bg-accent text-accent-foreground hover:bg-accent/90 glow-purple disabled:opacity-50"
          >
            <Flame className="h-4 w-4 mr-2" />
            {spinning ? "SPINNING..." : hasSpun && collected ? "SPIN COMPLETE" : "SPIN NOW"}
          </Button>

          <AnimatePresence mode="wait">
            {result && !collected && (
              <motion.div
                key="result-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onClick={handleCollect}
                className="rounded-xl gradient-card neon-border p-6 space-y-3 max-w-xs cursor-pointer hover:scale-[1.02] transition-transform active:scale-[0.98]"
              >
                <p className="text-sm text-muted-foreground font-display tracking-widest">YOU WON</p>
                <div className="flex items-center gap-3">
                  <motion.span
                    className="text-4xl"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                  >
                    {result.icon}
                  </motion.span>
                  <div>
                    <p className={`font-display text-lg font-bold ${rarityColors[result.rarity]}`}>
                      {result.label}
                    </p>
                    <p className="text-xs text-muted-foreground uppercase font-display tracking-widest">{result.rarity}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={(e) => { e.stopPropagation(); handleCollect(); }}
                  className="w-full font-display text-[10px] tracking-widest bg-neon-green/90 text-background hover:bg-neon-green"
                >
                  <Check className="h-3 w-3 mr-1" /> COLLECT
                </Button>
              </motion.div>
            )}

            {result && collected && !showGemShop && (
              <motion.div
                key="collected-card"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="rounded-xl gradient-card neon-border p-6 space-y-4 max-w-xs"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.3, 1] }}
                  transition={{ duration: 0.4 }}
                  className="flex items-center justify-center gap-2 text-neon-green"
                >
                  <Check className="h-5 w-5" />
                  <span className="font-display text-sm tracking-widest font-bold">COLLECTED!</span>
                </motion.div>
                <div className="flex items-center gap-3 justify-center">
                  <span className="text-3xl">{result.icon}</span>
                  <p className={`font-display text-base font-bold ${rarityColors[result.rarity]}`}>{result.label}</p>
                </div>
                {extraSpins < 3 && (
                  <div className="space-y-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleSpinAgain}
                      className="w-full font-display text-[10px] tracking-widest border-accent/40 text-accent hover:bg-accent/10"
                    >
                      <RotateCw className="h-3 w-3 mr-1" />
                      SPIN AGAIN
                      <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-neon-yellow/15 border border-neon-yellow/30 px-1.5 py-0.5 text-[9px] text-neon-yellow">
                        <Gem className="h-2.5 w-2.5" /> {EXTRA_SPIN_COST}
                      </span>
                    </Button>
                    <p className="text-[10px] text-muted-foreground text-center flex items-center justify-center gap-1">
                      <Gem className="h-3 w-3 text-neon-yellow" /> {gems} gems available · {3 - extraSpins} re-spins left
                    </p>
                  </div>
                )}
              </motion.div>
            )}

            {showGemShop && (
              <motion.div
                key="gem-shop"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="rounded-xl gradient-card neon-border p-6 space-y-4 max-w-xs"
              >
                <div className="text-center space-y-1">
                  <p className="font-display text-sm tracking-widest text-neon-yellow flex items-center justify-center gap-2">
                    <Gem className="h-4 w-4" /> NOT ENOUGH GEMS
                  </p>
                  <p className="text-xs text-muted-foreground">
                    You need {EXTRA_SPIN_COST} gems to spin again. You have <span className="text-neon-yellow font-bold">{gems}</span>.
                  </p>
                </div>

                <div className="space-y-2">
                  {GEM_PACKS.map((pack) => (
                    <button
                      key={pack.amount}
                      onClick={() => setSelectedPack(pack)}
                      className={`w-full flex items-center justify-between rounded-lg px-4 py-3 text-sm font-display tracking-wider transition-all ${
                        selectedPack?.amount === pack.amount
                          ? "bg-accent/20 border-2 border-accent text-accent ring-1 ring-accent/30"
                          : pack.popular
                            ? "bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20"
                            : "bg-muted/30 border border-border/40 text-foreground hover:bg-muted/50"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Gem className="h-4 w-4 text-neon-yellow" />
                        {pack.amount} gems
                        {pack.popular && (
                          <span className="text-[9px] rounded-full bg-accent/20 border border-accent/40 px-1.5 py-0.5 tracking-widest text-accent">
                            POPULAR
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">{pack.price}</span>
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowGemShop(false)}
                    className="flex-1 font-display text-[10px] tracking-widest text-muted-foreground"
                  >
                    BACK
                  </Button>
                  <Button
                    size="sm"
                    disabled={!selectedPack}
                    onClick={async () => {
                      if (!selectedPack) return;
                      try {
                        toast.loading("Opening checkout...");
                        const { data, error } = await supabase.functions.invoke("create-gem-payment", {
                          body: { priceId: selectedPack.priceId },
                        });
                        toast.dismiss();
                        if (error) throw error;
                        if (data?.url) {
                          window.open(data.url, "_blank");
                        }
                      } catch (err: any) {
                        toast.dismiss();
                        toast.error("Failed to start checkout", { description: err.message });
                      }
                    }}
                    className="flex-1 font-display text-[10px] tracking-widest bg-accent text-accent-foreground hover:bg-accent/90 disabled:opacity-40"
                  >
                    <ShoppingCart className="h-3 w-3 mr-1" /> PURCHASE
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="text-xs text-muted-foreground space-y-1">
            <p>🔥 Streak bonus: Spin 7 days in a row for a guaranteed Legendary!</p>
            <p>✨ Legendary items can only be earned through spins and milestones.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
