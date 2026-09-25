import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Swords, Play, Sparkles, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHomePet } from './useHomePet';
import PetShowcasePod from './PetShowcasePod';
import PetDuelModal from './PetDuelModal';
import { MOOD_VISUALS, type MoodKey } from './mood-config';
import { getExpression } from './pet-expression';
import { getPetBounty, BOUNTY_EVENT, BOUNTY_XP, type PetBounty } from '@/lib/pet-bounties';
import { getSpeciesConfig } from './species-config';

const STAGE_LABEL: Record<string, string> = {
  dormant: 'Dormant',
  awake: 'Awake',
  playful: 'Playful',
  bonded: 'Bonded',
};

interface StatBarProps { label: string; value: number; tone: string }
function StatBar({ label, value, tone }: StatBarProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 font-display text-[9px] tracking-widest text-muted-foreground">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/50">
        <motion.div
          className="h-full rounded-full"
          style={{ background: tone }}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
          transition={{ duration: 0.6 }}
        />
      </div>
      <span className="w-8 text-right font-display text-[9px] text-muted-foreground">{Math.round(value)}%</span>
    </div>
  );
}

/**
 * Top Companion Stage — the pet as the homepage hero: showcase pod on the
 * left, dossier + daily craving + duel launcher on the right.
 */
