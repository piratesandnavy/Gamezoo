import { useState, useMemo, useCallback } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { getRecentGamesFromStorage } from "@/hooks/use-game-session";
import { motion, AnimatePresence, useScroll, useTransform } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { GAMES, getCategory } from "@/lib/games-data";
import GameCard from "@/components/GameCard";
import SuggestGameForm from "@/components/SuggestGameForm";
import BugReportForm from "@/components/BugReportForm";
import DailyChallenge from "@/components/DailyChallenge";


import {
  Gamepad2, Sparkles, Clock, TrendingUp, Toilet,
  Sword, Shield, Trophy, Target, Zap, Flame, Crown, Dice1,
  Crosshair, Heart, Star, Rocket, Ghost, Skull, Gem, Bug,
  Puzzle, Joystick, Timer, Bomb, Wand2, Swords, CircleDot, Hexagon,
  ArrowUpDown, Search, X as XIcon, EyeOff,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useGameLiveStats } from "@/hooks/use-game-live-stats";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ICON_LIST = [
  Sword, Shield, Trophy, Target, Zap, Flame, Crown, Dice1,
  Crosshair, Heart, Star, Rocket, Ghost, Skull, Gem, Bug,
  Puzzle, Joystick, Timer, Bomb, Wand2, Swords, CircleDot, Hexagon, Gamepad2,
];

type SortOption = "popular" | "rating" | "name-asc" | "name-desc" | "newest";

const SORT_LABELS: Record<SortOption, string> = {
  popular: "Most Played",
  rating: "Highest Rated",
  "name-asc": "Name A–Z",
  "name-desc": "Name Z–A",
  newest: "Newest First",
};

