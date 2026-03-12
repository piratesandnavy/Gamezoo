import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { Flame, Zap, Trophy, Star, Gem, Lock, Check, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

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

export default function StatsBar() {
  const { user } = useAuth();
  const [showLevels, setShowLevels] = useState(false);

  if (!user) return null;

  const stats = [
    { icon: Zap, label: "Points", value: user.points.toLocaleString(), color: "text-primary", onClick: undefined },
    { icon: Gem, label: "Gems", value: user.gems.toLocaleString(), color: "text-neon-yellow", onClick: undefined },
    { icon: Flame, label: "Streak", value: `${user.streak} days`, color: "text-secondary", onClick: undefined },
    { icon: Trophy, label: "Level", value: user.level, color: "text-accent", onClick: () => setShowLevels(true) },
  ];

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
        className="grid grid-cols-2 md:grid-cols-4 gap-3"
      >
        {stats.map((s) => (
          <div
            key={s.label}
            onClick={s.onClick}
            className={`flex flex-col items-center gap-2 rounded-xl bg-muted/50 neon-border px-4 py-5 text-center ${s.onClick ? "cursor-pointer hover:bg-muted/70 transition-colors" : ""}`}
          >
            <s.icon className={`h-8 w-8 ${s.color}`} />
            <p className="font-display text-2xl font-black text-foreground leading-none">{s.value}</p>
            <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">{s.label}</p>
          </div>
        ))}
      </motion.div>

      <Dialog open={showLevels} onOpenChange={setShowLevels}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto bg-background border-accent/30">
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
    </>
  );
}
