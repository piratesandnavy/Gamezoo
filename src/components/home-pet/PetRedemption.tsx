import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Diamond, Sparkles, Egg, Clock, Shuffle, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { GAMES } from '@/lib/games-data';

/** Gem cost to bring the pet home immediately (skip the rescue minigame entirely). */
const BUYOUT_FINE = 800;

interface PetRedemptionProps {
  petId: string;
  petName: string;
  petEmoji: string;
  userId: string;
  fineAmount: number;
  serviceTotal: number;
  communityServiceRemaining: number;
  userGems: number;
  onFinePaid: () => void;
  onServiceComplete: () => void;
  onNewEgg: () => void;
  /** Called when the user buys the pet out of the shelter directly (skip the minigame). */
  onBuyout?: () => void;
}

export default function PetRedemption({
  petId, petName, petEmoji, userId, fineAmount, serviceTotal,
  communityServiceRemaining, userGems, onFinePaid, onServiceComplete, onNewEgg, onBuyout,
}: PetRedemptionProps) {
  const navigate = useNavigate();
  const [paying, setPaying] = useState(false);
  const canAfford = userGems >= fineAmount;
  const finePaid = communityServiceRemaining > 0 && communityServiceRemaining <= serviceTotal;
  const serviceProgress = finePaid ? ((serviceTotal - communityServiceRemaining) / serviceTotal) * 100 : 0;
  const watchWaitTotal = serviceTotal * 2;

  const { data: hiddenIds } = useQuery({
    queryKey: ["hidden-games-list"],
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase.from("hidden_games").select("game_id");
      return new Set((data ?? []).map((d) => d.game_id));
    },
  });

  const playableGames = useMemo(() => {
    const hidden = hiddenIds ?? new Set<string>();
    return GAMES.filter((g) => !g.externalUrl && !hidden.has(g.id));
  }, [hiddenIds]);

  const playRandomGame = useCallback(() => {
    const pool = playableGames.length > 0 ? playableGames : GAMES;
    const game = pool[Math.floor(Math.random() * pool.length)];
    navigate(`/game/${game.id}`);
  }, [navigate, playableGames]);

  const handlePayFine = useCallback(async () => {
    if (!canAfford) {
      toast.error(`You need ${fineAmount} gems. You have ${userGems}.`);
      return;
    }
    setPaying(true);
    try {
      const { error: gemErr } = await supabase
        .from('profiles')
        .update({ gems: userGems - fineAmount })
        .eq('user_id', userId);
      if (gemErr) throw gemErr;

      const { error: petErr } = await supabase
        .from('home_pets')
        .update({ community_service_remaining: serviceTotal })
        .eq('id', petId);
      if (petErr) throw petErr;

      toast.success(`Fine paid! Win ${serviceTotal} game${serviceTotal !== 1 ? 's' : ''} to bring ${petName} home.`);
      onFinePaid();
    } catch {
      toast.error('Payment failed');
    } finally {
      setPaying(false);
    }
  }, [canAfford, fineAmount, userGems, userId, petId, petName, serviceTotal, onFinePaid]);

  const handleWatchAndWait = useCallback(async () => {
    setPaying(true);
    try {
      const { error: petErr } = await supabase
        .from('home_pets')
        .update({
          community_service_remaining: watchWaitTotal,
          service_total: watchWaitTotal,
        } as any)
        .eq('id', petId);
      if (petErr) throw petErr;

      toast.success(`Win ${watchWaitTotal} games to bring ${petName} home — no gems needed!`);
      onFinePaid();
    } catch {
      toast.error('Something went wrong');
    } finally {
      setPaying(false);
    }
  }, [petId, petName, watchWaitTotal, onFinePaid]);

  // ── Big-fine BUYOUT: skip the rescue minigame entirely. Pay BUYOUT_FINE gems
  // and the pet returns home immediately, triggering the homecoming celebration.
  const canAffordBuyout = userGems >= BUYOUT_FINE;
  const handleBuyout = useCallback(async () => {
    if (!canAffordBuyout) {
      toast.error(`You need ${BUYOUT_FINE} gems. You have ${userGems}.`);
      return;
    }
    setPaying(true);
    try {
      const now = new Date().toISOString();
      const { error: gemErr } = await supabase
        .from('profiles')
        .update({ gems: userGems - BUYOUT_FINE })
        .eq('user_id', userId);
      if (gemErr) throw gemErr;

      // Bring pet home immediately — clear seizure/donation state
      const { error: petErr } = await supabase
        .from('home_pets')
        .update({
          seized_at: null,
          seized_reason: null,
          donated_at: null,
          neglect_strikes: 0,
          community_service_remaining: 0,
          nourishment_value: 80,
          happiness_value: 80,
          cleanliness_value: 80,
          rest_value: 80,
          nourishment_updated_at: now,
          happiness_updated_at: now,
          cleanliness_updated_at: now,
          rest_updated_at: now,
          returned_via: 'fine',
        } as any)
        .eq('id', petId);
      if (petErr) throw petErr;

      // Mark zoo resident as rescued
      await supabase.from('zoo_residents').update({
        rescued_at: now,
      }).eq('original_owner_id', userId).is('rescued_at', null);

      toast.success(`💸 ${petName} is coming home!`);
      onBuyout?.();
    } catch {
      toast.error('Buyout failed');
    } finally {
      setPaying(false);
    }
  }, [canAffordBuyout, userGems, userId, petId, petName, onBuyout]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl gradient-card neon-border p-6 space-y-5"
    >
      {/* Empty room header */}
      <div className="relative text-center py-6">
        <span className="absolute top-2 left-3 text-2xl opacity-30">🕸️</span>
        <span className="absolute top-2 right-3 text-2xl opacity-30">🕸️</span>
        <span className="absolute bottom-2 left-3 text-2xl opacity-30">🕸️</span>
        <span className="absolute bottom-2 right-3 text-2xl opacity-30">🕸️</span>
        <p className="text-3xl mb-2 opacity-40">🏚️</p>
        <p className="text-sm text-muted-foreground font-display tracking-wider italic">
          This room is empty...
        </p>
      </div>

      {!finePaid ? (
        /* Step 1: Pay fine or Watch & Wait */
        <div className="space-y-3 text-center">
          <p className="text-xs text-muted-foreground">
            <strong>{petName}</strong> {petEmoji} is at the GameZoo Shelter.
          </p>
          <Button
            onClick={handlePayFine}
            disabled={!canAfford || paying}
            className="w-full font-display tracking-wider gap-2"
          >
            <Diamond className="w-4 h-4" />
            Pay Fine ({fineAmount} gems) + {serviceTotal} win{serviceTotal !== 1 ? 's' : ''}
          </Button>
          {!canAfford && (
            <p className="text-[10px] text-destructive">
              You need {fineAmount - userGems} more gems
            </p>
          )}
          <Button
            variant="secondary"
            onClick={handleWatchAndWait}
            disabled={paying}
            className="w-full font-display tracking-wider gap-2 text-xs"
          >
            <Clock className="w-4 h-4" />
            Skip fine — win {watchWaitTotal} games instead
          </Button>

          {/* ── Big-fine BUYOUT: skip the rescue minigame entirely ── */}
          <div className="pt-2 border-t border-border/30 space-y-1">
            <Button
              onClick={handleBuyout}
              disabled={!canAffordBuyout || paying}
              variant="outline"
              className="w-full font-display tracking-wider gap-2 text-xs border-neon-yellow/40 text-neon-yellow hover:bg-neon-yellow/10"
            >
              <Zap className="w-3.5 h-3.5" />
              Pay BIG fine — Bring {petName} home NOW ({BUYOUT_FINE} gems)
            </Button>
            {!canAffordBuyout && (
              <p className="text-[10px] text-muted-foreground/60">
                Need {BUYOUT_FINE - userGems} more gems for instant rescue
              </p>
            )}
          </div>

          <div className="pt-2 border-t border-border/30">
            <Button
              variant="ghost"
              size="sm"
              onClick={onNewEgg}
              className="text-xs text-muted-foreground font-display tracking-wider gap-1"
            >
              <Egg className="w-3.5 h-3.5" />
              Get a New Egg instead
            </Button>
          </div>
        </div>
      ) : (
        /* Step 2: Community service progress */
        <div className="space-y-3 text-center">
          <p className="text-xs text-muted-foreground">
            Win <strong>{communityServiceRemaining}</strong> more game{communityServiceRemaining !== 1 ? 's' : ''} to bring <strong>{petName}</strong> home
          </p>
          <Progress value={serviceProgress} className="h-3" />
          <p className="text-[10px] text-muted-foreground font-display tracking-widest">
            {serviceTotal - communityServiceRemaining} / {serviceTotal} WINS
          </p>
          {communityServiceRemaining > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={playRandomGame}
              className="w-full gap-2 font-display tracking-wider text-xs"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Play Random Game
            </Button>
          )}
          {communityServiceRemaining === 0 && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="pt-2"
            >
              <Button onClick={onServiceComplete} className="w-full gap-2 font-display tracking-wider">
                <Sparkles className="w-4 h-4" />
                Welcome {petName} Home!
              </Button>
            </motion.div>
          )}
        </div>
      )}
    </motion.div>
  );
}