export default function Index() {
  const { isAuthenticated, user } = useAuth();
  const isMobile = useIsMobile();
  const { scrollY } = useScroll();
  const dailyY = useTransform(scrollY, [0, 150], [-20, 0]);
  const dailyOpacity = useTransform(scrollY, [0, 120], [0.5, 1]);
  const [sortBy, setSortBy] = useState<SortOption>("rating");
  const [popularSortIndex, setPopularSortIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(6);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [bugReportOpen, setBugReportOpen] = useState(false);

  // Fetch popular games by real session count (staleTime: 5 min)
  const { data: popularGameIds } = useQuery({
    queryKey: ["popular-games"],
    staleTime: 5 * 60 * 1000, // 5 minutes — reduces reads at scale
    queryFn: async () => {
      const { data } = await supabase
        .from("game_sessions")
        .select("game_id")
        .order("played_at", { ascending: false });

      if (!data) return [];

      const counts: Record<string, number> = {};
      data.forEach((s) => {
        counts[s.game_id] = (counts[s.game_id] || 0) + 1;
      });

      return Object.entries(counts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([id]) => id);
    },
  });

  // "Continue Playing" — read from localStorage first (zero DB calls)
  const localRecent = useMemo(() => getRecentGamesFromStorage(), []);

  // DB fallback for recently played (staleTime: 3 min, only if localStorage empty)
  const { data: recentlyPlayedIds } = useQuery({
    queryKey: ["recently-played", user?.id],
    enabled: isAuthenticated && !!user?.id && localRecent.length === 0,
    staleTime: 3 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("game_sessions")
        .select("game_id, played_at")
        .eq("user_id", user!.id)
        .order("played_at", { ascending: false })
        .limit(20);

      if (!data) return [];

      const seen = new Set<string>();
      const unique: string[] = [];
      for (const s of data) {
        if (!seen.has(s.game_id)) {
          seen.add(s.game_id);
          unique.push(s.game_id);
        }
        if (unique.length >= 3) break;
      }
      return unique;
    },
  });

  const { data: liveStats } = useGameLiveStats();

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

  // Fetch hidden games list
  const { data: hiddenGameIds } = useQuery({
    queryKey: ["hidden-games-list"],
    enabled: isAuthenticated,
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("hidden_games")
        .select("game_id");
      return new Set((data ?? []).map((d) => d.game_id));
    },
  });

  const hiddenSet = hiddenGameIds ?? new Set<string>();

  // Filter games based on visibility
  const visibleGames = useMemo(() => {
    if (isAdmin) return GAMES; // Admins see all
    return GAMES.filter((g) => !hiddenSet.has(g.id));
  }, [isAdmin, hiddenSet]);

  const getPlays = (g: typeof GAMES[0]) => liveStats?.[g.id]?.totalPlays ?? g.totalPlays;
  const getRating = (g: typeof GAMES[0]) => liveStats?.[g.id]?.avgRating ?? g.rating;

  const topChartOptions = useMemo(() => {
    const categories = [...new Set(GAMES.map(g => getCategory(g)))].slice(0, 8);
    return ["plays", "rating", ...categories] as const;
  }, []);

  const popularSortKey = topChartOptions[popularSortIndex % topChartOptions.length];
  const cyclePopularSort = () => setPopularSortIndex(i => (i + 1) % topChartOptions.length);

  const popularSortLabel = popularSortKey === "plays" ? "TOTAL PLAYS" : popularSortKey === "rating" ? "RATING" : popularSortKey.toUpperCase();

  const popularGames = useMemo(() => {
    const key = topChartOptions[popularSortIndex % topChartOptions.length];
    if (key === "plays") {
      if (popularGameIds && popularGameIds.length > 0) {
        return popularGameIds
          .map((id) => visibleGames.find((g) => g.id === id))
          .filter(Boolean) as typeof GAMES;
      }
      return [...visibleGames].sort((a, b) => getPlays(b) - getPlays(a)).slice(0, 10);
    }
    if (key === "rating") {
      return [...visibleGames].sort((a, b) => getRating(b) - getRating(a)).slice(0, 10);
    }
    // Filter by broad category, sort by rating
    return [...visibleGames]
      .filter(g => getCategory(g) === key)
      .sort((a, b) => getRating(b) - getRating(a))
      .slice(0, 10);
  }, [popularSortIndex, topChartOptions, popularGameIds, liveStats, visibleGames]);

  const recentGames = useMemo(() => {
    // Prefer localStorage (zero DB calls), fallback to DB query
    const ids = localRecent.length > 0 ? localRecent : recentlyPlayedIds;
    if (!ids || ids.length === 0) return [];
    return ids
      .slice(0, 6)
      .map((id) => GAMES.find((g) => g.id === id))
      .filter(Boolean) as typeof GAMES;
  }, [localRecent, recentlyPlayedIds]);

  // Sorted all-games list
  const sortedGames = useMemo(() => {
    let list = [...visibleGames];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(g => g.title.toLowerCase().includes(q) || g.genre.toLowerCase().includes(q) || g.description.toLowerCase().includes(q) || (g.keywords?.some(k => k.toLowerCase().includes(q)) ?? false));
    }
    switch (sortBy) {
      case "popular":
        return list.sort((a, b) => getPlays(b) - getPlays(a));
      case "rating":
        return list.sort((a, b) => getRating(b) - getRating(a));
      case "name-asc":
        return list.sort((a, b) => a.title.localeCompare(b.title));
      case "name-desc":
        return list.sort((a, b) => b.title.localeCompare(a.title));
      case "newest":
        return list.reverse();
      default:
        return list;
    }
  }, [sortBy, searchQuery, liveStats, visibleGames]);

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden pt-20 pb-10 md:pt-28 md:pb-14">
        {/* Glow blobs */}
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-1/4 left-1/4 h-64 w-64 rounded-full bg-primary/30 blur-[100px]" />
          <div className="absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-secondary/30 blur-[100px]" />
          <div className="absolute top-1/2 left-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-[80px]" />
        </div>

        {/* Infinite scrolling icon marquee rows */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between overflow-hidden opacity-[0.07]">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex whitespace-nowrap" style={{ animationDirection: row % 2 === 0 ? 'normal' : 'reverse' }}>
              <div className={`flex shrink-0 items-center gap-10 py-4 ${row % 2 === 0 ? 'animate-marquee' : 'animate-marquee-reverse'}`}>
                {[...ICON_LIST, ...ICON_LIST].map((Icon, i) => (
                  <Icon key={`${row}-a-${i}`} className="h-10 w-10 stroke-foreground stroke-[1.2]" fill="none" />
                ))}
              </div>
              <div className={`flex shrink-0 items-center gap-10 py-4 ${row % 2 === 0 ? 'animate-marquee' : 'animate-marquee-reverse'}`} aria-hidden>
                {[...ICON_LIST, ...ICON_LIST].map((Icon, i) => (
                  <Icon key={`${row}-b-${i}`} className="h-10 w-10 stroke-foreground stroke-[1.2]" fill="none" />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="container relative text-center space-y-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full bg-primary/10 neon-border px-4 py-1.5 text-xs font-display tracking-widest text-primary"
          >
            <Sparkles className="h-3 w-3" /> WEB'S WEIRDEST GAME UNIVERSE
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.5 }}
            className="font-display text-3xl sm:text-4xl md:text-6xl lg:text-7xl font-black tracking-tight relative"
          >
            <span className="text-foreground">ONE PORTAL.</span>
            <br />
            <span style={{ background: "linear-gradient(135deg, hsl(185 100% 50%), hsl(270 100% 65%), hsl(320 100% 60%))", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "transparent" }}>INFINITE GAMES.</span>
            <br />
            <span style={{ WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "transparent", backgroundImage: "linear-gradient(135deg, hsl(230 25% 12%), hsl(230 25% 25%), hsl(230 25% 8%))", WebkitTextStroke: "1px hsl(43 70% 50% / 0.35)", filter: "drop-shadow(0 0 6px hsl(43 80% 50% / 0.25)) drop-shadow(0 1px 2px hsl(0 0% 100% / 0.1))" }}>
              ALL THE FUN!
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="mx-auto max-w-lg text-muted-foreground"
          >
            Your central hub for internet's weirdest games. One account, one subscription, endless fun. Track your progress across every game.
          </motion.p>


          {!isAuthenticated && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-md mx-auto"
            >
              <Link to="/login" className="w-full sm:w-auto">
                <Button size="lg" className="w-full font-display text-sm tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan">
                  <Gamepad2 className="mr-2 h-4 w-4" /> GET STARTED
                </Button>
              </Link>
              <Link to="/subscribe" className="w-full sm:w-auto">
                <Button size="lg" variant="outline" className="w-full font-display text-sm tracking-wider border-secondary/40 text-secondary hover:bg-secondary/10">
                  VIEW PLANS
                </Button>
              </Link>
            </motion.div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: isAuthenticated ? 0.3 : 0.4, duration: 0.5 }}
            id="search"
            className="max-w-md mx-auto w-full mt-8 relative z-10"
          >
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(6); }}
                placeholder="Search games..."
                className="w-full h-11 rounded-lg border border-primary/40 bg-muted/50 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary glow-cyan font-display tracking-wider"
              />
            </div>
          </motion.div>

          {!searchQuery && (
            <motion.div
              style={{ y: dailyY, opacity: dailyOpacity }}
              className="max-w-md mx-auto w-full -mt-1 relative z-0"
            >
              <DailyChallenge />
            </motion.div>
          )}
        </div>
      </section>

      {/* Home Pet Featured Card */}
      {!searchQuery && (
        <section className="container pb-6 -mt-2">
          <div className="max-w-lg mx-auto overflow-x-auto snap-x snap-mandatory scrollbar-hide flex gap-0">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.5 }}
              className="snap-start shrink-0 w-full"
            >
              <Link to="/home-pet" className="block">
                <div
                  className="relative overflow-hidden rounded-2xl p-6 text-center"
                  style={{
                    background: "linear-gradient(135deg, hsl(30 40% 92%), hsl(350 40% 88%), hsl(30 35% 90%))",
                    boxShadow: "0 4px 24px hsl(350 30% 70% / 0.15)",
                  }}
                >
                  <div
                    className="mx-auto mb-3 text-6xl leading-none select-none"
                    style={{ animation: "petBreath 3.5s ease-in-out infinite" }}
                  >
                    🐱
                  </div>
                  <h3 className="font-display text-lg font-bold tracking-wide" style={{ color: "hsl(30 20% 25%)" }}>
                    HOME PET
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed max-w-xs mx-auto" style={{ color: "hsl(30 15% 40%)" }}>
                    A healing companion who lives with you. Feed, play, and care for your own pet — they'll be waiting when you come back.
                  </p>
                  <div
                    className="mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-display tracking-wider font-semibold transition-transform hover:scale-105"
                    style={{
                      background: "hsl(350 35% 55%)",
                      color: "hsl(30 40% 96%)",
                      boxShadow: "0 2px 12px hsl(350 40% 50% / 0.25)",
                    }}
                  >
                    <Heart className="h-3.5 w-3.5" /> MEET YOUR PET
                  </div>
                </div>
              </Link>
            </motion.div>
          </div>
        </section>
      )}

      {searchQuery && (
        <section className="container pt-6 pb-8">
          <div className="space-y-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3"
            >
              {sortedGames.slice(0, visibleCount).map((game, i) => (
                <GameCard key={game.id} game={game} index={i} isHidden={hiddenSet.has(game.id)} />
              ))}
            </motion.div>
            {visibleCount < sortedGames.length && (
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  onClick={() => setVisibleCount((c) => Math.min(c + 6, sortedGames.length))}
                  className="font-display text-xs tracking-wider border-border hover:bg-muted gap-2"
                >
                  SHOW MORE GAMES
                </Button>
              </div>
            )}
          </div>
        </section>
      )}


      {/* Popular Games */}
      {!searchQuery && (
      <section className="container pt-4 pb-12">
        <div className="mb-6 flex items-center gap-2 flex-nowrap">
          <TrendingUp className="h-5 w-5 text-secondary" />
          <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-foreground whitespace-nowrap">TOP 10 CHARTS</h2>
          <button
            onClick={cyclePopularSort}
            className="ml-auto text-xs text-muted-foreground font-display tracking-wider hover:text-primary transition-colors cursor-pointer"
          >
            {popularSortKey === "plays" || popularSortKey === "rating" ? `BY ${popularSortLabel}` : `IN ${popularSortLabel}`}
          </button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={popularSortKey}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-hide"
          >
            {popularGames.map((game, i) => (
              <div key={game.id} className="w-[280px] sm:w-[300px] snap-start shrink-0">
                <GameCard game={game} index={i} showRank isHidden={hiddenSet.has(game.id)} />
              </div>
            ))}
          </motion.div>
        </AnimatePresence>
      </section>
      )}

      {isAuthenticated && recentGames.length > 0 && !searchQuery && (
        <section id="continue-playing" className="container pb-10">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Toilet className="h-5 w-5 text-neon-yellow" />
              <h2 className="font-display text-xl font-bold tracking-wide text-foreground">CONTINUE PLAYING</h2>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs font-display tracking-wider text-muted-foreground hover:text-foreground"
              onClick={() => { setBugReportOpen(prev => !prev); setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }), 100); }}
            >
              <Bug className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">REPORT A BUG</span>
            </Button>
          </div>
          <div className="flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-hide">
            {recentGames.map((game, i) => (
              <div key={game.id} className="w-[280px] sm:w-[300px] snap-start shrink-0">
                <GameCard game={game} index={i} isHidden={hiddenSet.has(game.id)} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* All Games Grid */}
      {!searchQuery && (
      <section className="container pb-20">
        <div className="mb-8 flex items-center justify-between gap-2">
          <h2 className={`font-display text-xl font-bold tracking-wide text-foreground shrink-0 ${searchOpen ? "hidden sm:block" : ""}`}>ALL {sortedGames.length} GAMES</h2>
          {searchOpen && (
            <input
              autoFocus
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(6); }}
              placeholder="Search games..."
              className="h-8 min-w-0 flex-1 rounded-md border border-border bg-muted/50 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-display tracking-wider"
            />
          )}
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant={searchOpen ? "ghost" : "outline"}
              size="icon"
              className="h-8 w-8 border-border hover:bg-muted"
              onClick={() => { if (searchOpen) { setSearchOpen(false); setSearchQuery(""); } else { setSearchOpen(true); } }}
            >
              {searchOpen ? <XIcon className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="h-8 w-8 border-border hover:bg-muted">
                  <ArrowUpDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="font-display text-xs tracking-wider">
                {(Object.keys(SORT_LABELS) as SortOption[]).map((key) => (
                  <DropdownMenuItem
                    key={key}
                    onClick={() => setSortBy(key)}
                    className={sortBy === key ? "bg-muted text-foreground" : ""}
                  >
                    {SORT_LABELS[key]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
          {sortedGames.slice(0, visibleCount).map((game, i) => (
            <GameCard key={game.id} game={game} index={i} isHidden={hiddenSet.has(game.id)} />
          ))}
        </div>

        {visibleCount < sortedGames.length && (
          <div className="mt-8 flex justify-center">
            <Button
              variant="outline"
              onClick={() => setVisibleCount((c) => Math.min(c + (isMobile ? 4 : 3), sortedGames.length))}
              className="font-display text-xs tracking-wider border-border hover:bg-muted gap-2"
            >
              SHOW MORE GAMES
            </Button>
          </div>
        )}
      </section>
      )}

      <section className="container pb-16 space-y-4 max-w-2xl mx-auto">
        <SuggestGameForm />
        <BugReportForm externalOpen={bugReportOpen} />
      </section>

      
    </div>
  );
}
