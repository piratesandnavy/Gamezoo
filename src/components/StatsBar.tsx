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
        <div key={s.label} className="flex flex-col items-center gap-2 rounded-xl bg-muted/50 neon-border px-4 py-5 text-center">
          <s.icon className={`h-8 w-8 ${s.color}`} />
          <p className="font-display text-2xl font-black text-foreground leading-none">{s.value}</p>
          <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">{s.label}</p>
        </div>
      ))}
    </motion.div>
  );
}
