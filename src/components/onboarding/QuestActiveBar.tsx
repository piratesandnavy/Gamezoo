import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Target, CheckCircle2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getActiveQuestFromUrl } from "@/hooks/use-quest-tracker";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const RUNG_TITLES: Record<string, string> = {
  rung0_play_one: "Play your first game",
  rung1_signup: "Sign up to keep your gems",
  rung2_first_win: "Score your first win",
  rung3_streak_seed: "Turn on a daily reminder",
  rung4_pet_bond: "Name your pet & give it love",
  rung5_social_spark: "Play the Daily Challenge",
  rung6_creator_spark: "Suggest or build a game",
  rung7_evangelist: "Invite a friend",
  rung8_civic: "Report a bug or rate 5 games",
};

/**
 * Sticky breadcrumb bar shown when the user landed via a QuestLog rung.
 * Briefly flashes a "Done!" celebration before sending the user back to
 * the quest log on the homepage.
 */
export default function QuestActiveBar() {
  const navigate = useNavigate();
  const [activeQuest, setActiveQuest] = useState<string | null>(() =>
    getActiveQuestFromUrl(),
  );
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const sync = () => setActiveQuest(getActiveQuestFromUrl());
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  // Listen for quest completion to celebrate + auto-return.
  useEffect(() => {
    const handler = (e: Event) => {
      const { rungId, reward } = (e as CustomEvent).detail || {};
      if (rungId !== activeQuest) return;
      setCompleted(true);
      toast.success(`Quest complete! ${reward ?? ""}`.trim());
      // Strip the ?quest param so we don't re-trigger.
      const params = new URLSearchParams(window.location.search);
      params.delete("quest");
      const cleaned = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
      window.history.replaceState({}, "", cleaned);
      // Show "Done!" for 2s, then bounce back to the quest log.
      setTimeout(() => {
        setActiveQuest(null);
        setCompleted(false);
        navigate("/#quest");
      }, 2000);
    };
    window.addEventListener("gamezoo:quest:complete", handler);
    return () => window.removeEventListener("gamezoo:quest:complete", handler);
  }, [activeQuest, navigate]);

  if (!activeQuest) return null;

  const title = RUNG_TITLES[activeQuest] || "Quest active";

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={completed ? "done" : "active"}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="sticky top-16 z-40 mx-auto max-w-md w-full px-4"
      >
        {completed ? (
          <div className="flex items-center justify-center gap-2 rounded-b-xl border-x border-b border-neon-green/40 bg-neon-green/15 backdrop-blur-sm px-3 py-2 text-xs font-display tracking-wider text-neon-green">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">DONE — heading back to your path…</span>
          </div>
        ) : (
          <Link
            to="/#quest"
            className="flex items-center gap-2 rounded-b-xl border-x border-b border-primary/40 bg-primary/10 backdrop-blur-sm px-3 py-1.5 text-xs font-display tracking-wider text-primary hover:bg-primary/20 transition-colors"
          >
            <ChevronLeft className="h-3 w-3 shrink-0" />
            <Target className="h-3 w-3 shrink-0" />
            <span className="truncate">QUEST: {title}</span>
          </Link>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
