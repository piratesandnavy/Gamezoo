/**
 * Quest tracker — tiny event bus tying QuestLog rungs to page actions.
 *
 * Pages emit `quest:complete` with a rung id when the user finishes
 * the action that satisfies a rung. QuestLog subscribes and flashes
 * the next rung in the ladder.
 *
 * URL contract: `?quest=<rungId>` on a destination URL means "the user
 * came from QuestLog and is hunting this rung." Pages can read it to
 * render the active-quest breadcrumb bar.
 */

import { useEffect } from "react";
import type { RungId } from "@/lib/onboarding-quests";

const EVENT = "gamezoo:quest:complete";

export function emitQuestComplete(rungId: RungId, reward?: string) {
  window.dispatchEvent(
    new CustomEvent(EVENT, { detail: { rungId, reward } }),
  );
}

export function useQuestCompleteListener(
  handler: (rungId: RungId, reward?: string) => void,
) {
  useEffect(() => {
    const fn = (e: Event) => {
      const { rungId, reward } = (e as CustomEvent).detail || {};
      if (rungId) handler(rungId, reward);
    };
    window.addEventListener(EVENT, fn);
    return () => window.removeEventListener(EVENT, fn);
  }, [handler]);
}

/** Read `?quest=<rungId>` from current URL (returns null if absent). */
export function getActiveQuestFromUrl(): RungId | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const q = params.get("quest");
  return (q as RungId) || null;
}
