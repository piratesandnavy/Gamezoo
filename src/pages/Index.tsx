import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Lightbulb, Mic, MicOff, Send, Coffee, Archive, ChevronDown } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import Seo from "@/components/Seo";
import { getRecentGamesFromStorage } from "@/hooks/use-game-session";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { GAMES, getCategory, type Game } from "@/lib/games-data";
import GameCard from "@/components/GameCard";
import SuggestGameForm from "@/components/SuggestGameForm";
import BugReportForm from "@/components/BugReportForm";
import CategoryPills, { CATEGORY_ALL, loadStoredCategory, persistCategory } from "@/components/CategoryPills";
import CompanionStage from "@/components/home-pet/CompanionStage";
import CareStreakIndicator from "@/components/home-pet/CareStreakIndicator";
import { useTypewriterPhrases } from "@/hooks/use-typewriter";

import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import ChallengeButton from "@/components/ChallengeButton";
import { toast } from "sonner";
import {
  Gamepad2,
  Sparkles,
  Clock,
  TrendingUp,
  Toilet,
  Sword,
  Loader2,
  Shield,
  Trophy,
  Target,
  Zap,
  Flame,
  Crown,
  Dice1,
  Crosshair,
  Heart,
  Star,
  Rocket,
  Ghost,
  Skull,
  Bug,
  Puzzle,
  Joystick,
  Timer,
  Bomb,
  Wand2,
  Swords,
  CircleDot,
  Hexagon,
  ArrowUpDown,
  ArrowRight,
  Search,
  X as XIcon,
  EyeOff,
  Lock,
  CircleDot as WheelIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useGameLiveStats } from "@/hooks/use-game-live-stats";
import { isTeslaBrowser } from "@/hooks/use-tesla-input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ICON_LIST = [
  Sword,
  Shield,
  Trophy,
  Target,
  Zap,
  Flame,
  Crown,
  Dice1,
  Crosshair,
  Heart,
  Star,
  Rocket,
  Ghost,
  Skull,
  Bug,
  Puzzle,
  Joystick,
  Timer,
  Bomb,
  Wand2,
  Swords,
  CircleDot,
  Hexagon,
  Gamepad2,
];

type SortOption = "popular" | "rating" | "name-asc" | "name-desc" | "newest";

const SORT_LABELS: Record<SortOption, string> = {
  popular: "Most Played",
  rating: "Highest Rated",
  "name-asc": "Name A–Z",
  "name-desc": "Name Z–A",
  newest: "Newest First",
};

const BANNER_TEXTS = ["Web's Weirdest Games", "異   世   界   遊   戲   檔   案"] as const;

function BannerPill() {
  const { user, isAuthenticated } = useAuth();
  const { data: careProgress } = useQuery({
    queryKey: ["active-pet-care-streak", user?.id],
    enabled: !!user?.id,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("home_pets")
        .select("current_streak, stage, interaction_day_reset")
        .eq("user_id", user?.id ?? "")
        .eq("is_active", true)
        .maybeSingle();
      return data;
    },
  });
  const isAsianTz = useMemo(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return /^Asia\//.test(tz);
    } catch {
      return false;
    }
  }, []);

  const texts = useMemo(() => [BANNER_TEXTS[0], BANNER_TEXTS[1]], []);

  const [idx, setIdx] = useState(isAsianTz && !isAuthenticated ? 1 : 0);
  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i + 1) % 2), 5000);
    return () => clearInterval(id);
  }, []);
  if (isAuthenticated && careProgress) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
        <CareStreakIndicator
          streak={careProgress.current_streak ?? 0}
          stage={careProgress.stage}
          lastCareDay={careProgress.interaction_day_reset}
          showTrack
        />
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      className="inline-flex items-center gap-2 rounded-full bg-primary/10 neon-border px-4 py-1.5 text-xs font-display tracking-widest text-primary overflow-hidden"
    >
      <Sparkles className="h-3 w-3 shrink-0" />
      <AnimatePresence mode="wait">
        <motion.span
          key={texts[idx]}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.4 }}
        >
          {texts[idx]}
        </motion.span>
      </AnimatePresence>
    </motion.div>
  );
}


const GLITCH_LINES = [
  { en: "RAISE YOUR PET.", zh: "養育你的寵物。", width: "13.5em" },
  { en: "TRAIN YOUR DRAGON.", zh: "訓練你的巨龍。", width: "16.25em" },
  { en: "IN THE GAMEZOO.", zh: "在 GAMEZOO 裡。", width: "14em" },
];



const LINE_STYLES: React.CSSProperties[] = [
  {}, // line 1: plain foreground
  {
    background: "linear-gradient(135deg, hsl(185 100% 50%), hsl(270 100% 65%), hsl(320 100% 60%))",
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    WebkitTextFillColor: "transparent",
    color: "transparent",
  },
  {
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    WebkitTextFillColor: "transparent",
    color: "transparent",
    backgroundImage: "linear-gradient(135deg, hsl(45 95% 60%), hsl(35 95% 58%), hsl(18 88% 52%))",
    filter: "drop-shadow(0 0 10px hsl(40 90% 55% / 0.45)) drop-shadow(0 1px 2px hsl(0 0% 100% / 0.12))",
  },
];

