import { useMyChallenges, useChallenge, setActiveChallengeId, type Challenge } from "@/hooks/use-challenge";
import { useAuth } from "@/lib/auth-context";
import { Swords, Clock, Trophy, Gem, Loader2, ArrowRight, X, Trash2, Bell, Share2 } from "lucide-react";
import { Link } from "react-router-dom";
import { GAMES } from "@/lib/games-data";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import PetDuelModal from "@/components/home-pet/PetDuelModal";
import { usePetLook } from "@/components/home-pet/pet-cosmetics";
import { readMutationState } from "@/lib/pet-mutation";
import type { MoodKey } from "@/components/home-pet/mood-config";

function ChallengeRow({ c, userId, onCancel, onDelete }: { c: Challenge; userId: string; onCancel: (id: string) => void; onDelete: (id: string) => void }) {
  const isChallenger = c.challenger_id === userId;
  const game = GAMES.find((g) => g.id === c.game_id);
  const [opponentName, setOpponentName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const otherId = isChallenger ? c.opponent_id : c.challenger_id;
    if (!otherId) return;
    supabase
      .from("profiles")
      .select("username")
      .eq("user_id", otherId)
      .single()
      .then(({ data }) => setOpponentName(data?.username || null));
  }, [c, isChallenger]);

  const myScore = isChallenger ? c.challenger_score : c.opponent_score;
  const theirScore = isChallenger ? c.opponent_score : c.challenger_score;
  const isExpired = new Date(c.expires_at) < new Date() && c.status === "open";
  const won = c.winner_id === userId;
  const lost = c.winner_id !== null && c.winner_id !== userId;
  const tied = c.status === "completed" && c.winner_id === null;

  let statusLabel: string;
  let statusColor: string;
  if (isExpired) { statusLabel = "EXPIRED"; statusColor = "text-muted-foreground"; }
  else if (c.status === "open") { statusLabel = "WAITING"; statusColor = "text-neon-yellow"; }
  else if (c.status === "accepted" && myScore === null) { statusLabel = "YOUR TURN"; statusColor = "text-primary"; }
  else if (c.status === "accepted") { statusLabel = "OPPONENT'S TURN"; statusColor = "text-muted-foreground"; }
  else if (won) { statusLabel = "WON!"; statusColor = "text-neon-green"; }
  else if (lost) { statusLabel = "LOST"; statusColor = "text-destructive"; }
  else if (tied) { statusLabel = "TIE"; statusColor = "text-neon-yellow"; }
  else { statusLabel = c.status.toUpperCase(); statusColor = "text-muted-foreground"; }

  const needsPlay = c.status === "accepted" && myScore === null;
  const canCancel = c.status === "open" && isChallenger;
  const canRemind = c.status === "accepted" && theirScore === null && myScore !== null;
  const canDelete = c.status === "completed";
  const canForward = c.status === "open" || c.status === "accepted";

  const handleRemind = () => {
    toast.success("Reminder sent! 🔔", { description: `${opponentName || "Your opponent"} will be nudged to play.` });
  };

  const handleForward = async () => {
    const url = `https://www.gamezoo.app/challenge/${c.id}`;
    const text = `Challenge me in ${game?.title || "a game"} on GameZoo! Wager: ${c.wager_gems} gems 💎`;
    if (navigator.share) {
      try { await navigator.share({ title: "GameZoo Challenge", text, url }); } catch {}
    } else {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast.success("Challenge link copied!");
    }
  };

  return (
    <div className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors ${
      needsPlay ? "bg-primary/10 border border-primary/20" : "bg-muted/30 border border-border/20"
    }`}>
      <span className="text-lg">{game?.emoji || "🎮"}</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground truncate">{game?.title || c.game_id}</p>
        <p className="text-[10px] text-muted-foreground font-display tracking-wider">
          vs {opponentName || (c.status === "open" ? "waiting..." : "guest player")} • {c.wager_gems} <Gem className="inline h-2.5 w-2.5" />
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className={`font-display text-[10px] tracking-widest font-bold ${statusColor}`}>{statusLabel}</p>
        {c.status === "completed" && (
          <p className="text-[10px] text-muted-foreground">{myScore ?? "—"} vs {theirScore ?? "—"}</p>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {needsPlay && (
          <Link
            to={`/game/${c.game_id}`}
            state={{ challengeMode: true, challengeId: c.id, scoreToBeat: theirScore ?? undefined, challengerName: opponentName || undefined }}
            onClick={() => setActiveChallengeId(c.id)}
            className="text-primary hover:text-primary/80 transition-colors"
            title="Play your duel turn"
          >
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
        {canCancel && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-destructive hover:text-destructive/80 hover:bg-destructive/10"
            disabled={busy}
            onClick={async () => { setBusy(true); await onCancel(c.id); setBusy(false); }}
            title="Cancel challenge & refund gems"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
        {canRemind && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-neon-yellow hover:text-neon-yellow/80 hover:bg-neon-yellow/10"
            onClick={handleRemind}
            title="Remind opponent"
          >
            <Bell className="h-3.5 w-3.5" />
          </Button>
        )}
        {canForward && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-primary hover:text-primary/80 hover:bg-primary/10"
            onClick={handleForward}
            title="Forward challenge"
          >
            <Share2 className="h-3.5 w-3.5" />
          </Button>
        )}
        {canDelete && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            disabled={busy}
            onClick={async () => { setBusy(true); await onDelete(c.id); setBusy(false); }}
            title="Remove from list"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}

export default function ActiveChallenges() {
  const { user } = useAuth();
  const { challenges, loading, refetch } = useMyChallenges();
  const { cancelChallenge, deleteChallenge } = useChallenge();
  const [pickerOpen, setPickerOpen] = useState(false);
  const look = usePetLook();
  const [pet, setPet] = useState<{
    name: string;
    species: string;
    rarity: string;
    mood: MoodKey | null;
    dragonProgress: number;
  } | null>(null);

  useEffect(() => {
    if (!pickerOpen || !user) return;
    let cancelled = false;
    supabase
      .from("home_pets")
      .select("name, species, rarity, dominant_mood, mutation_traits")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        const mutationTraits = data.mutation_traits && typeof data.mutation_traits === "object" && !Array.isArray(data.mutation_traits)
          ? data.mutation_traits as Record<string, unknown>
          : null;
        setPet({
          name: data.name || "Your Pet",
          species: data.species,
          rarity: data.rarity || "common",
          mood: (data.dominant_mood as MoodKey | null) ?? null,
          dragonProgress: readMutationState(mutationTraits).ascensionProgress,
        });
      });
    return () => { cancelled = true; };
  }, [pickerOpen, user]);

  if (!user) return null;
  if (loading) return (
    <div className="flex items-center justify-center py-6">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  );

  const handleCancel = async (id: string) => {
    const ok = await cancelChallenge(id);
    if (ok) refetch();
  };

  const handleDelete = async (id: string) => {
    const ok = await deleteChallenge(id);
    if (ok) refetch();
  };

  const now = Date.now();
  const isExpiredOpen = (c: Challenge) => c.status === "open" && new Date(c.expires_at).getTime() < now;
  const active = challenges.filter((c) => (c.status === "open" || c.status === "accepted") && !isExpiredOpen(c));
  const expired = challenges.filter(isExpiredOpen);
  const recent = challenges.filter((c) => c.status === "completed").slice(0, 5);

  const clearExpired = async () => {
    for (const c of expired) { if (c.challenger_id === user.id) await cancelChallenge(c.id); }
    refetch();
  };

  if (active.length === 0 && recent.length === 0 && expired.length === 0) {
    return (
      <>
        <div className="text-center py-4 cursor-pointer group" onClick={() => setPickerOpen(true)}>
          <Swords className="h-6 w-6 text-muted-foreground mx-auto mb-2 group-hover:text-primary transition-colors" />
          <p className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">No challenges yet. Tap to pick a game!</p>
        </div>
        <PetDuelModal
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          petName={pet?.name || "Your Pet"}
          species={pet?.species}
          rarity={pet?.rarity}
          mood={pet?.mood}
          look={look}
          dragonProgress={pet?.dragonProgress}
        />
      </>
    );
  }

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full border-neon-yellow/30 text-neon-yellow hover:bg-neon-yellow/10 hover:text-neon-yellow"
        onClick={() => setPickerOpen(true)}
      >
        <Swords className="mr-2 h-4 w-4" /> Find an open challenge
      </Button>
      {active.length > 0 && (
        <div className="space-y-2">
          <p className="font-display text-[10px] tracking-widest text-neon-yellow flex items-center gap-1">
            <Clock className="h-3 w-3" /> ACTIVE ({active.length})
          </p>
          {active.map((c) => <ChallengeRow key={c.id} c={c} userId={user.id} onCancel={handleCancel} onDelete={handleDelete} />)}
        </div>
      )}
      {expired.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-border/20 bg-muted/20 px-3 py-2">
          <p className="font-display text-[10px] tracking-widest text-muted-foreground">
            {expired.length} EXPIRED · GEMS REFUNDED ON CLEAR
          </p>
          <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-muted-foreground hover:text-destructive" onClick={clearExpired}>
            <Trash2 className="h-3 w-3 mr-1" /> Clear expired
          </Button>
        </div>
      )}
      {recent.length > 0 && (
        <div id="recent-duels" className="space-y-2 scroll-mt-28">
          <div className="flex items-center justify-between">
            <p className="font-display text-[10px] tracking-widest text-muted-foreground flex items-center gap-1">
              <Trophy className="h-3 w-3" /> RECENT
            </p>
            {recent.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-5 text-[10px] text-muted-foreground hover:text-destructive px-2"
                onClick={async () => {
                  for (const c of recent) await deleteChallenge(c.id);
                  refetch();
                }}
              >
                <Trash2 className="h-3 w-3 mr-1" /> Clear all
              </Button>
            )}
          </div>
          {recent.map((c) => <ChallengeRow key={c.id} c={c} userId={user.id} onCancel={handleCancel} onDelete={handleDelete} />)}
        </div>
      )}
      <PetDuelModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        petName={pet?.name || "Your Pet"}
        species={pet?.species}
        rarity={pet?.rarity}
        mood={pet?.mood}
        look={look}
        dragonProgress={pet?.dragonProgress}
      />
    </div>
  );
}
