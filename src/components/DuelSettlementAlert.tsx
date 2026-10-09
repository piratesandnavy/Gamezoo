import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Swords, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { GAMES } from "@/lib/games-data";
import { Button } from "@/components/ui/button";
import { useChallenge, type Challenge } from "@/hooks/use-challenge";
import { toast } from "sonner";

const SEEN_KEY = "gz_seen_duel_results";

function readSeen(): Set<string> | null {
  try { const raw = localStorage.getItem(SEEN_KEY); return raw ? new Set(JSON.parse(raw)) : null; } catch { return null; }
}
function writeSeen(s: Set<string>) {
  localStorage.setItem(SEEN_KEY, JSON.stringify([...s].slice(-100)));
}
/** Mark a settled duel as already shown (e.g. the player saw it on the result card). */
export function markDuelSeen(id: string) {
  const s = readSeen() ?? new Set<string>();
  s.add(id); writeSeen(s);
}

/** Tells a returning player how duels settled while they were away. */
export default function DuelSettlementAlert() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const { createChallenge } = useChallenge();
  const [busy, setBusy] = useState(false);
  const [queue, setQueue] = useState<(Challenge & { otherName: string | null })[]>([]);
  // Keep refreshProfile in a ref so its changing identity can't retrigger the effect loop.
  const refreshRef = useRef(refreshProfile);
  refreshRef.current = refreshProfile;
  const userId = user?.id;

  useEffect(() => {
    if (!userId) { setQueue([]); return; }
    let alive = true;
    const check = async () => {
      const { data } = await supabase
        .from("challenges")
        .select("*")
        .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(20);
      if (!alive || !data) return;
      let seen = readSeen();
      if (!seen) { seen = new Set(data.map((c) => c.id)); writeSeen(seen); return; } // first run: don't flood
      const fresh = (data as Challenge[]).filter((c) => !seen!.has(c.id));
      if (!fresh.length) return;
      const ids = [...new Set(fresh.map((c) => (c.challenger_id === userId ? c.opponent_id : c.challenger_id)).filter(Boolean))] as string[];
      const { data: names } = await supabase.rpc("get_public_profiles", { _ids: ids });
      const nameOf = (id: string | null) => (names as any[] | null)?.find((n) => n.user_id === id)?.username || null;
      if (!alive) return;
      // Mark as seen immediately so a re-check never re-fires for the same duels.
      fresh.forEach((c) => seen!.add(c.id));
      writeSeen(seen!);
      setQueue(fresh.map((c) => ({ ...c, otherName: nameOf(c.challenger_id === userId ? c.opponent_id : c.challenger_id) })));
      refreshRef.current();
    };
    check();
    const t = setInterval(check, 60000);
    return () => { alive = false; clearInterval(t); };
  }, [userId]);

  const c = queue[0];
  if (!c || !user) return null;
  const isChallenger = c.challenger_id === user.id;
  const mine = isChallenger ? c.challenger_score : c.opponent_score;
  const theirs = isChallenger ? c.opponent_score : c.challenger_score;
  const won = c.winner_id === user.id;
  const tie = !c.winner_id;
  const game = GAMES.find((g) => g.id === c.game_id);
  const dismiss = () => { markDuelSeen(c.id); setQueue((q) => q.slice(1)); };
  const vsLabel = c.otherName ? `@${c.otherName}` : "a guest player";

  const rematch = async () => {
    if (busy) return;
    setBusy(true);
    const created = await createChallenge(c.game_id, c.wager_gems, undefined, "Rematch! 🔥", undefined, (c as { difficulty?: string | null }).difficulty ?? undefined);
    setBusy(false);
    if (!created) return;
    const link = `${window.location.origin}/challenge/${created.id}`;
    const text = won ? "Rematch? Try to take it back 🔥" : "Rematch! I want my revenge 🔥";
    dismiss();
    if (navigator.share) {
      try { await navigator.share({ title: "🎮 GameZoo Duel", text, url: link }); return; } catch { /* fall through */ }
    }
    try { await navigator.clipboard.writeText(link); toast.success("Rematch link copied — send it to your opponent ⚔️"); }
    catch { toast.success("Rematch created! Find it in your duels."); }
  };

  return (
    <div className="fixed inset-x-3 bottom-20 z-[60] mx-auto max-w-sm rounded-xl border border-neon-yellow/40 bg-card/95 p-4 shadow-lg backdrop-blur-xl animate-in slide-in-from-bottom-4">
      <button onClick={dismiss} className="absolute right-2 top-2 text-muted-foreground hover:text-foreground" aria-label="Dismiss">
        <X className="h-4 w-4" />
      </button>
      <p className="flex items-center gap-1.5 font-display text-[10px] tracking-widest text-neon-yellow">
        <Swords className="h-3.5 w-3.5" /> DUEL SETTLED{queue.length > 1 ? ` · ${queue.length}` : ""}
      </p>
      <p className={`mt-1 font-display text-xl font-bold ${won ? "text-neon-green" : tie ? "text-neon-yellow" : "text-destructive"}`}>
        {won ? "YOU WON!" : tie ? "IT'S A TIE" : "YOU LOST"}
      </p>
      <p className="text-sm text-muted-foreground">
        {game?.emoji} {game?.title || c.game_id} vs {vsLabel}: <span className="text-foreground">{mine ?? "—"}</span> to <span className="text-foreground">{theirs ?? "—"}</span>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {won ? `+${c.wager_gems * 2} gems and XP are yours.` : tie ? "Your wager came back." : "Your pet got hurt — patch it up on the homepage."}
      </p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" className="flex-1 font-display text-xs tracking-wider" onClick={() => { dismiss(); navigate(won || tie ? "/profile?tab=duels#recent-duels" : "/"); }}>
          {won || tie ? "VIEW DUELS" : "HEAL PET"}
        </Button>
        <Button size="sm" variant="outline" disabled={busy} className="flex-1 font-display text-xs tracking-wider" onClick={rematch}>
          {busy ? "…" : `REMATCH · ${c.wager_gems}💎`}
        </Button>
      </div>
    </div>
  );
}
