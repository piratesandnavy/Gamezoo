import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useChallenge, setActiveChallengeId } from "@/hooks/use-challenge";
import { GAMES } from "@/lib/games-data";
import { Swords, Gem, Clock, AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

function CountdownTimer({ expiresAt }: { expiresAt: string }) {
  const [remaining, setRemaining] = useState("");

  useEffect(() => {
    const update = () => {
      const diff = new Date(expiresAt).getTime() - Date.now();
      if (diff <= 0) { setRemaining("Expired"); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setRemaining(`${h}h ${m}m ${s}s`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  return (
    <span className="flex items-center gap-1 text-muted-foreground font-display text-xs">
      <Clock className="h-3 w-3" /> {remaining}
    </span>
  );
}

export default function ChallengePage() {
  const { challengeId } = useParams();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { acceptChallenge } = useChallenge();
  const navigate = useNavigate();

  const [challenge, setChallenge] = useState<any>(null);
  const [challengerProfile, setChallengerProfile] = useState<any>(null);
  const [challengerPet, setChallengerPet] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!challengeId) return;
    (async () => {
      const { data } = await supabase
        .from("challenges")
        .select("*")
        .eq("id", challengeId)
        .maybeSingle();

      if (data) {
        setChallenge(data);
        // Fetch challenger profile + pet in parallel
        const [profileRes, petRes] = await Promise.all([
          supabase.from("profiles").select("username, avatar_url").eq("user_id", data.challenger_id).single(),
          supabase.from("home_pets").select("emoji, name, species").eq("user_id", data.challenger_id).maybeSingle(),
        ]);
        setChallengerProfile(profileRes.data);
        setChallengerPet(petRes.data);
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

  // Not logged in — sign up CTA
  if (!isAuthenticated) {
    const game = challenge ? GAMES.find((g) => g.id === challenge.game_id) : null;
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-sm mx-4 rounded-2xl gradient-card neon-border p-6 text-center space-y-4">
          {/* Pet sticker if available */}
          {challengerPet && (
            <div className="text-5xl">{challengerPet.emoji}</div>
          )}
          
          {challenge?.challenger_message && (
            <p className="text-sm italic text-muted-foreground">"{challenge.challenger_message}"</p>
          )}
          
          <p className="text-xs text-muted-foreground">
            — from <span className="text-foreground font-bold">@{challengerProfile?.username || "a player"}</span>
          </p>

          {challenge?.challenger_score != null && (
            <div className="space-y-1">
              <p className="font-display text-[10px] tracking-widest text-muted-foreground">BEAT THIS SCORE</p>
              <p className="font-display text-4xl font-bold text-neon-yellow">{challenge.challenger_score}</p>
              {game && <p className="text-xs text-muted-foreground">in {game.title}</p>}
            </div>
          )}

          {challenge && (
            <div className="flex items-center justify-center gap-3 text-sm">
              <span className="flex items-center gap-1 text-neon-yellow font-display font-bold">
                <Gem className="h-4 w-4" /> {challenge.wager_gems} each
              </span>
              <CountdownTimer expiresAt={challenge.expires_at} />
            </div>
          )}

          <div className="space-y-2">
            <Button asChild className="w-full font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30">
              <Link to="/login">SIGN UP TO ACCEPT</Link>
            </Button>
            <p className="text-[10px] text-muted-foreground">Already have an account? <Link to="/login" className="text-primary underline">Log in</Link></p>
          </div>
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

  // We have challenge data
  if (challenge) {
    const game = GAMES.find((g) => g.id === challenge.game_id);
    const isExpired = new Date(challenge.expires_at) < new Date() && challenge.status === "open";
    const isOwn = challenge.challenger_id === user?.id;
    const alreadyAccepted = challenge.status !== "open";

    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-sm mx-4 rounded-2xl gradient-card neon-border p-6 text-center space-y-4">
          
          {/* Pet sticker */}
          {challengerPet && (
            <div className="text-5xl">{challengerPet.emoji}</div>
          )}

          {/* Trash talk */}
          {challenge.challenger_message && (
            <p className="text-sm italic text-muted-foreground">"{challenge.challenger_message}"</p>
          )}

          <p className="text-xs text-muted-foreground">
            — from <span className="text-foreground font-bold">@{challengerProfile?.username || "a player"}</span>
          </p>

          {/* Score to beat */}
          {challenge.challenger_score != null && (
            <div className="space-y-1">
              <p className="font-display text-[10px] tracking-widest text-muted-foreground">BEAT THIS SCORE</p>
              <p className="font-display text-4xl font-bold text-neon-yellow">{challenge.challenger_score}</p>
              {game && <p className="text-xs text-muted-foreground">in {game.title} {game.emoji}</p>}
            </div>
          )}

          {!challenge.challenger_score && (
            <div>
              <span className="text-4xl">{game?.emoji || "🎮"}</span>
              <h1 className="font-display text-xl font-bold tracking-wider text-foreground mt-1">{game?.title || "Game Challenge"}</h1>
            </div>
          )}

          {/* Stakes + countdown */}
          <div className="rounded-lg bg-neon-yellow/10 border border-neon-yellow/30 p-3 flex items-center justify-between">
            <span className="flex items-center gap-1 text-neon-yellow font-display text-sm font-bold">
              <Gem className="h-4 w-4" /> {challenge.wager_gems} gems each
            </span>
            {!isExpired && challenge.status === "open" && (
              <CountdownTimer expiresAt={challenge.expires_at} />
            )}
          </div>
          <p className="text-[10px] text-muted-foreground">Winner takes {challenge.wager_gems * 2} 💎</p>

          {/* Actions */}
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
              <Button
                onClick={() => navigate("/")}
                variant="ghost"
                className="w-full font-display text-[10px] tracking-widest text-muted-foreground"
              >
                DECLINE
              </Button>
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  // No challenge data visible — opponent hasn't been added yet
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
