import { useAuth } from "@/lib/auth-context";
import { Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Flame, Zap, Trophy, Calendar, Crown } from "lucide-react";
import StatsBar from "@/components/StatsBar";

const rarityColors: Record<string, string> = {
  common: "bg-muted text-muted-foreground border-border",
  rare: "bg-primary/10 text-primary neon-border",
  epic: "bg-secondary/10 text-secondary neon-border-magenta",
  legendary: "bg-accent/10 text-accent border border-accent/30",
};

export default function Profile() {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) return <Navigate to="/login" />;

  return (
    <div className="min-h-[calc(100vh-4rem)] py-12">
      <div className="container max-w-3xl space-y-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl gradient-card neon-border p-6 flex items-center gap-6"
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 neon-border text-3xl font-display font-bold text-primary">
            {user.username.charAt(0)}
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold tracking-wide text-foreground">{user.username}</h1>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <div className="flex items-center gap-3 mt-1">
              {user.isSubscribed && (
                <span className="flex items-center gap-1 rounded-full bg-secondary/10 neon-border-magenta px-3 py-0.5 text-[10px] font-display text-secondary tracking-widest">
                  <Crown className="h-3 w-3" /> {user.subscriptionTier.toUpperCase()}
                </span>
              )}
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" /> Joined {new Date(user.joinedAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <StatsBar />

        {/* Collectibles */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-4"
        >
          <h2 className="font-display text-lg font-bold tracking-wide text-foreground">COLLECTIBLES</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {user.collectibles.map((c) => (
              <div
                key={c.id}
                className={`rounded-xl p-4 text-center space-y-1 ${rarityColors[c.rarity]}`}
              >
                <span className="text-3xl">{c.icon}</span>
                <p className="text-sm font-medium">{c.name}</p>
                <p className="text-[10px] font-display tracking-widest uppercase opacity-70">{c.rarity}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
