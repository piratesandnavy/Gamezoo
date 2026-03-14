import { useMyChallenges, type Challenge } from "@/hooks/use-challenge";
import { useAuth } from "@/lib/auth-context";
import { Swords, Clock, Trophy, Gem, Loader2, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { GAMES } from "@/lib/games-data";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

function ChallengeRow({ c, userId }: { c: Challenge; userId: string }) {
  const isChallenger = c.challenger_id === userId;
  const game = GAMES.find((g) => g.id === c.game_id);
  const [opponentName, setOpponentName] = useState<string | null>(null);

  useEffect(() => {
    const otherId = isChallenger ? c.opponent_id : c.challenger_id;
    if (!otherId) return;
    supabase
      .from("profiles")
      .select("username")
      .eq("user_id", otherId)
      .single()
      .then(({ data }) => setOpponentName(data?.username || null));
  }, [c, isChallenger]);

  const myScore = isChallenger ? c.challenger_score : c.opponent_score;
  const theirScore = isChallenger ? c.opponent_score : c.challenger_score;
  const isExpired = new Date(c.expires_at) < new Date() && c.status === "open";
  const won = c.winner_id === userId;
  const lost = c.winner_id !== null && c.winner_id !== userId;
  const tied = c.status === "completed" && c.winner_id === null;

  let statusLabel: string;
  let statusColor: string;
  if (isExpired) { statusLabel = "EXPIRED"; statusColor = "text-muted-foreground"; }
  else if (c.status === "open") { statusLabel = "WAITING"; statusColor = "text-neon-yellow"; }
  else if (c.status === "accepted" && myScore === null) { statusLabel = "YOUR TURN"; statusColor = "text-primary"; }
  else if (c.status === "accepted") { statusLabel = "OPPONENT'S TURN"; statusColor = "text-muted-foreground"; }
  else if (won) { statusLabel = "WON!"; statusColor = "text-neon-green"; }
  else if (lost) { statusLabel = "LOST"; statusColor = "text-destructive"; }
  else if (tied) { statusLabel = "TIE"; statusColor = "text-neon-yellow"; }
  else { statusLabel = c.status.toUpperCase(); statusColor = "text-muted-foreground"; }

  const needsPlay = c.status === "accepted" && myScore === null;

  return (
    <div className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors ${
      needsPlay ? "bg-primary/10 border border-primary/20" : "bg-muted/30 border border-border/20"
    }`}>
      <span className="text-lg">{game?.emoji || "🎮"}</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground truncate">{game?.title || c.game_id}</p>
        <p className="text-[10px] text-muted-foreground font-display tracking-wider">
          vs {opponentName || (c.status === "open" ? "waiting..." : "opponent")} • {c.wager_gems} <Gem className="inline h-2.5 w-2.5" />
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className={`font-display text-[10px] tracking-widest font-bold ${statusColor}`}>{statusLabel}</p>
        {c.status === "completed" && (
          <p className="text-[10px] text-muted-foreground">{myScore ?? "—"} vs {theirScore ?? "—"}</p>
        )}
      </div>
      {needsPlay && (
        <Link to={`/game/${c.game_id}`} className="text-primary hover:text-primary/80 transition-colors">
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export default function ActiveChallenges() {
  const { user } = useAuth();
  const { challenges, loading } = useMyChallenges();

  if (!user) return null;
  if (loading) return (
    <div className="flex items-center justify-center py-6">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  );

  const active = challenges.filter((c) => c.status === "open" || c.status === "accepted");
  const recent = challenges.filter((c) => c.status === "completed").slice(0, 5);

  if (active.length === 0 && recent.length === 0) {
    return (
      <div className="text-center py-4">
        <Swords className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">No challenges yet. Start one from any game!</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {active.length > 0 && (
        <div className="space-y-2">
          <p className="font-display text-[10px] tracking-widest text-neon-yellow flex items-center gap-1">
            <Clock className="h-3 w-3" /> ACTIVE ({active.length})
          </p>
          {active.map((c) => <ChallengeRow key={c.id} c={c} userId={user.id} />)}
        </div>
      )}
      {recent.length > 0 && (
        <div className="space-y-2">
          <p className="font-display text-[10px] tracking-widest text-muted-foreground flex items-center gap-1">
            <Trophy className="h-3 w-3" /> RECENT
          </p>
          {recent.map((c) => <ChallengeRow key={c.id} c={c} userId={user.id} />)}
        </div>
      )}
    </div>
  );
}
