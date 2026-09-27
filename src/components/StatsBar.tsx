import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { Flame, Zap, Trophy, Star, Gem, Lock, Check, ChevronRight, Sparkles, ShoppingCart, Crown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const LEVEL_ROADMAP = [
  { level: 1, name: "Newcomer", points: 0, reward: "Welcome bonus: 50 💎", icon: "🌱" },
  { level: 2, name: "Explorer", points: 1000, reward: "Unlock game ratings", icon: "🗺️" },
  { level: 3, name: "Gamer", points: 2000, reward: "+10 💎 daily bonus", icon: "🎮" },
  { level: 5, name: "Challenger", points: 4000, reward: "Exclusive avatar border", icon: "⚔️" },
  { level: 7, name: "Veteran", points: 6000, reward: "Double streak gems", icon: "🛡️" },
  { level: 10, name: "Champion", points: 9000, reward: "Unlock rare collectibles", icon: "🏆" },
  { level: 15, name: "Elite", points: 14000, reward: "Custom profile badge", icon: "💠" },
  { level: 20, name: "Master", points: 19000, reward: "VIP early access", icon: "👑" },
  { level: 30, name: "Grandmaster", points: 29000, reward: "Legendary loot drops", icon: "🔥" },
  { level: 50, name: "Legend", points: 49000, reward: "Hall of Fame entry", icon: "⭐" },
];

const GEM_PACKS = [
  { amount: 100, price: "$0.99", priceId: "price_1T9wRDJ1lLcvh7oPsA0a8729", popular: false, emoji: "💎" },
  { amount: 500, price: "$3.99", priceId: "price_1T9wRlJ1lLcvh7oP8tqB4Dlp", popular: true, emoji: "💎💎" },
  { amount: 1200, price: "$7.99", priceId: "price_1T9wSCJ1lLcvh7oP77yH7uXi", popular: false, emoji: "💎💎💎" },
];

export default function StatsBar({ compact = false, hideCenterAvatar = false }: { compact?: boolean; hideCenterAvatar?: boolean }) {
  const { user, isAuthenticated } = useAuth();
  const [showLevels, setShowLevels] = useState(false);
  const [showGemShop, setShowGemShop] = useState(false);
  const [showPointsMilestone, setShowPointsMilestone] = useState(false);
  const [showStreak, setShowStreak] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboard, setLeaderboard] = useState<{ username: string; points: number; level: number; avatar_url: string | null; user_id: string }[]>([]);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [purchasing, setPurchasing] = useState<string | null>(null);

  const fetchLeaderboard = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("username, points, level, avatar_url, user_id")
      .order("points", { ascending: false })
      .limit(10);
    if (data) setLeaderboard(data);

    // Get current user's rank
    if (user) {
      const { count } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .gt("points", user.points);
      setMyRank((count ?? 0) + 1);
    }
  };

  const handleOpenLeaderboard = () => {
    fetchLeaderboard();
    setShowLeaderboard(true);
  };

  if (!user) return null;

  const handleBuyGems = async (priceId: string) => {
    if (!isAuthenticated) {
      toast.error("Log in to purchase gems");
      return;
    }
    setPurchasing(priceId);
    try {
      const { data, error } = await supabase.functions.invoke("create-gem-payment", {
        body: { priceId },
      });
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (e: any) {
      toast.error("Failed to start purchase");
    } finally {
      setPurchasing(null);
    }
  };

  const stats = [
    { icon: Zap, label: "Points", value: user.points.toLocaleString(), color: "text-primary", onClick: () => setShowPointsMilestone(true) },
    { icon: Gem, label: "Gems", value: user.gems.toLocaleString(), color: "text-neon-yellow", onClick: () => setShowGemShop(true) },
    { icon: Flame, label: "Streak", value: `${user.streak} ${user.streak === 1 ? "day" : "days"}`, color: "text-secondary", onClick: () => setShowStreak(true) },
    { icon: Trophy, label: "Level", value: user.level, color: "text-accent", onClick: () => setShowLevels(true) },
  ];

  // Points milestone: next level threshold
  const nextLevelPoints = user.level * 1000;
  const pointsRemaining = Math.max(0, nextLevelPoints - user.points);
  const pointsProgress = Math.min(100, Math.round((user.points / nextLevelPoints) * 100));

  const currentMilestoneIdx = LEVEL_ROADMAP.findIndex(m => m.level > user.level);
  const nextMilestone = currentMilestoneIdx >= 0 ? LEVEL_ROADMAP[currentMilestoneIdx] : null;
  const progressToNext = nextMilestone
    ? Math.min(100, Math.round(((user.points - (LEVEL_ROADMAP[currentMilestoneIdx - 1]?.points ?? 0)) / (nextMilestone.points - (LEVEL_ROADMAP[currentMilestoneIdx - 1]?.points ?? 0))) * 100))
    : 100;

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className={compact ? "flex items-center gap-2 justify-center" : "relative grid grid-cols-2 md:grid-cols-4 gap-3"}
      >
        {!compact && !hideCenterAvatar && (
          <div className="absolute inset-0 flex items-center justify-center z-10 md:hidden">
            <div
              onClick={handleOpenLeaderboard}
              className="w-28 h-28 rounded-full bg-background border-2 border-accent/40 shadow-lg flex items-center justify-center overflow-hidden cursor-pointer hover:border-accent/70 transition-colors">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl">{user.username?.[0]?.toUpperCase() || "?"}</span>
              )}
            </div>
          </div>
        )}
        {stats.map((s) => (
          compact ? (
            <div
              key={s.label}
              onClick={s.onClick}
              className="flex items-center gap-1 rounded-lg bg-muted/40 px-2.5 py-1 cursor-pointer hover:bg-muted/60 transition-colors whitespace-nowrap"
            >
              <s.icon className={`h-3.5 w-3.5 flex-shrink-0 ${s.color}`} />
              <span className="font-display text-xs font-bold text-foreground">{s.value}</span>
              <span className="text-[8px] font-display tracking-wider text-muted-foreground uppercase">{s.label}</span>
            </div>
          ) : (
            <div
              key={s.label}
              onClick={s.onClick}
              className={`flex flex-col items-center gap-2 rounded-xl bg-muted/50 neon-border px-4 py-5 text-center ${s.onClick ? "cursor-pointer hover:bg-muted/70 transition-colors" : ""}`}
            >
              <s.icon className={`h-8 w-8 ${s.color}`} />
              <p className="font-display text-2xl font-black text-foreground leading-none">{s.value}</p>
              <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">{s.label}</p>
            </div>
          )
        ))}
      </motion.div>

      <Dialog open={showLevels} onOpenChange={setShowLevels}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto themed-scrollbar bg-background border-accent/30">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-foreground flex items-center gap-2">
              <Trophy className="h-6 w-6 text-accent" /> Level Roadmap
            </DialogTitle>
          </DialogHeader>

          {/* Progress to next milestone */}
          {nextMilestone && (
            <div className="rounded-lg bg-muted/50 border border-accent/20 p-3 space-y-2">
              <p className="text-xs text-muted-foreground font-display tracking-wider">NEXT MILESTONE</p>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">
                  {nextMilestone.icon} Lvl {nextMilestone.level} — {nextMilestone.name}
                </span>
                <span className="text-xs text-accent font-display">{progressToNext}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progressToNext}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="h-full rounded-full bg-gradient-to-r from-accent to-primary"
                />
              </div>
            </div>
          )}

          {/* Roadmap list */}
          <div className="space-y-1 mt-2">
            {LEVEL_ROADMAP.map((milestone, idx) => {
              const reached = user.level >= milestone.level;
              const isCurrent = user.level >= milestone.level && (idx === LEVEL_ROADMAP.length - 1 || user.level < LEVEL_ROADMAP[idx + 1].level);

              return (
                <motion.div
                  key={milestone.level}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors ${
                    isCurrent
                      ? "bg-accent/15 border border-accent/40"
                      : reached
                        ? "bg-muted/30"
                        : "bg-muted/10 opacity-60"
                  }`}
                >
                  <span className="text-xl w-8 text-center shrink-0">{milestone.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-display text-sm ${reached ? "text-foreground" : "text-muted-foreground"}`}>
                        Lvl {milestone.level}
                      </span>
                      <span className={`text-xs font-medium ${reached ? "text-accent" : "text-muted-foreground"}`}>
                        {milestone.name}
                      </span>
                      {isCurrent && (
                        <span className="text-[9px] font-display bg-accent/20 text-accent px-1.5 py-0.5 rounded-full tracking-wider">YOU</span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">{milestone.reward}</p>
                  </div>
                  <div className="shrink-0">
                    {reached ? (
                      <Check className="h-4 w-4 text-neon-green" />
                    ) : (
                      <Lock className="h-4 w-4 text-muted-foreground/50" />
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>

          <p className="text-[10px] text-muted-foreground/60 text-center mt-2">
            Earn 1,000 points per level • Play games to level up!
          </p>
        </DialogContent>
      </Dialog>

      {/* Points Milestone Dialog */}
      <Dialog open={showPointsMilestone} onOpenChange={setShowPointsMilestone}>
        <DialogContent className="max-w-sm bg-background border-primary/30">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-foreground flex items-center gap-2">
              <Zap className="h-6 w-6 text-primary" /> Next Milestone
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-lg bg-muted/50 border border-primary/20 p-4 text-center space-y-1">
              <p className="text-xs text-muted-foreground font-display tracking-wider">CURRENT POINTS</p>
              <p className="font-display text-3xl font-black text-primary">{user.points.toLocaleString()}</p>
            </div>

            <div className="rounded-lg bg-primary/10 border border-primary/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-display tracking-wider">NEXT LEVEL</p>
                  <p className="font-display text-lg font-bold text-foreground">Level {user.level + 1}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground font-display tracking-wider">NEED</p>
                  <p className="font-display text-lg font-bold text-primary">{nextLevelPoints.toLocaleString()} pts</p>
                </div>
              </div>

              <div className="h-3 rounded-full bg-muted overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pointsProgress}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="h-full rounded-full bg-gradient-to-r from-primary to-neon-green"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{pointsProgress}% complete</span>
                <span className="text-primary font-display font-bold">{pointsRemaining.toLocaleString()} pts to go</span>
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground/60 text-center">
              Play games to earn points • 1,000 pts per level
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showGemShop} onOpenChange={setShowGemShop}>
        <DialogContent className="max-w-sm bg-background border-neon-yellow/30">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-foreground flex items-center gap-2">
              <Gem className="h-6 w-6 text-neon-yellow" /> Gem Shop
            </DialogTitle>
          </DialogHeader>

          <div className="rounded-lg bg-muted/50 border border-neon-yellow/20 p-3 text-center">
            <p className="text-xs text-muted-foreground font-display tracking-wider">YOUR BALANCE</p>
            <p className="font-display text-3xl font-black text-neon-yellow mt-1">{user.gems.toLocaleString()} 💎</p>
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

      {/* Streak Dialog */}
      <Dialog open={showStreak} onOpenChange={setShowStreak}>
        <DialogContent className="max-w-sm bg-background border-secondary/30">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-foreground flex items-center gap-2">
              <Flame className="h-6 w-6 text-secondary" /> Daily Streak
            </DialogTitle>
          </DialogHeader>

          <div className="rounded-lg bg-muted/50 border border-secondary/20 p-4 text-center space-y-1">
            <p className="text-xs text-muted-foreground font-display tracking-wider">CURRENT STREAK</p>
            <p className="font-display text-4xl font-black text-secondary">{user.streak} 🔥</p>
            <p className="text-xs text-muted-foreground">day{user.streak !== 1 ? "s" : ""} in a row</p>
          </div>

          <div className="space-y-2 mt-2">
            <p className="text-xs text-muted-foreground font-display tracking-wider">STREAK MILESTONES</p>
            {[
              { days: 3, reward: "+5 bonus gems", icon: "🎯" },
              { days: 7, reward: "+15 bonus gems", icon: "⚡" },
              { days: 14, reward: "+30 bonus gems + rare loot", icon: "💎" },
              { days: 30, reward: "+100 bonus gems + epic badge", icon: "🏆" },
              { days: 60, reward: "+250 gems + legendary collectible", icon: "👑" },
            ].map((milestone, idx) => {
              const reached = user.streak >= milestone.days;
              return (
                <motion.div
                  key={milestone.days}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${
                    reached ? "bg-secondary/15 border border-secondary/30" : "bg-muted/20 opacity-50"
                  }`}
                >
                  <span className="text-lg w-7 text-center shrink-0">{milestone.icon}</span>
                  <div className="flex-1 min-w-0">
                    <span className={`font-display text-sm ${reached ? "text-foreground" : "text-muted-foreground"}`}>
                      {milestone.days}-Day Streak
                    </span>
                    <p className="text-[11px] text-muted-foreground truncate">{milestone.reward}</p>
                  </div>
                  <div className="shrink-0">
                    {reached ? (
                      <Check className="h-4 w-4 text-neon-green" />
                    ) : (
                      <Lock className="h-4 w-4 text-muted-foreground/50" />
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>

          <p className="text-[10px] text-muted-foreground/60 text-center mt-1">
            Play every day to keep your streak alive!
          </p>
        </DialogContent>
      </Dialog>

      {/* Global Leaderboard Dialog */}
      <Dialog open={showLeaderboard} onOpenChange={setShowLeaderboard}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto themed-scrollbar bg-background border-accent/30">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-foreground flex items-center gap-2">
              <Crown className="h-6 w-6 text-accent" /> Global Leaderboard
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-1">
            {leaderboard.map((entry, idx) => {
              const isMe = entry.user_id === user?.id;
              const rankEmoji = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : null;
              return (
                <motion.div
                  key={entry.user_id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${
                    isMe ? "bg-accent/15 border border-accent/40" : "bg-muted/30"
                  }`}
                >
                  <span className="font-display text-sm font-bold w-7 text-center shrink-0 text-muted-foreground">
                    {rankEmoji || `#${idx + 1}`}
                  </span>
                  <div className="w-8 h-8 rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden shrink-0">
                    {entry.avatar_url ? (
                      <img src={entry.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-bold text-muted-foreground">{entry.username?.[0]?.toUpperCase() || "?"}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-display text-sm truncate ${isMe ? "text-accent font-bold" : "text-foreground"}`}>
                        {entry.username}
                      </span>
                      {isMe && (
                        <span className="text-[9px] font-display bg-accent/20 text-accent px-1.5 py-0.5 rounded-full tracking-wider shrink-0">YOU</span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">Lvl {entry.level}</p>
                  </div>
                  <span className="font-display text-sm font-bold text-primary shrink-0">
                    {entry.points.toLocaleString()} pts
                  </span>
                </motion.div>
              );
            })}
          </div>

          {/* Current user rank if outside top 10 */}
          {myRank && myRank > 10 && user && (
            <div className="mt-3 border-t border-border/30 pt-3">
              <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 bg-accent/15 border border-accent/40">
                <span className="font-display text-sm font-bold w-7 text-center shrink-0 text-accent">
                  #{myRank}
                </span>
                <div className="w-8 h-8 rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden shrink-0">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs font-bold text-muted-foreground">{user.username?.[0]?.toUpperCase() || "?"}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm text-accent font-bold truncate">{user.username}</span>
                    <span className="text-[9px] font-display bg-accent/20 text-accent px-1.5 py-0.5 rounded-full tracking-wider shrink-0">YOU</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">Lvl {user.level}</p>
                </div>
                <span className="font-display text-sm font-bold text-primary shrink-0">
                  {user.points.toLocaleString()} pts
                </span>
              </div>
            </div>
          )}

          <p className="text-[10px] text-muted-foreground/60 text-center mt-2">
            Ranked by total points • Play games to climb!
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
