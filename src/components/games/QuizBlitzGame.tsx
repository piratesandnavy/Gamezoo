import { useState, useEffect, useCallback, useRef } from "react";
import type { GameComponentProps } from "@/pages/GamePage";
import { motion, AnimatePresence } from "framer-motion";
import { playCoin, playGameOver, playScore } from "@/lib/game-sounds";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Question {
  question: string;
  options: string[];
  correct: number;
  category: string;
}

const QUESTIONS: Question[] = [
  { question: "Which anime features a boy who finds a Death Note?", options: ["Naruto", "Death Note", "One Piece", "Bleach"], correct: 1, category: "Anime" },
  { question: "What K-pop group is known as 'Bangtan Boys'?", options: ["EXO", "BTS", "BLACKPINK", "TWICE"], correct: 1, category: "K-Pop" },
  { question: "In Minecraft, what do you need to make a Nether portal?", options: ["Diamond", "Obsidian", "Gold", "Emerald"], correct: 1, category: "Gaming" },
  { question: "Which country invented instant ramen noodles?", options: ["China", "Korea", "Japan", "Thailand"], correct: 2, category: "Food" },
  { question: "What is the highest rank in Valorant?", options: ["Immortal", "Radiant", "Diamond", "Ascendant"], correct: 1, category: "Gaming" },
  { question: "Which anime has the 'Survey Corps'?", options: ["Demon Slayer", "Jujutsu Kaisen", "Attack on Titan", "My Hero Academia"], correct: 2, category: "Anime" },
  { question: "What social media app features short videos with a music note logo?", options: ["Instagram", "TikTok", "Snapchat", "YouTube"], correct: 1, category: "Tech" },
  { question: "In Genshin Impact, what element does Hu Tao use?", options: ["Cryo", "Hydro", "Pyro", "Electro"], correct: 2, category: "Gaming" },
  { question: "Which manga has sold the most copies worldwide?", options: ["Dragon Ball", "Naruto", "One Piece", "Demon Slayer"], correct: 2, category: "Anime" },
  { question: "What is the currency in Roblox?", options: ["V-Bucks", "Robux", "Gems", "Coins"], correct: 1, category: "Gaming" },
  { question: "Which BLACKPINK member is Thai?", options: ["Jisoo", "Jennie", "Rosé", "Lisa"], correct: 3, category: "K-Pop" },
  { question: "What year was the first iPhone released?", options: ["2005", "2006", "2007", "2008"], correct: 2, category: "Tech" },
  { question: "In Fortnite, what is the storm called?", options: ["The Zone", "The Storm", "The Circle", "The Gas"], correct: 1, category: "Gaming" },
  { question: "Which Studio Ghibli film features a bathhouse for spirits?", options: ["Totoro", "Spirited Away", "Howl's Moving Castle", "Ponyo"], correct: 1, category: "Anime" },
  { question: "What Japanese snack is a chocolate-covered biscuit stick?", options: ["Pocky", "Hi-Chew", "Meiji", "Kit Kat"], correct: 0, category: "Food" },
  { question: "Which game features characters like Jinx and Vi?", options: ["Overwatch", "Valorant", "League of Legends", "Dota 2"], correct: 2, category: "Gaming" },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function QuizBlitzGame({ gameId, onGameOver }: GameComponentProps) {
  const startTimeRef = useRef<number>(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(10);
  const [gameOver, setGameOver] = useState(false);
  const [started, setStarted] = useState(false);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const savedRef = useRef(false);

  // Save session on game over
  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      const duration = Math.round((Date.now() - startTimeRef.current) / 1000);
      onGameOver(score, duration);
    }
  }, [gameOver, score, onGameOver]);

  // Reset savedRef on new game
  const [loading, setLoading] = useState(false);

  const fetchAIQuestions = async (): Promise<Question[]> => {
    try {
      const { data, error } = await supabase.functions.invoke("generate-quiz", {
        body: { count: 10 },
      });
      if (error || !data?.questions) throw new Error("Failed to fetch");
      return data.questions;
    } catch {
      return []; // fallback to static
    }
  };

  const startGame = async () => {
    savedRef.current = false;
    setLoading(true);
    let q = await fetchAIQuestions();
    if (q.length === 0) q = shuffle(QUESTIONS).slice(0, 10);
    setQuestions(q);
    setLoading(false);
    setCurrent(0);
    playScore(); setScore(0);
    setStreak(0);
    setSelected(null);
    setTimeLeft(10);
    setGameOver(false);
    setCorrect(null);
    startTimeRef.current = Date.now();
    setStarted(true);
  };

  useEffect(() => {
    if (!started || gameOver || selected !== null) return;
    if (timeLeft <= 0) {
      setStreak(0);
      nextQuestion();
      return;
    }
    const timer = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [timeLeft, started, gameOver, selected]);

  const nextQuestion = useCallback(() => {
    if (current + 1 >= questions.length) {
      playGameOver(); setGameOver(true);
    } else {
      setCurrent(c => c + 1);
      setSelected(null);
      setTimeLeft(10);
      setCorrect(null);
    }
  }, [current, questions.length]);

  const handleAnswer = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    const isCorrect = idx === questions[current].correct;
    setCorrect(isCorrect);

    if (isCorrect) {
      const bonus = streak >= 3 ? 30 : streak >= 2 ? 20 : 10;
      const timeBonus = timeLeft * 5;
      playScore(); setScore(s => s + bonus + timeBonus);
      setStreak(s => s + 1);
    } else {
      setStreak(0);
    }

    setTimeout(nextQuestion, 1200);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🧠</p>
        <p className="font-display text-4xl text-foreground">QUIZ BLITZ</p>
        <p className="text-sm text-muted-foreground">10 questions. Answer fast for bonus points. Build streaks for multipliers!</p>
        <button onClick={startGame} className="rounded-lg bg-neon-yellow px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">
          START QUIZ
        </button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">🏆 Earn points for every correct answer, bonus points for speed, and collectible badges for perfect rounds. Top scorers unlock rare trophies!</p>
      </div>
    );
  }

  if (gameOver) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center space-y-4 py-8">
        <p className="text-5xl">🎉</p>
        <p className="font-display text-2xl text-foreground">QUIZ COMPLETE!</p>
        <p className="text-3xl font-display text-neon-yellow">{score} PTS</p>
        <p className="text-muted-foreground text-sm">You answered {questions.length} questions</p>
        <button onClick={startGame} className="rounded-lg bg-neon-yellow px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">
          PLAY AGAIN
        </button>
      </motion.div>
    );
  }

  const q = questions[current];

  return (
    <div className="space-y-4">
      {/* HUD */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 border border-neon-yellow/30 px-4 py-2 text-sm">
        <span className="text-muted-foreground">{current + 1}/{questions.length}</span>
        <span className={`font-display ${timeLeft <= 3 ? "text-destructive animate-pulse" : "text-foreground"}`}>⏱️ {timeLeft}s</span>
        {streak >= 2 && <span className="text-secondary font-display">🔥 x{streak}</span>}
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>

      {/* Category */}
      <span className="inline-block rounded-full bg-muted px-3 py-0.5 text-xs text-muted-foreground">{q.category}</span>

      {/* Question */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          className="space-y-4"
        >
          <h3 className="text-lg font-semibold text-foreground">{q.question}</h3>

          <div className="grid gap-3 sm:grid-cols-2">
            {q.options.map((opt, i) => {
              let cls = "border-border bg-muted/30 hover:bg-muted/60 text-foreground";
              if (selected !== null) {
                if (i === q.correct) cls = "border-neon-green/60 bg-neon-green/10 text-neon-green";
                else if (i === selected) cls = "border-destructive/60 bg-destructive/10 text-destructive";
              }
              return (
                <button
                  key={i}
                  onClick={() => handleAnswer(i)}
                  disabled={selected !== null}
                  className={`rounded-xl border p-3 text-left text-sm font-medium transition-all ${cls}`}
                >
                  <span className="mr-2 text-muted-foreground">{String.fromCharCode(65 + i)}.</span>
                  {opt}
                </button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Time bar */}
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <motion.div
          className="h-full bg-neon-yellow rounded-full"
          animate={{ width: `${(timeLeft / 10) * 100}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>
    </div>
  );
}
