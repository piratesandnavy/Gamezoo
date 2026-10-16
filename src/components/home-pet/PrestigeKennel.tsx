import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Lock } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { toast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { prestigeAnimals, PRESTIGE_TIER } from '@/lib/pixel-animals';

/** Subscriber-only dog breeds. Tier + one-per-breed are enforced by adopt_prestige_breed. */
export default function PrestigeKennel() {
  const { user } = useAuth();
  const subscriptionTier = user?.subscriptionTier ?? 'free';
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [adopted, setAdopted] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from('collectibles').select('game_id').eq('user_id', user.id).like('game_id', 'prestige-%')
      .then(({ data }) => setAdopted(new Set((data ?? []).map((d) => d.game_id))));
  }, [user]);

  const canAdopt = (need: 'pro' | 'ultra') =>
    subscriptionTier === 'ultra' || (need === 'pro' && subscriptionTier === 'pro');

  const adopt = async (id: string) => {
    if (!user) return;
    setBusy(id);
    const { data, error } = await supabase.rpc('adopt_prestige_breed', { _breed: id });
    setBusy(null);
    const res = data as { ok?: boolean; error?: string; placed?: string; name?: string } | null;
    if (error || !res?.ok) {
      toast({ title: 'Adoption failed', description: res?.error === 'already_adopted' ? 'You already have this breed.' : 'Please try again.', variant: 'destructive' });
      return;
    }
    setAdopted((prev) => new Set([...prev, id]));
    qc.invalidateQueries();
    window.dispatchEvent(new CustomEvent('gamezoo:pet-hatched'));
    toast({
      title: `🐾 ${res.name} joined your family!`,
      description: res.placed === 'habitat' ? 'Swipe on your pet card to meet them.' : 'Saved to your Collection — free a habitat slot to bring them home.',
    });
  };

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {prestigeAnimals.map((a) => {
        const need = PRESTIGE_TIER[a.id];
        const unlocked = canAdopt(need);
        const owned = adopted.has(a.id);
        return (
          <div key={a.id} className={`flex flex-col items-center gap-2 rounded-xl border bg-muted/20 p-3 ${need === 'ultra' ? 'border-neon-yellow/40' : 'border-primary/40'}`}>
            <div className={unlocked ? '' : 'opacity-60'}>
              <PixelAnimal sprite={a} scale={2} staticOnly />
            </div>
            <p className="font-display text-[10px] tracking-wide text-foreground">{a.name}</p>
            <span className={`rounded-full border px-1.5 py-0.5 font-display text-[8px] uppercase tracking-widest ${need === 'ultra' ? 'border-neon-yellow/60 text-neon-yellow' : 'border-primary/50 text-primary'}`}>
              {need}
            </span>
            {owned ? (
              <span className="font-display text-[9px] tracking-widest text-primary">ADOPTED ✓</span>
            ) : unlocked ? (
              <Button size="sm" disabled={busy === a.id} onClick={() => adopt(a.id)} className="h-8 w-full font-display text-[9px] tracking-widest">
                {busy === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'ADOPT'}
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => navigate('/subscribe')} className="h-8 w-full font-display text-[9px] tracking-widest">
                <Lock className="mr-1 h-3 w-3" /> {need.toUpperCase()}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
