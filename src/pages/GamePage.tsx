import { hatchGoal, type HatchTrial } from '@/lib/hatch-trials';
import type { DifficultyLevel } from '@/hooks/use-difficulty';
import { NO_AUTOSTART_GAMES } from "@/lib/duel-difficulty";
import DragonPlayingBadge from "@/components/home-pet/DragonPlayingBadge";
import React, { useState, useCallback, useRef, useEffect, useMemo, lazy, Suspense } from "react";
import { useParams, Navigate, Link, useLocation, useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { GAMES } from "@/lib/games-data";
import { motion } from "framer-motion";
import { ArrowLeft, Lock, Crown, Play, Star, StarOff, Trophy, X, Maximize2, Zap, Minimize2, Eye, EyeOff, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import ResolutionCard, { type ResolvedChallenge } from "@/components/games/ResolutionCard";
import InlineRatingPopover from "@/components/games/InlineRatingPopover";

import { useIsMobile } from "@/hooks/use-mobile";
import BugReportForm from "@/components/BugReportForm";
import ShareButton from "@/components/ShareButton";
import Seo from "@/components/Seo";
import ChallengeBanner from "@/components/ChallengeBanner";
import PetPerkPill from "@/components/home-pet/PetPerkPill";
import CommunityGameRenderer from "@/components/games/CommunityGameRenderer";
import GameResultBoundary from '@/components/games/GameResultBoundary';

import { useGameSession } from "@/hooks/use-game-session";
import { getActiveChallengeId, setActiveChallengeId, useChallenge } from "@/hooks/use-challenge";
import { useScreenShake } from "@/hooks/use-screen-shake";
import { getDailyChallengeInfo, markDailyComplete } from "@/components/DailyChallenge";
import { getDeviceType } from "@/hooks/use-tesla-input";
import ChallengeCountdown from '@/components/ChallengeCountdown';
import { ChallengeRunProvider, type ChallengeRun } from '@/components/ChallengeRunContext';
import { fireConfetti } from "@/lib/confetti";

export interface GameComponentProps {
  gameId: string;
  onGameOver: (score: number, durationSeconds?: number, isWin?: boolean) => void;
  hatchDifficulty?: DifficultyLevel;
  hatchNoUndo?: boolean;
}

const GAME_COMPONENTS: Record<string, React.LazyExoticComponent<React.ComponentType<GameComponentProps>>> = {
  game1: lazy(() => import("@/components/games/PixelDungeonGame")),
  game2: lazy(() => import("@/components/games/NeonRacersGame")),
  game3: lazy(() => import("@/components/games/SkyWarriorsGame")),
  game4: lazy(() => import("@/components/games/QuizBlitzGame")),
  game5: lazy(() => import("@/components/games/BlockBuilderGame")),
  game6: lazy(() => import("@/components/games/ShadowQuestGame")),
  tetris: lazy(() => import("@/components/games/TetrisGame")),
  minesweeper: lazy(() => import("@/components/games/MinesweeperGame")),
  mahjong: lazy(() => import("@/components/games/MahjongGame")),
  pacman: lazy(() => import("@/components/games/PacManGame")),
  "space-invaders": lazy(() => import("@/components/games/SpaceInvadersGame")),
  "donkey-kong": lazy(() => import("@/components/games/DonkeyKongGame")),
  galaga: lazy(() => import("@/components/games/GalagaGame")),
  frogger: lazy(() => import("@/components/games/FroggerGame")),
  centipede: lazy(() => import("@/components/games/CentipedeGame")),
  asteroids: lazy(() => import("@/components/games/AsteroidsGame")),
  breakout: lazy(() => import("@/components/games/BreakoutGame")),
  pong: lazy(() => import("@/components/games/PongGame")),
  "missile-command": lazy(() => import("@/components/games/MissileCommandGame")),
  qbert: lazy(() => import("@/components/games/QbertGame")),
  "dig-dug": lazy(() => import("@/components/games/DigDugGame")),
  "super-mario": lazy(() => import("@/components/games/SuperMarioGame")),
  snake: lazy(() => import("@/components/games/SnakeGame")),
  bomberman: lazy(() => import("@/components/games/BombermanGame")),
  "duck-hunt": lazy(() => import("@/components/games/DuckHuntGame")),
  pitfall: lazy(() => import("@/components/games/PitfallGame")),
  pinball: lazy(() => import("@/components/games/PinballGame")),
  solitaire: lazy(() => import("@/components/games/SolitaireGame")),
  chess: lazy(() => import("@/components/games/ChessGame")),
  checkers: lazy(() => import("@/components/games/CheckersGame")),
  backgammon: lazy(() => import("@/components/games/BackgammonGame")),
  sudoku: lazy(() => import("@/components/games/SudokuGame")),
  crossword: lazy(() => import("@/components/games/CrosswordGame")),
  "push-the-rock": lazy(() => import("@/components/games/PushTheRockGame")),
  "furious-flings": lazy(() => import("@/components/games/FuriousFlings")),
  "slice-storm": lazy(() => import("@/components/games/SliceStorm")),
  "snip-snack": lazy(() => import("@/components/games/SnipSnack")),
  "garden-guard": lazy(() => import("@/components/games/GardenGuard")),
  "fort-fauna": lazy(() => import("@/components/games/FortFauna")),
  "gem-swap": lazy(() => import("@/components/games/GemSwap")),
  "peg-pop": lazy(() => import("@/components/games/PegPop")),
  "bounce-blitz": lazy(() => import("@/components/games/BounceBlitz")),
  "spiral-drop": lazy(() => import("@/components/games/SpiralDrop")),
  "stack-snap": lazy(() => import("@/components/games/StackSnap")),
  "tower-rise": lazy(() => import("@/components/games/TowerRise")),
  "blade-spin": lazy(() => import("@/components/games/BladeSpin")),
  "color-gate": lazy(() => import("@/components/games/ColorGate")),
  "flap-dash": lazy(() => import("@/components/games/FlapDash")),
  "slide-2048": lazy(() => import("@/components/games/Slide2048")),
  "geo-runner": lazy(() => import("@/components/games/GeoRunner")),
  "beat-block": lazy(() => import("@/components/games/BeatBlock")),
  "hex-spin": lazy(() => import("@/components/games/HexSpin")),
  "sugar-smash": lazy(() => import("@/components/games/SugarSmash")),
  "ruin-dash": lazy(() => import("@/components/games/RuinDash")),
  "rail-rush": lazy(() => import("@/components/games/RailRush")),
  "dungeon-crawl": lazy(() => import("@/components/games/DungeonCrawlGame")),
  "dragons-keep": lazy(() => import("@/components/games/DragonsKeepGame")),
  "loot-labyrinth": lazy(() => import("@/components/games/LootLabyrinthGame")),
  "nitro-sprint": lazy(() => import("@/components/games/NitroSprintGame")),
  "drift-kings": lazy(() => import("@/components/games/DriftKingsGame")),
  "history-hunt": lazy(() => import("@/components/games/HistoryHuntGame")),
  "code-cracker": lazy(() => import("@/components/games/CodeCrackerGame")),
  "zoo-keeper-reborn": lazy(() => import("@/components/games/ZooKeeperRebornGame")),
  "pick-lock": lazy(() => import("@/components/games/PickLockGame")),
  "infinite-button": lazy(() => import("@/components/games/InfiniteButtonGame")),
  "dot-connect": lazy(() => import("@/components/games/DotConnectGame")),
  "sudoflow": lazy(() => import("@/components/games/SudoFlowGame")),
  "pet-spa": lazy(() => import("@/components/games/PetSpaGame")),
  "pixel-pet": lazy(() => import("@/components/games/PixelPetGame")),
  "galaxy-swarm-ultra": lazy(() => import("@/components/games/GalaxySwarmUltraGame")),
};

/* Admin section */
function AdminGameSection({ gameId, gameTitle, isGameHidden, toggleHideMutation, isGameFeatured, toggleFeatureMutation, isGameNsfw, toggleNsfwMutation }: {
  gameId: string; gameTitle: string; isGameHidden: boolean | undefined;
  toggleHideMutation: { mutate: () => void; isPending: boolean };
  isGameFeatured: boolean | undefined;
  toggleFeatureMutation: { mutate: () => void; isPending: boolean };
  isGameNsfw: boolean | undefined;
  toggleNsfwMutation: { mutate: () => void; isPending: boolean };
}) {
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-destructive" />
        <span className="font-display text-xs tracking-wider text-destructive">ADMIN</span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => toggleFeatureMutation.mutate()}
          disabled={toggleFeatureMutation.isPending}
          className={`font-display text-xs tracking-wider gap-1.5 ${
            isGameFeatured
              ? "border-primary/40 text-primary hover:bg-primary/10"
              : "border-muted-foreground/40 text-muted-foreground hover:bg-muted/10"
          }`}
        >
          {isGameFeatured ? <StarOff className="h-3.5 w-3.5" /> : <Star className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isGameFeatured ? "UNFEATURE" : "FEATURE"}</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => toggleHideMutation.mutate()}
          disabled={toggleHideMutation.isPending}
          className={`font-display text-xs tracking-wider gap-1.5 ${
            isGameHidden
              ? "border-primary/40 text-primary hover:bg-primary/10"
              : "border-destructive/40 text-destructive hover:bg-destructive/10"
          }`}
        >
          {isGameHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isGameHidden ? "UNHIDE" : "HIDE"}</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => toggleNsfwMutation.mutate()}
          disabled={toggleNsfwMutation.isPending}
          className={`font-display text-xs tracking-wider gap-1.5 ${
            isGameNsfw
              ? "border-orange-500/40 text-orange-500 hover:bg-orange-500/10"
              : "border-muted-foreground/40 text-muted-foreground hover:bg-muted/10"
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{isGameNsfw ? "REMOVE +18" : "+18"}</span>
        </Button>
      </div>
    </div>
  );
}

export default function GamePage() {
  const { gameId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isDaily = searchParams.get("daily") === "true";
  const dailyInfo = useMemo(() => isDaily ? getDailyChallengeInfo() : null, [isDaily]); // hidden filter applied at selection time in DailyChallenge component
  const openChallenge = location.state?.openChallenge === true;
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const game = GAMES.find((g) => g.id === gameId);
  const challengeRun = useMemo<ChallengeRun | null>(() => {
    const state = location.state;
    if (!state?.challengeMode || !state.challengeId || state.scoreToBeat == null) return null;
    return { id: state.challengeId, target: state.scoreToBeat, challengerName: state.challengerName || 'Challenger', challengerAvatar: state.challengerAvatar, challengerPet: state.challengerPet ?? null, practice: state.challengePractice === true || state.anonymousChallenge === true, url: `https://www.gamezoo.app/challenge/${state.challengeId}` };
  }, [location.state]);
  const [countdownDone, setCountdownDone] = useState(false);
  useEffect(() => { setCountdownDone(false); }, [location.key]);
  const challengeSubmitted = useRef(false);
  useEffect(() => { challengeSubmitted.current = false; }, [challengeRun?.id]);
  const finishCountdown = useCallback(() => {
    setCountdownDone(true);
    if (gameId && NO_AUTOSTART_GAMES.has(gameId)) return;
    window.setTimeout(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true }));
    }, 0);
  }, [gameId]);
  const isCommunityGame = gameId?.startsWith("community-");

  // Fetch community game if needed
  const { data: communityGame } = useQuery({
    queryKey: ["community-game", gameId],
    enabled: isCommunityGame && !!gameId,
    queryFn: async () => {
      const realId = gameId!.replace("community-", "");
      const { data, error } = await supabase
        .from("community_games")
        .select("*")
        .eq("id", realId)
        .eq("status", "approved")
        .single();
      if (error) return null;
      return data;
    },
  });

  // Fetch creator profile for community games
  const { data: creatorProfile } = useQuery({
    queryKey: ["community-game-creator", communityGame?.creator_id],
    enabled: !!communityGame?.creator_id,
    queryFn: async () => {
      const { data } = await supabase.rpc("get_public_profiles", { _ids: [communityGame!.creator_id] });
      return ((data as any[]) ?? [])[0] ?? null;
    },
  });

  // Build a fake game object for community games
  const effectiveGame = game || (communityGame ? {
    id: `community-${communityGame.id}`,
    title: communityGame.title,
    description: communityGame.description,
    genre: communityGame.genre,
    tier: "free" as const,
    playerCount: String(communityGame.plays),
    totalPlays: communityGame.plays,
    rating: 0,
    color: "cyan",
    emoji: communityGame.emoji,
  } : null);
  const [hoverStar, setHoverStar] = useState(0);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showRatingStars, setShowRatingStars] = useState(false);
  const [expandDesc, setExpandDesc] = useState(false);
  const { saveSession } = useGameSession();
  const hatchId = new URLSearchParams(location.search).get('hatch');
  const { data: hatchTrial, isLoading: hatchLoading } = useQuery({
    queryKey: ['hatch-trial-game', hatchId, user?.id],
    enabled: !!hatchId && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('hatch_trials').select('*').eq('id', hatchId ?? '').eq('user_id', user?.id ?? '').is('completed_at', null).maybeSingle();
      if (error) throw error;
      return data as HatchTrial | null;
    },
  });

  const { submitChallengeScore } = useChallenge();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => { if (challengeRun && location.state?.challengeCountdown) setIsFullscreen(true); }, [challengeRun, location.state]);
  // Tablets get mobile-style fullscreen (edge-to-edge, no sidebar)
  const [isMobileFullscreen, setIsMobileFullscreen] = useState(false);
  useEffect(() => {
    const check = () => setIsMobileFullscreen(window.innerWidth < 1024);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  const { shakeClass } = useScreenShake();
  const [resolvedChallenge, setResolvedChallenge] = useState<ResolvedChallenge | null>(null);
  const [showRatingPopover, setShowRatingPopover] = useState(false);

  // Listen for events dispatched from GameOverScreen fullscreen actions
  useEffect(() => {
    const onLeaderboard = () => setShowLeaderboard(true);
    const onRate = () => setShowRatingPopover(true);
    const onShare = () => {
      if (navigator.share) {
        navigator.share({
          title: `${effectiveGame?.title} — GameZoo`,
          url: `${window.location.origin}/game/${gameId}`,
        }).catch(() => {});
      } else {
        navigator.clipboard?.writeText(`${window.location.origin}/game/${gameId}`).catch(() => {});
        toast.success("Link copied!");
      }
    };
    window.addEventListener("open-game-leaderboard", onLeaderboard);
    window.addEventListener("open-game-rating-popover", onRate);
    window.addEventListener("share-game-score", onShare);
    return () => {
      window.removeEventListener("open-game-leaderboard", onLeaderboard);
      window.removeEventListener("open-game-rating-popover", onRate);
      window.removeEventListener("share-game-score", onShare);
    };
  }, [effectiveGame?.title, gameId]);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [gameId]);

  // Escape key exits Tesla mode
  useEffect(() => {
    if (!isFullscreen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); setIsFullscreen(false); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isFullscreen]);

  // Listen for navbar fullscreen toggle
  useEffect(() => {
    const handler = () => setIsFullscreen(prev => !prev);
    window.addEventListener("navbar-fullscreen-toggle", handler);
    return () => window.removeEventListener("navbar-fullscreen-toggle", handler);
  }, []);

  // Broadcast fullscreen state to navbar
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("game-fullscreen-state", { detail: isFullscreen }));
    return () => {
      window.dispatchEvent(new CustomEvent("game-fullscreen-state", { detail: false }));
    };
  }, [isFullscreen]);

  // Lock body scroll in Tesla mode
  useEffect(() => {
    if (isFullscreen) {
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = ""; };
    }
  }, [isFullscreen]);

  // Auto-start: dispatch Space key + click to bypass game start screens
  useEffect(() => {
    const autoStart = (location.state as { autoStart?: boolean })?.autoStart;
    if (!autoStart) return;
    // Clear the state so refreshing doesn't re-trigger
    window.history.replaceState({}, "");
    setIsFullscreen(true);
    // Strategy games with a pre-game difficulty picker keep their setup screen.
    if (gameId && NO_AUTOSTART_GAMES.has(gameId)) return;
    const timer = setTimeout(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true }));
    }, 400);
    return () => clearTimeout(timer);
  }, [gameId, location.state]);

  // Auto-fullscreen on first manual Space start (one-shot)
  const hasEnteredFullscreenRef = useRef(false);
  useEffect(() => {
    hasEnteredFullscreenRef.current = false;
  }, [gameId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && !hasEnteredFullscreenRef.current) {
        hasEnteredFullscreenRef.current = true;
        setIsFullscreen(true);
      }
    };
    const onTouch = () => {
      if (!hasEnteredFullscreenRef.current) {
        hasEnteredFullscreenRef.current = true;
        setIsFullscreen(true);
      }
    };
    const container = scrollContainerRef.current;
    window.addEventListener("keydown", onKey);
    container?.addEventListener("touchstart", onTouch, { once: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      container?.removeEventListener("touchstart", onTouch);
    };
  }, [gameId]);

  const handleGameOver = useCallback(async (score: number, durationSeconds?: number, isWin?: boolean) => {
    if (!gameId) return;
    void saveSession({ gameId, score, durationSeconds, deviceType: getDeviceType(), isWin, metadata: hatchTrial?.game_id === gameId ? { hatch_trial_id: hatchTrial.id, base_difficulty: hatchTrial.difficulty, explicit_win: isWin === true } : undefined }).then((result) => {
      // Broadcast so end screens (skipSave) can show gems/XP without saving twice.
      window.dispatchEvent(new CustomEvent("gamezoo:session-saved", { detail: result }));
    }).catch(() => {});

    // Check if this is a challenge game
    const activeChallengeId = challengeRun ? (challengeSubmitted.current ? null : challengeRun.id) : getActiveChallengeId();
    if (challengeRun && activeChallengeId) challengeSubmitted.current = true;
    if (activeChallengeId && (!user || challengeRun?.practice)) {
      // Guests: record their attempt on the challenge's public scoreboard.
      const { error } = await supabase.rpc("record_challenge_attempt" as any, {
        _challenge_id: activeChallengeId, _score: score, _display_name: user?.username || "Guest",
      });
      if (!error) toast.success(`Your ${score} is on the challenge board!`);
      else toast.error('Your challenge score could not be recorded.');
      setActiveChallengeId(null);
    } else if (activeChallengeId) {
      const result = await submitChallengeScore(activeChallengeId, score);
      if (result) {
        setResolvedChallenge(result as ResolvedChallenge);
      }
    }

    // Check daily challenge completion
    if (isDaily && dailyInfo && score >= dailyInfo.target) {
      markDailyComplete(dailyInfo.storageKey);
      window.dispatchEvent(new CustomEvent("gamezoo:daily-challenge-complete", { detail: {} }));
    }

    // Refresh leaderboard & stats after session save
    setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["game-leaderboard", gameId] });
      queryClient.invalidateQueries({ queryKey: ["game-stats", gameId] });
      // Keep the result and its next actions in view instead of jumping to unrelated statistics.
    }, 500);
  }, [gameId, user, saveSession, queryClient, submitChallengeScore, isDaily, dailyInfo, hatchTrial, challengeRun]);

  // Early returns moved below all hooks to avoid conditional hook calls

  // Fetch play stats
  const { data: stats } = useQuery({
    queryKey: ["game-stats", gameId],
    queryFn: async () => {
      const { data: count } = await supabase.rpc("get_game_play_count", { _game_id: gameId! });
      return { totalPlayed: Number(count ?? 0) };
    },
  });

  // Fetch leaderboard
  const { data: leaderboard } = useQuery({
    queryKey: ["game-leaderboard", gameId],
    queryFn: async () => {
      const { data } = await supabase.rpc("get_game_leaderboard", { _game_id: gameId!, _limit: 10 });

      if (!data || data.length === 0) return { top: [], currentUserEntry: null };

      const top = (data as any[]).map((d) => ({
        score: d.score,
        username: d.username || "Anonymous",
        avatar_url: d.avatar_url || null,
        played_at: d.played_at,
        user_id: d.user_id,
      }));

      const currentUserId = (await supabase.auth.getUser()).data.user?.id;
      let currentUserEntry: { rank: number; score: number; username: string; avatar_url: string | null; user_id: string } | null = null;

      if (currentUserId && !top.some((e) => e.user_id === currentUserId)) {
        const { data: mine } = await supabase.rpc("get_my_game_rank", { _game_id: gameId! });
        const m = mine as { score: number; rank: number } | null;
        if (m) {
          const { data: userProfile } = await supabase
            .from("profiles")
            .select("username, avatar_url")
            .eq("user_id", currentUserId)
            .single();

          currentUserEntry = {
            rank: m.rank,
            score: m.score,
            username: userProfile?.username || "You",
            avatar_url: userProfile?.avatar_url || null,
            user_id: currentUserId,
          };
        }
      }

      return { top, currentUserEntry };
    },
  });

  // Fetch real ratings
  const { data: ratingData } = useQuery({
    queryKey: ["game-ratings", gameId],
    queryFn: async () => {
      const [{ data: summary }, mine] = await Promise.all([
        supabase.rpc("get_game_rating_summary", { _game_id: gameId! }),
        user?.id
          ? supabase.from("game_ratings").select("rating").eq("game_id", gameId!).eq("user_id", user.id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      const s = (summary ?? {}) as { avg?: number; count?: number };
      return { avg: Number(s.avg ?? 0), count: Number(s.count ?? 0), userRating: (mine as any)?.data?.rating ?? 0 };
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
      import("@/hooks/use-quest-tracker").then(({ emitQuestComplete }) =>
        emitQuestComplete("rung8_civic"),
      ).catch(() => {});
    },
    onError: () => toast.error("Failed to save rating"),
  });

  // Admin check
  const { data: isAdmin } = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .eq("role", "admin")
        .maybeSingle();
      return !!data;
    },
  });

  // Hidden status for this game
  const { data: isGameHidden } = useQuery({
    queryKey: ["hidden-game", gameId],
    enabled: !!gameId,
    queryFn: async () => {
      const { data } = await supabase
        .from("hidden_games")
        .select("id")
        .eq("game_id", gameId!)
        .maybeSingle();
      return !!data;
    },
  });

  const toggleHideMutation = useMutation({
    mutationFn: async () => {
      if (isGameHidden) {
        const { error } = await supabase
          .from("hidden_games")
          .delete()
          .eq("game_id", gameId!);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("hidden_games")
          .insert({ game_id: gameId!, hidden_by: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hidden-game", gameId] });
      queryClient.invalidateQueries({ queryKey: ["hidden-games-list"] });
      toast.success(isGameHidden ? "Game is now visible" : "Game is now hidden");
    },
    onError: () => toast.error("Failed to update visibility"),
  });

  // Featured status for this game
  const { data: isGameFeatured } = useQuery({
    queryKey: ["featured-game", gameId],
    enabled: !!gameId,
    queryFn: async () => {
      const { data } = await supabase
        .from("featured_games")
        .select("id")
        .eq("game_id", gameId!)
        .maybeSingle();
      return !!data;
    },
  });

  const toggleFeatureMutation = useMutation({
    mutationFn: async () => {
      if (isGameFeatured) {
        const { error } = await supabase
          .from("featured_games")
          .delete()
          .eq("game_id", gameId!);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("featured_games")
          .insert({ game_id: gameId!, featured_by: user!.id, sort_order: 0 });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["featured-game", gameId] });
      queryClient.invalidateQueries({ queryKey: ["featured-games"] });
      toast.success(isGameFeatured ? "Game unfeatured" : "Game featured!");
    },
    onError: () => toast.error("Failed to update featured status"),
  });

  // NSFW status for this game
  const { data: isGameNsfw } = useQuery({
    queryKey: ["nsfw-game", gameId],
    enabled: !!gameId,
    queryFn: async () => {
      const { data } = await supabase.rpc("get_nsfw_game_ids");
      return ((data as string[] | null) ?? []).includes(gameId!);
    },
  });

  const toggleNsfwMutation = useMutation({
    mutationFn: async () => {
      if (isGameNsfw) {
        const { error } = await supabase.from("nsfw_games").delete().eq("game_id", gameId!);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("nsfw_games").insert({ game_id: gameId!, flagged_by: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["nsfw-game", gameId] });
      queryClient.invalidateQueries({ queryKey: ["nsfw-games"] });
      toast.success(isGameNsfw ? "+18 flag removed" : "Marked as +18");
    },
    onError: () => toast.error("Failed to update +18 status"),
  });

  // No early returns — keep hook count stable across renders
  if (!effectiveGame && !isCommunityGame) return <Navigate to="/" />;

  const canAccess = effectiveGame
    ? effectiveGame.tier === "free" ||
      (isAuthenticated && user?.isSubscribed && (
        effectiveGame.tier === "pro" || (effectiveGame.tier === "ultra" && user.subscriptionTier === "ultra")
      ))
    : false;

  const GameComponent = gameId ? GAME_COMPONENTS[gameId] : null;
  const displayRating = ratingData?.avg || 0;
  const voteCount = ratingData?.count || 0;
  const activeStarValue = hoverStar || ratingData?.userRating || 0;

  // Loading state for community games while data is being fetched
  if (!effectiveGame) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div ref={scrollContainerRef} className="h-[calc(100vh-4rem)] overflow-y-auto scrollbar-none">
      <Seo
        title={effectiveGame.title}
        description={`Play ${effectiveGame.title} on GameZoo Central — ${(effectiveGame.description || "beat your friends' scores, earn gems, and level up your pet.").slice(0, 140)}`}
        path={`/game/${effectiveGame.id}`}
      />
      <div className="container max-w-lg md:max-w-3xl lg:max-w-5xl flex flex-col py-3 gap-3">
        {/* Compact header row */}
        <div className="flex items-center gap-3">
          <button onClick={() => window.history.length > 2 ? navigate(-1) : navigate('/')} className="shrink-0 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="text-2xl">{effectiveGame.emoji}</span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-base font-black tracking-wide text-foreground truncate">{effectiveGame.title}</h1>
            <p
              className={`text-xs text-muted-foreground cursor-pointer transition-all ${expandDesc ? '' : 'truncate'}`}
              onClick={() => setExpandDesc(!expandDesc)}
            >
              {effectiveGame.description}
            </p>
          </div>
        </div>

        {/* Companion perk pill */}
        <PetPerkPill gameId={effectiveGame.id} />
        <DragonPlayingBadge gameId={effectiveGame.id} />

        {/* Challenge banner */}
        <ChallengeBanner />

        {/* Daily challenge banner */}
        {isDaily && dailyInfo && (
          <div className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="font-display text-[10px] tracking-[0.2em] text-accent">📅 DAILY CHALLENGE</span>
              <span className="text-xs text-muted-foreground">Score min {dailyInfo.target} to WIN!</span>
            </div>
            {dailyInfo.completed && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 h-7 px-3 text-[10px] font-display tracking-widest border-neon-green/40 text-neon-green hover:bg-neon-green/10"
                onClick={(e) => {
                  e.preventDefault();
                  if (!isAuthenticated) {
                    toast("Sign in to claim your reward 🎁", { action: { label: "Sign in", onClick: () => { window.location.href = "/login"; } } });
                    return;
                  }
                  const claimKey = `${dailyInfo.storageKey}_claimed`;
                  if (localStorage.getItem(claimKey)) {
                    toast.info("Already claimed today's reward!");
                    return;
                  }
                  localStorage.setItem(claimKey, "true");
                  fireConfetti();
                  toast.success("🎁 +10 Gems! Daily reward claimed!");
                }}
              >
                🎁 CLAIM
              </Button>
            )}
          </div>
        )}

        {/* Inline stats bar */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg bg-muted/40 px-3 py-1.5">
            <Play className="h-3.5 w-3.5 text-primary" />
            <span className="font-display text-xs font-bold text-foreground">
              {stats ? stats.totalPlayed.toLocaleString() : "—"}
            </span>
            <span className="text-[9px] text-muted-foreground font-display">played</span>
          </div>

          <div
            onClick={() => setShowLeaderboard(true)}
            className="flex items-center gap-1.5 rounded-lg bg-muted/40 px-3 py-1.5 cursor-pointer hover:bg-neon-yellow/10 transition-colors"
          >
            <Trophy className="h-3.5 w-3.5 text-neon-yellow" />
            <span className="font-display text-xs font-bold text-foreground">
              {leaderboard && leaderboard.top.length > 0 ? leaderboard.top[0].score.toLocaleString() : "—"}
            </span>
            <span className="text-[9px] text-muted-foreground font-display">PTS</span>
          </div>

          <div className="flex items-center gap-0.5 ml-auto">
            {voteCount > 0 || showRatingStars ? (
              <>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-3.5 w-3.5 transition-colors cursor-pointer ${
                      s <= (hoverStar || (voteCount > 0 ? Math.round(displayRating) : activeStarValue))
                        ? "fill-neon-yellow text-neon-yellow"
                        : "text-muted-foreground/30 hover:text-neon-yellow/50"
                    }`}
                    onMouseEnter={() => isAuthenticated && setHoverStar(s)}
                    onMouseLeave={() => setHoverStar(0)}
                    onClick={() => isAuthenticated && rateMutation.mutate(s)}
                  />
                ))}
                {voteCount > 0 && (
                  <span className="text-[10px] text-muted-foreground ml-1 font-display">
                    {displayRating}
                  </span>
                )}
              </>
            ) : (
              <button
                onClick={() => setShowRatingStars(true)}
                className="text-[10px] text-muted-foreground font-display hover:text-neon-yellow transition-colors flex items-center gap-1"
              >
                <Star className="h-3 w-3" /> Be the first to rate!
              </button>
            )}
          </div>
        </div>

        {/* Game area — CSS-driven fullscreen / focus mode (no remount of game subtree) */}
        {/* Fullscreen overlay backdrop with smooth fade — always rendered to avoid mount/unmount flash */}
        <div
          className={`fixed inset-0 top-16 z-40 bg-background/95 backdrop-blur-sm transition-opacity duration-150 ease-out ${
            isFullscreen && canAccess && (GameComponent || (isCommunityGame && communityGame))
              ? "opacity-100 pointer-events-auto"
              : "opacity-0 pointer-events-none"
          }`}
          aria-hidden="true"
        />

        <div
          className={`game-canvas ${
            isFullscreen && canAccess && (GameComponent || (isCommunityGame && communityGame))
              ? "fixed inset-0 top-16 z-50 flex pointer-events-none touch-none"
              : ""
          }`}
          style={{
            transform: isFullscreen ? "translateZ(0)" : undefined,
            willChange: isFullscreen ? "transform" : undefined,
          }}
          onContextMenu={e => e.preventDefault()}
        >
          {/* Game board container */}
          <div className={
            isFullscreen && canAccess && (GameComponent || (isCommunityGame && communityGame))
              ? "flex-1 min-w-0 flex items-center justify-center p-4 pointer-events-auto"
              : ""
          }>
            <div className={isFullscreen && canAccess && (GameComponent || (isCommunityGame && communityGame)) ? "relative h-full w-full flex items-center justify-center" : "relative flex-1 min-h-0 flex flex-col"}>
              {/* Exit fullscreen button removed — navbar handles toggle */}
              <motion.div
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                className={`${shakeClass} ${
                  isFullscreen && canAccess && (GameComponent || (isCommunityGame && communityGame))
                    ? isMobileFullscreen
                      ? "h-full w-full rounded-none overflow-hidden flex flex-col relative bg-background"
                      : "h-[calc(100vh-6rem)] w-auto aspect-square max-w-full rounded-xl gradient-card neon-border overflow-hidden flex flex-col relative"
                    : "flex-1 min-h-0 rounded-xl gradient-card neon-border overflow-hidden flex flex-col relative"
                }`}
                style={{
                  transform: isFullscreen ? "translateZ(0)" : undefined,
                  willChange: isFullscreen ? "transform" : undefined,
                  transition: "background-color 150ms ease-out",
                }}
              >
                {/* Fullscreen enter button removed — use navbar icon instead */}
                {challengeRun && <p className="shrink-0 px-3 py-2 font-display text-xs text-center text-neon-yellow break-words">BEAT {challengeRun.challengerName} · {challengeRun.target.toLocaleString()}</p>}
                <ChallengeRunProvider run={challengeRun}>
                <div className="flex-1 min-h-0 p-3 flex flex-col items-center justify-center">
                  {canAccess ? (
                    isCommunityGame && communityGame ? (
                      <GameResultBoundary key={gameId} gameId={gameId ?? ''} onGameOver={handleGameOver}>{finish => <CommunityGameRenderer htmlCode={communityGame.html_code} onGameOver={finish} creatorUsername={creatorProfile?.username} title={communityGame.title} />}</GameResultBoundary>
                    ) : GameComponent ? (
                      <Suspense fallback={<p className="text-muted-foreground text-center py-8">Loading game…</p>}>
                        {hatchId && (hatchLoading || !hatchTrial || hatchTrial.game_id !== gameId) ? <p className="text-sm text-muted-foreground">{hatchLoading ? 'Loading hatch trial…' : 'This hatch trial is unavailable. Return to your habitat.'}</p> : <>
                          {hatchTrial && <p className="mb-2 font-display text-xs text-primary">🥚 {hatchGoal(hatchTrial)} · {hatchTrial.difficulty.toUpperCase()}</p>}
                          <GameResultBoundary key={gameId} gameId={gameId ?? ''} onGameOver={handleGameOver}>{finish => <GameComponent gameId={gameId ?? ''} onGameOver={finish} hatchDifficulty={hatchTrial?.difficulty} hatchNoUndo={hatchTrial?.rarity === 'legendary'} />}</GameResultBoundary>
                          {challengeRun && location.state?.challengeCountdown && !countdownDone && <ChallengeCountdown run={challengeRun} onComplete={finishCountdown} />}
                        </>}
                      </Suspense>
                    ) : (
                      <p className="text-muted-foreground text-center py-8">Game loading...</p>
                    )
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full gap-3">
                      <Lock className="h-8 w-8 text-destructive" />
                      <p className="font-display text-sm tracking-wider text-destructive">SUBSCRIPTION REQUIRED</p>
                      <p className="text-sm text-muted-foreground text-center">
                        This game requires a <span className="text-secondary font-medium">{effectiveGame.tier.toUpperCase()}</span> subscription.
                      </p>
                      <Button asChild className="bg-secondary text-secondary-foreground hover:bg-secondary/90 font-display text-xs tracking-wider">
                        <Link to="/subscribe">UPGRADE NOW</Link>
                      </Button>
                    </div>
                  )}
                </div>
                </ChallengeRunProvider>
              </motion.div>
            </div>
          </div>

          {/* Desktop sidebar in fullscreen mode */}
          {isFullscreen && !isMobileFullscreen && canAccess && GameComponent && (
            <div className="flex-1 min-w-0 flex flex-col gap-3 p-4 items-center justify-center overflow-y-auto pointer-events-auto max-w-sm mx-auto">
              <div className="rounded-xl gradient-card neon-border p-4 pt-8 text-center space-y-3 relative w-full">
                <span className="text-4xl absolute -top-6 left-1/2 -translate-x-1/2">{effectiveGame.emoji}</span>
                <Link
                  to="/#continue-playing"
                  className="absolute top-2 left-2 text-muted-foreground hover:text-foreground transition-colors"
                  title="Back to Games"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Link>
                <p className="font-display text-sm font-bold tracking-wider text-foreground">{effectiveGame.title}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{effectiveGame.description}</p>
                <div className="flex items-center justify-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Play className="h-3 w-3 text-primary" /> {stats?.totalPlayed?.toLocaleString() ?? "0"} <span className="text-[9px] font-display">played</span></span>
                  <span className="flex items-center gap-1 cursor-pointer hover:text-neon-yellow transition-colors" onClick={() => setShowLeaderboard(true)}><Trophy className="h-3 w-3 text-neon-yellow" /> {leaderboard?.top?.[0]?.score?.toLocaleString() ?? "—"} <span className="text-[9px] font-display">PTS</span></span>
                </div>
                <div className="flex items-center justify-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 transition-colors cursor-pointer ${
                        s <= (hoverStar || (voteCount > 0 ? Math.round(displayRating) : activeStarValue))
                          ? "fill-neon-yellow text-neon-yellow"
                          : "text-muted-foreground/30 hover:text-neon-yellow/50"
                      }`}
                      onMouseEnter={() => isAuthenticated && setHoverStar(s)}
                      onMouseLeave={() => setHoverStar(0)}
                      onClick={() => isAuthenticated && rateMutation.mutate(s)}
                    />
                  ))}
                  {voteCount > 0 && (
                    <span className="text-[10px] text-muted-foreground ml-1 font-display">{displayRating}</span>
                  )}
                </div>
              </div>
              <ShareButton gameTitle={effectiveGame.title} gameId={effectiveGame.id} autoOpenChallenge={openChallenge} />
              <BugReportForm defaultGameName={effectiveGame.title} />
            </div>
          )}
        </div>

        {/* Share & Bug Report */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 min-w-0">
            <ShareButton gameTitle={effectiveGame.title} gameId={effectiveGame.id} autoOpenChallenge={openChallenge} />
          </div>
          <div className="flex-1 min-w-0">
            <BugReportForm defaultGameName={effectiveGame.title} />
          </div>
        </div>

        {/* Admin Controls */}
        {isAdmin && (
          <AdminGameSection gameId={gameId!} gameTitle={effectiveGame.title} isGameHidden={isGameHidden} toggleHideMutation={toggleHideMutation} isGameFeatured={isGameFeatured} toggleFeatureMutation={toggleFeatureMutation} isGameNsfw={isGameNsfw} toggleNsfwMutation={toggleNsfwMutation} />
        )}
      </div>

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

            {leaderboard && leaderboard.top.length > 0 ? (
              <div className="space-y-2">
                {leaderboard.top.map((entry, i) => (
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
                    <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
                      {entry.avatar_url ? (
                        <img src={entry.avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="font-display text-xs font-bold text-muted-foreground">
                          {entry.username?.charAt(0)?.toUpperCase() || "?"}
                        </span>
                      )}
                    </div>
                    <span className="flex-1 text-sm text-foreground truncate">{entry.username}</span>
                    <span className="font-display text-sm font-bold text-foreground">{entry.score.toLocaleString()}</span>
                  </div>
                ))}

                {/* Current user's rank if not in top 10 */}
                {leaderboard.currentUserEntry && (
                  <>
                    <div className="flex items-center gap-2 py-1">
                      <div className="flex-1 border-t border-dashed border-muted-foreground/30" />
                      <span className="text-[10px] text-muted-foreground font-display">YOUR RANK</span>
                      <div className="flex-1 border-t border-dashed border-muted-foreground/30" />
                    </div>
                    <div className="flex items-center gap-3 rounded-lg px-4 py-3 bg-primary/10 border border-primary/20">
                      <span className="font-display text-sm font-black w-6 text-center text-primary">
                        {leaderboard.currentUserEntry.rank}
                      </span>
                      <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
                        {leaderboard.currentUserEntry.avatar_url ? (
                          <img src={leaderboard.currentUserEntry.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="font-display text-xs font-bold text-muted-foreground">
                            {leaderboard.currentUserEntry.username?.charAt(0)?.toUpperCase() || "?"}
                          </span>
                        )}
                      </div>
                      <span className="flex-1 text-sm text-primary font-medium truncate">{leaderboard.currentUserEntry.username}</span>
                      <span className="font-display text-sm font-bold text-primary">{leaderboard.currentUserEntry.score.toLocaleString()}</span>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-6">No scores yet. Be the first to play!</p>
            )}
          </motion.div>
        </motion.div>
      )}
      {resolvedChallenge && (
        <ResolutionCard challenge={resolvedChallenge} onClose={() => setResolvedChallenge(null)} />
      )}

      {/* Floating X button in fullscreen */}
      {isFullscreen && (
        <button
          onClick={() => window.dispatchEvent(new CustomEvent("navbar-fullscreen-toggle"))}
          className="fixed top-20 right-4 z-[60] hidden h-9 w-9 items-center justify-center rounded-full border border-border/40 bg-background/80 text-muted-foreground backdrop-blur-sm transition-all hover:border-primary/40 hover:text-foreground sm:flex"
          title="Exit Fullscreen"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      <InlineRatingPopover
        open={showRatingPopover}
        onClose={() => setShowRatingPopover(false)}
        currentRating={ratingData?.userRating || 0}
        onRate={(r) => isAuthenticated && rateMutation.mutate(r)}
      />
    </div>
  );
}
