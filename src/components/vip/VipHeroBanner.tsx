import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crown, Zap, Gift, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { UserProfile } from "@/lib/auth-context";

const DAILY_GIFTS = ["🎁 +50 Bonus Points", "💎 Rare Collectible Chance", "⚡ 2x XP for 1 Hour", "🔥 +3 Streak Shield", "🎲 Mystery Loot Box"];

// Claim sound using Web Audio API
function playClaimSound() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;

    // Rising sparkle tone
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(600, now);
    osc1.frequency.exponentialRampToValueAtTime(1200, now + 0.15);
    gain1.gain.setValueAtTime(0.15, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc1.connect(gain1).connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.3);

    // Chime
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(1400, now + 0.1);
    gain2.gain.setValueAtTime(0.1, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc2.connect(gain2).connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.5);

    // Success ding
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = "sine";
    osc3.frequency.setValueAtTime(880, now + 0.2);
    gain3.gain.setValueAtTime(0.12, now + 0.2);
    gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc3.connect(gain3).connect(ctx.destination);
    osc3.start(now + 0.2);
    osc3.stop(now + 0.6);
  } catch {
    // Audio not available
  }
}

export default function VipHeroBanner({ user }: { user: UserProfile }) {
  const [giftRevealed, setGiftRevealed] = useState(false);
  const [giftClaimed, setGiftClaimed] = useState(false);
  const [dailyGift] = useState(() => DAILY_GIFTS[Math.floor(Math.random() * DAILY_GIFTS.length)]);

  const handleClaim = useCallback(() => {
    playClaimSound();
    setGiftClaimed(true);
  }, []);
  return (
    <div className="relative overflow-hidden border-b border-border/50">
      {/* Animated background glow */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-96 h-96 rounded-full bg-accent/30 blur-[120px]" />
        <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-64 h-64 rounded-full bg-secondary/30 blur-[100px]" />
      </div>

      <div className="container relative py-12 md:py-16">
        <div className="flex flex-col md:flex-row items-center gap-8">
          {/* Avatar */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative"
          >
            <div className="h-24 w-24 md:h-28 md:w-28 rounded-full bg-accent/20 border-2 border-accent/50 glow-purple flex items-center justify-center overflow-hidden">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.username} className="h-full w-full object-cover" />
              ) : (
                <span className="text-4xl md:text-5xl">👑</span>
              )}
            </div>
            <div className="absolute -bottom-1 -right-1 rounded-full bg-accent p-1.5 border-2 border-background">
              <Crown className="h-3.5 w-3.5 text-accent-foreground" />
            </div>
          </motion.div>

          {/* Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="flex-1 text-center md:text-left space-y-3"
          >
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground font-display tracking-widest">WELCOME BACK</p>
              <h1 className="font-display text-2xl md:text-4xl font-black tracking-tight text-foreground">
                {user.username}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3 justify-center md:justify-start">
              <span className="flex items-center gap-1.5 rounded-full bg-accent/10 neon-border px-4 py-1.5 text-xs font-display tracking-widest text-accent glow-purple">
                <Crown className="h-3 w-3" /> ULTRA VIP
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-neon-yellow/10 border border-neon-yellow/30 px-4 py-1.5 text-xs font-display tracking-widest text-neon-yellow">
                <Zap className="h-3 w-3" /> 5x MULTIPLIER ACTIVE
              </span>
            </div>

            <div className="flex items-center gap-6 justify-center md:justify-start text-sm">
              <div>
                <span className="font-display text-xl font-bold text-foreground">{user.points.toLocaleString()}</span>
                <span className="text-muted-foreground ml-1">pts</span>
              </div>
              <div className="w-px h-5 bg-border" />
              <div>
                <span className="font-display text-xl font-bold text-foreground">{user.streak}</span>
                <span className="text-muted-foreground ml-1">day streak</span>
              </div>
              <div className="w-px h-5 bg-border" />
              <div>
                <span className="font-display text-xl font-bold text-foreground">Lv.{user.level}</span>
              </div>
            </div>
          </motion.div>

          {/* Daily Gift */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="shrink-0"
          >
            <div className="relative rounded-xl gradient-card neon-border p-5 text-center space-y-3 min-w-[160px]">
              <p className="text-[10px] font-display tracking-widest text-muted-foreground">DAILY GIFT</p>
              <AnimatePresence mode="wait">
                {!giftRevealed ? (
                  <motion.div key="box" exit={{ scale: 0, rotate: 15, opacity: 0 }} className="space-y-3">
                    <motion.div
                      animate={{ y: [0, -4, 0] }}
                      transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                      className="text-4xl select-none"
                    >
                      🎁
                    </motion.div>
                    <Button
                      size="sm"
                      onClick={() => setGiftRevealed(true)}
                      className="font-display text-[10px] tracking-widest bg-secondary text-secondary-foreground hover:bg-secondary/90 w-full"
                    >
                      <Gift className="h-3 w-3 mr-1" /> OPEN
                    </Button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="reward"
                    initial={{ scale: 0, rotate: -10 }}
                    animate={{ scale: 1, rotate: 0 }}
                    className="space-y-2"
                  >
                    <motion.div
                      className="text-3xl"
                      animate={{ rotate: [0, -10, 10, -5, 5, 0] }}
                      transition={{ duration: 0.5 }}
                    >
                      🎉
                    </motion.div>
                    <p className="text-xs font-display font-bold tracking-wide text-foreground">{dailyGift}</p>
                    <AnimatePresence mode="wait">
                      {!giftClaimed ? (
                        <motion.div key="claim-btn" exit={{ scale: 0, opacity: 0 }}>
                          <Button
                            size="sm"
                            onClick={handleClaim}
                            className="font-display text-[10px] tracking-widest bg-accent text-accent-foreground hover:bg-accent/90 w-full"
                          >
                            <Sparkles className="h-3 w-3 mr-1" /> CLAIM
                          </Button>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="claimed"
                          initial={{ scale: 0 }}
                          animate={{ scale: [0, 1.2, 1] }}
                          transition={{ duration: 0.4, ease: "easeOut" }}
                          className="space-y-1"
                        >
                          <motion.div
                            className="flex items-center justify-center gap-1 text-neon-green"
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span className="text-[10px] font-display tracking-widest font-bold">CLAIMED!</span>
                          </motion.div>
                          <p className="text-[10px] text-muted-foreground">Come back tomorrow!</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
