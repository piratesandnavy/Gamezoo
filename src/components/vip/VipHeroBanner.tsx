import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crown, Zap, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { UserProfile } from "@/lib/auth-context";

const DAILY_GIFTS = ["🎁 +50 Bonus Points", "💎 Rare Collectible Chance", "⚡ 2x XP for 1 Hour", "🔥 +3 Streak Shield", "🎲 Mystery Loot Box"];

export default function VipHeroBanner({ user }: { user: UserProfile }) {
  const [giftRevealed, setGiftRevealed] = useState(false);
  const [dailyGift] = useState(() => DAILY_GIFTS[Math.floor(Math.random() * DAILY_GIFTS.length)]);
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
            className="text-center md:text-left space-y-3"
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
        </div>
      </div>
    </div>
  );
}
