import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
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

import PixelDungeonGame from "@/components/games/PixelDungeonGame";
import NeonRacersGame from "@/components/games/NeonRacersGame";
import SkyWarriorsGame from "@/components/games/SkyWarriorsGame";
import QuizBlitzGame from "@/components/games/QuizBlitzGame";
import BlockBuilderGame from "@/components/games/BlockBuilderGame";
import ShadowQuestGame from "@/components/games/ShadowQuestGame";
import TetrisGame from "@/components/games/TetrisGame";
import MinesweeperGame from "@/components/games/MinesweeperGame";
import MahjongGame from "@/components/games/MahjongGame";
import PacManGame from "@/components/games/PacManGame";
import SpaceInvadersGame from "@/components/games/SpaceInvadersGame";
import DonkeyKongGame from "@/components/games/DonkeyKongGame";
import GalagaGame from "@/components/games/GalagaGame";
import FroggerGame from "@/components/games/FroggerGame";
import CentipedeGame from "@/components/games/CentipedeGame";
import AsteroidsGame from "@/components/games/AsteroidsGame";
import BreakoutGame from "@/components/games/BreakoutGame";
import PongGame from "@/components/games/PongGame";
import MissileCommandGame from "@/components/games/MissileCommandGame";
import QbertGame from "@/components/games/QbertGame";
import DigDugGame from "@/components/games/DigDugGame";
import SuperMarioGame from "@/components/games/SuperMarioGame";
import SnakeGame from "@/components/games/SnakeGame";
import BombermanGame from "@/components/games/BombermanGame";
import DuckHuntGame from "@/components/games/DuckHuntGame";
import PitfallGame from "@/components/games/PitfallGame";
import PinballGame from "@/components/games/PinballGame";
import SolitaireGame from "@/components/games/SolitaireGame";
import ChessGame from "@/components/games/ChessGame";
import CheckersGame from "@/components/games/CheckersGame";
import BackgammonGame from "@/components/games/BackgammonGame";
import SudokuGame from "@/components/games/SudokuGame";
import CrosswordGame from "@/components/games/CrosswordGame";
import PushTheRockGame from "@/components/games/PushTheRockGame";
import FuriousFlings from "@/components/games/FuriousFlings";
import CannonCritters from "@/components/games/CannonCritters";
import ScribbleLeap from "@/components/games/ScribbleLeap";
import SkyHopper from "@/components/games/SkyHopper";
import SliceStorm from "@/components/games/SliceStorm";
import ChopBlitz from "@/components/games/ChopBlitz";
import SnipSnack from "@/components/games/SnipSnack";
import ThreadDrop from "@/components/games/ThreadDrop";
import GardenGuard from "@/components/games/GardenGuard";
import FortFauna from "@/components/games/FortFauna";
import HillGlider from "@/components/games/HillGlider";
import WaveRider from "@/components/games/WaveRider";
import OfficeToss from "@/components/games/OfficeToss";
import DartFling from "@/components/games/DartFling";
import GemSwap from "@/components/games/GemSwap";
import CrystalChain from "@/components/games/CrystalChain";
import PegPop from "@/components/games/PegPop";
import BounceBlitz from "@/components/games/BounceBlitz";
import SpiralDrop from "@/components/games/SpiralDrop";
import RingFall from "@/components/games/RingFall";
import StackSnap from "@/components/games/StackSnap";
import TowerRise from "@/components/games/TowerRise";
import TowerRise2 from "@/components/games/TowerRise2";
import BladeSpin from "@/components/games/BladeSpin";
import StarStick from "@/components/games/StarStick";
import ColorGate from "@/components/games/ColorGate";
import HueHop from "@/components/games/HueHop";
import FlapDash from "@/components/games/FlapDash";
import PipeDream from "@/components/games/PipeDream";
import Slide2048 from "@/components/games/Slide2048";
import MergeMania from "@/components/games/MergeMania";
import GeoRunner from "@/components/games/GeoRunner";
import BeatBlock from "@/components/games/BeatBlock";
import HexSpin from "@/components/games/HexSpin";
import VortexRun from "@/components/games/VortexRun";
import SugarSmash from "@/components/games/SugarSmash";
import CandyLinks from "@/components/games/CandyLinks";
import RuinDash from "@/components/games/RuinDash";
import TombSprint from "@/components/games/TombSprint";
import DotLink from "@/components/games/DotLink";
import DotBurst from "@/components/games/DotBurst";
import RailRush from "@/components/games/RailRush";
import StreetDash from "@/components/games/StreetDash";
import JetBlitz from "@/components/games/JetBlitz";
import ThrustRun from "@/components/games/ThrustRun";
import BounceLift from "@/components/games/BounceLift";
import SketchHop from "@/components/games/SketchHop";
import SlopeSurf from "@/components/games/SlopeSurf";
import HillDive from "@/components/games/HillDive";
import RoofLeap from "@/components/games/RoofLeap";
import GlassRun from "@/components/games/GlassRun";
import DungeonCrawlGame from "@/components/games/DungeonCrawlGame";
import DragonsKeepGame from "@/components/games/DragonsKeepGame";
import LootLabyrinthGame from "@/components/games/LootLabyrinthGame";
import NitroSprintGame from "@/components/games/NitroSprintGame";
import DriftKingsGame from "@/components/games/DriftKingsGame";
import WaveSurferGame from "@/components/games/WaveSurferGame";
import HistoryHuntGame from "@/components/games/HistoryHuntGame";
import CodeCrackerGame from "@/components/games/CodeCrackerGame";
import ZooKeeperGame from "@/components/games/ZooKeeperGame";
import ZooKeeperRebornGame from "@/components/games/ZooKeeperRebornGame";
import PickLockGame from "@/components/games/PickLockGame";
import LifeLotteryGame from "@/components/games/LifeLotteryGame";
import RichOrDeadGame from "@/components/games/RichOrDeadGame";
import InfiniteButtonGame from "@/components/games/InfiniteButtonGame";
import DotConnectGame from "@/components/games/DotConnectGame";
import SudoFlowGame from "@/components/games/SudoFlowGame";
import PixelPetGame from "@/components/games/PixelPetGame";
import GalaxySwarmUltraGame from "@/components/games/GalaxySwarmUltraGame";
import { useIsMobile } from "@/hooks/use-mobile";
import BugReportForm from "@/components/BugReportForm";
import ShareButton from "@/components/ShareButton";
import ChallengeBanner from "@/components/ChallengeBanner";
import PetPerkPill from "@/components/home-pet/PetPerkPill";
import CommunityGameRenderer from "@/components/games/CommunityGameRenderer";

