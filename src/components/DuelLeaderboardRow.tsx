import { Crown, Medal, Shield } from 'lucide-react';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById } from '@/lib/pixel-animals';
import { cn } from '@/lib/utils';
import type { Database } from '@/integrations/supabase/types';

export type DuelEntry = Database['public']['Functions']['get_duel_ladder']['Returns'][number];

export const DUEL_TIER_COLOR: Record<string, string> = {
  Celestial: 'text-secondary', Diamond: 'text-primary', Platinum: 'text-neon-green',
  Gold: 'text-neon-yellow', Silver: 'text-foreground', Bronze: 'text-muted-foreground',
};

export default function DuelLeaderboardRow({ entry, rank, isMe }: { entry: DuelEntry; rank: number; isMe: boolean }) {
  const sprite = getAnimalById(entry.species);
  const total = entry.wins + entry.losses;
  const winRate = total ? Math.round(entry.wins / total * 100) : 0;
  const medalColor = rank === 1 ? 'text-neon-yellow' : rank === 2 ? 'text-foreground' : 'text-secondary';
  return (
    <li className={cn('grid grid-cols-[28px_40px_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-transparent px-2 py-3 sm:gap-3 sm:px-3',
      isMe ? 'border-primary/40 bg-primary/10' : rank <= 3 ? 'bg-muted/40' : 'hover:bg-muted/20')}>
      <div className="flex flex-col items-center gap-0.5 font-display text-xs text-muted-foreground">
        {rank <= 3 && (rank === 1 ? <Crown className={cn('h-4 w-4', medalColor)} aria-hidden="true" /> : <Medal className={cn('h-4 w-4', medalColor)} aria-hidden="true" />)}
        <span>#{rank}</span>
      </div>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-background/60" role="img" aria-label={entry.species}>
        {sprite ? <PixelAnimal sprite={sprite} scale={1.25} staticOnly /> : <Shield className="h-5 w-5 text-muted-foreground" />}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-sm font-semibold text-foreground">{entry.username}</p>
          {isMe && <span className="shrink-0 text-[9px] font-bold text-primary">YOU</span>}
        </div>
        <p className="truncate text-xs text-muted-foreground">{entry.pet_name} · {entry.species.replaceAll('_', ' ')}</p>
        <p className="mt-1 text-[11px] tabular-nums"><span className="text-neon-green">{entry.wins}W</span><span className="text-muted-foreground"> / </span><span className="text-secondary">{entry.losses}L</span><span className="text-muted-foreground"> · {winRate}% wins</span></p>
      </div>
      <div className="text-right">
        <p className="font-display text-sm font-bold tabular-nums text-foreground">{entry.rating.toLocaleString()}</p>
        <p className={cn('mt-1 flex items-center justify-end gap-1 text-[10px] font-semibold', DUEL_TIER_COLOR[entry.tier])}><Shield className="h-3 w-3" aria-hidden="true" />{entry.tier}</p>
        <span className="text-[9px] text-muted-foreground">ELO</span>
      </div>
    </li>
  );
}