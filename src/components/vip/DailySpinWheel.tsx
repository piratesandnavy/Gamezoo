import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, Gift, Star, Flame, Check, RotateCw, Gem } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const SEGMENTS = [
  { label: "+100 pts", color: "hsl(185 100% 50%)", icon: "💎", rarity: "common" },
  { label: "+250 pts", color: "hsl(270 100% 65%)", icon: "⚡", rarity: "rare" },
  { label: "Rare Collectible", color: "hsl(320 100% 60%)", icon: "🏆", rarity: "rare" },
  { label: "+500 pts", color: "hsl(50 100% 55%)", icon: "🔥", rarity: "epic" },
  { label: "Legendary!", color: "hsl(150 100% 45%)", icon: "✨", rarity: "legendary" },
  { label: "+50 pts", color: "hsl(185 100% 50%)", icon: "🎯", rarity: "common" },
  { label: "2x Boost (1hr)", color: "hsl(270 100% 65%)", icon: "🚀", rarity: "epic" },
  { label: "+150 pts", color: "hsl(320 100% 60%)", icon: "💫", rarity: "common" },
];

const EXTRA_SPIN_COST = 10;

export default function DailySpinWheel({ userPoints, userGems, userId, multiplier }: { userPoints: number; userGems: number; userId: string; multiplier: number }) {
  const navigate = useNavigate();
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<typeof SEGMENTS[0] | null>(null);
  const [rotation, setRotation] = useState(0);
  const [hasSpun, setHasSpun] = useState(false);
  const [collected, setCollected] = useState(false);
  const [extraSpins, setExtraSpins] = useState(0);
  const [gems, setGems] = useState(userGems);
  const wheelRef = useRef<HTMLDivElement>(null);

  const spin = () => {
    if (spinning) return;
    setSpinning(true);
    setResult(null);
    setCollected(false);

    const segmentAngle = 360 / SEGMENTS.length;
    const winIndex = Math.floor(Math.random() * SEGMENTS.length);
    const targetAngle = rotation + 360 * 5 + (360 - winIndex * segmentAngle - segmentAngle / 2);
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
      toast.error("Not enough gems!", { description: "Purchase gem packs to spin again." });
      navigate("/subscribe");
      return;
    }
    // Deduct gems
    const newGems = gems - EXTRA_SPIN_COST;
    setGems(newGems);
    await supabase.from("profiles").update({ gems: newGems } as any).eq("user_id", userId);
    setExtraSpins((p) => p + 1);
    setHasSpun(false);
    setResult(null);
    setCollected(false);
    toast.success(`-${EXTRA_SPIN_COST} gems`, { description: `${newGems} gems remaining` });
  }, [extraSpins, gems, userId, navigate]);

  const rarityColors: Record<string, string> = {
    common: "text-muted-foreground",
    rare: "text-primary text-glow-cyan",
    epic: "text-secondary text-glow-magenta",
    legendary: "text-neon-yellow",
  };

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-foreground flex items-center gap-2">
            <Gift className="h-5 w-5 text-accent" /> DAILY SPIN
          </h2>
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            Spin once per day for exclusive rewards.
            <span className="inline-flex items-center gap-1 rounded-full bg-neon-yellow/10 border border-neon-yellow/30 px-2 py-0.5 text-[10px] font-display tracking-widest text-neon-yellow">
              <Zap className="h-2.5 w-2.5" /> {multiplier}x APPLIES TO POINT REWARDS
            </span>
          </p>
        </div>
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

            {result && collected && (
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
                      className={`w-full font-display text-[10px] tracking-widest ${gems >= EXTRA_SPIN_COST ? "border-accent/40 text-accent hover:bg-accent/10" : "border-destructive/40 text-destructive hover:bg-destructive/10"}`}
                    >
                      <RotateCw className="h-3 w-3 mr-1" />
                      {gems >= EXTRA_SPIN_COST ? "SPIN AGAIN" : "GET GEMS TO SPIN"}
                      <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-neon-yellow/15 border border-neon-yellow/30 px-1.5 py-0.5 text-[9px] text-neon-yellow">
                        <Gem className="h-2.5 w-2.5" /> 10
                      </span>
                    </Button>
                    <p className="text-[10px] text-muted-foreground text-center flex items-center justify-center gap-1">
                      <Gem className="h-3 w-3 text-neon-yellow" /> {gems} gems available
                    </p>
                  </div>
                )}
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
