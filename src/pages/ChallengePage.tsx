import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useChallenge, setActiveChallengeId } from "@/hooks/use-challenge";
import { GAMES } from "@/lib/games-data";
import { Swords, Gem, Clock, AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

export default function ChallengePage() {
  const { challengeId } = useParams();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { acceptChallenge } = useChallenge();
  const navigate = useNavigate();

  const [challenge, setChallenge] = useState<any>(null);
  const [challengerName, setChallengerName] = useState("");
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!challengeId) return;
    (async () => {
      // Use service-level read: the viewer might not be the opponent yet, 
      // but they need to see challenge info. We'll read minimal fields via a separate approach.
      // Actually, with RLS, the user can't see the challenge until they're part of it.
      // We need a workaround: use an edge function or make challenges publicly readable.
      // For simplicity, let's try reading — if user is challenger, they can see it.
      // For opponents, they won't be able to read until they accept.
      // Solution: We'll show game info from the URL and ask them to accept blindly, 
      // OR we create a simple function.
      
      // Let's try a direct read first (works if user is challenger)
      const { data, error: fetchErr } = await supabase
        .from("challenges")
        .select("*")
        .eq("id", challengeId)
        .maybeSingle();

      if (data) {
        setChallenge(data);
        // Fetch challenger name
        const { data: p } = await supabase
          .from("profiles")
          .select("username")
          .eq("user_id", data.challenger_id)
          .single();
        setChallengerName(p?.username || "A player");
      } else {
        // User can't see it yet — that's expected for opponents before accepting
        // We'll show a generic accept UI
        setChallenge(null);
      }
      setLoading(false);
    })();
  }, [challengeId, user]);

  if (authLoading || loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-sm mx-4 rounded-2xl gradient-card neon-border p-6 text-center space-y-4">
          <Swords className="h-10 w-10 text-neon-yellow mx-auto" />
          <h1 className="font-display text-xl font-bold tracking-wider text-foreground">CHALLENGE AWAITS!</h1>
          <p className="text-sm text-muted-foreground">Log in to accept this challenge and compete for gems.</p>
          <Button asChild className="w-full font-display text-xs tracking-wider">
            <Link to="/login">LOG IN TO ACCEPT</Link>
          </Button>
        </motion.div>
      </div>
    );
  }

  const handleAccept = async () => {
    if (!challengeId) return;
    setAccepting(true);
    setError(null);
    const success = await acceptChallenge(challengeId);
    if (success) {
      // Refetch to get game_id
      const { data } = await supabase
        .from("challenges")
        .select("game_id")
        .eq("id", challengeId)
        .single();
      if (data) {
        navigate(`/game/${data.game_id}`);
      }
    } else {
      setError("Could not accept challenge. It may have expired or been taken.");
    }
    setAccepting(false);
  };

  // If we have challenge data (user is challenger or already accepted)
  if (challenge) {
    const game = GAMES.find((g) => g.id === challenge.game_id);
    const isExpired = new Date(challenge.expires_at) < new Date() && challenge.status === "open";
    const isOwn = challenge.challenger_id === user?.id;
    const alreadyAccepted = challenge.status !== "open";

    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-sm mx-4 rounded-2xl gradient-card neon-border p-6 text-center space-y-4">
          <span className="text-4xl">{game?.emoji || "🎮"}</span>
          <h1 className="font-display text-xl font-bold tracking-wider text-foreground">{game?.title || "Game Challenge"}</h1>
          
          <div className="rounded-lg bg-neon-yellow/10 border border-neon-yellow/30 p-3 space-y-1">
            <p className="text-xs text-muted-foreground">Challenged by</p>
            <p className="font-display text-sm font-bold text-foreground">@{challengerName}</p>
            <div className="flex items-center justify-center gap-1 text-neon-yellow font-display text-lg font-bold">
              <Gem className="h-5 w-5" /> {challenge.wager_gems} gems each
            </div>
            <p className="text-[10px] text-muted-foreground">Winner takes {challenge.wager_gems * 2} gems!</p>
          </div>

          {isExpired ? (
            <div className="flex items-center gap-2 justify-center text-muted-foreground">
              <Clock className="h-4 w-4" />
              <p className="text-sm">This challenge has expired</p>
            </div>
          ) : isOwn ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">This is your challenge. Share the link with a friend!</p>
              {challenge.challenger_score === null && (
                <Button asChild className="w-full font-display text-xs tracking-wider">
                  <Link to={`/game/${challenge.game_id}`}>PLAY NOW</Link>
                </Button>
              )}
            </div>
          ) : alreadyAccepted ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Challenge already accepted!</p>
              <Button asChild className="w-full font-display text-xs tracking-wider">
                <Link to={`/game/${challenge.game_id}`}>GO TO GAME</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {error && (
                <div className="flex items-center gap-2 text-destructive text-xs">
                  <AlertTriangle className="h-3 w-3" /> {error}
                </div>
              )}
              <Button
                onClick={handleAccept}
                disabled={accepting}
                className="w-full font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30"
              >
                {accepting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Swords className="h-4 w-4 mr-2" />}
                ACCEPT & PLAY FOR {challenge.wager_gems} GEMS
              </Button>
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  // No challenge data visible — opponent hasn't been added yet
  // Show generic accept UI
  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-sm mx-4 rounded-2xl gradient-card neon-border p-6 text-center space-y-4">
        <Swords className="h-10 w-10 text-neon-yellow mx-auto" />
        <h1 className="font-display text-xl font-bold tracking-wider text-foreground">CHALLENGE!</h1>
        <p className="text-sm text-muted-foreground">Someone challenged you to a game! Accept to see the details and compete.</p>
        
        {error && (
          <div className="flex items-center gap-2 text-destructive text-xs justify-center">
            <AlertTriangle className="h-3 w-3" /> {error}
          </div>
        )}

        <Button
          onClick={handleAccept}
          disabled={accepting}
          className="w-full font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30"
        >
          {accepting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Swords className="h-4 w-4 mr-2" />}
          ACCEPT CHALLENGE
        </Button>
      </motion.div>
    </div>
  );
}
