import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useChallenge, setActiveChallengeId, type Challenge } from "@/hooks/use-challenge";
import { GAMES } from "@/lib/games-data";
import { Swords, Gem, Loader2, Trophy, RotateCcw, Share2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { motion, AnimatePresence } from "framer-motion";
import { fireConfetti } from "@/lib/confetti";
import { toast } from "sonner";
import PetShowcasePod from "@/components/home-pet/PetShowcasePod";

function TypewriterLoop({ text, speed = 50, pause = 2000 }: { text: string; speed?: number; pause?: number }) {
  const [displayed, setDisplayed] = useState("");
  const [phase, setPhase] = useState<"typing" | "paused" | "deleting">("typing");
  const idx = useRef(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (phase === "typing") {
      if (idx.current <= text.length) {
        timer = setTimeout(() => {
          setDisplayed(text.slice(0, idx.current));
          idx.current++;
          if (idx.current > text.length) setPhase("paused");
        }, speed);
      }
    } else if (phase === "paused") {
      timer = setTimeout(() => setPhase("deleting"), pause);
    } else {
      if (idx.current > 0) {
        timer = setTimeout(() => {
          idx.current--;
          setDisplayed(text.slice(0, idx.current));
          if (idx.current === 0) setPhase("typing");
        }, speed / 2);
      }
    }
    return () => clearTimeout(timer);
  }, [phase, displayed, text, speed, pause]);

  return (
    <span>
      {displayed}
      <span className="animate-pulse">|</span>
    </span>
  );
}

// We need access to game components — import the map from GamePage
// To avoid circular deps, we duplicate the lazy approach
import React from "react";

// Dynamic game component loader
const GAME_COMPONENTS: Record<string, React.LazyExoticComponent<any>> = {};

// Instead of lazy loading all games, we'll dynamically import GamePage's component map
// We'll use a simpler approach: render game inline via iframe-like approach
// Actually, let's import the game components map directly

type Mode = "landing" | "playing" | "result";

interface Attempt {
  id: string;
  display_name: string;
  score: number;
  played_at: string;
}

