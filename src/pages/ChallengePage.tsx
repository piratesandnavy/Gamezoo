import DuelChat from "@/components/DuelChat";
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
import DuelFaceoff from "@/components/home-pet/DuelFaceoff";
import { canAutoEnterChallenge } from '@/lib/challenge-entry';
import Seo from "@/components/Seo";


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
  const [yourBest, setYourBest] = useState<number | null>(null);

  const autoEntered = useRef(false);
  useEffect(() => {
    if (authLoading || loading || !challenge || autoEntered.current || !canAutoEnterChallenge(challenge, user?.id)) return;
    const available = GAMES.find(g => g.id === challenge.game_id);
    if (!available || available.status === 'vaulted' || available.externalUrl) return;
    autoEntered.current = true;
    const formal = challenge.status === 'accepted' && challenge.opponent_id === user?.id;
    setActiveChallengeId(formal ? challenge.id : null);
    navigate(`/game/${challenge.game_id}`, { replace: true, state: {
      challengeMode: true, challengeId: challenge.id, scoreToBeat: challenge.challenger_score,
      challengerName: challengerProfile?.username || 'Challenger', challengerPet,
      challengerAvatar: challengerProfile?.avatar_url, challengeCountdown: true,
      challengePractice: !formal, anonymousChallenge: !user,
    } });
  }, [authLoading, loading, challenge, user?.id, challengerProfile, challengerPet, navigate]);

  // Viewer's personal best on the challenged game (powers the faceoff card)
  useEffect(() => {
    if (!user || !challenge?.game_id) { setYourBest(null); return; }
    (async () => {
      const { data } = await supabase
        .from("game_sessions")
        .select("score")
        .eq("user_id", user.id)
        .eq("game_id", challenge.game_id)
        .order("score", { ascending: false })
        .limit(1)
        .maybeSingle();
      setYourBest(data?.score ?? null);
    })();
  }, [user, challenge?.game_id]);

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
          supabase.rpc("get_public_profiles", { _ids: [challengeData.challenger_id] }),
          supabase.rpc("get_challenger_pet", { _challenge_id: challengeData.id }),
          supabase.rpc("get_challenge_attempts", { _challenge_id: challengeData.id }),
        ]);
        setChallengerProfile(((profileRes.data as any[]) ?? [])[0] ?? null);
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
        challengerAvatar: challengerProfile?.avatar_url,
        challengeCountdown: true,
      },
    });
  }, [challenge, isAuthenticated, user, acceptChallenge, navigate, challengerProfile, challengerPet]);

  const handlePlayAnonymous = useCallback(() => {
    if (!challenge || !game) return;
    setActiveChallengeId(null);
    // Guests never enroll in a gem wager
    navigate(`/game/${challenge.game_id}`, {
      state: {
        challengeMode: true,
        challengeId: challenge.id,
        scoreToBeat: challenge.challenger_score,
        challengerName: challengerProfile?.username || "Challenger",
        anonymousChallenge: true,
        challengePractice: true,
        challengerPet,
        challengerAvatar: challengerProfile?.avatar_url,
        challengeCountdown: true,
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
      <Seo
        title={`${challengerName} challenges you to ${game?.title || "a duel"}`}
        description={`${challengerName} scored ${scoreToBeat ?? "?"} in ${game?.title || "GameZoo"}. Can you beat it? Accept the 1v1 challenge on GameZoo Central.`}
        path={`/challenge/${challenge.id}`}
      />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md mx-4 space-y-4"
      >
        {/* Challenge Card */}
        <div className="rounded-2xl gradient-card neon-border p-4 text-center space-y-3">
          {/* Header: who + what */}
          <div className="flex items-center gap-3 text-left">
            <Avatar className="h-11 w-11 shrink-0 border-2 border-neon-yellow/30">
              <AvatarImage src={challengerProfile?.avatar_url || undefined} alt={challengerName} />
              <AvatarFallback className="bg-muted text-base font-display">
                {challengerPet?.emoji || challengerName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[10px] tracking-widest text-neon-yellow">1V1 CHALLENGE</p>
              <p className="truncate text-sm text-foreground">
                <span className="font-bold">@{challengerName}</span>
                <span className="text-muted-foreground"> challenges you to </span>
                <span className="font-bold">{game?.emoji} {game?.title || "a game"}</span>
              </p>
              {challenge.wager_label && (
                <p className="truncate text-xs text-accent">Stakes: {challenge.wager_label}</p>
              )}
            </div>
          </div>

          <DuelFaceoff
            challengerName={challengerName}
            challengerPet={challengerPet ?? null}
            scoreToBeat={scoreToBeat}
            yourBest={yourBest}
            isAuthenticated={isAuthenticated}
            trashTalk={challenge.challenger_message}
            wagerGems={challenge.wager_gems}
            action={<>
{/* CTA */}
          {isOwn ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">This is your challenge. Share the link!</p>
              {challenge.challenger_score === null && (
                <Button asChild className="w-full font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30">
                  <Link to={`/game/${challenge.game_id}`} onClick={() => setActiveChallengeId(challenge.id)}>PLAY NOW</Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <Button
                onClick={isAuthenticated ? handleAcceptPlay : handlePlayAnonymous}
                className="w-full py-5 font-display text-sm tracking-wider bg-neon-yellow/20 text-neon-yellow border-2 border-neon-yellow/40 hover:bg-neon-yellow/30 transition-all"
              >
                <Swords className="h-5 w-5 mr-2" />
                ACCEPT CHALLENGE
              </Button>
              {!isAuthenticated && (
                <p className="text-xs text-muted-foreground">
                  No account needed.{" "}
                  <Link
                    to={`/login?redirect=${encodeURIComponent(window.location.pathname)}`}
                    className="text-primary font-medium hover:underline"
                  >
                    Sign in with your pet →
                  </Link>
                </p>
              )}
            </div>
          )}
            </>}
          />
        </div>

        {/* Duel chat — only the two duelists */}
        {isAuthenticated && (isOwn || challenge.opponent_id === user?.id) && challenge.status !== "cancelled" && (
          <DuelChat challengeId={challenge.id} opponentName={isOwn ? undefined : challengerName} />
        )}
        {isAuthenticated && !isOwn && challenge.opponent_id !== user?.id && challenge.status === "open" && (
          <p className="text-center text-xs text-muted-foreground">Accept the challenge to unlock duel chat with @{challengerName}.</p>
        )}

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
