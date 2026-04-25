import { Link } from "react-router-dom";
import { ChevronLeft, Target } from "lucide-react";
import { motion } from "framer-motion";
import { getActiveQuestFromUrl } from "@/hooks/use-quest-tracker";
import { useEffect, useState } from "react";

const RUNG_TITLES: Record<string, string> = {
  rung0_play_one: "Play your first game",
  rung1_signup: "Sign up to keep your gems",
  rung2_first_win: "Score your first win",
  rung3_streak_seed: "Set a return reminder",
  rung4_pet_bond: "Name your pet & give it love",
  rung5_social_spark: "Play the Daily Challenge",
  rung6_creator_spark: "Suggest or build a game",
  rung7_evangelist: "Invite a friend",
  rung8_civic: "Report a bug or rate 5 games",
};

/**
 * Sticky breadcrumb bar shown when the user landed via a QuestLog rung.
 * Disappears once the rung completes (page calls emitQuestComplete).
 */
export default function QuestActiveBar() {
  const [activeQuest, setActiveQuest] = useState<string | null>(() =>
    getActiveQuestFromUrl(),
  );

  useEffect(() => {
    setActiveQuest(getActiveQuestFromUrl());
  }, []);

  // Listen for quest completion to dismiss
  useEffect(() => {
    const handler = (e: Event) => {
      const { rungId } = (e as CustomEvent).detail || {};
      if (rungId === activeQuest) setActiveQuest(null);
    };
    window.addEventListener("gamezoo:quest:complete", handler);
    return () => window.removeEventListener("gamezoo:quest:complete", handler);
  }, [activeQuest]);

  if (!activeQuest) return null;

  const title = RUNG_TITLES[activeQuest] || "Quest active";

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="sticky top-16 z-40 mx-auto max-w-md w-full px-4"
    >
      <Link
        to="/#quest"
        className="flex items-center gap-2 rounded-b-xl border-x border-b border-primary/40 bg-primary/10 backdrop-blur-sm px-3 py-1.5 text-xs font-display tracking-wider text-primary hover:bg-primary/20 transition-colors"
      >
        <ChevronLeft className="h-3 w-3 shrink-0" />
        <Target className="h-3 w-3 shrink-0" />
        <span className="truncate">QUEST: {title}</span>
      </Link>
    </motion.div>
  );
}
