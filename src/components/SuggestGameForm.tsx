import { useState, useRef, useEffect, useMemo } from "react";
import { useTypewriterPhrases } from "@/hooks/use-typewriter";
import { Lightbulb, Mic, MicOff, Send, Loader2, PartyPopper, Gem, Wand2, Lock, Crown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { Link } from "react-router-dom";

const SUGGESTION_GEMS_REWARD = 10;

const SUGGEST_PHRASES = ["SUGGEST A GAME?", "GOT AN IDEA?", "WHAT SHOULD WE BUILD?", "DREAM IT UP!"];

const BUILDING_MESSAGES = [
  "Laying out pixels…",
  "Adding power-ups…",
  "Teaching enemies to fight…",
  "Wiring up the controls…",
  "Polishing the fun…",
  "Almost there…",
];

export default function SuggestGameForm() {
  const { user, isAuthenticated, refreshProfile } = useAuth();
  const phrases = useMemo(() => SUGGEST_PHRASES, []);
  const headingText = useTypewriterPhrases(phrases, 60, 2500);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [idea, setIdea] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [gemsClaimed, setGemsClaimed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const recognitionRef = useRef<any>(null);

  // AI Game Builder state
  const [building, setBuilding] = useState(false);
  const [builtGame, setBuiltGame] = useState<any>(null);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);

  const isPro = user?.subscriptionTier === "pro" || user?.subscriptionTier === "ultra";

  useEffect(() => {
    if (!building) return;
    setLoadingMsgIdx(0);
    const interval = setInterval(() => {
      setLoadingMsgIdx((prev) => (prev + 1) % BUILDING_MESSAGES.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [building]);

  const handleBuildGame = async () => {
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
        toast.success("Game generated! It's been submitted for review.");
      }
    } catch {
      toast.error("Something went wrong. Try again!");
    } finally {
      setBuilding(false);
    }
  };

  const supportsSpeech = typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const toggleDictation = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !email.trim() || !idea.trim()) {
      toast.error("Please fill in all fields");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      toast.error("Please enter a valid email address");
      return;
    }

    if (idea.trim().length > 2000) {
      toast.error("Idea must be less than 2000 characters");
      return;
    }

    setLoading(true);
    const { error } = await supabase.from("game_suggestions").insert({
      name: name.trim().slice(0, 100),
      email: email.trim().slice(0, 255),
      idea: idea.trim().slice(0, 2000),
    });

    setLoading(false);

    if (error) {
      toast.error("Something went wrong. Try again!");
    } else {
      setName("");
      setEmail("");
      setIdea("");
      setShowConfetti(true);
      setSubmitted(true);
      setGemsClaimed(false);
      setTimeout(() => setShowConfetti(false), 2000);
    }
  };

  const handleClaimGems = async () => {
    if (!isAuthenticated || !user?.id) return;
    setClaiming(true);
    await supabase
      .from("profiles")
      .update({ gems: (user.gems || 0) + SUGGESTION_GEMS_REWARD })
      .eq("user_id", user.id);
    await refreshProfile?.();
    setGemsClaimed(true);
    toast.success(`+${SUGGESTION_GEMS_REWARD} 💎 gems collected!`);
    setTimeout(() => {
      setSubmitted(false);
      setGemsClaimed(false);
      setClaiming(false);
    }, 2000);
  };

  const handleDismiss = () => {
    setSubmitted(false);
  };

  const confettiEmojis = ["🎮", "🎯", "🕹️", "⭐", "🚀", "💎", "🏆", "🎲", "✨", "🔥"];
  const confettiColors = [
    "text-primary", "text-secondary", "text-accent",
    "text-neon-yellow", "text-neon-green",
  ];

  return (
      <div className="relative w-full rounded-xl gradient-card neon-border p-6 sm:p-8 space-y-6 overflow-hidden">
        {/* Confetti burst */}
        <AnimatePresence>
          {showConfetti && (
            <>
              {Array.from({ length: 24 }).map((_, i) => {
                const angle = (i / 24) * 360;
                const distance = 80 + Math.random() * 120;
                const x = Math.cos((angle * Math.PI) / 180) * distance;
                const y = Math.sin((angle * Math.PI) / 180) * distance - 40;
                return (
                  <motion.span
                    key={i}
                    initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    animate={{ opacity: 0, x, y, scale: 0.5, rotate: Math.random() * 360 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.2 + Math.random() * 0.5, ease: "easeOut" }}
                    className={`absolute left-1/2 top-1/2 text-lg pointer-events-none z-20 ${confettiColors[i % confettiColors.length]}`}
                  >
                    {confettiEmojis[i % confettiEmojis.length]}
                  </motion.span>
                );
              })}
            </>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-3">
          <Lightbulb className="h-6 w-6 text-neon-yellow" />
          <h2 className="font-display text-xl font-bold tracking-wide text-foreground">
            {headingText}<span className="animate-pulse">|</span>
          </h2>
        </div>

        <AnimatePresence mode="wait">
          {submitted ? (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="flex flex-col items-center justify-center py-8 gap-4"
            >
              <motion.div
                animate={{ rotate: [0, -10, 10, -10, 0] }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                <PartyPopper className="h-12 w-12 text-neon-yellow" />
              </motion.div>
              <p className="font-display text-base tracking-wider text-foreground text-center">
                IDEA RECEIVED!
              </p>

              {isAuthenticated && !gemsClaimed ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="flex flex-col items-center gap-3"
                >
                  <p className="text-sm text-muted-foreground text-center">
                    You earned a reward!
                  </p>
                  <Button
                    onClick={handleClaimGems}
                    disabled={claiming}
                    className="font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/30 hover:bg-neon-yellow/30"
                    variant="outline"
                  >
                    {claiming ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Gem className="h-4 w-4 mr-2" />
                    )}
                    COLLECT {SUGGESTION_GEMS_REWARD} GEMS
                  </Button>
                </motion.div>
              ) : gemsClaimed ? (
                <motion.p
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="font-display text-sm tracking-wider text-neon-green text-center"
                >
                  ✅ GEMS COLLECTED!
                </motion.p>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <p className="text-sm text-muted-foreground text-center">
                    Sign in to earn gems for suggestions!
                  </p>
                  <Button
                    onClick={handleDismiss}
                    variant="ghost"
                    className="font-display text-xs tracking-wider text-muted-foreground"
                  >
                    DISMISS
                  </Button>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div key="form" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                Got a game idea? Share it below and we'll credit you when it pops into the Zoo!
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={100}
                    className="bg-muted/50 border-border font-body"
                    disabled={building}
                  />
                  <Input
                    type="email"
                    placeholder="Your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    maxLength={255}
                    className="bg-muted/50 border-border font-body"
                    disabled={building}
                  />
                </div>

                <div className="relative">
                  <Textarea
                    placeholder="Describe your game idea… tap the mic to dictate!"
                    value={idea}
                    onChange={(e) => setIdea(e.target.value)}
                    maxLength={2000}
                    rows={4}
                    className="bg-muted/50 border-border font-body pr-12 resize-none"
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
                </div>

                <div className="flex gap-3">
                  <Button
                    type="submit"
                    disabled={loading || building}
                    className="flex-1 font-display text-xs tracking-wider bg-gradient-to-r from-yellow-500 via-amber-400 to-yellow-500 text-background hover:from-yellow-400 hover:via-amber-300 hover:to-yellow-400 shadow-[0_0_20px_hsl(45,100%,50%,0.3)] hover:shadow-[0_0_30px_hsl(45,100%,50%,0.5)]"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Send className="h-4 w-4 mr-2" />
                    )}
                    SUBMIT IDEA
                  </Button>

                  <Button
                    type="button"
                    onClick={handleBuildGame}
                    disabled={loading || building}
                    className="flex-1 font-display text-xs tracking-wider bg-gradient-to-r from-primary via-secondary to-primary text-primary-foreground hover:opacity-90"
                  >
                    <Wand2 className="h-4 w-4 mr-2" />
                    BUILD THIS GAME ✨
                    {!isPro && (
                      <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-background/20 px-1.5 py-0.5 text-[9px]">
                        <Crown className="h-2.5 w-2.5" /> PRO
                      </span>
                    )}
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Building overlay */}
        <AnimatePresence>
          {building && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="rounded-lg border border-primary/30 bg-primary/5 p-6 space-y-4"
            >
              <div className="flex items-center justify-center gap-3">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                >
                  <Wand2 className="h-6 w-6 text-primary" />
                </motion.div>
                <p className="font-display text-sm tracking-wider text-foreground">
                  AI IS BUILDING YOUR GAME
                </p>
              </div>

              <Progress value={undefined} className="h-2 w-full [&>div]:animate-pulse [&>div]:bg-primary" />

              <AnimatePresence mode="wait">
                <motion.p
                  key={loadingMsgIdx}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.3 }}
                  className="text-center text-sm text-muted-foreground"
                >
                  {BUILDING_MESSAGES[loadingMsgIdx]}
                </motion.p>
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Built game preview */}
        <AnimatePresence>
          {builtGame && !building && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-lg border border-neon-green/30 bg-neon-green/5 p-4 space-y-3"
            >
              <div className="flex items-center gap-2">
                <span className="text-2xl">{builtGame.emoji}</span>
                <div>
                  <p className="font-display text-sm tracking-wider text-foreground">{builtGame.title}</p>
                  <p className="text-xs text-muted-foreground">{builtGame.description}</p>
                </div>
              </div>
              <div className="rounded-lg overflow-hidden border border-border/30" style={{ height: 300 }}>
                <iframe
                  srcDoc={builtGame.html_code}
                  sandbox="allow-scripts"
                  className="w-full h-full border-0"
                  title={`Preview: ${builtGame.title}`}
                />
              </div>
              <p className="text-xs text-muted-foreground text-center">
                ✅ Submitted for review! Your game will be available to everyone once approved.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
  );
}
  const { user, isAuthenticated, refreshProfile } = useAuth();
  const phrases = useMemo(() => SUGGEST_PHRASES, []);
  const headingText = useTypewriterPhrases(phrases, 60, 2500);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [idea, setIdea] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [gemsClaimed, setGemsClaimed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const recognitionRef = useRef<any>(null);

  // AI Game Builder state
  const [buildPrompt, setBuildPrompt] = useState("");
  const [building, setBuilding] = useState(false);
  const [builtGame, setBuiltGame] = useState<any>(null);

  const isPro = user?.subscriptionTier === "pro" || user?.subscriptionTier === "ultra";

  const handleBuildGame = async () => {
    if (!isAuthenticated) {
      toast("Sign in to build games ✨", {
        action: { label: "Sign in", onClick: () => { window.location.href = "/login"; } },
      });
      return;
    }
    if (!isPro) return;
    if (!buildPrompt.trim() || buildPrompt.trim().length < 10) {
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
          body: JSON.stringify({ prompt: buildPrompt.trim() }),
        }
      );
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || "Failed to generate game");
      } else {
        setBuiltGame(result.game);
        toast.success("Game generated! It's been submitted for review.");
      }
    } catch {
      toast.error("Something went wrong. Try again!");
    } finally {
      setBuilding(false);
    }
  };

  const supportsSpeech = typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const toggleDictation = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !email.trim() || !idea.trim()) {
      toast.error("Please fill in all fields");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      toast.error("Please enter a valid email address");
      return;
    }

    if (idea.trim().length > 2000) {
      toast.error("Idea must be less than 2000 characters");
      return;
    }

    setLoading(true);
    const { error } = await supabase.from("game_suggestions").insert({
      name: name.trim().slice(0, 100),
      email: email.trim().slice(0, 255),
      idea: idea.trim().slice(0, 2000),
    });

    setLoading(false);

    if (error) {
      toast.error("Something went wrong. Try again!");
    } else {
      setName("");
      setEmail("");
      setIdea("");
      setShowConfetti(true);
      setSubmitted(true);
      setGemsClaimed(false);
      setTimeout(() => setShowConfetti(false), 2000);
    }
  };

  const handleClaimGems = async () => {
    if (!isAuthenticated || !user?.id) return;
    setClaiming(true);
    await supabase
      .from("profiles")
      .update({ gems: (user.gems || 0) + SUGGESTION_GEMS_REWARD })
      .eq("user_id", user.id);
    await refreshProfile?.();
    setGemsClaimed(true);
    toast.success(`+${SUGGESTION_GEMS_REWARD} 💎 gems collected!`);
    setTimeout(() => {
      setSubmitted(false);
      setGemsClaimed(false);
      setClaiming(false);
    }, 2000);
  };

  const handleDismiss = () => {
    setSubmitted(false);
  };

  const confettiEmojis = ["🎮", "🎯", "🕹️", "⭐", "🚀", "💎", "🏆", "🎲", "✨", "🔥"];
  const confettiColors = [
    "text-primary", "text-secondary", "text-accent",
    "text-neon-yellow", "text-neon-green",
  ];

  return (
      <div className="relative w-full rounded-xl gradient-card neon-border p-6 sm:p-8 space-y-6 overflow-hidden">
        {/* Confetti burst */}
        <AnimatePresence>
          {showConfetti && (
            <>
              {Array.from({ length: 24 }).map((_, i) => {
                const angle = (i / 24) * 360;
                const distance = 80 + Math.random() * 120;
                const x = Math.cos((angle * Math.PI) / 180) * distance;
                const y = Math.sin((angle * Math.PI) / 180) * distance - 40;
                return (
                  <motion.span
                    key={i}
                    initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    animate={{ opacity: 0, x, y, scale: 0.5, rotate: Math.random() * 360 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.2 + Math.random() * 0.5, ease: "easeOut" }}
                    className={`absolute left-1/2 top-1/2 text-lg pointer-events-none z-20 ${confettiColors[i % confettiColors.length]}`}
                  >
                    {confettiEmojis[i % confettiEmojis.length]}
                  </motion.span>
                );
              })}
            </>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-3">
          <Lightbulb className="h-6 w-6 text-neon-yellow" />
          <h2 className="font-display text-xl font-bold tracking-wide text-foreground">
            {headingText}<span className="animate-pulse">|</span>
          </h2>
        </div>

        <AnimatePresence mode="wait">
          {submitted ? (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="flex flex-col items-center justify-center py-8 gap-4"
            >
              <motion.div
                animate={{ rotate: [0, -10, 10, -10, 0] }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                <PartyPopper className="h-12 w-12 text-neon-yellow" />
              </motion.div>
              <p className="font-display text-base tracking-wider text-foreground text-center">
                IDEA RECEIVED!
              </p>

              {isAuthenticated && !gemsClaimed ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="flex flex-col items-center gap-3"
                >
                  <p className="text-sm text-muted-foreground text-center">
                    You earned a reward!
                  </p>
                  <Button
                    onClick={handleClaimGems}
                    disabled={claiming}
                    className="font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/30 hover:bg-neon-yellow/30"
                    variant="outline"
                  >
                    {claiming ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Gem className="h-4 w-4 mr-2" />
                    )}
                    COLLECT {SUGGESTION_GEMS_REWARD} GEMS
                  </Button>
                </motion.div>
              ) : gemsClaimed ? (
                <motion.p
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="font-display text-sm tracking-wider text-neon-green text-center"
                >
                  ✅ GEMS COLLECTED!
                </motion.p>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <p className="text-sm text-muted-foreground text-center">
                    Sign in to earn gems for suggestions!
                  </p>
                  <Button
                    onClick={handleDismiss}
                    variant="ghost"
                    className="font-display text-xs tracking-wider text-muted-foreground"
                  >
                    DISMISS
                  </Button>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div key="form" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                Got a game idea? Share it below and we'll credit you when it pops into the Zoo!
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={100}
                    className="bg-muted/50 border-border font-body"
                  />
                  <Input
                    type="email"
                    placeholder="Your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    maxLength={255}
                    className="bg-muted/50 border-border font-body"
                  />
                </div>

                <div className="relative">
                  <Textarea
                    placeholder="Describe your game idea… tap the mic to dictate!"
                    value={idea}
                    onChange={(e) => setIdea(e.target.value)}
                    maxLength={2000}
                    rows={4}
                    className="bg-muted/50 border-border font-body pr-12 resize-none"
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
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full font-display text-xs tracking-wider bg-gradient-to-r from-yellow-500 via-amber-400 to-yellow-500 text-background hover:from-yellow-400 hover:via-amber-300 hover:to-yellow-400 shadow-[0_0_20px_hsl(45,100%,50%,0.3)] hover:shadow-[0_0_30px_hsl(45,100%,50%,0.5)]"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Send className="h-4 w-4 mr-2" />
                  )}
                  SUBMIT IDEA
                </Button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* BUILD THIS GAME section */}
        <div className="border-t border-border/30 pt-6 mt-6 space-y-4">
          <div className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-primary" />
            <h3 className="font-display text-sm font-bold tracking-wider text-foreground">BUILD THIS GAME ✨</h3>
            {!isPro && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-display tracking-wider text-primary">
                <Crown className="h-3 w-3" /> PRO
              </span>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Describe your dream game and our AI will build it for you! Approved games become playable by everyone.
          </p>

          {isPro ? (
            <div className="space-y-3">
              <Textarea
                placeholder="Describe your game... e.g. 'A space shooter where you dodge asteroids and collect power-ups'"
                value={buildPrompt}
                onChange={(e) => setBuildPrompt(e.target.value)}
                maxLength={1000}
                rows={3}
                className="bg-muted/50 border-border font-body resize-none"
                disabled={building}
              />
              <Button
                onClick={handleBuildGame}
                disabled={building || buildPrompt.trim().length < 10}
                className="w-full font-display text-xs tracking-wider bg-gradient-to-r from-primary via-secondary to-primary text-primary-foreground hover:opacity-90"
              >
                {building ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    AI IS BUILDING YOUR GAME...
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4 mr-2" />
                    BUILD THIS GAME
                  </>
                )}
              </Button>

              {builtGame && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-lg border border-neon-green/30 bg-neon-green/5 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{builtGame.emoji}</span>
                    <div>
                      <p className="font-display text-sm tracking-wider text-foreground">{builtGame.title}</p>
                      <p className="text-xs text-muted-foreground">{builtGame.description}</p>
                    </div>
                  </div>
                  <div className="rounded-lg overflow-hidden border border-border/30" style={{ height: 300 }}>
                    <iframe
                      srcDoc={builtGame.html_code}
                      sandbox="allow-scripts"
                      className="w-full h-full border-0"
                      title={`Preview: ${builtGame.title}`}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground text-center">
                    ✅ Submitted for review! Your game will be available to everyone once approved.
                  </p>
                </motion.div>
              )}
            </div>
          ) : (
            <Link to={isAuthenticated ? "/subscribe" : "/login"}>
              <Button
                variant="outline"
                className="w-full font-display text-xs tracking-wider border-primary/30 text-primary hover:bg-primary/10"
              >
                <Lock className="h-4 w-4 mr-2" />
                {isAuthenticated ? "UPGRADE TO PRO TO BUILD GAMES" : "SIGN IN & UPGRADE TO BUILD GAMES"}
              </Button>
            </Link>
          )}
        </div>
      </div>
  );
}
