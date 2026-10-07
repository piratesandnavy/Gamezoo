import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { toast } from '@/hooks/use-toast';
import { playCoin } from '@/lib/game-sounds';
import { Button } from '@/components/ui/button';
import { Home, Ticket } from 'lucide-react';

import { getStagePerk, stagePerkLabels } from '@/lib/pet-stage-perks';
const CAP_H = 24;

/** Pocket Zoo loan bridge — exhibit the home pet for passive gems. */
export default function PetExhibitStrip({ petId, petName, stage }: { petId: string; petName: string; stage?: string }) {
  const { refreshProfile } = useAuth();
  const RATE = getStagePerk(stage).exhibitRate;
  const [since, setSince] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [jar, setJar] = useState<{ pending: number; visitors: number; last_name?: string; last_emoji?: string } | null>(null);

  const loadJar = useCallback(() => {
    supabase.rpc('get_exhibit_tip_summary', { _pet_id: petId }).then(({ data }) => setJar((data as any) ?? null));
  }, [petId]);
  useEffect(() => { loadJar(); }, [loadJar]);

  const collectTips = useCallback(async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc('collect_exhibit_tips', { _pet_id: petId });
    setBusy(false);
    if (error) return toast({ title: 'Could not open tip jar', description: error.message, variant: 'destructive' });
    try { playCoin(); } catch { /* audio */ }
    toast({ title: '🫙 Tip jar emptied', description: `+${data ?? 0} 💎 from zoo visitors` });
    loadJar();
    await refreshProfile();
  }, [petId, loadJar, refreshProfile]);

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
    <div className="relative flex flex-wrap items-center gap-2 border-t border-border/40 px-4 py-3 md:px-10 md:py-3">
      {since ? (
        <>
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-1 font-display text-[9px] tracking-widest text-primary"><Ticket className="h-3 w-3" aria-hidden="true" /> EXHIBITING</span>
          <span className="min-w-0 flex-1 text-right text-xs leading-relaxed text-muted-foreground md:text-left">
            {petName} is drawing crowds<br className="md:hidden" /> · <span className="text-foreground">{pending} gems</span> ready{hrs >= CAP_H ? ' (full)' : ''}
          </span>
          <div className="grid basis-full grid-cols-2 gap-2 md:contents">
            <Button variant="outline" disabled={busy || pending < 1} onClick={() => collect(false)}
              className="min-h-11 border-primary/40 px-3 font-display text-[9px] tracking-widest text-primary disabled:opacity-40 md:min-h-[36px] md:text-[10px]">
              COLLECT
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => collect(true)}
              className="min-h-11 border-border/50 px-3 font-display text-[9px] tracking-widest text-muted-foreground md:min-h-[36px] md:text-[10px]">
              <Home className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> BRING HOME
            </Button>
          </div>
        </>
      ) : (
        <>
          <span className="min-w-0 flex-1 text-xs leading-relaxed text-muted-foreground">
            <span className="md:hidden">Pocket Zoo · earn <span className="text-foreground">{RATE} gems/hour</span> while you play.</span>
            <span className="hidden md:inline">Lend {petName} to Pocket Zoo — earn {RATE} gems/hour while you play.</span>
          </span>
          <Button variant="outline" disabled={busy} onClick={start}
            className="min-h-11 shrink-0 border-border/60 px-3 font-display text-[9px] tracking-widest text-muted-foreground hover:border-primary/40 hover:text-primary disabled:opacity-40 md:min-h-[36px] md:text-[10px]">
            <Ticket className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> EXHIBIT
          </Button>
        </>
      )}
      {jar && jar.pending > 0 && (
        <div className="flex basis-full items-center gap-2 rounded-lg border border-neon-yellow/40 bg-neon-yellow/10 px-3 py-2">
          <span className="min-w-0 flex-1 text-xs text-foreground">
            🫙 {jar.visitors} visitor{jar.visitors === 1 ? '' : 's'} treated {petName} · <span className="text-neon-yellow">+{jar.pending} 💎</span>
            {jar.last_name ? <span className="text-muted-foreground"> · @{jar.last_name} tossed {jar.last_emoji}</span> : null}
          </span>
          <Button variant="outline" disabled={busy} onClick={collectTips}
            className="min-h-11 shrink-0 border-neon-yellow/50 px-3 font-display text-[9px] tracking-widest text-neon-yellow md:min-h-[36px]">
            COLLECT TIPS
          </Button>
        </div>
      )}
      <span className="basis-full border-t border-border/30 pt-2 font-display text-[8px] leading-relaxed tracking-widest text-muted-foreground md:border-0 md:pt-0 md:text-[9px]">
        STAGE PERKS · {stagePerkLabels(stage).join(' · ')}{stage !== 'bonded' ? ' · evolve for more' : ''}
      </span>
    </div>
  );
}
