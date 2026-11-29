import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gamepad2, Gem, Mail, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { toast } from '@/hooks/use-toast';
import ZooPostcard from './ZooPostcard';
import { GAMES } from '@/lib/games-data';
import GemPurchaseDialog from '@/components/GemPurchaseDialog';

interface ShelterPostcard {
  id: string;
  message: string;
  residentName: string;
  residentEmoji: string;
  residentSpecies: string;
  residentRarity: string;
}

interface Props {
  petId: string;
  petName: string;
  shelteredAt: string;
  serviceTotal: number;
  fine: number;
  onRescued: () => void | Promise<void>;
  postcard?: ShelterPostcard | null;
  onMarkRead?: (postcardId: string) => void;
}

/**
 * Homepage rescue dock for a pet that's in the GameZoo Shelter.
 * Two clear paths home: win arcade games (free, auto-tracked) or pay the fine.
 */
export default function ShelterRescueDock({ petId, petName, shelteredAt, serviceTotal, fine, onRescued, postcard, onMarkRead }: Props) {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const [wins, setWins] = useState(0);
  const [busy, setBusy] = useState(false);
  const [postcardOpen, setPostcardOpen] = useState(false);
  const [shortBy, setShortBy] = useState(0);
  const [shopOpen, setShopOpen] = useState(false);
  const total = Math.max(1, serviceTotal);

  useEffect(() => {
    if (!user) return;
    void supabase.from('game_sessions').select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).eq('is_win', true).gte('played_at', shelteredAt)
      .then(({ count }) => setWins(Math.min(total, count ?? 0)));
  }, [user, shelteredAt, total]);

  const playGame = async () => {
    let hidden = new Set<string>();
    try {
      const { data } = await supabase.rpc('get_hidden_game_ids');
      hidden = new Set((data ?? []) as string[]);
    } catch { /* fall back to all games */ }
    const pool = GAMES.filter((g) => !g.externalUrl && !hidden.has(g.id) && g.status !== 'vaulted');
    const list = pool.length ? pool : GAMES.filter((g) => !g.externalUrl);
    const game = list[Math.floor(Math.random() * list.length)];
    navigate(`/game/${game.id}`);
  };

  const payFine = async () => {
    if (!user || busy) return;
    setBusy(true);
    try {
      const { data: prof, error: profErr } = await supabase.from('profiles').select('gems').eq('user_id', user.id).maybeSingle();
      if (profErr) throw profErr;
      const gems = prof?.gems ?? user.gems ?? 0;
      if (gems < fine) {
        setShortBy(fine - gems);
        return;
      }
      setShortBy(0);
      if (!prof) throw new Error('Profile not found');
      const { error: gemErr } = await supabase.from('profiles').update({ gems: gems - fine }).eq('user_id', user.id);
      if (gemErr) throw gemErr;
      const now = new Date().toISOString();
      const { error: petErr } = await supabase.from('home_pets').update({
        seized_at: null, seized_reason: null, donated_at: null, neglect_strikes: 0, community_service_remaining: 0,
        nourishment_value: 60, happiness_value: 60, cleanliness_value: 60, rest_value: 60,
        nourishment_updated_at: now, happiness_updated_at: now, cleanliness_updated_at: now, rest_updated_at: now,
        returned_via: 'fine',
      } as any).eq('id', petId);
      if (petErr) {
        await supabase.from('profiles').update({ gems }).eq('user_id', user.id);
        throw petErr;
      }
      await supabase.from('zoo_residents').update({ rescued_at: now }).eq('original_owner_id', user.id).is('rescued_at', null).eq('name', petName);
      toast({ title: `${petName} is home! 🏡`, description: 'Keep them fed and happy so they stay.' });
      await refreshProfile?.();
      await onRescued();
    } catch (e) {
      console.error('Shelter fine failed', e);
      toast({ title: 'Payment didn’t go through', description: 'No gems were taken. Please try again.', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const pct = Math.round((wins / total) * 100);

  return (
    <div className="relative z-30 mx-auto mt-3 w-full max-w-md rounded-xl border border-destructive/40 bg-card/90 p-3 shadow-[0_0_18px_hsl(var(--destructive)/0.2)]">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
        <p className="font-display text-[11px] tracking-widest text-destructive">RESCUE {petName.toUpperCase()}</p>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {petName} is at the GameZoo Shelter after being neglected. Duels, exhibits and perks are paused until they're home.
      </p>
      <div className="mt-2">
        <div className="flex justify-between font-display text-[10px] tracking-widest text-muted-foreground">
          <span>WINS TO RESCUE</span><span className="text-primary">{wins}/{total}</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
      {shortBy > 0 && (
        <div role="alert" className="mt-3 flex items-center gap-2 rounded-lg border border-neon-yellow/40 bg-neon-yellow/10 p-2.5">
          <div className="min-w-0 flex-1">
            <p className="font-display text-[11px] tracking-wider text-neon-yellow">Need {shortBy} more gems</p>
            <p className="text-[11px] leading-snug text-muted-foreground">Or win {total - wins} more game{total - wins === 1 ? '' : 's'} to bring {petName} home free.</p>
          </div>
          <Button size="sm" onClick={() => setShopOpen(true)}
            className="h-9 shrink-0 font-display text-[10px] tracking-widest">
            <Gem className="mr-1 h-3.5 w-3.5" /> BUY GEMS
          </Button>
        </div>
      )}
      <GemPurchaseDialog open={shopOpen} onOpenChange={setShopOpen} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button disabled={busy} onClick={playGame}
          className="h-11 font-display text-[10px] tracking-widest">
          <Gamepad2 className="mr-1.5 h-4 w-4" /> WIN A GAME
        </Button>
        <Button variant="outline" disabled={busy} onClick={payFine}
          className="h-11 border-destructive/40 font-display text-[10px] tracking-widest">
          <Gem className="mr-1.5 h-4 w-4" /> PAY {fine}
        </Button>
      </div>
      {postcard && (
        <Button variant="ghost" onClick={() => setPostcardOpen(true)}
          className="mt-2 h-9 w-full border border-primary/30 bg-primary/5 font-display text-[10px] tracking-widest text-primary hover:bg-primary/10">
          <Mail className="mr-1.5 h-3.5 w-3.5" /> POSTCARD FROM {petName.toUpperCase()}
        </Button>
      )}
      {postcard && (
        <ZooPostcard
          open={postcardOpen}
          onClose={() => setPostcardOpen(false)}
          postcardId={postcard.id}
            petName={postcard.residentName}
          petEmoji={postcard.residentEmoji}
          petSpecies={postcard.residentSpecies}
          petRarity={postcard.residentRarity}
          message={postcard.message}
          onMarkRead={() => onMarkRead?.(postcard.id)}
        />
      )}
    </div>
  );
}
