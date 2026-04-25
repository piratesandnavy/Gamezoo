import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";

interface ScoreComparisonProps {
  gameId: string;
  score: number;
}

interface ContextResult {
  personal_best: number;
  world_total_players: number;
  world_beat_players: number;
  world_total_sessions: number;
  category: string;
  category_rank_today: number;
  category_total_today: number;
}

/**
 * Unified score-feedback panel. Renders three lines comparing the
 * user against themselves, the world, and today's category.
 *
 * Mounted inside GameOverScreen for ALL games — same Pixel-Snake-quality
 * end-screen feedback for community games and one-off arcade games alike.
 */
export default function ScoreComparison({ gameId, score }: ScoreComparisonProps) {
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["score-context", gameId, user?.id, score],
    enabled: !!user?.id && score >= 0,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_score_context", {
        _user_id: user!.id,
        _game_id: gameId,
        _score: score,
      });
      if (error) {
        console.warn("score context failed", error);
        return null;
      }
      return data as unknown as ContextResult;
    },
  });

  if (!user?.id) return null;

  if (isLoading) {
    return (
      <div className="space-y-1.5 py-1">
        <div className="h-3 w-3/4 mx-auto bg-muted/30 rounded animate-pulse" />
        <div className="h-3 w-2/3 mx-auto bg-muted/30 rounded animate-pulse" />
      </div>
    );
  }

  if (!data) return null;

  const pb = data.personal_best || 0;
  const isNewPB = score > pb;
  const youVsYou = isNewPB
    ? `🏅 You vs You: NEW BEST · ${score.toLocaleString()}`
    : pb > 0
      ? `🏅 You vs You: ${score.toLocaleString()} (PB ${pb.toLocaleString()} — ${(pb - score).toLocaleString()} to beat)`
      : null;

  const totalP = data.world_total_players || 0;
  const beatP = data.world_beat_players || 0;
  let youVsWorld: string | null = null;
  if (totalP < 10) {
    youVsWorld = `🌱 You're one of the first ${totalP} players — set the bar`;
  } else if (totalP > 0) {
    const pct = Math.round(((totalP - beatP) / totalP) * 100);
    const top = Math.max(1, pct);
    youVsWorld = `👥 You vs World: Top ${top}% (better than ${beatP.toLocaleString()} of ${totalP.toLocaleString()})`;
  }

  const cat = data.category || "Other";
  const catRank = data.category_rank_today || 1;
  const catTotal = data.category_total_today || 0;
  const youVsCategory =
    catTotal > 0
      ? `🎯 You vs ${cat}: #${catRank} of ${catTotal} today`
      : `🎯 First ${cat} score today — you set the pace`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className="space-y-1 rounded-lg border border-border/40 bg-muted/20 px-3 py-2 text-left"
    >
      {youVsYou && (
        <p className="text-[10px] font-display tracking-wide text-foreground/90 truncate">
          {youVsYou}
        </p>
      )}
      {youVsWorld && (
        <p className="text-[10px] font-display tracking-wide text-foreground/80 truncate">
          {youVsWorld}
        </p>
      )}
      <p className="text-[10px] font-display tracking-wide text-muted-foreground truncate">
        {youVsCategory}
      </p>
    </motion.div>
  );
}
