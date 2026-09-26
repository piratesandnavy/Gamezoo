import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { toast } from '@/hooks/use-toast';
import { playCoin } from '@/lib/game-sounds';
import { Button } from '@/components/ui/button';

import { getStagePerk, stagePerkLabels } from '@/lib/pet-stage-perks';
const CAP_H = 24;

/** Pocket Zoo loan bridge — exhibit the home pet for passive gems. */
export default function PetExhibitStrip({ petId, petName, stage }: { petId: string; petName: string; stage?: string }) {
  const { refreshProfile } = useAuth();
  const RATE = getStagePerk(stage).exhibitRate;
  const [since, setSince] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from('home_pets').select('exhibit_since').eq('id', petId).maybeSingle()
      .then(({ data }) => setSince((data as any)?.exhibit_since ?? null));
  }, [petId]);

  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, [since]);

  const hrs = since ? Math.min(CAP_H, (now - new Date(since).getTime()) / 3.6e6) : 0;
  const pending = Math.floor(hrs * RATE);

  const start = useCallback(async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc('start_pet_exhibit', { _pet_id: petId });
    setBusy(false);
    if (error) return toast({ title: 'Could not exhibit', description: error.message, variant: 'destructive' });
    setSince(data as string); setNow(Date.now());
    toast({ title: `🎟️ ${petName} is on exhibit in Pocket Zoo`, description: `Earns ${RATE} 💎/hour, up to ${RATE * CAP_H} per day.` });
  }, [petId, petName, RATE]);

  const collect = useCallback(async (end: boolean) => {
    setBusy(true);
    const { data, error } = await supabase.rpc('collect_pet_exhibit', { _pet_id: petId, _end: end });
    setBusy(false);
    if (error) return toast({ title: 'Could not collect', description: error.message, variant: 'destructive' });
    const earned = (data as any)?.earned ?? 0;
    if (earned > 0) { try { playCoin(); } catch { /* audio */ } }
    toast({ title: end ? `🏠 ${petName} came home` : 'Visitor tickets cashed in', description: `+${earned} 💎` });
    setSince(end ? null : new Date().toISOString()); setNow(Date.now());
    await refreshProfile();
  }, [petId, petName, refreshProfile]);

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border/40 px-4 py-3 md:py-2">
      {since ? (
        <>
          <span className="rounded-full border border-accent/40 bg-accent/10 px-2 py-0.5 font-display text-[9px] tracking-widest text-accent">🎟️ VIP EXHIBIT</span>
          <span className="flex-1 text-xs text-muted-foreground">
            {petName} is drawing crowds · <span className="text-foreground">{pending} 💎</span> ready{hrs >= CAP_H ? ' (full)' : ''}
          </span>
          <Button variant="outline" disabled={busy || pending < 1} onClick={() => collect(false)}
            className="min-h-11 border-primary/40 px-3 font-display text-[9px] tracking-widest text-primary disabled:opacity-40 md:min-h-[36px] md:text-[10px]">
            COLLECT
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => collect(true)}
            className="min-h-11 border-border/50 px-3 font-display text-[9px] tracking-widest text-muted-foreground md:min-h-[36px] md:text-[10px]">
            BRING HOME
          </Button>
        </>
      ) : (
        <>
          <span className="min-w-0 flex-1 text-xs leading-relaxed text-muted-foreground">
            <span className="md:hidden">Pocket Zoo · earn <span className="text-foreground">{RATE} 💎/hour</span> while you play.</span>
            <span className="hidden md:inline">Lend {petName} to Pocket Zoo — earn {RATE} 💎/hour while you play.</span>
          </span>
          <Button variant="outline" disabled={busy} onClick={start}
            className="min-h-11 shrink-0 border-accent/40 px-3 font-display text-[9px] tracking-widest text-accent disabled:opacity-40 md:min-h-[36px] md:text-[10px]">
            🎟️ EXHIBIT
          </Button>
        </>
      )}
      <span className="basis-full border-t border-border/30 pt-2 font-display text-[8px] leading-relaxed tracking-widest text-muted-foreground md:border-0 md:pt-0 md:text-[9px]">
        STAGE PERKS · {stagePerkLabels(stage).join(' · ')}{stage !== 'bonded' ? ' · evolve for more' : ''}
      </span>
    </div>
  );
}
