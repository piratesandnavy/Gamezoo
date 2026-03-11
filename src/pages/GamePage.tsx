import { useParams, Navigate, Link } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { GAMES } from "@/lib/games-data";
import { motion } from "framer-motion";
import { ArrowLeft, Lock, Users, Play, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import PixelDungeonGame from "@/components/games/PixelDungeonGame";
import NeonRacersGame from "@/components/games/NeonRacersGame";
import SkyWarriorsGame from "@/components/games/SkyWarriorsGame";
import QuizBlitzGame from "@/components/games/QuizBlitzGame";
import BlockBuilderGame from "@/components/games/BlockBuilderGame";
import ShadowQuestGame from "@/components/games/ShadowQuestGame";

const GAME_COMPONENTS: Record<string, React.ComponentType> = {
  game1: PixelDungeonGame,
  game2: NeonRacersGame,
  game3: SkyWarriorsGame,
  game4: QuizBlitzGame,
  game5: BlockBuilderGame,
  game6: ShadowQuestGame,
};

export default function GamePage() {
  const { gameId } = useParams();
  const { user, isAuthenticated } = useAuth();
  const game = GAMES.find((g) => g.id === gameId);

  if (!game) return <Navigate to="/" />;

  // Fetch aggregate stats for this game
  const { data: stats } = useQuery({
    queryKey: ["game-stats", gameId],
    queryFn: async () => {
      const { count } = await supabase
        .from("game_sessions")
        .select("*", { count: "exact", head: true })
        .eq("game_id", gameId!);

      // "Playing now" = sessions in the last 10 minutes
      const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { count: activeCount } = await supabase
        .from("game_sessions")
        .select("*", { count: "exact", head: true })
        .eq("game_id", gameId!)
        .gte("played_at", tenMinsAgo);

      return { totalPlayed: count ?? 0, playingNow: activeCount ?? 0 };
    },
  });

  const canAccess =
    game.tier === "free" ||
    (isAuthenticated && user?.isSubscribed && (
      game.tier === "pro" || (game.tier === "ultra" && user.subscriptionTier === "ultra")
    ));

  const GameComponent = gameId ? GAME_COMPONENTS[gameId] : null;

  return (
    <div className="min-h-[calc(100vh-4rem)] py-8">
      <div className="container max-w-2xl space-y-6">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to games
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl gradient-card neon-border overflow-hidden"
        >
          <div className="p-6 border-b border-border/30">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{game.emoji}</span>
              <div>
                <h1 className="font-display text-xl font-black tracking-wide text-foreground">{game.title}</h1>
                <p className="text-sm text-muted-foreground">{game.description}</p>
              </div>
            </div>
          </div>

          <div className="p-6">
            {canAccess ? (
              GameComponent ? <GameComponent /> : <p className="text-muted-foreground text-center">Game loading...</p>
            ) : (
              <div className="rounded-xl bg-destructive/5 border border-destructive/20 p-6 text-center space-y-3">
                <Lock className="mx-auto h-8 w-8 text-destructive" />
                <p className="font-display text-sm tracking-wider text-destructive">SUBSCRIPTION REQUIRED</p>
                <p className="text-sm text-muted-foreground">
                  This game requires a <span className="text-secondary font-medium">{game.tier.toUpperCase()}</span> subscription.
                </p>
                <Button asChild className="bg-secondary text-secondary-foreground hover:bg-secondary/90 font-display text-xs tracking-wider">
                  <Link to="/subscribe">UPGRADE NOW</Link>
                </Button>
              </div>
            )}
          </div>
        </motion.div>

        {/* Aggregate stats */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="grid grid-cols-3 gap-4"
        >
          <div className="rounded-xl gradient-card border border-border/30 p-4 text-center space-y-1">
            <Play className="mx-auto h-5 w-5 text-primary" />
            <p className="font-display text-2xl font-black text-foreground">
              {stats ? stats.totalPlayed.toLocaleString() : "—"}
            </p>
            <p className="text-[10px] font-display tracking-widest text-muted-foreground">TIMES PLAYED</p>
          </div>

          <div className="rounded-xl gradient-card border border-border/30 p-4 text-center space-y-1">
            <Users className="mx-auto h-5 w-5 text-neon-green" />
            <p className="font-display text-2xl font-black text-foreground">
              {stats ? stats.playingNow : "—"}
            </p>
            <p className="text-[10px] font-display tracking-widest text-muted-foreground">PLAYING NOW</p>
          </div>

          <div className="rounded-xl gradient-card border border-border/30 p-4 text-center space-y-1">
            <div className="flex justify-center gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`h-4 w-4 ${s <= Math.round(game.rating) ? "fill-neon-yellow text-neon-yellow" : "text-muted-foreground/30"}`}
                />
              ))}
            </div>
            <p className="font-display text-2xl font-black text-foreground">{game.rating}</p>
            <p className="text-[10px] font-display tracking-widest text-muted-foreground">RATING</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
