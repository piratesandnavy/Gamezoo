import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gem, Target, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { GAMES } from '@/lib/games-data';
import { Button } from '@/components/ui/button';

interface OpenChallenge {
  id: string;
  game_id: string;
  wager_gems: number;
  challenger_score: number | null;
  challenger_message: string | null;
  challenger_id: string;
  username: string;
}

/** Live open duels from other players — swipe, pick one, take it on. */
export default function OpenChallengesCarousel({ open, onTake }: { open: boolean; onTake: () => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<OpenChallenge[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      let q = supabase
        .from('challenges')
        .select('id, game_id, wager_gems, challenger_score, challenger_message, challenger_id')
        .eq('status', 'open')
        .is('opponent_id', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(20);
      if (user?.id) q = q.neq('challenger_id', user.id);
      const { data } = await q;
      const rows = (data ?? []).filter((c) => {
        const g = GAMES.find((x) => x.id === c.game_id);
        return g && g.status !== 'vaulted' && !g.externalUrl;
      });
      const ids = [...new Set(rows.map((r) => r.challenger_id))];
      const { data: profiles } = ids.length
        ? await supabase.rpc('get_public_profiles', { _ids: ids })
        : { data: [] as { user_id: string; username: string }[] };
      const nameOf = (id: string) => profiles?.find((p) => p.user_id === id)?.username || 'player';
      if (!cancelled) setItems(rows.slice(0, 10).map((r) => ({ ...r, username: nameOf(r.challenger_id) })));
    })();
    return () => { cancelled = true; };
  }, [open, user?.id]);

  if (items === null) {
    return <div className="flex h-24 items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>;
  }

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border/40 px-4 py-4 text-center text-xs text-muted-foreground">
        No open challenges right now — pick a game above to post the first one.
      </p>
    );
  }

  return (
    <div className="-mx-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pb-1 scrollbar-hide">
      {items.map((c) => {
        const game = GAMES.find((g) => g.id === c.game_id)!;
        return (
          <div
            key={c.id}
            className="flex w-56 shrink-0 snap-start flex-col gap-2 rounded-xl border border-neon-yellow/30 bg-muted/40 p-3"
          >
            <div className="flex items-center gap-2">
              <span className="text-2xl leading-none">{game.emoji}</span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">{game.title}</p>
                <p className="truncate text-[11px] text-muted-foreground">@{c.username}</p>
              </div>
              <span className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-neon-yellow/15 px-2 py-0.5 text-[11px] font-bold text-neon-yellow">
                <Gem className="h-3 w-3" />{c.wager_gems}
              </span>
            </div>
            <p className="flex items-center gap-1.5 text-[11px] text-foreground">
              <Target className="h-3.5 w-3.5 shrink-0 text-primary" />
              {c.challenger_score != null ? `Beat ${c.challenger_score.toLocaleString()} pts` : 'Set the score first'}
            </p>
            <p className="line-clamp-1 min-h-[16px] text-[11px] italic text-muted-foreground">
              {c.challenger_message ? `“${c.challenger_message.replace(/^["“]|["”]$/g, '')}”` : `Win ${c.wager_gems * 2} 💎 pot`}
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => { onTake(); navigate(`/challenge/${c.id}`); }}
              className="h-9 w-full bg-neon-yellow font-display text-[11px] tracking-widest text-background hover:bg-neon-yellow/90"
            >
              TAKE ON
            </Button>
          </div>
        );
      })}
    </div>
  );
}
