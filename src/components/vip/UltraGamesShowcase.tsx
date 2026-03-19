import { motion } from "framer-motion";
import { Gamepad2, Play, Star, Users, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { GAMES } from "@/lib/games-data";
import { useGameLiveStats } from "@/hooks/use-game-live-stats";

const ultraGames = GAMES.filter((g) => g.tier === "ultra");

const COMING_SOON = [
  { title: "Void Arena", emoji: "🕳️", genre: "Battle Royale", status: "Early Access — April 2026" },
  { title: "Chrono Drift", emoji: "⏳", genre: "Puzzle RPG", status: "Early Access — May 2026" },
  { title: "Neon Siege", emoji: "⚡", genre: "Tower Defense", status: "Early Access — June 2026" },
  { title: "Phantom Circuit", emoji: "👻", genre: "Racing Roguelike", status: "Early Access — July 2026" },
];

export default function UltraGamesShowcase() {
  const { data: liveStats } = useGameLiveStats();
  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-foreground flex items-center gap-2">
          <Gamepad2 className="h-5 w-5 text-primary" /> ULTRA GAMES
        </h2>
        <p className="text-sm text-muted-foreground">
          Exclusive games only available to Ultra members. Play anytime.
        </p>
      </div>

      {/* Current ultra games */}
      <div className="grid gap-4 sm:grid-cols-2">
        {ultraGames.map((game, i) => (
          <motion.div
            key={game.id}
            initial={{ opacity: 0, x: i % 2 === 0 ? -20 : 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className="rounded-xl gradient-card border border-accent/30 glow-purple p-6 flex gap-5 items-center group hover:scale-[1.01] transition-transform"
          >
            <div className="text-5xl select-none shrink-0">{game.emoji}</div>
            <div className="flex-1 space-y-2 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base font-bold tracking-wide text-foreground">{game.title}</h3>
                <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[9px] font-display tracking-widest text-accent">ULTRA</span>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">{game.description}</p>
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1"><Users className="h-3 w-3" />{game.playerCount}</span>
                <span className="flex items-center gap-1"><Star className="h-3 w-3 text-neon-yellow" />{liveStats?.[game.id]?.avgRating ?? game.rating}</span>
                <span className="flex items-center gap-1"><Play className="h-3 w-3" />{((liveStats?.[game.id]?.totalPlays ?? game.totalPlays) / 1000).toFixed(0)}K</span>
              </div>
              <Button asChild size="sm" className="font-display text-[10px] tracking-widest bg-accent text-accent-foreground hover:bg-accent/90">
                <Link to={`/game/${game.id}`}>PLAY NOW</Link>
              </Button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Early access coming soon */}
      <div className="space-y-3">
        <h3 className="font-display text-sm font-bold tracking-widest text-muted-foreground flex items-center gap-2">
          <Clock className="h-4 w-4" /> EARLY ACCESS — COMING SOON
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {COMING_SOON.map((game, i) => (
            <motion.div
              key={game.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.1 }}
              className="rounded-xl gradient-card neon-border p-5 flex items-center gap-4 opacity-80"
            >
              <span className="text-3xl select-none">{game.emoji}</span>
              <div className="space-y-1">
                <h4 className="font-display text-sm font-bold tracking-wide text-foreground">{game.title}</h4>
                <p className="text-[11px] text-muted-foreground">{game.genre}</p>
                <span className="inline-block rounded-full bg-primary/10 neon-border px-2.5 py-0.5 text-[9px] font-display tracking-widest text-primary">
                  {game.status}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