export default function ChallengePage() {
  const { challengeId, username, gameSlug } = useParams();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { acceptChallenge } = useChallenge();
  const navigate = useNavigate();

  const [challenge, setChallenge] = useState<any>(null);
  const [challengerProfile, setChallengerProfile] = useState<any>(null);
  const [challengerPet, setChallengerPet] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>("landing");
  const [playerScore, setPlayerScore] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [GameComponent, setGameComponent] = useState<React.ComponentType<any> | null>(null);

  // Resolve challenge from either UUID or username/gameSlug
  useEffect(() => {
    (async () => {
      let challengeData: any = null;

      if (challengeId && !username) {
        // Legacy UUID route
        const { data } = await supabase
          .from("challenges")
          .select("*")
          .eq("id", challengeId)
          .maybeSingle();
        challengeData = data;
      } else if (username && gameSlug) {
        // New vanity route — find by slug pattern
        const { data } = await supabase
          .from("challenges")
          .select("*")
          .like("challenge_slug", `${username}-${gameSlug}-%`)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        challengeData = data;
      }

      if (challengeData) {
        setChallenge(challengeData);

        // Fetch profile, pet, and attempts in parallel
        const [profileRes, petRes, attemptsRes] = await Promise.all([
          supabase.from("profiles").select("username, avatar_url").eq("user_id", challengeData.challenger_id).single(),
          supabase.rpc("get_challenger_pet", { _challenge_id: challengeData.id }),
          supabase.from("challenge_attempts").select("*").eq("challenge_id", challengeData.id).order("score", { ascending: false }).limit(20),
        ]);
        setChallengerProfile(profileRes.data);
        setChallengerPet(petRes.data);
        setAttempts((attemptsRes.data as Attempt[]) || []);

        // Dynamically import the game component
        loadGameComponent(challengeData.game_id);
      }
      setLoading(false);
    })();
  }, [challengeId, username, gameSlug]);

  const loadGameComponent = async (gameId: string) => {
    // Dynamic import based on game ID
    try {
      const module = await import(`../pages/GamePage.tsx`);
      // We can't easily extract the component map, so we'll use a different approach
      // Let's create a lightweight game wrapper
    } catch {
      // fallback
    }
  };

  const game = useMemo(() => {
    if (!challenge) return null;
    return GAMES.find((g) => g.id === challenge.game_id);
  }, [challenge]);

  const handleAcceptPlay = useCallback(async () => {
    if (!challenge) return;

    if (isAuthenticated && user) {
      // Logged-in user: use the formal accept flow if they have gems
      if (challenge.status === "open" && challenge.challenger_id !== user.id) {
        const success = await acceptChallenge(challenge.id);
        if (!success) return;
      }
    }

    // Navigate to game page with challenge context
    setActiveChallengeId(challenge.id);
    navigate(`/game/${challenge.game_id}`, {
      state: {
        challengeMode: true,
        challengeId: challenge.id,
        scoreToBeat: challenge.challenger_score,
        challengerName: challengerProfile?.username || "Challenger",
        challengerPet,
      },
    });
  }, [challenge, isAuthenticated, user, acceptChallenge, navigate, challengerProfile, challengerPet]);

  const handlePlayAnonymous = useCallback(() => {
    if (!challenge || !game) return;
    // For anonymous users, navigate directly to the game
    navigate(`/game/${challenge.game_id}`, {
      state: {
        challengeMode: true,
        challengeId: challenge.id,
        scoreToBeat: challenge.challenger_score,
        challengerName: challengerProfile?.username || "Challenger",
        anonymousChallenge: true,
        challengerPet,
      },
    });
  }, [challenge, game, navigate, challengerProfile, challengerPet]);

  if (authLoading || loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-sm mx-4 rounded-2xl gradient-card neon-border p-6 text-center space-y-4">
          <Swords className="h-10 w-10 text-neon-yellow mx-auto" />
          <h1 className="font-display text-xl font-bold tracking-wider text-foreground">CHALLENGE NOT FOUND</h1>
          <p className="text-sm text-muted-foreground">This challenge doesn't exist or has been removed.</p>
          <Button asChild variant="outline" className="w-full font-display text-xs tracking-wider">
            <Link to="/">BACK TO GAMES</Link>
          </Button>
        </motion.div>
      </div>
    );
  }

  const isOwn = isAuthenticated && challenge.challenger_id === user?.id;
  const challengerName = challengerProfile?.username || "Someone";
  const scoreToBeat = challenge.challenger_score;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md mx-4 space-y-4"
      >
        {/* Challenge Card */}
        <div className="rounded-2xl gradient-card neon-border p-6 text-center space-y-4">
          {/* Challenger info */}
          <div className="flex flex-col items-center gap-2">
            <Avatar className="h-14 w-14 border-2 border-neon-yellow/30">
              <AvatarImage src={challengerProfile?.avatar_url || undefined} alt={challengerName} />
              <AvatarFallback className="bg-muted text-lg font-display">
                {challengerPet?.emoji || challengerName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="text-center">
              <p className="font-display text-sm tracking-wider text-foreground font-bold">@{challengerName}</p>
              <p className="text-[10px] text-muted-foreground">challenges you!</p>
            </div>
          </div>

          {challengerPet?.species && (
            <div className="flex flex-col items-center gap-1">
              <PetShowcasePod
                species={challengerPet.species}
                rarity={challengerPet.rarity}
                mood={challengerPet.mood ?? null}
                size={64}
                look={challengerPet.look ?? undefined}
                stats={{ nourishment: 90, happiness: 90, cleanliness: 90, rest: 90 }}
              />
              <p className="font-display text-[10px] tracking-widest text-secondary">
                {String(challengerPet.name).toUpperCase()} · LV {challengerPet.level ?? 1} · SPECTATING
              </p>
            </div>
          )}

          {/* Trash talk — typewriter loop */}
          {challenge.challenger_message && (
            <p className="text-sm italic text-muted-foreground border-l-2 border-neon-yellow/30 pl-3 glow-border-travel rounded-md py-1 pr-2">
              "<TypewriterLoop text={challenge.challenger_message} />"
            </p>
          )}

          {/* Game info */}
          <div className="space-y-1">
            <span className="text-3xl">{game?.emoji || "🎮"}</span>
            <h1 className="font-display text-lg font-bold tracking-wider text-foreground">{game?.title || "Game Challenge"}</h1>
            <p className="text-xs text-muted-foreground">{game?.description?.slice(0, 80) || ""}</p>
          </div>

          {/* Score to beat */}
          {scoreToBeat != null && (
            <div className="rounded-xl bg-neon-yellow/5 border border-neon-yellow/20 p-4 space-y-1">
              <p className="font-display text-[10px] tracking-widest text-muted-foreground">SCORE TO BEAT</p>
              <p className="font-display text-5xl font-bold text-neon-yellow">{scoreToBeat}</p>
            </div>
          )}

          {/* Wager info */}
          <div className="flex flex-col items-center gap-1.5">
            {challenge.wager_gems > 0 && (
              <span className="flex items-center gap-1 text-neon-yellow font-display text-sm font-bold">
                <Gem className="h-4 w-4" /> {challenge.wager_gems} gems each
              </span>
            )}
            {challenge.wager_gems > 0 && (
              <span className="flex items-center gap-1 text-neon-yellow font-display text-sm font-bold">
                <Trophy className="h-4 w-4" /> Winner takes {challenge.wager_gems * 2} 💎
              </span>
            )}
            {challenge.wager_label && (
              <span className="text-accent text-sm font-display">
                {challenge.wager_label}
              </span>
            )}
          </div>

          {/* CTA */}
          {isOwn ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">This is your challenge. Share the link!</p>
              {challenge.challenger_score === null && (
                <Button asChild className="w-full font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30">
                  <Link to={`/game/${challenge.game_id}`}>PLAY NOW</Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <Button
                onClick={isAuthenticated ? handleAcceptPlay : handlePlayAnonymous}
                className="w-full py-6 font-display text-sm tracking-wider bg-neon-yellow/20 text-neon-yellow border-2 border-neon-yellow/40 hover:bg-neon-yellow/30 hover:scale-[1.02] transition-all"
              >
                <Swords className="h-5 w-5 mr-2" />
                ACCEPT CHALLENGE
              </Button>
              {!isAuthenticated && challenge.wager_gems > 0 && (
                <p className="text-[10px] text-muted-foreground">
                  No account needed to play! Sign up after to save your score.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Public leaderboard */}
        {attempts.length > 0 && (
          <div className="rounded-2xl gradient-card neon-border p-4 space-y-3">
            <h3 className="font-display text-xs tracking-widest text-muted-foreground text-center">
              WHO'S TRIED THIS CHALLENGE
            </h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto scrollbar-hide">
              {attempts.map((a, i) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-lg bg-muted/20 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-display text-muted-foreground w-5 text-right">
                      {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`}
                    </span>
                    <span className="text-foreground">{a.display_name}</span>
                  </div>
                  <span className="font-display font-bold text-neon-yellow">{a.score}</span>
                </div>
              ))}
            </div>
            {scoreToBeat != null && (
              <div className="flex items-center justify-between rounded-lg bg-neon-yellow/10 border border-neon-yellow/20 px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-neon-yellow">⚔️</span>
                  <span className="text-neon-yellow font-bold">@{challengerName} (challenger)</span>
                </div>
                <span className="font-display font-bold text-neon-yellow">{scoreToBeat}</span>
              </div>
            )}
          </div>
        )}

        {/* Back link */}
        <div className="text-center">
          <Link to="/" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
            ← Explore more games on GameZoo
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
