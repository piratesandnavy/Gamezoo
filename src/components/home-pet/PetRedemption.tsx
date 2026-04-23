import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Diamond, Sparkles, Egg, Clock, Shuffle, Zap, Home, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { GAMES } from '@/lib/games-data';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById, RARITY_CONFIG, type Rarity } from '@/lib/pixel-animals';

/** Gem cost to bring the pet home immediately (skip the rescue minigame entirely). */
const BUYOUT_FINE = 800;

type ReceiptMethod = 'standard' | 'buyout';
interface Receipt {
  paidAmount: number;
  method: ReceiptMethod;
  receiptId: string;
  newGemBalance: number;
  date: Date;
}

function makeReceiptId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = (n: number) =>
    Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `RCP-${block(4)}-${block(4)}`;
}

interface PetRedemptionProps {
  petId: string;
  petName: string;
  petEmoji: string;
  petSpecies?: string;
  petRarity?: string;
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
  petId, petName, petEmoji, petSpecies, petRarity,
  userId, fineAmount, serviceTotal,
  communityServiceRemaining, userGems, onFinePaid, onServiceComplete, onNewEgg, onBuyout,
}: PetRedemptionProps) {
  const navigate = useNavigate();
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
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

      // Show receipt instead of immediately calling onFinePaid()
      setReceipt({
        paidAmount: fineAmount,
        method: 'standard',
        receiptId: makeReceiptId(),
        newGemBalance: userGems - fineAmount,
        date: new Date(),
      });
    } catch {
      toast.error('Payment failed');
    } finally {
      setPaying(false);
    }
  }, [canAfford, fineAmount, userGems, userId, petId, serviceTotal]);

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

      setReceipt({
        paidAmount: BUYOUT_FINE,
        method: 'buyout',
        receiptId: makeReceiptId(),
        newGemBalance: userGems - BUYOUT_FINE,
        date: new Date(),
      });
    } catch {
      toast.error('Buyout failed');
    } finally {
      setPaying(false);
    }
  }, [canAffordBuyout, userGems, userId, petId]);

  const actionButtonClass = "w-full h-auto min-h-12 whitespace-normal break-words px-3 py-3 text-center leading-tight font-display tracking-wider";

  // ── Receipt screen ────────────────────────────────────────────────
  if (receipt) {
    const sprite = petSpecies ? getAnimalById(petSpecies) : undefined;
    const rarityKey = (petRarity as Rarity) in RARITY_CONFIG ? (petRarity as Rarity) : 'common';
    const rarityCfg = RARITY_CONFIG[rarityKey];
    const isBuyout = receipt.method === 'buyout';
    const dateStr = receipt.date.toLocaleDateString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
    });

    const handleBackToHabitat = () => {
      if (isBuyout) onBuyout?.();
      else onFinePaid();
    };

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-h-[75vh] overflow-y-auto overflow-x-hidden scrollbar-hide rounded-2xl gradient-card neon-border p-4 space-y-4 sm:p-5"
      >
        {/* Header */}
        <div className="text-center space-y-1">
          <motion.p
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, type: 'spring' }}
            className="text-xs font-display tracking-widest text-primary"
          >
            ✨ RESCUE CONFIRMED ✨
          </motion.p>
        </div>

        {/* Pet identity block */}
        <motion.div
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col items-center gap-2 rounded-xl border-2 p-4"
          style={{
            background: `linear-gradient(145deg, ${rarityCfg.bgFrom}, ${rarityCfg.bgTo})`,
            borderColor: rarityCfg.borderColor,
            boxShadow: `0 0 16px ${rarityCfg.glowColor}`,
          }}
        >
          <div className="flex items-center justify-center" style={{ width: 64, height: 64 }}>
            {sprite ? (
              <PixelAnimal sprite={sprite} scale={1.8} staticOnly />
            ) : (
              <span className="text-4xl">{petEmoji}</span>
            )}
          </div>
          <p className="text-base font-display font-bold tracking-wider" style={{ color: rarityCfg.textColor }}>
            {petName}
          </p>
          <p className="text-[10px] font-display tracking-widest uppercase" style={{ color: `${rarityCfg.textColor}cc` }}>
            {sprite?.name || petSpecies || 'Pet'} · <span style={{ color: rarityCfg.color }}>{rarityCfg.label}</span>
          </p>
        </motion.div>

        {/* Receipt rows */}
        <div className="rounded-xl border border-border/40 bg-background/40 p-4 space-y-2 text-xs">
          <ReceiptRow label="Fine paid">
            <span className="flex items-center gap-1 font-display tracking-wider text-foreground">
              <Diamond className="w-3 h-3" />
              {receipt.paidAmount}
            </span>
          </ReceiptRow>
          <ReceiptRow label="Method">
            <span className="font-display tracking-wider text-foreground">
              {isBuyout ? 'Instant Buyout' : 'Standard Fine'}
            </span>
          </ReceiptRow>
          <ReceiptRow label="Date">
            <span className="font-display tracking-wider text-foreground">{dateStr}</span>
          </ReceiptRow>
          <ReceiptRow label="Receipt #">
            <span className="font-mono text-[10px] text-muted-foreground">{receipt.receiptId}</span>
          </ReceiptRow>
          <div className="border-t border-border/40 pt-2">
            <ReceiptRow label="Gem balance">
              <span className="flex items-center gap-1 font-display tracking-wider text-primary">
                <Diamond className="w-3 h-3" />
                {receipt.newGemBalance}
              </span>
            </ReceiptRow>
          </div>
        </div>

        {/* Next steps */}
        <div className="space-y-1.5 text-[11px] text-muted-foreground leading-relaxed">
          <p className="font-display tracking-widest uppercase text-foreground/80">Next steps</p>
          {isBuyout ? (
            <>
              <p>• {petName} is already home — go say hi!</p>
              <p>• All stats restored to 80%</p>
              <p>• Tap any care action to keep them happy</p>
            </>
          ) : (
            <>
              <p>• {petName} is heading home</p>
              <p>• Win {serviceTotal} game{serviceTotal !== 1 ? 's' : ''} to complete community service</p>
              <p>• Tap "Play Random Game" to start</p>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="space-y-2">
          {!isBuyout && (
            <Button
              onClick={playRandomGame}
              className="w-full font-display tracking-wider gap-2"
            >
              <Shuffle className="w-4 h-4" />
              Play Random Game
            </Button>
          )}
          <Button
            variant={isBuyout ? 'default' : 'outline'}
            onClick={handleBackToHabitat}
            className="w-full font-display tracking-wider gap-2"
          >
            <Home className="w-4 h-4" />
            Back to Habitat
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-h-[75vh] overflow-y-auto overflow-x-hidden scrollbar-hide rounded-2xl gradient-card neon-border p-4 space-y-3"
    >
      {/* Empty room header */}
      <div className="relative text-center py-2">
        <span className="absolute top-1 left-2 text-base opacity-25">🕸️</span>
        <span className="absolute top-1 right-2 text-base opacity-25">🕸️</span>
        <span className="absolute bottom-1 left-2 text-base opacity-25">🕸️</span>
        <span className="absolute bottom-1 right-2 text-base opacity-25">🕸️</span>
        <p className="text-xl mb-1 opacity-40">🏚️</p>
        <p className="text-xs text-muted-foreground font-display tracking-wider italic">
          This room is empty...
        </p>
      </div>

      {paying && (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-border/40 bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          <span className="font-display tracking-wider">Processing shelter choice…</span>
        </div>
      )}

      {!finePaid ? (
        /* Step 1: Pay fine or Watch & Wait */
        <div className="space-y-3 text-center">
          <p className="mx-auto max-w-[18rem] text-xs leading-relaxed text-muted-foreground">
            <strong>{petName}</strong> {petEmoji} is at the GameZoo Shelter.
          </p>
          <Button
            onClick={handlePayFine}
            disabled={!canAfford || paying}
            className={`${actionButtonClass} gap-2`}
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
            className={`${actionButtonClass} gap-2 text-xs`}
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
              className={`${actionButtonClass} gap-2 text-xs border-neon-yellow/40 text-neon-yellow hover:bg-neon-yellow/10`}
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
              className="h-auto min-h-10 whitespace-normal break-words px-3 py-2 text-xs text-muted-foreground font-display tracking-wider gap-1"
            >
              <Egg className="w-3.5 h-3.5" />
              Get a New Egg instead
            </Button>
          </div>
        </div>
      ) : (
        /* Step 2: Community service progress */
        <div className="space-y-3 text-center">
          <p className="mx-auto max-w-[18rem] text-xs leading-relaxed text-muted-foreground">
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
              className={`${actionButtonClass} gap-2 text-xs`}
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
              <Button onClick={onServiceComplete} className={`${actionButtonClass} gap-2`}>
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

function ReceiptRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground font-display tracking-wider text-[10px] uppercase">{label}</span>
      {children}
    </div>
  );
}