export default function CompanionStage({ onBountyChange }: { onBountyChange?: (gameId: string | null) => void }) {
  const navigate = useNavigate();
  const { pet, loading, interactStat, isAuthenticated } = useHomePet();
  const [token, setToken] = useState<{ id: number; label: string } | null>(null);
  const [duelOpen, setDuelOpen] = useState(false);
  const [bounty, setBounty] = useState<PetBounty | null>(null);

  const petName = pet?.name || pet?.species || 'Your pet';

  useEffect(() => {
    if (!pet) { setBounty(null); onBountyChange?.(null); return; }
    const b = getPetBounty(pet.dominantMood ?? null, petName);
    setBounty(b);
    onBountyChange?.(b && !b.done ? b.gameId : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet?.id, pet?.dominantMood]);

  useEffect(() => {
    const onDone = () => setBounty((b) => (b ? { ...b, done: true } : b));
    window.addEventListener(BOUNTY_EVENT, onDone);
    return () => window.removeEventListener(BOUNTY_EVENT, onDone);
  }, []);

  const showToken = useCallback((label: string) => {
    setToken({ id: Date.now(), label });
    setTimeout(() => setToken(null), 1000);
  }, []);

  const care = useCallback(
    async (stat: 'nourishment' | 'happiness' | 'rest' | 'cleanliness', label: string) => {
      showToken(label);
      await interactStat(stat);
    },
    [interactStat, showToken],
  );

  const vis = pet?.dominantMood && MOOD_VISUALS[pet.dominantMood as MoodKey]
    ? MOOD_VISUALS[pet.dominantMood as MoodKey]
    : null;

  const expression = useMemo(
    () => pet
      ? getExpression({
          nourishment: pet.nourishmentValue,
          happiness: pet.happinessValue,
          cleanliness: pet.cleanlinessValue,
          rest: pet.restValue,
          mood: pet.dominantMood,
        })
      : null,
    [pet],
  );

  // ── Guest / no-pet capsule ─────────────────────────────────────────
  if (loading) {
    return <div className="mx-auto h-[190px] w-full max-w-3xl animate-pulse rounded-2xl border border-border/40 bg-card/40" />;
  }

  if (!pet) {
    return (
      <div className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-primary/30 bg-card/60 p-5 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <motion.div
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-4xl"
            animate={{ scale: [1, 1.06, 1], boxShadow: ['0 0 12px hsl(var(--primary)/0.3)', '0 0 28px hsl(var(--primary)/0.5)', '0 0 12px hsl(var(--primary)/0.3)'] }}
            transition={{ duration: 2.4, repeat: Infinity }}
          >
            🥚
          </motion.div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-display text-sm tracking-wide text-foreground">Your companion is waiting to hatch</p>
            <p className="text-xs text-muted-foreground">
              {isAuthenticated
                ? 'Open your collection and tap a card to awaken your first pet.'
                : 'Sign in, play one game, and claim the animal card that starts your zoo.'}
            </p>
            <Button asChild size="sm" className="mt-1 font-display text-[10px] tracking-widest">
              <Link to={isAuthenticated ? '/profile' : '/login'}>
                <Sparkles className="mr-1 h-3 w-3" /> {isAuthenticated ? 'AWAKEN A PET' : 'START MY ZOO'}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const species = getSpeciesConfig(pet.species);

  return (
    <>
      <div
        className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-primary/30 bg-card/60 backdrop-blur-md"
        style={{ boxShadow: vis ? vis.auraGlow : '0 0 30px hsl(var(--primary)/0.15)' }}
      >
        {/* Scanline wash */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: 'repeating-linear-gradient(0deg, hsl(var(--foreground)) 0px, hsl(var(--foreground)) 1px, transparent 1px, transparent 4px)' }}
        />

        <div className="relative flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5">
          {/* Showcase pod */}
          <div className="flex shrink-0 justify-center sm:w-[170px]">
            <PetShowcasePod
              species={pet.species}
              rarity={pet.rarity}
              mood={pet.dominantMood}
              size={112}
              floatToken={token}
              stats={{
                nourishment: pet.nourishmentValue,
                happiness: pet.happinessValue,
                cleanliness: pet.cleanlinessValue,
                rest: pet.restValue,
              }}
            />
          </div>

          {/* Dossier */}
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/profile" className="font-display text-sm tracking-wide text-foreground hover:text-primary">
                {species.emoji} {petName}
              </Link>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-display text-[9px] tracking-widest text-primary">
                {STAGE_LABEL[pet.stage] ?? pet.stage}
              </span>
              <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-display text-[9px] uppercase tracking-widest text-accent">
                {pet.rarity}
              </span>
              {vis && (
                <span className="font-display text-[9px] tracking-widest text-muted-foreground">
                  MOOD: {vis.label} · {expression?.label}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <StatBar label="ENERGY" value={pet.nourishmentValue} tone="hsl(var(--neon-green, 145 90% 50%))" />
              <StatBar label="HAPPINESS" value={pet.happinessValue} tone="hsl(var(--secondary))" />
            </div>

            {/* Craving bubble */}
            {bounty && (
              <div className="rounded-xl border border-border/40 bg-muted/30 px-3 py-2">
                <p className="text-xs text-foreground">
                  <span className="mr-1">💬</span>
                  {bounty.done ? `That hit the spot. Same time tomorrow!` : bounty.line}
                </p>
                {!bounty.done && (
                  <p className="mt-0.5 font-display text-[9px] tracking-widest text-neon-yellow">
                    REWARD +{BOUNTY_XP} XP · +15 💎
                  </p>
                )}
              </div>
            )}

            {/* Care micro-actions */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'nourishment' as const, emoji: '🍎', label: 'Feed', token: '+40 🍎' },
                { key: 'happiness' as const, emoji: '🐾', label: 'Pet', token: '+45 ❤️' },
                { key: 'cleanliness' as const, emoji: '🫧', label: 'Wash', token: '+35 ✨' },
                { key: 'rest' as const, emoji: '💤', label: 'Rest', token: '+50 💤' },
              ].map((a) => (
                <button
                  key={a.key}
                  onClick={() => care(a.key, a.token)}
                  className="min-h-[38px] rounded-lg border border-border/50 bg-muted/40 px-3 text-xs text-foreground transition-colors hover:border-primary/50 hover:bg-muted/70"
                >
                  <span className="mr-1">{a.emoji}</span>{a.label}
                </button>
              ))}
            </div>

            {/* Primary actions */}
            <div className="flex flex-col gap-2 sm:flex-row">
              {bounty && (
                <Button
                  onClick={() => navigate(`/game/${bounty.gameId}`)}
                  disabled={bounty.done}
                  className="h-10 flex-1 font-display text-[10px] tracking-widest disabled:opacity-50"
                >
                  {bounty.done ? <Check className="mr-1 h-3.5 w-3.5" /> : <Play className="mr-1 h-3.5 w-3.5" />}
                  {bounty.done ? 'CRAVING SATISFIED' : `PLAY ${bounty.gameTitle.toUpperCase()}`}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => setDuelOpen(true)}
                className="h-10 flex-1 border-secondary/40 font-display text-[10px] tracking-widest text-secondary hover:bg-secondary/10"
              >
                <Swords className="mr-1 h-3.5 w-3.5" /> DUEL A FRIEND
              </Button>
            </div>
          </div>
        </div>
      </div>

      <PetDuelModal
        open={duelOpen}
        onOpenChange={setDuelOpen}
        petName={petName}
        bountyGameId={bounty?.gameId}
        bountyGameTitle={bounty?.gameTitle}
      />
    </>
  );
}
