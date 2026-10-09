import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trophy, Swords, RefreshCw, Shield, ChevronDown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import GamePickerModal from '@/components/GamePickerModal';
import DuelLeaderboardRow, { DUEL_TIER_COLOR } from '@/components/DuelLeaderboardRow';
import { RANK_TIERS, rankFor } from '@/lib/duel-rank';
import { cn } from '@/lib/utils';

/** Shared ranked arena; all Elo changes remain server-authoritative. */
export default function DuelLadder({ dialog = false }: { dialog?: boolean }) {
  const { user } = useAuth();
  const [showPicker, setShowPicker] = useState(false);
  const [visible, setVisible] = useState(20);
  const { data: entries = [], isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['duel-ladder'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_duel_ladder', { _limit: 100 });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
  const myIndex = entries.findIndex(entry => entry.user_id === user?.id);
  const me = myIndex >= 0 ? entries[myIndex] : null;
  const { data: pet, isError: petError, isLoading: petLoading } = useQuery({
    queryKey: ['duel-standing-pet', user?.id],
    enabled: !!user && !isLoading && !isError && !me,
    staleTime: 60_000,
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase.from('home_pets')
        .select('duel_rating, mutation_traits').eq('user_id', user.id).eq('is_active', true).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const traits = pet?.mutation_traits;
  const record = traits && typeof traits === 'object' && !Array.isArray(traits) ? traits : {};
  const wins = me?.wins ?? Number(record.duelWins ?? 0);
  const losses = me?.losses ?? Number(record.duelLosses ?? 0);
  const rating = me?.rating ?? pet?.duel_rating;
  const ranked = wins + losses > 0;
  const rank = rating !== undefined ? rankFor(rating) : null;
  const tierMin = RANK_TIERS.find(tier => tier.name === rank?.tier)?.min ?? 0;
  const nextMin = RANK_TIERS.find(tier => tier.name === rank?.next)?.min;
  const progress = rating !== undefined && nextMin ? Math.max(0, Math.min(100, (rating - tierMin) / (nextMin - tierMin) * 100)) : 100;

  return (
    <section aria-label="Duel leaderboard" className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {!dialog && <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground"><Trophy className="h-5 w-5 text-neon-yellow" />DUEL ARENA</h2>}
          <p className="mt-1 text-xs text-muted-foreground">Ranked pets · All-time Elo</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="Refresh duel rankings" title="Refresh rankings" disabled={isFetching} onClick={() => { void refetch(); }}><RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} /></Button>
          <Button size="sm" onClick={() => setShowPicker(true)}><Swords className="h-4 w-4" />Issue challenge</Button>
        </div>
      </div>

      {user && !isLoading && !isError && (
        <div className="sticky top-0 z-10 border-y border-primary/30 bg-background py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold text-primary">YOUR STANDING</p>
              <p className="mt-1 font-display text-lg font-bold text-foreground">{me ? `#${myIndex + 1}` : petLoading ? 'Loading…' : petError ? 'Unavailable' : ranked ? 'Outside top 100' : 'Unranked'}</p>
            </div>
            {rank && <div className="text-right"><p className={cn('flex items-center justify-end gap-1 text-sm font-semibold', DUEL_TIER_COLOR[rank.tier])}><Shield className="h-4 w-4" />{rank.tier}</p><p className="mt-1 text-xs tabular-nums text-muted-foreground">{rating?.toLocaleString()} Elo · <span className="text-neon-green">{wins}W</span> / <span className="text-secondary">{losses}L</span></p></div>}
          </div>
          {ranked && rank ? <div className="mt-3 space-y-2"><Progress value={progress} aria-label={`Progress to ${rank.next ?? 'maximum tier'}`} className="h-1.5 bg-muted" /><p className="text-[11px] text-muted-foreground">{rank.next ? `${rank.toNext} Elo to ${rank.next}` : 'Celestial · Highest tier'}</p></div> : !petLoading && !petError && <p className="mt-2 text-xs text-muted-foreground">Complete your first pet duel to enter the rankings.</p>}
        </div>
      )}

      {isLoading ? <div className="space-y-2" role="status" aria-label="Loading duel rankings">{[1, 2, 3].map(n => <div key={n} className="h-20 rounded-md bg-muted/40 motion-safe:animate-pulse" />)}</div>
        : isError ? <div className="py-8 text-center"><p className="text-sm text-muted-foreground">Rankings couldn’t load.</p><Button variant="outline" size="sm" className="mt-3" onClick={() => { void refetch(); }}>Try again</Button></div>
        : !entries.length ? <div className="py-8 text-center"><Trophy className="mx-auto mb-3 h-8 w-8 text-neon-yellow" /><p className="font-display text-sm text-foreground">The arena is wide open.</p><p className="mt-2 text-xs text-muted-foreground">No ranked pets yet.</p></div>
        : <div><div className="mb-2 flex justify-between border-b border-border pb-2 text-[10px] font-bold text-muted-foreground"><span>RANK / PLAYER</span><span>RATING / TIER</span></div><ol className="space-y-1">{entries.slice(0, visible).map((entry, i) => <DuelLeaderboardRow key={entry.user_id} entry={entry} rank={i + 1} isMe={entry.user_id === user?.id} />)}</ol>{entries.length > visible && <Button variant="ghost" className="mt-3 w-full" onClick={() => setVisible(count => count + 20)}><ChevronDown className="h-4 w-4" />Show more rankings</Button>}</div>}
      <GamePickerModal open={showPicker} onOpenChange={setShowPicker} mode="challenge" />
    </section>
  );
}
