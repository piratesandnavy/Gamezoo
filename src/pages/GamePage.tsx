import { useState, useCallback } from "react";
import { useParams, Navigate, Link } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { GAMES } from "@/lib/games-data";
import { motion } from "framer-motion";
import { ArrowLeft, Lock, Crown, Play, Star, Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import PixelDungeonGame from "@/components/games/PixelDungeonGame";
import NeonRacersGame from "@/components/games/NeonRacersGame";
import SkyWarriorsGame from "@/components/games/SkyWarriorsGame";
import QuizBlitzGame from "@/components/games/QuizBlitzGame";
import BlockBuilderGame from "@/components/games/BlockBuilderGame";
import ShadowQuestGame from "@/components/games/ShadowQuestGame";
import { toast } from "sonner";

import { useGameSession } from "@/hooks/use-game-session";

export interface GameComponentProps {
  gameId: string;
  onGameOver: (score: number, durationSeconds?: number) => void;
}

const GAME_COMPONENTS: Record<string, React.ComponentType<GameComponentProps>> = {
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
  const queryClient = useQueryClient();
  const game = GAMES.find((g) => g.id === gameId);
  const [hoverStar, setHoverStar] = useState(0);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const { saveSession } = useGameSession();

  const handleGameOver = useCallback((score: number, durationSeconds?: number) => {
    if (!gameId) return;
    saveSession({ gameId, score, durationSeconds });
  }, [gameId, saveSession]);

  if (!game) return <Navigate to="/" />;

  // Fetch play stats
  const { data: stats } = useQuery({
    queryKey: ["game-stats", gameId],
    queryFn: async () => {
      const { count } = await supabase
        .from("game_sessions")
        .select("*", { count: "exact", head: true })
        .eq("game_id", gameId!);

      const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { count: activeCount } = await supabase
        .from("game_sessions")
        .select("*", { count: "exact", head: true })
        .eq("game_id", gameId!)
        .gte("played_at", tenMinsAgo);

      return { totalPlayed: count ?? 0 };
    },
  });

  // Fetch leaderboard
  const { data: leaderboard } = useQuery({
    queryKey: ["game-leaderboard", gameId],
    queryFn: async () => {
      const { data } = await supabase
        .from("game_sessions")
        .select("score, user_id, played_at")
        .eq("game_id", gameId!)
        .order("score", { ascending: false })
        .limit(10);

      if (!data || data.length === 0) return [];

      // Fetch usernames
      const userIds = [...new Set(data.map((d) => d.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, username")
        .in("user_id", userIds);

      const nameMap = new Map(profiles?.map((p) => [p.user_id, p.username]) ?? []);

      return data.map((d) => ({
        score: d.score,
        username: nameMap.get(d.user_id) || "Anonymous",
        played_at: d.played_at,
        user_id: d.user_id,
      }));
    },
  });

  // Fetch real ratings
  const { data: ratingData } = useQuery({
    queryKey: ["game-ratings", gameId],
    queryFn: async () => {
      const { data } = await supabase
        .from("game_ratings")
        .select("rating, user_id")
        .eq("game_id", gameId!);

      if (!data || data.length === 0) {
        return { avg: 0, count: 0, userRating: 0 };
      }

      const sum = data.reduce((a, r) => a + r.rating, 0);
      const avg = sum / data.length;
      const userRating = user?.id
        ? data.find((r) => r.user_id === user.id)?.rating ?? 0
        : 0;

      return { avg: Math.round(avg * 10) / 10, count: data.length, userRating };
    },
  });

  // Submit rating
  const rateMutation = useMutation({
    mutationFn: async (rating: number) => {
      if (!user?.id) throw new Error("Not logged in");
      const { error } = await supabase
        .from("game_ratings")
        .upsert(
          { user_id: user.id, game_id: gameId!, rating },
          { onConflict: "user_id,game_id" }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["game-ratings", gameId] });
      toast.success("Rating saved!");
    },
    onError: () => toast.error("Failed to save rating"),
  });

  const canAccess =
    game.tier === "free" ||
    (isAuthenticated && user?.isSubscribed && (
      game.tier === "pro" || (game.tier === "ultra" && user.subscriptionTier === "ultra")
    ));

  const GameComponent = gameId ? GAME_COMPONENTS[gameId] : null;
  const displayRating = ratingData?.avg || 0;
  const voteCount = ratingData?.count || 0;
  const activeStarValue = hoverStar || ratingData?.userRating || 0;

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
              GameComponent ? <GameComponent gameId={gameId!} onGameOver={handleGameOver} /> : <p className="text-muted-foreground text-center">Game loading...</p>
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

          <div
            onClick={() => setShowLeaderboard(true)}
            className="rounded-xl gradient-card border border-border/30 p-4 text-center space-y-1 cursor-pointer hover:border-neon-yellow/40 transition-colors"
          >
            <Crown className="mx-auto h-5 w-5 text-neon-yellow" />
            <p className="font-display text-2xl font-black text-foreground">
              {leaderboard && leaderboard.length > 0 ? leaderboard[0].score.toLocaleString() : "—"}
            </p>
            <p className="text-[10px] font-display tracking-widest text-muted-foreground">HIGH SCORE</p>
          </div>

          <div className="rounded-xl gradient-card border border-border/30 p-4 text-center space-y-1">
            {voteCount === 0 ? (
              <>
                <div className="flex justify-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-4 w-4 transition-colors cursor-pointer ${
                        s <= activeStarValue
                          ? "fill-neon-yellow text-neon-yellow"
                          : "text-muted-foreground/30 hover:text-neon-yellow/50"
                      }`}
                      onMouseEnter={() => isAuthenticated && setHoverStar(s)}
                      onMouseLeave={() => setHoverStar(0)}
                      onClick={() => isAuthenticated && rateMutation.mutate(s)}
                    />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {isAuthenticated ? "Be the first to rate this game!" : "Log in to rate"}
                </p>
                <p className="text-[10px] font-display tracking-widest text-muted-foreground">0 VOTES</p>
              </>
            ) : (
              <>
                <div className="flex justify-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-4 w-4 transition-colors cursor-pointer ${
                        s <= (hoverStar || Math.round(displayRating))
                          ? "fill-neon-yellow text-neon-yellow"
                          : "text-muted-foreground/30 hover:text-neon-yellow/50"
                      }`}
                      onMouseEnter={() => isAuthenticated && setHoverStar(s)}
                      onMouseLeave={() => setHoverStar(0)}
                      onClick={() => isAuthenticated && rateMutation.mutate(s)}
                    />
                  ))}
                </div>
                <p className="font-display text-2xl font-black text-foreground">{displayRating}</p>
                <p className="text-[10px] font-display tracking-widest text-muted-foreground">
                  {voteCount} {voteCount === 1 ? "VOTE" : "VOTES"}
                </p>
              </>
            )}
          </div>
        </motion.div>

        {/* Leaderboard popup */}
        {showLeaderboard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
            onClick={() => setShowLeaderboard(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-md rounded-2xl gradient-card neon-border p-6 space-y-4 mx-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-neon-yellow" />
                  <h2 className="font-display text-lg font-bold tracking-wide text-foreground">LEADERBOARD</h2>
                </div>
                <button onClick={() => setShowLeaderboard(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="h-5 w-5" />
                </button>
              </div>

              {leaderboard && leaderboard.length > 0 ? (
                <div className="space-y-2">
                  {leaderboard.map((entry, i) => (
                    <div
                      key={i}
                      className={`flex items-center gap-3 rounded-lg px-4 py-3 ${
                        i === 0 ? "bg-neon-yellow/10 border border-neon-yellow/20" :
                        i === 1 ? "bg-muted/60 border border-border/30" :
                        i === 2 ? "bg-accent/5 border border-accent/10" :
                        "bg-muted/30"
                      }`}
                    >
                      <span className={`font-display text-sm font-black w-6 text-center ${
                        i === 0 ? "text-neon-yellow" : i === 1 ? "text-foreground" : i === 2 ? "text-accent" : "text-muted-foreground"
                      }`}>
                        {i + 1}
                      </span>
                      <span className="flex-1 text-sm text-foreground truncate">{entry.username}</span>
                      <span className="font-display text-sm font-bold text-foreground">{entry.score.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-6">No scores yet. Be the first to play!</p>
              )}
            </motion.div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