function GlitchHero() {
  const lines = GLITCH_LINES;
  const prefersReducedMotion = useReducedMotion();

  // One full loop = all three English phrases, then all three Mandarin phrases.
  const renderChain = (copy: number) => (
    <div key={copy} aria-hidden={copy > 0} className="flex shrink-0 items-center pr-10">
      {lines.map((line, i) => (
        <span
          key={`en-${copy}-${i}`}
          className={`shrink-0 whitespace-nowrap ${i === 0 ? "" : "ml-5"}`}
          style={LINE_STYLES[i] || {}}
        >
          {line.en}
        </span>
      ))}
      {lines.map((line, i) => (
        <span
          key={`zh-${copy}-${i}`}
          className={`shrink-0 whitespace-nowrap font-display-zh ${i === 0 ? "ml-10" : "ml-5"}`}
          style={LINE_STYLES[i] || {}}
        >
          {line.zh}
        </span>
      ))}
    </div>
  );

  return (
    <motion.h1
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1, duration: 0.5 }}
      className="font-display text-[clamp(2.5rem,10vw,4.5rem)] sm:text-7xl md:text-8xl lg:text-9xl font-black tracking-tight relative leading-[1.05]"
    >
      <span className="sr-only">Raise your pet. Train your dragon. In the GameZoo. 養育你的寵物。訓練你的巨龍。在 GameZoo 裡。</span>
      <div
        aria-hidden="true"
        className="w-full overflow-hidden py-1"
        style={{
          maskImage: "linear-gradient(90deg, transparent 0%, black 8%, black 92%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(90deg, transparent 0%, black 8%, black 92%, transparent 100%)",
        }}
      >
        <div
          className={`flex w-max ${prefersReducedMotion ? "" : "animate-hero-marquee"}`}
        >
          {[0, 1].map((copy) => renderChain(copy))}
        </div>
      </div>
    </motion.h1>
  );
}

const HERO_PHRASES = [
  "The internet's weirdest games.",
  "One subscription. Endless fun!",
  "Track progress across all games.",
];

// Typewriter version — kept for future use
// function HeroSubtitle() {
//   const display = useTypewriterPhrases(HERO_PHRASES, 35, 2500);
//   return (
//     <motion.p
//       initial={{ opacity: 0, y: 20 }}
//       animate={{ opacity: 1, y: 0 }}
//       transition={{ delay: 0.2, duration: 0.5 }}
//       className="mx-auto max-w-lg text-muted-foreground h-6"
//     >
//       {display}<span className="animate-pulse">|</span>
//     </motion.p>
//   );
// }

function HeroSubtitle() {
  const [isChinese, setIsChinese] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const en =
    "Learn to bond with your pet and train it to become your dragon 🐉";
  const zh = "学会与你的宠物建立羁绊，把它训练成你的巨龙 🐉";

  useEffect(() => {
    if (isPaused) return;

    const timer = window.setTimeout(() => {
      setIsChinese((current) => !current);
    }, 5500);

    return () => window.clearTimeout(timer);
  }, [isChinese, isPaused]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, duration: 0.5 }}
      className="mx-auto flex min-h-12 max-w-md items-center justify-center overflow-hidden text-center sm:min-h-7"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      <Button
        type="button"
        variant="ghost"
        className="h-auto min-h-11 w-full whitespace-normal px-1 py-1 text-sm font-normal text-muted-foreground hover:bg-transparent hover:text-foreground"
        onClick={() => setIsChinese((current) => !current)}
        aria-label={`Show slogan in ${isChinese ? "English" : "Mandarin"}`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={isChinese ? "zh" : "en"}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, filter: "blur(2px)" }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, filter: "blur(2px)" }}
            transition={{ duration: prefersReducedMotion ? 0.15 : 0.35, ease: [0.33, 1, 0.68, 1] }}
            className={`block ${isChinese ? "font-display-zh" : ""}`}
            lang={isChinese ? "zh-Hans" : "en"}
          >
            {isChinese ? zh : en}
          </motion.span>
        </AnimatePresence>
      </Button>
    </motion.div>
  );
}

const BUILDING_MESSAGES = [
  "Laying out pixels…",
  "Adding power-ups…",
  "Teaching enemies to fight…",
  "Wiring up the controls…",
  "Polishing the fun…",
  "Almost there…",
];

