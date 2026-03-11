import { useState, useRef, useCallback } from "react";
import { Lightbulb, Mic, MicOff, Send, Loader2, PartyPopper } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function SuggestGameForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [idea, setIdea] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const recognitionRef = useRef<any>(null);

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
      toast.success("🎮 Idea submitted! We'll credit you when it lands in the Zoo!");
      setName("");
      setEmail("");
      setIdea("");
      setShowConfetti(true);
      setSubmitted(true);
      setTimeout(() => {
        setShowConfetti(false);
        setSubmitted(false);
      }, 3000);
    }
  };

  const confettiEmojis = ["🎮", "🎯", "🕹️", "⭐", "🚀", "💎", "🏆", "🎲", "✨", "🔥"];
  const confettiColors = [
    "text-primary", "text-secondary", "text-accent",
    "text-neon-yellow", "text-neon-green",
  ];

  return (
    <section className="container pb-20">
      <div className="mx-auto max-w-xl rounded-xl gradient-card neon-border p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <Lightbulb className="h-6 w-6 text-neon-yellow" />
          <h2 className="font-display text-xl font-bold tracking-wide text-foreground">
            SUGGEST A GAME
          </h2>
        </div>

        <p className="text-sm text-muted-foreground leading-relaxed">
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
            className="w-full font-display text-xs tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Send className="h-4 w-4 mr-2" />
            )}
            SUBMIT IDEA
          </Button>
        </form>
      </div>
    </section>
  );
}
