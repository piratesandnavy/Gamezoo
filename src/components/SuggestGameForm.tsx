import { useState, useRef, useEffect, useMemo } from "react";
import ChallengeButton from "@/components/ChallengeButton";
import { useTypewriterPhrases } from "@/hooks/use-typewriter";
import { Lightbulb, Mic, MicOff, Send, Loader2, PartyPopper, Gem, Wand2, Sparkles } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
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

  const [building, setBuilding] = useState(false);
  const [builtGame, setBuiltGame] = useState<any>(null);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [sparkCount, setSparkCount] = useState(0);
  const [sparking, setSparking] = useState(false);
  const [sparkGlow, setSparkGlow] = useState(false);
  const [notifyMe, setNotifyMe] = useState(true);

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
        // Set notify flag if checked
        if (notifyMe && result.game?.id) {
          await supabase
            .from("community_games")
            .update({ notify_on_approve: true } as any)
            .eq("id", result.game.id);
        }
      }
    } catch {
      toast.error("Something went wrong. Try again!");
    } finally {
      setBuilding(false);
    }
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
        setSparkCount(prev => prev + 1);
        setSparkGlow(true);
        setTimeout(() => setSparkGlow(false), 1200);
      }
    } catch {
      toast.error("Spark failed — try again!");
    } finally {
      setSparking(false);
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
    if (idea.trim().length > 2000) {
      toast.error("Idea must be less than 2000 characters");
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("game_suggestions").insert({
      name: submitName.slice(0, 100),
      email: submitEmail.slice(0, 255),
      idea: idea.trim().slice(0, 2000),
    });
    setLoading(false);
    if (error) {
      toast.error("Something went wrong. Try again!");
    } else {
      setName("");
      setEmail("");
      setIdea("");
      setSparkCount(0);
      setShowConfetti(true);
      setSubmitted(true);
      setGemsClaimed(false);
      setTimeout(() => setShowConfetti(false), 2000);
      import("@/hooks/use-quest-tracker").then(({ emitQuestComplete }) =>
        emitQuestComplete("rung6_creator_spark", "+10 💎"),
      ).catch(() => {});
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

  const handleDismiss = () => setSubmitted(false);

  const confettiEmojis = ["🎮", "🎯", "🕹️", "⭐", "🚀", "💎", "🏆", "🎲", "✨", "🔥"];
  const confettiColors = ["text-primary", "text-secondary", "text-accent", "text-neon-yellow", "text-neon-green"];

  return (
    <div className="relative w-full rounded-xl gradient-card neon-border p-6 sm:p-8 space-y-6 overflow-hidden">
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
            <motion.div animate={{ rotate: [0, -10, 10, -10, 0] }} transition={{ duration: 0.6, delay: 0.2 }}>
              <PartyPopper className="h-12 w-12 text-neon-yellow" />
            </motion.div>
            <p className="font-display text-base tracking-wider text-foreground text-center">IDEA RECEIVED!</p>

            {isAuthenticated && !gemsClaimed ? (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="flex flex-col items-center gap-3">
                <p className="text-sm text-muted-foreground text-center">You earned a reward!</p>
                <Button onClick={handleClaimGems} disabled={claiming} className="font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/30 hover:bg-neon-yellow/30" variant="outline">
                  {claiming ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Gem className="h-4 w-4 mr-2" />}
                  COLLECT {SUGGESTION_GEMS_REWARD} GEMS
                </Button>
              </motion.div>
            ) : gemsClaimed ? (
              <motion.p initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} className="font-display text-sm tracking-wider text-neon-green text-center">
                ✅ GEMS COLLECTED!
              </motion.p>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <p className="text-sm text-muted-foreground text-center">Sign in to earn gems for suggestions!</p>
                <Button onClick={handleDismiss} variant="ghost" className="font-display text-xs tracking-wider text-muted-foreground">DISMISS</Button>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              Got a game idea? SHARE it below and we'll make it for you. Also, we'll credit you when it pops into the Zoo! Or bettre yet, why don't you BUILD IT YOURSELF using our ZOO AI game engine!?
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {isAuthenticated ? (
                <div className="flex items-center gap-3 py-2">
                  <Avatar className="h-8 w-8 border border-primary/30">
                    <AvatarImage src={user?.avatarUrl || undefined} />
                    <AvatarFallback className="text-xs font-bold">{(user?.username || "?")[0].toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="text-sm text-muted-foreground">
                    Submitting as <span className="font-medium text-foreground">{user?.username || "User"}</span>
                  </span>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="bg-muted/50 border-border font-body" disabled={building} />
                  <Input type="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} className="bg-muted/50 border-border font-body" disabled={building} />
                </div>
              )}

              <div className="relative">
                <Textarea
                  placeholder="Describe your game idea… tap the mic to dictate!"
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  maxLength={2000}
                  rows={4}
                  className={`bg-muted/50 border-border font-body pr-12 resize-none transition-shadow duration-700 ${sparkGlow ? "shadow-[0_0_15px_hsl(45,100%,50%,0.4)] border-yellow-500/50" : ""}`}
                  disabled={building}
                />
                {supportsSpeech && (
                  <button
                    type="button"
                    onClick={toggleDictation}
                    className={`absolute right-3 top-3 rounded-full p-1.5 transition-colors ${
                      listening ? "bg-destructive/20 text-destructive animate-pulse" : "bg-muted text-muted-foreground hover:text-foreground"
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
                    sparking ? "text-yellow-400 animate-spin" : "bg-muted text-yellow-500 hover:text-yellow-300 hover:bg-yellow-500/10"
                  } disabled:opacity-30`}
                  title="✨ Spark — AI twist injection"
                >
                  <Sparkles className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  type="submit"
                  disabled={loading || building}
                  className="flex-1 font-display text-xs tracking-wider bg-gradient-to-r from-yellow-500 via-amber-400 to-yellow-500 text-background hover:from-yellow-400 hover:via-amber-300 hover:to-yellow-400 shadow-[0_0_20px_hsl(45,100%,50%,0.3)] hover:shadow-[0_0_30px_hsl(45,100%,50%,0.5)]"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                  SUBMIT IDEA
                </Button>

                {isPro ? (
                  <Button
                    type="button"
                    onClick={handleBuildGame}
                    disabled={loading || building}
                    className="flex-1 font-display text-xs tracking-wider bg-gradient-to-r from-primary via-secondary to-primary text-primary-foreground hover:opacity-90"
                  >
                    <Wand2 className="h-4 w-4 mr-2" />
                    BUILD IT YOURSELF ✨
                  </Button>
                ) : (
                  <Link to="/subscribe" className="flex-1">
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
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
                <Wand2 className="h-6 w-6 text-primary" />
              </motion.div>
              <p className="font-display text-sm tracking-wider text-foreground">WE ARE COOKING...</p>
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
            {isAuthenticated && (
              <label className="flex items-center justify-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={notifyMe}
                  onChange={(e) => setNotifyMe(e.target.checked)}
                  className="h-4 w-4 rounded border-primary accent-primary"
                />
                <span className="text-xs text-muted-foreground">🔔 Notify me on my Profile when it's ready</span>
              </label>
            )}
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
            {isAuthenticated && (
              <label className="flex items-center justify-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyMe}
                  onChange={async (e) => {
                    setNotifyMe(e.target.checked);
                    if (builtGame?.id) {
                      await supabase
                        .from("community_games")
                        .update({ notify_on_approve: e.target.checked } as any)
                        .eq("id", builtGame.id);
                    }
                  }}
                  className="h-4 w-4 rounded border-primary accent-primary"
                />
                <span className="text-xs text-muted-foreground">🔔 Notify me on my Profile when it's ready</span>
              </label>
            )}
            <div className="flex justify-center pt-1">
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
  );
}
