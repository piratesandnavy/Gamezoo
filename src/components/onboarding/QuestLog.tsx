import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, CheckCircle2, Circle, Compass } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import { claimAvatarBounty } from "@/lib/avatar-bounty";
import {
  computeNextRungs,
  ladderProgress,
  type QuestState,
} from "@/lib/onboarding-quests";

interface QuestLogProps {
  /** Compact slim banner version (used on / for guests). */
  variant?: "full" | "slim";
  className?: string;
}

const COLLAPSE_KEY = "gamezoo-questlog-collapsed";

/**
 * Quest log spine — derives the next 3 rungs of the Onboarding Ladder
 * from existing tables. No new tables required.
 */
export default function QuestLog({ variant = "full", className = "" }: QuestLogProps) {
  const { user, isAuthenticated } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
  };

  // Authed user — pull derived state from existing tables.
  const { data: state } = useQuery<QuestState>({
    queryKey: ["quest-state", user?.id, !!user?.avatarUrl],
    enabled: isAuthenticated && !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      const uid = user!.id;
      const todayIso = new Date().toISOString().split("T")[0];

      const [
        sessionsRes,
        winsRes,
        petRes,
        challengeAttemptsRes,
        challengesSentRes,
        suggestionsRes,
        communityGamesRes,
        referralsRes,
        bugsRes,
        ratingsRes,
        avatarClaim,
      ] = await Promise.all([
        supabase
          .from("game_sessions")
          .select("game_id", { count: "exact" })
          .eq("user_id", uid),
        supabase
          .from("game_sessions")
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid)
          .eq("is_win", true),
        supabase
          .from("home_pets")
          .select("name, naming_complete, feed_lifetime, play_lifetime, bathe_lifetime, rest_lifetime")
          .eq("user_id", uid)
          .eq("is_active", true)
          .maybeSingle(),
        supabase
          .from("challenge_attempts")
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid)
          .gte("played_at", `${todayIso}T00:00:00.000Z`),
        supabase
          .from("challenges")
          .select("id", { count: "exact", head: true })
          .eq("challenger_id", uid),
        supabase
          .from("game_suggestions")
          .select("id", { count: "exact", head: true })
          .eq("email", user!.email ?? "__none__"),
        supabase
          .from("community_games")
          .select("id", { count: "exact", head: true })
          .eq("creator_id", uid),
        supabase
          .from("referrals")
          .select("id", { count: "exact", head: true })
          .eq("referrer_id", uid),
        supabase
          .from("bug_reports")
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid),
        supabase
          .from("game_ratings")
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid),
        claimAvatarBounty(!!user?.avatarUrl),
      ]);

      const sessions = sessionsRes.data ?? [];
      const distinctGames = new Set(sessions.map((s: any) => s.game_id)).size;

      const pet = petRes.data;
      const petCaredFor =
        !!pet &&
        ((pet.feed_lifetime ?? 0) +
          (pet.play_lifetime ?? 0) +
          (pet.bathe_lifetime ?? 0) +
          (pet.rest_lifetime ?? 0)) >
          0;

      return {
        isAuthenticated: true,
        hasAvatar: avatarClaim,
        sessionCount: sessionsRes.count ?? sessions.length,
        hasFirstWin: (winsRes.count ?? 0) > 0,
        streak: user?.streak ?? 0,
        petNamed: !!pet?.naming_complete && !!pet?.name,
        petCaredFor,
        socialSpark:
          (challengeAttemptsRes.count ?? 0) > 0 ||
          (challengesSentRes.count ?? 0) > 0,
        creatorSpark:
          (suggestionsRes.count ?? 0) > 0 ||
          (communityGamesRes.count ?? 0) > 0,
        hasReferral: (referralsRes.count ?? 0) > 0,
        civicAct:
          (bugsRes.count ?? 0) > 0 || (ratingsRes.count ?? 0) >= 5,
        distinctGamesPlayed: distinctGames,
      } satisfies QuestState;
    },
  });

  // Guest fallback: only the first two rungs matter.
  const guestState: QuestState = {
    isAuthenticated: false,
    sessionCount: getGuestSessionCount(),
    hasFirstWin: false,
    streak: 0,
    petNamed: false,
    petCaredFor: false,
    socialSpark: false,
    creatorSpark: false,
    hasReferral: false,
    civicAct: false,
    distinctGamesPlayed: 0,
  };

  const effectiveState = isAuthenticated ? state : guestState;
  if (!effectiveState) return null;

  const rungs = computeNextRungs(effectiveState, 3);
  const { done, total } = ladderProgress(effectiveState);
  if (rungs.length === 0) return null;

  // Helper: append ?quest=<rungId> so the destination page can show
  // QuestActiveBar and emit completion when the action is done.
  const withQuest = (href: string, rungId: string) => {
    const sep = href.includes("?") ? "&" : "?";
    return `${href}${sep}quest=${rungId}`;
  };

  // Slim variant — guest banner above hero.
  if (variant === "slim") {
    const next = rungs[0];
    return (
      <Link
        to={withQuest(next.href, next.id)}
        className={`group flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5 hover:bg-primary/10 transition-colors ${className}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="h-4 w-4 text-primary shrink-0" />
          <span className="text-xs text-foreground truncate">
            <span className="font-display tracking-wider text-primary">
              YOUR PATH:
            </span>{" "}
            {next.title}
          </span>
        </div>
        <span className="font-display text-[10px] tracking-wider text-neon-yellow shrink-0">
          {next.reward}
        </span>
      </Link>
    );
  }

  return (
    <div
      id="quest"
      className={`rounded-2xl gradient-card neon-border p-4 sm:p-5 space-y-3 ${className}`}
    >
      <button
        onClick={toggle}
        className="w-full flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-primary" />
          <span className="font-display text-sm tracking-widest text-foreground">
            YOUR PATH
          </span>
          <span className="text-[10px] font-display tracking-wider text-muted-foreground">
            ({done} of {total})
          </span>
        </div>
        <motion.div animate={{ rotate: collapsed ? 0 : 180 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </motion.div>
      </button>

      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden space-y-2"
          >
            {rungs.map((r) => (
              <li key={r.id}>
                <Link
                  to={r.completed ? r.href : withQuest(r.href, r.id)}
                  className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                    r.completed
                      ? "border-neon-green/30 bg-neon-green/5"
                      : "border-border/40 bg-background/40 hover:border-primary/40 hover:bg-primary/5"
                  }`}
                >
                  {r.completed ? (
                    <CheckCircle2 className="h-4 w-4 text-neon-green mt-0.5 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-muted-foreground/60 mt-0.5 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p
                      className={`text-sm leading-snug ${
                        r.completed ? "text-muted-foreground line-through" : "text-foreground"
                      }`}
                    >
                      {r.title}
                    </p>
                    {r.whisper && !r.completed && (
                      <p className="text-[11px] leading-snug text-muted-foreground/70">
                        {r.whisper}
                      </p>
                    )}
                  </div>
                  <span className="font-display text-[10px] tracking-wider text-neon-yellow shrink-0 pt-0.5">
                    {r.reward}
                  </span>
                </Link>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Guest-side rough session counter from the recent-games localStorage list. */
function getGuestSessionCount(): number {
  try {
    const raw = localStorage.getItem("gamezoo_recent_games");
    if (!raw) return 0;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.length : 0;
  } catch {
    return 0;
  }
}
