import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { getAnimalById } from '@/lib/pixel-animals';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { useAuth } from '@/lib/auth-context';

/** Ranked Pet Ladder — Elo ratings moved only by resolve_challenge. */
export default function DuelLadder() {
  const { user } = useAuth() as any;
  const { data, isLoading } = useQuery({
    queryKey: ['duel-ladder'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_duel_ladder', { _limit: 20 });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });

  return (
    <section className="rounded-2xl border border-primary/30 bg-card/60 p-4">
      <h2 className="mb-3 flex items-center gap-2 font-display text-sm tracking-widest text-primary">
        <Trophy className="h-4 w-4" aria-hidden="true" /> RANKED PET LADDER
      </h2>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p>
        : !data?.length ? <p className="text-sm text-muted-foreground">No ranked duels yet. Win a duel to claim the first spot!</p>
        : (
          <ol className="space-y-1.5">
            {data.map((r: any, i: number) => {
              const sprite = getAnimalById(r.species);
              const me = user?.id === r.user_id;
              return (
                <li key={r.user_id} className={`flex items-center gap-3 rounded-lg px-2 py-1.5 ${me ? 'border border-primary/50 bg-primary/10' : 'bg-muted/30'}`}>
                  <span className="w-6 text-center font-display text-xs text-muted-foreground">{i + 1}</span>
                  <div className="h-8 w-8 shrink-0">{sprite ? <PixelAnimal sprite={sprite} scale={1} /> : null}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-foreground">{r.pet_name} <span className="text-muted-foreground">· {r.username}</span></p>
                    <p className="font-display text-[10px] tracking-widest text-muted-foreground">{r.wins}W–{r.losses}L</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-[10px] tracking-widest text-primary">{String(r.tier).toUpperCase()}</p>
                    <p className="font-display text-xs text-foreground">{r.rating}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
    </section>
  );
}
