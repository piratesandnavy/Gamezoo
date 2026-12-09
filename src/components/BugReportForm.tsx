import { useState, useRef, useCallback, useEffect } from "react";
import { fireConfetti } from "@/lib/confetti";
import { Bug, Send, Loader2, ChevronDown, ImagePlus, X, CheckCircle, Gem, Mic } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { GAMES } from "@/lib/games-data";

const BUG_REPORT_GEMS_REWARD = 5;

export default function BugReportForm({ externalOpen, defaultGameName, screenshotFile }: {externalOpen?: boolean;defaultGameName?: string;screenshotFile?: File | null;}) {
  const { user, isAuthenticated, refreshProfile } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (screenshotFile) {
      setScreenshot(screenshotFile);
      setPreviewUrl(URL.createObjectURL(screenshotFile));
    }
  }, [screenshotFile]);

  useEffect(() => {
    if (externalOpen) {
      setOpen(true);
      setTimeout(() => {
        containerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
    }
  }, [externalOpen]);
  const [gameName, setGameName] = useState(defaultGameName || "");

  useEffect(() => {
    if (defaultGameName) setGameName(defaultGameName);
  }, [defaultGameName]);
  const [description, setDescription] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [gemsClaimed, setGemsClaimed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [isDictating, setIsDictating] = useState(false);
  const recognitionRef = useRef<any>(null);

  const toggleDictation = () => {
    if (isDictating) {
      recognitionRef.current?.stop();
      setIsDictating(false);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error("Speech recognition is not supported in your browser");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    let finalTranscript = description;
    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += (finalTranscript ? " " : "") + transcript;
        } else {
          interim += transcript;
        }
      }
      setDescription(finalTranscript + (interim ? " " + interim : ""));
    };
    recognition.onerror = () => { setIsDictating(false); };
    recognition.onend = () => { setIsDictating(false); };
    recognitionRef.current = recognition;
    recognition.start();
    setIsDictating(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Screenshot must be under 5MB");
      return;
    }
    setScreenshot(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearScreenshot = () => {
    setScreenshot(null);
    setPreviewUrl(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAuthenticated || !user?.id) {
      toast.error("Please sign in to report a bug");
      return;
    }

    if (!gameName.trim() || !description.trim()) {
      toast.error("Please fill in the game name and description");
      return;
    }

    if (description.trim().length > 2000) {
      toast.error("Description must be less than 2000 characters");
      return;
    }

    setLoading(true);

    let screenshotUrl: string | null = null;

    if (screenshot) {
      const ext = screenshot.name.split(".").pop();
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.
      from("bug-screenshots").
      upload(path, screenshot);

      if (uploadError) {
        toast.error("Failed to upload screenshot");
        setLoading(false);
        return;
      }

      const { data: urlData } = supabase.storage.
      from("bug-screenshots").
      getPublicUrl(path);
      screenshotUrl = urlData.publicUrl;
    }

    const { error } = await supabase.from("bug_reports").insert({
      user_id: user.id,
      game_name: gameName.trim().slice(0, 200),
      description: description.trim().slice(0, 2000),
      screenshot_url: screenshotUrl
    });

    setLoading(false);

    if (error) {
      toast.error("Something went wrong. Try again!");
    } else {
      setGameName("");
      setDescription("");
      clearScreenshot();
      setSubmitted(true);
      setGemsClaimed(false);
      setOpen(true);
      import("@/hooks/use-quest-tracker").then(({ emitQuestComplete }) =>
        emitQuestComplete("rung8_civic", "+5 💎 (if confirmed)"),
      ).catch(() => {});
    }
  };

  const handleClaimGems = async () => {
    if (!isAuthenticated || !user?.id) return;
    setClaiming(true);
    const { data, error } = await supabase.rpc("claim_bug_report_reward" as any);
    const res = data as { claimed?: boolean; reason?: string } | null;
    if (error || !res?.claimed) {
      setClaiming(false);
      toast.error(res?.reason === "daily_limit" ? "Daily reward limit reached — come back tomorrow" : "No reward to collect");
      setOpen(false);
      return;
    }
    await refreshProfile?.();
    setGemsClaimed(true);
    fireConfetti();
    toast.success(`+${BUG_REPORT_GEMS_REWARD} 💎 gems collected!`);
    setTimeout(() => {
      setOpen(false);
      setTimeout(() => {
        setSubmitted(false);
        setGemsClaimed(false);
        setClaiming(false);
      }, 400);
    }, 1400);
  };

  const handleDismiss = () => setSubmitted(false);

  return (
    <div ref={containerRef} className={externalOpen ? "w-full overflow-hidden" : "mx-auto w-full rounded-xl gradient-card neon-border overflow-hidden"}>
        <button
        onClick={() => !externalOpen && setOpen(!open)}
        className="w-full flex items-center justify-between p-6 sm:px-8">
        
          <div className="flex items-center gap-3">
            <Bug className="h-5 w-5 text-destructive" />
            <h2 className="font-display text-lg font-bold tracking-wide text-foreground whitespace-nowrap">
              REPORT A BUG
            </h2>
          </div>
          <motion.div className={externalOpen ? "hidden" : ""} animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown className="h-5 w-5 text-muted-foreground" />
          </motion.div>
        </button>

        <AnimatePresence mode="wait">
          {open &&
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="overflow-hidden">
          
              <AnimatePresence mode="wait">
                {submitted ?
            <motion.div
              key="thanks"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="px-6 sm:px-8 pb-6 sm:pb-8 flex flex-col items-center justify-center py-8 gap-4">
              
                    <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 0.5 }}>
                
                      <CheckCircle className="h-12 w-12 text-neon-yellow" />
                    </motion.div>
                    <p className="font-display text-base tracking-wider text-foreground text-center">
                      BUG REPORTED!
                    </p>
                    <p className="text-sm text-muted-foreground text-center">
                      Thanks for helping us squash bugs! 🐛✨
                    </p>

                    {isAuthenticated && !gemsClaimed ?
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="flex flex-col items-center gap-3">
                
                        <p className="text-sm text-muted-foreground text-center">
                          You earned a reward!
                        </p>
                        <Button
                  onClick={handleClaimGems}
                  disabled={claiming}
                  className="font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/30 hover:bg-neon-yellow/30"
                  variant="outline">
                  
                          {claiming ?
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> :

                  <Gem className="h-4 w-4 mr-2" />
                  }
                          COLLECT {BUG_REPORT_GEMS_REWARD} GEMS
                        </Button>
                      </motion.div> :
              gemsClaimed ?
              <motion.p
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                className="font-display text-sm tracking-wider text-neon-yellow text-center">
                
                        ✅ GEMS COLLECTED!
                      </motion.p> :

              <Button
                onClick={handleDismiss}
                variant="ghost"
                className="font-display text-xs tracking-wider text-muted-foreground">
                
                        DISMISS
                      </Button>
              }
                  </motion.div> :

            <motion.div
              key="form"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="px-6 sm:px-8 pb-6 sm:pb-8 space-y-4">
              
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      Found something broken?&nbsp;
                    </p>

                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div>
                        











                  
                      </div>

                      <div className="relative">
                        <Textarea
                    placeholder="Describe the bug and we'll squash it! 🐛 ... Okay, What happened?"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={2000}
                    rows={4}
                    className="bg-muted/50 border-border font-body resize-none pr-12" />
                        <button
                    type="button"
                    onClick={toggleDictation}
                    className={`absolute bottom-2 right-2 p-2 rounded-full transition-colors ${isDictating ? "bg-destructive text-destructive-foreground animate-pulse" : "bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80"}`}
                    title={isDictating ? "Stop dictation" : "Start dictation"}>
                          <Mic className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Screenshot upload */}
                      <div>
                        <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden" />
                  
                        {previewUrl ?
                  <div className="relative inline-block">
                            <img
                      src={previewUrl}
                      alt="Screenshot preview"
                      className="h-20 w-auto rounded-lg border border-border" />
                    
                            <button
                      type="button"
                      onClick={clearScreenshot}
                      className="absolute -top-2 -right-2 rounded-full bg-destructive text-destructive-foreground p-0.5">
                      
                              <X className="h-3 w-3" />
                            </button>
                          </div> :

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileRef.current?.click()}
                    className="font-display text-[10px] tracking-wider text-muted-foreground border-border gap-1 h-7 px-2.5 py-0">
                    <ImagePlus className="h-3 w-3" />
                    SCREENSHOT
                  </Button>
                  }
                      </div>

                      <Button
                  type="submit"
                  disabled={loading || !isAuthenticated}
                  className="w-full font-display text-xs tracking-wider bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  
                        {loading ?
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> :

                  <Send className="h-4 w-4 mr-2" />
                  }
                        {isAuthenticated ? "SUBMIT BUG REPORT" : "SIGN IN TO REPORT"}
                      </Button>
                    </form>
                  </motion.div>
            }
              </AnimatePresence>
            </motion.div>
        }
        </AnimatePresence>
    </div>);

}