import { useGameSession } from "@/hooks/use-game-session";
import { getActiveChallengeId, setActiveChallengeId, useChallenge } from "@/hooks/use-challenge";
import { useScreenShake } from "@/hooks/use-screen-shake";
import { getDailyChallengeInfo, markDailyComplete } from "@/components/DailyChallenge";
import { getDeviceType } from "@/hooks/use-tesla-input";
import { fireConfetti } from "@/lib/confetti";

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
  tetris: TetrisGame,
  minesweeper: MinesweeperGame,
  mahjong: MahjongGame,
  pacman: PacManGame,
  "space-invaders": SpaceInvadersGame,
  "donkey-kong": DonkeyKongGame,
  galaga: GalagaGame,
  frogger: FroggerGame,
  centipede: CentipedeGame,
  asteroids: AsteroidsGame,
  breakout: BreakoutGame,
  pong: PongGame,
  "missile-command": MissileCommandGame,
  qbert: QbertGame,
  "dig-dug": DigDugGame,
  "super-mario": SuperMarioGame,
  snake: SnakeGame,
  bomberman: BombermanGame,
  "duck-hunt": DuckHuntGame,
  pitfall: PitfallGame,
  pinball: PinballGame,
  solitaire: SolitaireGame,
  chess: ChessGame,
  checkers: CheckersGame,
  backgammon: BackgammonGame,
  sudoku: SudokuGame,
  crossword: CrosswordGame,
  "push-the-rock": PushTheRockGame,
  "furious-flings": FuriousFlings,
  "cannon-critters": CannonCritters,
  "scribble-leap": ScribbleLeap,
  "sky-hopper": SkyHopper,
  "slice-storm": SliceStorm,
  "chop-blitz": ChopBlitz,
  "snip-snack": SnipSnack,
  "thread-drop": ThreadDrop,
  "garden-guard": GardenGuard,
  "fort-fauna": FortFauna,
  "hill-glider": HillGlider,
  "wave-rider": WaveRider,
  "office-toss": OfficeToss,
  "dart-fling": DartFling,
  "gem-swap": GemSwap,
  "crystal-chain": CrystalChain,
  "peg-pop": PegPop,
  "bounce-blitz": BounceBlitz,
  "spiral-drop": SpiralDrop,
  "ring-fall": RingFall,
  "stack-snap": StackSnap,
  "tower-rise": TowerRise,
  "tower-rise-2": TowerRise2,
  "blade-spin": BladeSpin,
  "star-stick": StarStick,
  "color-gate": ColorGate,
  "hue-hop": HueHop,
  "flap-dash": FlapDash,
  "pipe-dream": PipeDream,
  "slide-2048": Slide2048,
  "merge-mania": MergeMania,
  "geo-runner": GeoRunner,
  "beat-block": BeatBlock,
  "hex-spin": HexSpin,
  "vortex-run": VortexRun,
  "sugar-smash": SugarSmash,
  "candy-links": CandyLinks,
  "ruin-dash": RuinDash,
  "tomb-sprint": TombSprint,
  "dot-link": DotLink,
  "dot-burst": DotBurst,
  "rail-rush": RailRush,
  "street-dash": StreetDash,
  "jet-blitz": JetBlitz,
  "thrust-run": ThrustRun,
  "bounce-lift": BounceLift,
  "sketch-hop": SketchHop,
  "slope-surf": SlopeSurf,
  "hill-dive": HillDive,
  "roof-leap": RoofLeap,
  "glass-run": GlassRun,
  "dungeon-crawl": DungeonCrawlGame,
  "dragons-keep": DragonsKeepGame,
  "loot-labyrinth": LootLabyrinthGame,
  "nitro-sprint": NitroSprintGame,
  "drift-kings": DriftKingsGame,
  "wave-surfer": WaveSurferGame,
  "history-hunt": HistoryHuntGame,
  "code-cracker": CodeCrackerGame,
  "zoo-keeper": ZooKeeperGame,
  "zoo-keeper-reborn": ZooKeeperRebornGame,
  "pick-lock": PickLockGame,
  "life-lottery": LifeLotteryGame,
  "rich-or-dead": RichOrDeadGame,
  "infinite-button": InfiniteButtonGame,
  "dot-connect": DotConnectGame,
  "sudoflow": SudoFlowGame,
  "pixel-pet": PixelPetGame,
  "galaxy-swarm-ultra": GalaxySwarmUltraGame,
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
      const { data } = await supabase
        .from("profiles")
        .select("username, avatar_url")
        .eq("user_id", communityGame!.creator_id)
        .single();
      return data;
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
  const { submitChallengeScore } = useChallenge();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const [isFullscreen, setIsFullscreen] = useState(false);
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

  const handleGameOver = useCallback(async (score: number, durationSeconds?: number) => {
    if (!gameId) return;
    void saveSession({ gameId, score, durationSeconds, deviceType: getDeviceType() }).then((result) => {
      // Broadcast so end screens (skipSave) can show gems/XP without saving twice.
      window.dispatchEvent(new CustomEvent("gamezoo:session-saved", { detail: result }));
    }).catch(() => {});

    // Check if this is a challenge game
    const activeChallengeId = getActiveChallengeId();
    if (activeChallengeId) {
      const result = await submitChallengeScore(activeChallengeId, score);
      if (result) {
        setResolvedChallenge(result as ResolvedChallenge);
      }
    }

    // Check daily challenge completion
    if (isDaily && dailyInfo && score >= dailyInfo.target) {
      markDailyComplete(dailyInfo.storageKey);
      window.dispatchEvent(new CustomEvent("gamezoo:daily-challenge-complete", { detail: { gems: 10 } }));
    }

    // Refresh leaderboard & stats after session save
    setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["game-leaderboard", gameId] });
      queryClient.invalidateQueries({ queryKey: ["game-stats", gameId] });
      scrollContainerRef.current?.scrollTo({ top: scrollContainerRef.current.scrollHeight, behavior: "smooth" });
    }, 500);
  }, [gameId, saveSession, queryClient, submitChallengeScore, isDaily, dailyInfo]);

  // Early returns moved below all hooks to avoid conditional hook calls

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

      if (!data || data.length === 0) return { top: [], currentUserEntry: null };

      // Fetch usernames for top 10
      const userIds = [...new Set(data.map((d) => d.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, username, avatar_url")
        .in("user_id", userIds);

      const profileMap = new Map(profiles?.map((p) => [p.user_id, { username: p.username, avatar_url: p.avatar_url }]) ?? []);

      const top = data.map((d) => ({
        score: d.score,
        username: profileMap.get(d.user_id)?.username || "Anonymous",
        avatar_url: profileMap.get(d.user_id)?.avatar_url || null,
        played_at: d.played_at,
        user_id: d.user_id,
      }));

      // Check if current user is in top 10
      const currentUserId = (await supabase.auth.getUser()).data.user?.id;
      let currentUserEntry: { rank: number; score: number; username: string; avatar_url: string | null; user_id: string } | null = null;

      if (currentUserId && !top.some((e) => e.user_id === currentUserId)) {
        // Get user's best score for this game
        const { data: userBest } = await supabase
          .from("game_sessions")
          .select("score")
          .eq("game_id", gameId!)
          .eq("user_id", currentUserId)
          .order("score", { ascending: false })
          .limit(1);

        if (userBest && userBest.length > 0) {
          // Count how many distinct users have a higher best score
          const { count } = await supabase
            .from("game_sessions")
            .select("user_id", { count: "exact", head: true })
            .eq("game_id", gameId!)
            .gt("score", userBest[0].score);

          const { data: userProfile } = await supabase
            .from("profiles")
            .select("username, avatar_url")
            .eq("user_id", currentUserId)
            .single();

          currentUserEntry = {
            rank: (count ?? 0) + 1,
            score: userBest[0].score,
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
      const { data } = await supabase
        .from("nsfw_games")
        .select("id")
        .eq("game_id", gameId!)
        .maybeSingle();
      return !!data;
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
      <div className="container max-w-lg md:max-w-3xl lg:max-w-5xl flex flex-col py-3 gap-3">
        {/* Compact header row */}
        <div className="flex items-center gap-3">
          <button onClick={() => window.history.length > 2 ? navigate(-1) : navigate('/')} className="shrink-0 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </button>
          {effectiveGame.heroImage ? (
            <img src={effectiveGame.heroImage} alt="" className="h-8 w-8 object-contain" />
          ) : (
            <span className="text-2xl">{effectiveGame.emoji}</span>
          )}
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
                <div className="flex-1 min-h-0 p-3 flex flex-col items-center justify-center">
                  {canAccess ? (
                    isCommunityGame && communityGame ? (
                      <CommunityGameRenderer htmlCode={communityGame.html_code} onGameOver={handleGameOver} creatorUsername={creatorProfile?.username} title={communityGame.title} />
                    ) : GameComponent ? (
                      <GameComponent gameId={gameId!} onGameOver={handleGameOver} />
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
          className="fixed top-20 right-4 z-[60] flex items-center justify-center h-9 w-9 rounded-full bg-background/80 backdrop-blur-sm border border-border/40 text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all"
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