function HeroAIBuilderSlide() {
  const { user, isAuthenticated, refreshProfile } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [idea, setIdea] = useState("");
  const [building, setBuilding] = useState(false);
  const [builtGame, setBuiltGame] = useState<any>(null);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [listening, setListening] = useState(false);
  const [sparkCount, setSparkCount] = useState(0);
  const [sparking, setSparking] = useState(false);
  const [sparkGlow, setSparkGlow] = useState(false);
  const recognitionRef = useRef<any>(null);

  const isPro = user?.subscriptionTier === "pro" || user?.subscriptionTier === "ultra";

  useEffect(() => {
    if (!building) return;
    setLoadingMsgIdx(0);
    const interval = setInterval(() => {
      setLoadingMsgIdx((prev) => (prev + 1) % BUILDING_MESSAGES.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [building]);

  const supportsSpeech =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const toggleDictation = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setIdea(transcript);
    };
    recognition.onerror = () => {
      setListening(false);
      toast.error("Microphone access denied or not available");
    };
    recognition.onend = () => setListening(false);
    recognition.start();
    recognitionRef.current = recognition;
    setListening(true);
  };

  const handleSpark = async () => {
    if (idea.trim().length < 5) {
      toast("Write a game idea first ✏️");
      return;
    }
    if (!isPro && sparkCount >= 1) {
      toast("Upgrade to Pro for unlimited Sparks ✨", {
        action: { label: "Upgrade", onClick: () => { window.location.href = "/subscribe"; } },
      });
      return;
    }
    setSparking(true);
    try {
      const { data, error } = await supabase.functions.invoke("spark-idea", {
        body: { idea: idea.trim(), iteration: sparkCount },
      });
      if (error) throw error;
      if (data?.idea) {
        setIdea(data.idea);
        setSparkCount((prev) => prev + 1);
        setSparkGlow(true);
        setTimeout(() => setSparkGlow(false), 1200);
      }
    } catch {
      toast.error("Spark failed — try again!");
    } finally {
      setSparking(false);
    }
  };

  const handleSubmitIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    const submitName = isAuthenticated ? (user?.username || "Anonymous") : name.trim();
    const submitEmail = isAuthenticated ? (user?.email || "no-email") : email.trim();
    if (!isAuthenticated && (!name.trim() || !email.trim())) {
      toast.error("Please fill in all fields");
      return;
    }
    if (!idea.trim()) {
      toast.error("Please fill in all fields");
      return;
    }
    if (!isAuthenticated) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        toast.error("Please enter a valid email address");
        return;
      }
    }
    setSubmitting(true);
    const { error } = await supabase.from("game_suggestions").insert({
      name: submitName.slice(0, 100),
      email: submitEmail.slice(0, 255),
      idea: idea.trim().slice(0, 2000),
    });
    setSubmitting(false);
    if (error) {
      toast.error("Something went wrong. Try again!");
    } else {
      toast.success("Idea received! 🎉");
      setIdea("");
      setSparkCount(0);
    }
  };

  const handleBuild = async () => {
    if (!isAuthenticated) {
      toast("Sign in to build games ✨", {
        action: { label: "Sign in", onClick: () => { window.location.href = "/login"; } },
      });
      return;
    }
    if (!isPro) {
      toast("Upgrade to Pro to build games ✨", {
        action: { label: "Upgrade", onClick: () => { window.location.href = "/subscribe"; } },
      });
      return;
    }
    if (!idea.trim() || idea.trim().length < 10) {
      toast.error("Describe your game in at least 10 characters");
      return;
    }
    setBuilding(true);
    setBuiltGame(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-game`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({ prompt: idea.trim() }),
        }
      );
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || "Failed to generate game");
      } else {
        setBuiltGame(result.game);
        toast.success("Game generated! Submitted for review.");
      }
    } catch {
      toast.error("Something went wrong. Try again!");
    } finally {
      setBuilding(false);
    }
  };

  const reset = () => {
    setBuiltGame(null);
    setIdea("");
  };

  return (
    <div className="w-full shrink-0 snap-start px-2">
      <div className="relative mx-auto w-full max-w-md min-h-[420px] rounded-xl gradient-card neon-border p-6 overflow-hidden">
        {/* Layer 1: Input form (matches SuggestGameForm) */}
        <div className="space-y-4">
          <div className="flex items-center gap-3 min-h-[28px]">
            <Lightbulb className="h-5 w-5 text-neon-yellow shrink-0" />
            <h2 className="font-display text-base font-bold tracking-wide text-foreground">
              {useTypewriterPhrases(["Got an idea?", "Challenge Your Friends with Games You Invent!"], 45, 2200)}
              <span className="ml-0.5 inline-block w-[2px] h-4 bg-neon-yellow align-middle animate-pulse" />
            </h2>
          </div>

          <form onSubmit={handleSubmitIdea} className="space-y-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-3 py-1">
                <Avatar className="h-7 w-7 border border-primary/30">
                  <AvatarImage src={user?.avatarUrl || undefined} />
                  <AvatarFallback className="text-xs font-bold">
                    {(user?.username || "?")[0].toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-xs text-muted-foreground">
                  as <span className="font-medium text-foreground">{user?.username || "User"}</span>
                </span>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  className="bg-muted/50 border-border font-body h-9 text-sm"
                  disabled={building}
                />
                <Input
                  type="email"
                  placeholder="Your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={255}
                  className="bg-muted/50 border-border font-body h-9 text-sm"
                  disabled={building}
                />
              </div>
            )}

            <div className="relative">
              <Textarea
                placeholder="Describe your game idea… tap the mic to dictate! Hit the CRAZY button to take your idea to next level!"
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                maxLength={2000}
                rows={6}
                className={`bg-muted/50 border-border font-body pr-12 resize-none text-sm min-h-[140px] transition-shadow duration-700 ${
                  sparkGlow ? "shadow-[0_0_15px_hsl(45,100%,50%,0.4)] border-yellow-500/50" : ""
                }`}
                disabled={building}
              />
              {supportsSpeech && (
                <button
                  type="button"
                  onClick={toggleDictation}
                  className={`absolute right-3 top-3 rounded-full p-1.5 transition-colors ${
                    listening
                      ? "bg-destructive/20 text-destructive animate-pulse"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                  title={listening ? "Stop dictation" : "Start dictation"}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={handleSpark}
                disabled={sparking || !idea.trim()}
                className={`absolute right-3 bottom-3 rounded-full p-1.5 transition-all ${
                  sparking
                    ? "text-yellow-400 animate-spin"
                    : "bg-muted text-yellow-500 hover:text-yellow-300 hover:bg-yellow-500/10"
                } disabled:opacity-30`}
                title="✨ Spark — AI twist injection"
              >
                <Sparkles className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                disabled={submitting || building}
                className="w-full font-display text-xs tracking-wider bg-gradient-to-r from-yellow-500 via-amber-400 to-yellow-500 text-background hover:from-yellow-400 hover:via-amber-300 hover:to-yellow-400 shadow-[0_0_20px_hsl(45,100%,50%,0.3)] hover:shadow-[0_0_30px_hsl(45,100%,50%,0.5)]"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                SUBMIT IDEA
              </Button>

              {isPro ? (
                <Button
                  type="button"
                  onClick={handleBuild}
                  disabled={submitting || building}
                  className="w-full font-display text-xs tracking-wider bg-gradient-to-r from-primary via-secondary to-primary text-primary-foreground hover:opacity-90"
                >
                  <Wand2 className="h-4 w-4 mr-2" />
                  BUILD IT YOURSELF ✨
                </Button>
              ) : (
                <Link to="/subscribe" className="w-full">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full font-display text-xs tracking-wider border-primary/40 text-muted-foreground hover:text-primary hover:bg-primary/10"
                  >
                    🔒 BUILD IT YOURSELF · PRO
                  </Button>
                </Link>
              )}
            </div>
          </form>
        </div>

        {/* Layer 2: Cooking overlay */}
        <AnimatePresence>
          {building && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-xl bg-background/95 backdrop-blur-sm p-6 z-10"
            >
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
                <Wand2 className="h-10 w-10 text-primary" />
              </motion.div>
              <p className="font-display text-sm tracking-wider text-foreground">WE ARE COOKING...</p>
              <Progress value={undefined} className="h-2 w-full max-w-[240px] [&>div]:animate-pulse [&>div]:bg-primary" />
              <AnimatePresence mode="wait">
                <motion.p
                  key={loadingMsgIdx}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.3 }}
                  className="text-center text-xs text-muted-foreground"
                >
                  {BUILDING_MESSAGES[loadingMsgIdx]}
                </motion.p>
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Layer 3: Built game preview */}
        <AnimatePresence>
          {builtGame && !building && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="absolute inset-0 flex flex-col gap-2 rounded-xl bg-background/95 backdrop-blur-sm p-4 z-20"
            >
              <div className="flex items-center gap-2">
                <span className="text-xl">{builtGame.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-display text-xs tracking-wider text-foreground truncate">{builtGame.title}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{builtGame.description}</p>
                </div>
                <button
                  onClick={reset}
                  className="text-muted-foreground hover:text-foreground"
                  aria-label="Close preview"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 rounded-lg overflow-hidden border border-border/30 min-h-[200px]">
                <iframe
                  srcDoc={builtGame.html_code}
                  sandbox="allow-scripts"
                  className="w-full h-full border-0"
                  title={`Preview: ${builtGame.title}`}
                />
              </div>
              <p className="text-[10px] text-muted-foreground text-center">
                ✅ Submitted for review!
              </p>
              <div className="flex justify-center">
                <ChallengeButton
                  gameId={`community-${builtGame.id}`}
                  gameTitle={builtGame.title}
                  compact
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function HeroIntro() {
  return (
    <div className="text-center space-y-2 sm:space-y-5 -mx-6 px-4 sm:mx-0 sm:px-2">
      <BannerPill />
      <GlitchHero />
    </div>
  );
}

function HeroCarousel() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeSlide, setActiveSlide] = useState(0); // logical index 0..realCount-1
  const isAdjusting = useRef(false);
  const scrollIdleTimer = useRef<number | null>(null);

  // Fetch featured games
  const { data: featuredGames } = useQuery({
    queryKey: ["featured-games-carousel"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase.rpc("get_featured_game_ids");
      if (!data) return [];
      return data.map((fg) => GAMES.find((g) => g.id === fg.game_id)).filter(Boolean) as typeof GAMES;
    },
  });

  // Logical slide list: ...featured, ai-builder
  const logicalSlides = useMemo(() => {
    const list: Array<{ key: string; type: "game" | "ai"; game?: typeof GAMES[number] }> = [];
    (featuredGames ?? []).forEach((g) => list.push({ key: `game-${g.id}`, type: "game", game: g }));
    list.push({ key: "ai-builder", type: "ai" });
    return list;
  }, [featuredGames]);

  const realCount = logicalSlides.length;

  const scrollToLogical = useCallback((logicalIdx: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const slideWidth = el.children[0]?.clientWidth ?? el.clientWidth;
    el.scrollTo({ left: slideWidth * (logicalIdx + 1), behavior: "smooth" });
  }, []);

  // Initialize scroll position to first real slide (index 1, after the leading clone)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || realCount <= 1) return;
    const slideWidth = el.children[0]?.clientWidth ?? el.clientWidth;
    if (slideWidth > 0 && el.scrollLeft === 0) {
      isAdjusting.current = true;
      el.scrollLeft = slideWidth;
      requestAnimationFrame(() => { isAdjusting.current = false; });
    }
  }, [realCount]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || realCount <= 1) return;

    const handler = () => {
      const slideWidth = el.children[0]?.clientWidth ?? el.clientWidth;
      if (slideWidth <= 0) return;

      const rawIdx = Math.round(el.scrollLeft / slideWidth);
      let logical = rawIdx - 1;
      if (logical < 0) logical = realCount - 1;
      if (logical >= realCount) logical = 0;
      setActiveSlide(logical);

      if (isAdjusting.current) return;

      if (scrollIdleTimer.current) window.clearTimeout(scrollIdleTimer.current);
      scrollIdleTimer.current = window.setTimeout(() => {
        const currentSlideWidth = el.children[0]?.clientWidth ?? el.clientWidth;
        const currentRaw = Math.round(el.scrollLeft / currentSlideWidth);
        if (currentRaw === 0) {
          isAdjusting.current = true;
          el.style.scrollBehavior = "auto";
          el.scrollLeft = currentSlideWidth * realCount;
          requestAnimationFrame(() => {
            el.style.scrollBehavior = "smooth";
            isAdjusting.current = false;
          });
        } else if (currentRaw === realCount + 1) {
          isAdjusting.current = true;
          el.style.scrollBehavior = "auto";
          el.scrollLeft = currentSlideWidth;
          requestAnimationFrame(() => {
            el.style.scrollBehavior = "smooth";
            isAdjusting.current = false;
          });
        }
      }, 140);
    };

    el.addEventListener("scroll", handler, { passive: true });
    return () => {
      el.removeEventListener("scroll", handler);
      if (scrollIdleTimer.current) window.clearTimeout(scrollIdleTimer.current);
    };
  }, [realCount]);

  const renderSlide = (slide: typeof logicalSlides[number], keySuffix: string) => {
    if (slide.type === "game" && slide.game) {
      const game = slide.game;
      return (
        <div key={`${slide.key}-${keySuffix}`} className="w-full shrink-0 snap-start flex items-center justify-center px-4">
          <Link
            to={`/game/${game.id}`}
            state={{ autoStart: true }}
            className="block w-full max-w-sm md:max-w-xl overflow-hidden rounded-2xl gradient-card neon-border text-center hover:scale-[0.98] transition-transform"
          >
            <div className="relative">
              {game.heroImage ? (
                <img
                  src={game.heroImage}
                  alt={game.title}
                  className="aspect-[16/9] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[16/9] w-full items-center justify-center bg-muted/20">
                  <span className="text-7xl md:text-8xl">{game.emoji}</span>
                </div>
              )}
              <span className="absolute inset-x-0 -bottom-0 mx-auto w-fit translate-y-1/2 rounded-full border border-primary/30 bg-background px-3 py-1 text-[10px] md:text-[11px] font-display tracking-widest text-primary shadow-lg">
                ⭐ FEATURED
              </span>
            </div>
            <div className="space-y-4 p-6 pt-8 md:space-y-5 md:p-9 md:pt-10">
              <div className="space-y-2 md:space-y-2.5">
                <h3 className="font-display text-2xl md:text-3xl font-black tracking-wide text-foreground">
                  {game.title}
                </h3>
                <p className="text-sm md:text-[15px] text-muted-foreground line-clamp-2">{game.description}</p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-neon-green/10 border border-neon-green/30 px-6 md:px-7 py-2 md:py-2.5 font-display text-sm md:text-[15px] tracking-wider text-neon-green">
                <Gamepad2 className="h-4 w-4 md:h-[18px] md:w-[18px]" /> PLAY NOW
              </div>
            </div>
          </Link>
        </div>
      );
    }
    return <HeroAIBuilderSlide key={`ai-${keySuffix}`} />;
  };

  if (realCount <= 1) {
    return (
      <div className="relative">
        <div className="flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory scrollbar-hide gap-0">
          {logicalSlides.map((s) => renderSlide(s, "single"))}
        </div>
      </div>
    );
  }

  const lastSlide = logicalSlides[realCount - 1];
  const firstSlide = logicalSlides[0];

  return (
    <div className="relative">
      <Seo title="GameZoo Central" description="Build weird games, challenge your friends, raise your arcade pet. One account, one subscription, endless fun across 70+ games." path="/" />
      <div
        ref={scrollRef}
        className="flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory scrollbar-hide gap-0"
        style={{ scrollBehavior: "smooth" }}
      >
        {/* Leading clone of last real slide */}
        {renderSlide(lastSlide, "clone-lead")}
        {/* Real slides */}
        {logicalSlides.map((s) => renderSlide(s, "real"))}
        {/* Trailing clone of first real slide */}
        {renderSlide(firstSlide, "clone-trail")}
      </div>

      <div className="flex justify-center gap-1.5 pt-3">
        {Array.from({ length: realCount }).map((_, i) => (
          <button
            key={i}
            onClick={() => scrollToLogical(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === activeSlide
                ? "w-5 bg-primary"
                : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50"
            }`}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function Index() {
  const { isAuthenticated, user } = useAuth();
  const isPaidTier = user?.subscriptionTier === "pro" || user?.subscriptionTier === "ultra";
  const isMobile = useIsMobile();
  const [sortBy, setSortBy] = useState<SortOption>("popular");
  const [visibleCount, setVisibleCount] = useState(6);
  const [searchQuery, setSearchQuery] = useState("");
  const [cravedGameId, setCravedGameId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [gamesCollapsed, setGamesCollapsed] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [bugReportOpen, setBugReportOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>(() => loadStoredCategory());

  const handleCategoryChange = useCallback((c: string) => {
    setCategoryFilter(c);
    persistCategory(c);
    setVisibleCount(6);
  }, []);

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
      const { data } = await supabase.rpc("get_hidden_game_ids");
      return new Set<string>((data ?? []) as string[]);
    },
  });

  const hiddenSet = hiddenGameIds ?? new Set<string>();

  // Fetch approved community games
  const { data: communityGames } = useQuery({
    queryKey: ["community-games-approved"],
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("community_games")
        .select("id, title, description, genre, emoji, plays")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(50);
      if (!data) return [];
      return data.map((g) => ({
        id: `community-${g.id}`,
        title: g.title,
        description: g.description,
        genre: g.genre,
        tier: "free" as const,
        playerCount: String(g.plays),
        totalPlays: g.plays,
        rating: 0,
        color: "cyan",
        emoji: g.emoji,
        isCommunity: true,
      }));
    },
  });

  // Filter games based on visibility
  const visibleGames = useMemo(() => {
    const base = GAMES.filter((g) => g.status !== "vaulted" && (isAdmin || !hiddenSet.has(g.id)));
    // Append community games
    const community = (communityGames ?? []) as (Game & { isCommunity?: boolean })[];
    return [...base, ...community];
  }, [isAdmin, hiddenSet, communityGames]);

  const shelves = useMemo(() => {
    const byRating = (a: Game, b: Game) => (liveStats?.[b.id]?.avgRating ?? b.rating) - (liveStats?.[a.id]?.avgRating ?? a.rating);
    const pool = visibleGames.filter((g) => !(g as any).isCommunity);
    return [
      { key: "duel", title: "PET DUEL ARENA", sub: "Certified fair, fast & skill-only", Icon: Swords, games: pool.filter((g) => g.isDuelReady) },
      { key: "relax", title: "RELAX WITH PET", sub: "Puzzles, cards & cozy games — no timers", Icon: Coffee, games: pool.filter((g) => g.isSolo && ["Puzzle", "Casual", "Card & Board", "Trivia"].includes(getCategory(g))).sort(byRating).slice(0, 12) },
      { key: "strategy", title: "BRAINY & STRATEGIC", sub: "Take your time and think", Icon: Lightbulb, games: pool.filter((g) => g.isSolo && ["Strategy", "Adventure"].includes(getCategory(g))).sort(byRating).slice(0, 12) },
    ].filter((sh) => sh.games.length > 0);
  }, [visibleGames, liveStats]);

  const vaultedGames = useMemo(() => GAMES.filter((g) => g.status === "vaulted"), []);

  const getPlays = (g: (typeof GAMES)[0]) => liveStats?.[g.id]?.totalPlays ?? g.totalPlays;
  const getRating = (g: (typeof GAMES)[0]) => liveStats?.[g.id]?.avgRating ?? g.rating;

  const isTesla = useMemo(() => isTeslaBrowser(), []);

  const topChartOptions = useMemo(() => {
    const categories = [...new Set(GAMES.map((g) => getCategory(g)))].slice(0, 8);
    const base = ["rating", "plays", ...categories] as string[];
    return isTesla ? ["tesla", ...base] : base;
  }, [isTesla]);

  const [popularSortIndex, setPopularSortIndex] = useState(0);

  const popularSortKey = topChartOptions[popularSortIndex % topChartOptions.length];
  const cyclePopularSort = () => setPopularSortIndex((i) => (i + 1) % topChartOptions.length);

  const popularSortLabel =
    popularSortKey === "plays"
      ? "TOTAL PLAYS"
      : popularSortKey === "rating"
        ? "RATING"
        : popularSortKey === "tesla"
          ? "TESLA PICKS"
          : popularSortKey.toUpperCase();

  const popularGames = useMemo(() => {
    const key = topChartOptions[popularSortIndex % topChartOptions.length];
    if (key === "tesla") {
      return [...visibleGames]
        .filter((g) => g.teslaOptimized)
        .sort((a, b) => getRating(b) - getRating(a))
        .slice(0, 10);
    }
    if (key === "plays") {
      return [...visibleGames].sort((a, b) => getPlays(b) - getPlays(a)).slice(0, 10);
    }
    if (key === "rating") {
      return [...visibleGames].sort((a, b) => getRating(b) - getRating(a) || getPlays(b) - getPlays(a)).slice(0, 10);
    }
    // Filter by broad category, sort by rating
    return [...visibleGames]
      .filter((g) => getCategory(g) === key)
      .sort((a, b) => getRating(b) - getRating(a))
      .slice(0, 10);
  }, [popularSortIndex, topChartOptions, liveStats, visibleGames]);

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
      list = list.filter(
        (g) =>
          g.title.toLowerCase().includes(q) ||
          g.genre.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          (g.keywords?.some((k) => k.toLowerCase().includes(q)) ?? false),
      );
    }
    // Category filter
    if (categoryFilter && categoryFilter !== CATEGORY_ALL) {
      if (categoryFilter === "Community") {
        list = list.filter((g) => (g as any).isCommunity);
      } else {
        list = list.filter((g) => !(g as any).isCommunity && getCategory(g) === categoryFilter);
      }
    }
    switch (sortBy) {
      case "popular":
        return list.sort((a, b) => getPlays(b) - getPlays(a));
      case "rating":
        return list.sort((a, b) => getRating(b) - getRating(a) || getPlays(b) - getPlays(a));
      case "name-asc":
        return list.sort((a, b) => a.title.localeCompare(b.title));
      case "name-desc":
        return list.sort((a, b) => b.title.localeCompare(a.title));
      case "newest":
        return list.reverse();
      default:
        return list;
    }
  }, [sortBy, searchQuery, liveStats, visibleGames, categoryFilter]);

  return (
    <div className="min-h-screen">
      {/* Hero + Featured Games Carousel */}
      <section className="relative overflow-hidden pt-4 pb-8 sm:pt-8 md:pt-28 md:pb-14">
        {/* Glow blobs */}
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-1/4 left-1/4 h-64 w-64 rounded-full bg-primary/30 blur-[100px]" />
          <div className="absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-secondary/30 blur-[100px]" />
          <div className="absolute top-1/2 left-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-[80px]" />
        </div>

        {/* Infinite scrolling icon marquee rows */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between overflow-hidden opacity-[0.07]">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex whitespace-nowrap"
              style={{ animationDirection: row % 2 === 0 ? "normal" : "reverse" }}
            >
              <div
                className={`flex shrink-0 items-center gap-10 py-4 ${row % 2 === 0 ? "animate-marquee" : "animate-marquee-reverse"}`}
              >
                {[...ICON_LIST, ...ICON_LIST].map((Icon, i) => (
                  <Icon key={`${row}-a-${i}`} className="h-10 w-10 stroke-foreground stroke-[1.2]" fill="none" />
                ))}
              </div>
              <div
                className={`flex shrink-0 items-center gap-10 py-4 ${row % 2 === 0 ? "animate-marquee" : "animate-marquee-reverse"}`}
                aria-hidden
              >
                {[...ICON_LIST, ...ICON_LIST].map((Icon, i) => (
                  <Icon key={`${row}-b-${i}`} className="h-10 w-10 stroke-foreground stroke-[1.2]" fill="none" />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="container relative">
          {/* Hero identity — name + slogan only */}
          <HeroIntro />

          {/* Top Companion Stage — your pet as the lobby hero */}
          {!searchQuery && (
            <div className="relative z-10 mt-3 sm:mt-6">
              <CompanionStage onBountyChange={setCravedGameId} />
            </div>
          )}

          {/* Guest CTAs sit under the pet card */}
          {!isAuthenticated && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="relative z-10 mx-auto mt-3 flex w-full max-w-md flex-col gap-2 sm:mt-5 sm:flex-row sm:items-center sm:justify-center sm:gap-4"
            >
              <Link to="/login?mode=signup" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="w-full px-8 font-display text-sm tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan"
                >
                  <Gamepad2 className="mr-2 h-4 w-4" /> GET STARTED
                </Button>
              </Link>
              <Link to="/subscribe" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full px-8 font-display text-sm tracking-wider border-secondary/40 text-secondary hover:bg-secondary/10"
                >
                  VIEW PLANS
                </Button>
              </Link>
            </motion.div>
          )}

          {/* Search bar */}
          <div className="max-w-md mx-auto w-full mt-6 relative z-10">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(() => 6);
                }}
                placeholder="Search games..."
                className="w-full h-11 rounded-lg border border-primary/40 bg-muted/50 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary glow-cyan font-display tracking-wider"
              />
            </div>
          </div>

          {/* Featured games carousel below the search bar */}
          {!searchQuery && isAuthenticated && (
            <div className="mt-6 relative z-10">
              <HeroCarousel />
            </div>
          )}

          {/* Locked arcade gate for guests */}
          {!isAuthenticated && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="relative z-10 mx-auto mt-6 w-full max-w-md overflow-hidden rounded-2xl gradient-card neon-border p-6 text-center"
            >
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-primary/40 bg-primary/10">
                <Lock className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-display text-lg font-black tracking-wider text-foreground">ARCADE LOCKED</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                70+ arcade games, link duels & pet progression. Sign up free to unlock.
              </p>
              <Link to="/login?mode=signup" className="mt-4 block">
                <Button className="w-full font-display text-sm tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan">
                  <Gamepad2 className="mr-2 h-4 w-4" /> UNLOCK THE ARCADE
                </Button>
              </Link>
            </motion.div>
          )}
        </div>
      </section>
      {isAuthenticated && (<>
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
                <GameCard key={game.id} game={game} index={i} isHidden={hiddenSet.has(game.id)} craved={game.id === cravedGameId} />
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

      {/* Curated shelves */}
      {!searchQuery && shelves.map((sh) => (
        <section key={sh.key} className="container pt-4 pb-8">
          <div className="mb-4 flex items-center gap-3">
            <sh.Icon className="h-10 w-10 text-primary shrink-0" />

            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-foreground">{sh.title}</h2>
              <p className="text-xs text-muted-foreground">{sh.sub}</p>
            </div>
            <span className="ml-auto font-display text-[10px] tracking-widest text-muted-foreground">{sh.games.length}</span>
          </div>
          <div className="-mx-8 flex gap-4 overflow-x-auto px-8 pb-3 snap-x snap-mandatory scrollbar-hide scroll-px-8 sm:mx-0 sm:px-0 sm:scroll-px-0">
            {sh.games.map((game, i) => (
              <div key={game.id} className="w-[220px] sm:w-[260px] snap-start shrink-0">
                <GameCard game={game} index={i} isHidden={hiddenSet.has(game.id)} craved={game.id === cravedGameId} />
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Popular Games */}
      {!searchQuery && (
        <section className="container pt-4 pb-12">
          <div className="mb-6 flex items-center gap-2 flex-nowrap">
            <TrendingUp className="h-5 w-5 text-secondary" />
            <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-foreground whitespace-nowrap">
              TOP 10 CHARTS
            </h2>
            <button
              onClick={cyclePopularSort}
              className="ml-auto text-xs text-muted-foreground font-display tracking-wider hover:text-primary transition-colors cursor-pointer"
            >
              {popularSortKey === "plays" || popularSortKey === "rating"
                ? `BY ${popularSortLabel}`
                : `IN ${popularSortLabel}`}
            </button>
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={popularSortKey}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="-mx-8 flex gap-6 overflow-x-auto px-8 pb-4 snap-x snap-mandatory scrollbar-hide scroll-px-8 sm:mx-0 sm:px-0 sm:scroll-px-0"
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

      {/* All Games Grid — Pro/Ultra only */}
      {!searchQuery && isPaidTier && (
        <section className="container pb-20">
          <div className="mb-8 flex items-center justify-between gap-2">
            <h2
              onClick={() => setGamesCollapsed((c) => !c)}
              className={`font-display text-xl font-bold tracking-wide text-foreground shrink-0 cursor-pointer select-none ${searchOpen ? "hidden sm:block" : ""}`}
            >
              ALL {sortedGames.length} GAMES
            </h2>
            {searchOpen && (
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(6);
                }}
                placeholder="Search games..."
                className="h-8 min-w-0 flex-1 rounded-md border border-border bg-muted/50 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-display tracking-wider"
              />
            )}
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant={searchOpen ? "ghost" : "outline"}
                size="icon"
                className="h-8 w-8 border-border hover:bg-muted"
                onClick={() => {
                  if (searchOpen) {
                    setSearchOpen(false);
                    setSearchQuery("");
                  } else {
                    setSearchOpen(true);
                  }
                }}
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
          {!gamesCollapsed && (
            <>
              {/* Category filter pills */}
              <div className="mb-5">
                <CategoryPills
                  visibleGames={visibleGames as any}
                  value={categoryFilter}
                  onChange={handleCategoryChange}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
                {sortedGames.slice(0, visibleCount).map((game, i) => (
                  <GameCard key={game.id} game={game} index={i} isHidden={hiddenSet.has(game.id)} craved={game.id === cravedGameId} />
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
            </>
          )}
        </section>
      )}

      {/* Arcade Vault — unlisted archive, Pro/Ultra only */}
      {!searchQuery && isPaidTier && vaultedGames.length > 0 && (
        <section className="container pb-12">
          <button
            onClick={() => setVaultOpen((v) => !v)}
            className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-dashed border-border/50 px-4 text-left text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors"
          >
            <Archive className="h-4 w-4" />
            <span className="font-display text-xs tracking-widest">ARCADE VAULT · {vaultedGames.length} RETIRED GAMES</span>
            <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${vaultOpen ? "rotate-180" : ""}`} />
          </button>
          {vaultOpen && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3 opacity-70">
              {vaultedGames.map((game, i) => (
                <GameCard key={game.id} game={game} index={i} />
              ))}
            </div>
          )}
        </section>
      )}

      <section id="suggest-game" className="container pb-16 space-y-4 max-w-2xl mx-auto">
        <BugReportForm externalOpen={bugReportOpen} />
        <SuggestGameForm />
      </section>

      {/* Ultra Early Access Teaser */}
      {!searchQuery && (
        <section className="container pb-12">
          <div className="mb-4 flex items-center gap-2">
            <Crown className="h-5 w-5 text-accent" />
            <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-foreground">
              COMING SOON TO ULTRA
            </h2>
          </div>
          <div className="-mx-8 flex gap-4 overflow-x-auto px-8 pb-2 scrollbar-hide sm:mx-0 sm:px-0">
            {[
              { title: "Void Arena", emoji: "🕳️", genre: "Battle Royale", status: "Early Access — April 2026" },
              { title: "Chrono Drift", emoji: "⏳", genre: "Puzzle RPG", status: "Early Access — May 2026" },
              { title: "Neon Siege", emoji: "⚡", genre: "Tower Defense", status: "Early Access — June 2026" },
            ].map((g) => (
              <div
                key={g.title}
                className="w-[260px] shrink-0 rounded-xl gradient-card border border-accent/20 p-5 relative overflow-hidden group"
              >
                <div className="absolute top-2 right-2 z-10 flex items-center justify-center w-7 h-7 rounded-full bg-accent/10 border border-accent/20">
                  <Lock className="h-3.5 w-3.5 text-accent/60" />
                </div>
                <div className="space-y-2">
                  <span className="text-4xl">{g.emoji}</span>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-sm font-bold tracking-wide text-foreground">{g.title}</h3>
                    <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[8px] font-display tracking-widest text-accent">
                      ULTRA
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    {g.genre} • {g.status}
                  </p>
                </div>
              </div>
            ))}
            <Link
              to={user?.subscriptionTier === "ultra" ? "/vip-club" : "/subscribe"}
              className="w-[180px] shrink-0 rounded-xl border border-dashed border-accent/30 flex flex-col items-center justify-center gap-2 p-5 hover:bg-accent/5 transition-colors"
            >
              <Crown className="h-8 w-8 text-accent/50" />
              <span className="font-display text-xs tracking-widest text-accent/70">
                {user?.subscriptionTier === "ultra" ? "ENTER VIP CLUB" : "GO ULTRA"}
              </span>
            </Link>
          </div>
        </section>
      )}
      </>)}
    </div>
  );
}
