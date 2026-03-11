import { useAuth } from "@/lib/auth-context";
import { Flame, Zap, Trophy, Star } from "lucide-react";
import { motion } from "framer-motion";

export default function StatsBar() {
  const { user } = useAuth();
  if (!user) return null;

  const stats = [
    { icon: Zap, label: "Points", value: user.points.toLocaleString(), color: "text-primary" },
    { icon: Flame, label: "Streak", value: `${user.streak} days`, color: "text-secondary" },
    { icon: Trophy, label: "Level", value: user.level, color: "text-neon-yellow" },
    { icon: Star, label: "Collectibles", value: user.collectibles.length, color: "text-accent" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="grid grid-cols-2 md:grid-cols-4 gap-3"
    >
      {stats.map((s) => (
        <div key={s.label} className="flex items-center gap-3 rounded-lg bg-muted/50 neon-border px-4 py-3">
          <s.icon className={`h-20 w-20 ${s.color}`} />
          <div>
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="font-display text-sm font-bold text-foreground">{s.value}</p>
          </div>
        </div>
      ))}
    </motion.div>
  );
}
