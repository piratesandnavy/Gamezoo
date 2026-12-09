import { useState, useRef } from "react";
import { Mic, MicOff, Send, Loader2, Gem, Radio } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import giraffeLogo from "@/assets/giraffe-logo.png";

const SUGGESTION_GEMS_REWARD = 10;

export default function SuggestGameForm() {
  const { user, isAuthenticated, refreshProfile } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [idea, setIdea] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [gemsClaimed, setGemsClaimed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const recognitionRef = useRef<any>(null);

  const supportsSpeech = typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const toggleDictation = () => {
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const r = new SR();
    r.continuous = true; r.interimResults = true; r.lang = "en-US";
    r.onresult = (event: any) => {
      let t = "";
      for (let i = 0; i < event.results.length; i++) t += event.results[i][0].transcript;
      setIdea(t);
    };
    r.onerror = () => { setListening(false); toast.error("Microphone not available"); };
    r.onend = () => setListening(false);
    r.start(); recognitionRef.current = r; setListening(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const submitName = isAuthenticated ? (user?.username || "Visitor") : name.trim();
    const submitEmail = isAuthenticated ? (user?.email || "no-email") : email.trim();
    if (!isAuthenticated && (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
      toast.error("Please add your name and a valid email");
      return;
    }
    if (idea.trim().length < 10) { toast.error("Tell the keepers a bit more (10+ characters)"); return; }
    const body = (title.trim() ? `[${title.trim().slice(0, 80)}] ` : "") + idea.trim();
    setLoading(true);
    const { error } = await supabase.from("game_suggestions").insert({
      name: submitName.slice(0, 100),
      email: submitEmail.slice(0, 255),
      idea: body.slice(0, 2000),
    });
    setLoading(false);
    if (error) { toast.error("Dispatch failed — try again"); return; }
    setName(""); setEmail(""); setTitle(""); setIdea("");
    setSubmitted(true); setGemsClaimed(false);
    import("@/hooks/use-quest-tracker").then(({ emitQuestComplete }) =>
      emitQuestComplete("rung6_creator_spark", "+10 💎")).catch(() => {});
  };

  const handleClaimGems = async () => {
    if (!isAuthenticated || !user?.id) return;
    setClaiming(true);
    const { data, error } = await supabase.rpc("claim_suggestion_reward" as any);
    const res = data as { claimed?: boolean; reason?: string } | null;
    if (error || !res?.claimed) {
      setClaiming(false);
      toast.error(res?.reason === "daily_limit" ? "Daily bounty limit reached — come back tomorrow" : "No bounty to collect");
      setSubmitted(false);
      return;
    }
    await refreshProfile?.();
    setGemsClaimed(true);
    toast.success(`+${SUGGESTION_GEMS_REWARD} 💎 bounty collected`);
    setTimeout(() => { setSubmitted(false); setGemsClaimed(false); setClaiming(false); }, 2200);
  };

  return (
    <section className="relative w-full overflow-hidden rounded-2xl border border-primary/40 bg-card/80 shadow-[0_0_30px_hsl(var(--primary)/0.15)]">
      {/* Terminal header */}
      <header className="flex items-center gap-3 border-b border-primary/25 bg-primary/5 px-5 py-3">
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/50 bg-background">
          <img src={giraffeLogo} alt="" className="h-7 w-7 object-contain" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[10px] tracking-[0.3em] text-primary">ZOO BULLETIN · OFFICIAL DISPATCH</p>
          <p className="text-[11px] text-muted-foreground">From the Keepers of GameZoo</p>
        </div>
        <span className="flex items-center gap-1.5 font-display text-[9px] tracking-widest text-primary">
          <span className="h-2 w-2 animate-pulse rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary))]" />
          LIVE
        </span>
      </header>

      <div className="space-y-5 p-5 sm:p-7">
        <AnimatePresence mode="wait">
          {submitted ? (
            <motion.div key="ok" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4 py-6 text-center">
              <motion.div initial={{ rotate: -20, scale: 1.6, opacity: 0 }} animate={{ rotate: -8, scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 14 }}
                className="rounded-full border-4 border-double border-neon-yellow px-6 py-4 font-display text-sm tracking-[0.25em] text-neon-yellow">
                RECEIVED<br /><span className="text-[9px] tracking-[0.3em]">BY THE KEEPERS</span>
              </motion.div>
              <p className="max-w-sm text-sm text-muted-foreground">
                Your dispatch is on the keepers' desk. If your exhibit opens, your name goes on its marquee.
              </p>
              {isAuthenticated && !gemsClaimed ? (
                <Button onClick={handleClaimGems} disabled={claiming} variant="outline"
                  className="border-neon-yellow/40 bg-neon-yellow/10 font-display text-xs tracking-wider text-neon-yellow hover:bg-neon-yellow/20">
                  {claiming ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Gem className="mr-2 h-4 w-4" />}
                  COLLECT {SUGGESTION_GEMS_REWARD} 💎 BOUNTY
                </Button>
              ) : gemsClaimed ? (
                <p className="font-display text-xs tracking-wider text-neon-green">✅ BOUNTY COLLECTED</p>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <p className="text-xs text-muted-foreground">Sign in next time to earn the 💎 bounty.</p>
                  <Button onClick={() => setSubmitted(false)} variant="ghost" className="font-display text-xs tracking-wider text-muted-foreground">CLOSE</Button>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div key="form" exit={{ opacity: 0 }} className="space-y-5">
              <div className="space-y-2 text-center sm:text-left">
                <h2 className="font-display text-lg font-bold leading-tight tracking-wide text-foreground sm:text-xl">
                  EXPANDING THE ZOO — <span className="text-primary">WHAT EXHIBIT IS MISSING?</span>
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Attention, Zoo Visitors: the keepers are planning new exhibits. Tell us the game you wish lived here.
                  If we build it, your name goes on its marquee.
                </p>
                <div className="inline-flex items-center gap-2 rounded-full border border-neon-yellow/40 bg-neon-yellow/10 px-3 py-1 font-display text-[10px] tracking-widest text-neon-yellow">
                  <Gem className="h-3 w-3" /> VISITOR BOUNTY · +{SUGGESTION_GEMS_REWARD} 💎
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-border/60 bg-background/40 p-4">
                <p className="font-display text-[10px] tracking-[0.25em] text-muted-foreground">
                  VISITOR SUGGESTION SLIP{isAuthenticated && user?.username ? ` · ${user.username.toUpperCase()}` : ""}
                </p>
                {!isAuthenticated && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="bg-muted/40 text-base sm:text-sm" />
                    <Input type="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} className="bg-muted/40 text-base sm:text-sm" />
                  </div>
                )}
                <Input placeholder="Exhibit name (e.g. Neon Golf, Space Trader)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className="bg-muted/40 text-base sm:text-sm" />
                <div className="relative">
                  <Textarea placeholder="What is the game, and why would you play it every day?" value={idea}
                    onChange={(e) => setIdea(e.target.value)} maxLength={1900} rows={4}
                    className="resize-none bg-muted/40 pr-12 text-base sm:text-sm" />
                  {supportsSpeech && (
                    <button type="button" onClick={toggleDictation} title={listening ? "Stop dictation" : "Dictate"}
                      className={`absolute right-3 top-3 rounded-full p-1.5 transition-colors ${listening ? "animate-pulse bg-destructive/20 text-destructive" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
                      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>
                  )}
                </div>
                <Button type="submit" disabled={loading}
                  className="w-full bg-neon-yellow font-display text-xs tracking-wider text-background shadow-[0_0_20px_hsl(var(--neon-yellow)/0.35)] hover:bg-neon-yellow/90">
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  DISPATCH TO ZOO KEEPERS (+{SUGGESTION_GEMS_REWARD} 💎)
                </Button>
                <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                  <Radio className="h-3 w-3" /> Every dispatch is read by a keeper.
                </p>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
