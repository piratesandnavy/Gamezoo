import { useEffect, useState } from "react";
import { Swords, Gem } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { getActiveChallengeId } from "@/hooks/use-challenge";

interface ChallengeInfo {
  id: string;
  wager_gems: number;
  opponent_username: string;
}

export default function ChallengeBanner() {
  const { user } = useAuth();
  const [info, setInfo] = useState<ChallengeInfo | null>(null);

  useEffect(() => {
    const challengeId = getActiveChallengeId();
    if (!challengeId || !user) return;

    (async () => {
      const { data: c } = await supabase
        .from("challenges")
        .select("id, wager_gems, challenger_id, opponent_id, status")
        .eq("id", challengeId)
        .single();

      if (!c || c.status !== "accepted") return;

      // Get opponent's username
      const opponentId = c.challenger_id === user.id ? c.opponent_id : c.challenger_id;
      if (!opponentId) return;

      const { data: p } = await supabase
        .from("profiles")
        .select("username")
        .eq("user_id", opponentId)
        .single();

      setInfo({
        id: c.id,
        wager_gems: c.wager_gems,
        opponent_username: p?.username || "Opponent",
      });
    })();
  }, [user]);

  if (!info) return null;

  return (
    <div className="flex items-center gap-2 rounded-lg bg-neon-yellow/10 border border-neon-yellow/30 px-3 py-1.5 text-xs">
      <Swords className="h-3.5 w-3.5 text-neon-yellow shrink-0" />
      <span className="font-display tracking-wider text-neon-yellow font-bold">
        CHALLENGE vs @{info.opponent_username}
      </span>
      <span className="flex items-center gap-1 text-muted-foreground ml-auto">
        <Gem className="h-3 w-3" /> {info.wager_gems * 2} at stake
      </span>
    </div>
  );
}
