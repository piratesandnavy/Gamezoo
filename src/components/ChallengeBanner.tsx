import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Swords, Gem, MessageSquare } from "lucide-react";
import DuelChat from "@/components/DuelChat";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { getActiveChallengeId } from "@/hooks/use-challenge";

interface ChallengeInfo {
  id: string;
  wager_gems: number;
  opponent_username: string;
  scoreToBeat?: number;
  qualifying?: boolean;
}

export default function ChallengeBanner() {
  const { user } = useAuth();
  const location = useLocation();
  const [info, setInfo] = useState<ChallengeInfo | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  // Check for anonymous challenge mode from navigation state
  const locationState = location.state as any;
  const challengeFromState = locationState?.challengeMode;

  useEffect(() => {
    // If we have challenge info from navigation state (anonymous or logged-in)
    if (challengeFromState && locationState?.challengerName && locationState?.scoreToBeat != null) {
      setInfo({
        id: locationState.challengeId || "",
        wager_gems: 0,
        opponent_username: locationState.challengerName,
        scoreToBeat: locationState.scoreToBeat,
      });
      return;
    }

    const challengeId = getActiveChallengeId();
    if (!challengeId || !user) return;

    (async () => {
      const { data: c } = await supabase
        .from("challenges")
        .select("id, wager_gems, challenger_id, opponent_id, status, challenger_score")
        .eq("id", challengeId)
        .single();

      if (!c || (c.status !== "accepted" && c.status !== "open")) return;

      const opponentId = c.challenger_id === user.id ? c.opponent_id : c.challenger_id;
      if (!opponentId) {
        // Creator's qualifying run on a challenge nobody has joined yet.
        if (c.challenger_id === user.id && c.challenger_score == null) {
          setInfo({ id: c.id, wager_gems: c.wager_gems, opponent_username: "", qualifying: true });
        }
        return;
      }

      const { data: p } = await supabase
        .from("profiles")
        .select("username")
        .eq("user_id", opponentId)
        .single();

      setInfo({
        id: c.id,
        wager_gems: c.wager_gems,
        opponent_username: p?.username || "Opponent",
        scoreToBeat: c.challenger_score ?? undefined,
      });
    })();
  }, [user, challengeFromState, locationState]);

  if (!info) return null;

  const canChat = !!user && !!info.id;

  return (
    <div className="space-y-2">
    <div className="flex items-center gap-2 rounded-lg bg-neon-yellow/10 border border-neon-yellow/30 px-3 py-1.5 text-xs">
      <Swords className="h-3.5 w-3.5 text-neon-yellow shrink-0" />
      {info.qualifying ? (
        <span className="font-display tracking-wider text-neon-yellow font-bold">
          DUEL RUN — this score is what your friend must beat
        </span>
      ) : info.scoreToBeat != null ? (
        <span className="font-display tracking-wider text-neon-yellow font-bold">
          @{info.opponent_username} scored {info.scoreToBeat} — beat it!
        </span>
      ) : (
        <span className="font-display tracking-wider text-neon-yellow font-bold">
          CHALLENGE vs @{info.opponent_username}
        </span>
      )}
      <span className="ml-auto flex items-center gap-2">
        {info.wager_gems > 0 && (
          <span className="flex items-center gap-1 text-muted-foreground">
            <Gem className="h-3 w-3" /> {info.wager_gems * 2} at stake
          </span>
        )}
        {canChat && (
          <button onClick={() => setChatOpen((o) => !o)} aria-label="Duel chat"
            className={`flex items-center gap-1 rounded-md border px-2 py-0.5 font-display text-[10px] tracking-wider transition-colors ${
              chatOpen ? "border-neon-yellow/60 bg-neon-yellow/25 text-neon-yellow" : "border-neon-yellow/30 text-neon-yellow hover:bg-neon-yellow/15"}`}>
            <MessageSquare className="h-3 w-3" /> CHAT
          </button>
        )}
      </span>
    </div>
    {canChat && chatOpen && (
      <DuelChat challengeId={info.id} opponentName={info.opponent_username || undefined} compact />
    )}
    </div>
  );
}
