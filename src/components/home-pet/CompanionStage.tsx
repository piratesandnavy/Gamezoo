import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { playPetMunch, playPetPurr, playPetSplash, playPetYawn } from '@/lib/game-sounds';
import PetExhibitStrip from './PetExhibitStrip';
import TreatToss from './TreatToss';
import ScavengeRun from './ScavengeRun';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Apple, Bandage, Candy, Check, Heart, MessageCircle, PawPrint, Play, RefreshCw, ShoppingBag, Sparkles, Swords, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHomePet } from './useHomePet';
import PetShowcasePod from './PetShowcasePod';
import PetDuelModal from './PetDuelModal';
import PetShopDialog from './PetShopDialog';
import { MOOD_VISUALS, type MoodKey } from './mood-config';
import { getExpression } from './pet-expression';
import { getPetBounty, BOUNTY_EVENT, BOUNTY_XP, type PetBounty } from '@/lib/pet-bounties';
import { getSpeciesConfig } from './species-config';
import EvolutionCelebration from './EvolutionCelebration';
import { fireConfetti } from '@/lib/confetti';
import { FIRST_GAME_KEY } from '@/components/onboarding/FirstGameBanner';
import { usePetLook } from './pet-cosmetics';
import { useAuth } from '@/lib/auth-context';
import { readMutationState, wyrmPreviewForced, isPetWounded } from '@/lib/pet-mutation';
import TriageDock from './TriageDock';
import ShelterRescueDock from './ShelterRescueDock';
import { toast } from '@/hooks/use-toast';
import { cacheDragonProgress } from '@/lib/dragon-buffs';
import { rankFor } from '@/lib/duel-rank';

const STAGE_LABEL: Record<string, string> = {
  dormant: 'Dormant',
  awake: 'Awake',
  playful: 'Playful',
  bonded: 'Bonded',
};
const STAGE_ORDER = ['dormant', 'awake', 'playful', 'bonded'];

/** Vitality meter — intentionally monochrome to keep the stage calm. Shared by mobile + desktop. */
function DesktopMeter({ label, value, icon: Icon }: { label: string; value: number; icon: typeof Zap }) {
  const v = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  const low = v < 30;
  const empty = Math.round(v) <= 0;
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className={`flex items-center gap-1.5 font-display text-[9px] tracking-widest ${empty ? 'text-destructive' : 'text-primary'}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
        </span>
        <span className={`font-display text-[10px] tabular-nums ${empty ? 'text-destructive' : 'text-foreground'}`}>{Math.round(v)}%</span>
      </div>
      <div className="relative h-1.5 overflow-hidden rounded-full bg-muted">
        <motion.div
          className={`h-full rounded-full ${empty ? 'bg-destructive shadow-[0_0_10px_hsl(var(--destructive)/0.6)]' : 'bg-primary shadow-[0_0_10px_hsl(var(--primary)/0.55)]'}`}
          initial={{ width: 0 }}
          animate={{ width: `${v}%`, opacity: empty ? 1 : low ? [1, 0.45, 1] : 1 }}
          transition={{ width: { duration: 0.6 }, opacity: { duration: 1.2, repeat: low && !empty ? Infinity : 0 } }}
        />
      </div>
    </div>
  );
}

/** Standby chassis shown while pet data loads. Only TOSS is live — treats summon the pet. */
function StandbyStage({ tosses, onToss }: { tosses: number; onToss: () => void }) {
  const lockedBtn = 'h-14 min-w-0 flex-col gap-1 rounded-lg border border-border/40 bg-muted/10 px-1 text-muted-foreground/40';
  const locked = [
    { icon: Apple, label: 'FEED' },
    { icon: PawPrint, label: 'PET' },
    { icon: Sparkles, label: 'SNIFF' },
    { icon: ShoppingBag, label: 'SHOP' },
  ];
  const hint = tosses === 0 ? 'Toss a treat to summon your pet' : tosses < 3 ? 'Something stirs in the grid…' : 'Signal locked — materializing…';
  const lockedBtns = (list: typeof locked) => list.map(({ icon: I, label }) => (
    <Button key={label} type="button" variant="ghost" disabled className={lockedBtn}><I className="h-5 w-5" aria-hidden="true" /><span className="font-display text-[9px] tracking-widest">{label}</span></Button>
  ));
  return (
    <div className="relative mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-primary/30 bg-card p-4 md:bg-card/60 md:p-8 md:backdrop-blur-md" style={{ boxShadow: '0 0 30px hsl(var(--primary)/0.15)' }}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'repeating-linear-gradient(0deg, hsl(var(--foreground)) 0px, hsl(var(--foreground)) 1px, transparent 1px, transparent 4px)' }} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="h-5 w-32 rounded bg-muted/40 md:h-7 md:w-48" />
          <div className="h-3 w-20 rounded bg-muted/30" />
        </div>
        <div className="grid w-32 gap-2 md:w-[360px] md:grid-cols-2 md:gap-6">
          <div className="h-1.5 rounded-full bg-muted/40" />
          <div className="h-1.5 rounded-full bg-muted/40" />
        </div>
      </div>
      <div className="relative flex h-[150px] flex-col items-center justify-center gap-3 md:h-[220px]">
        <div aria-hidden="true" className="absolute bottom-6 h-10 w-40 rounded-[50%] bg-primary/10 blur-xl" />
        <motion.div
          key={tosses}
          className="relative h-20 w-20 rounded-full border border-dashed border-primary/40 md:h-28 md:w-28"
          initial={{ scale: tosses ? 1.25 : 1, opacity: 0.5 }}
          animate={{ scale: 1, opacity: [0.5, 0.9, 0.5] }}
          transition={{ scale: { duration: 0.35 }, opacity: { duration: 2.4, repeat: Infinity } }}
        >
          {tosses > 0 && (
            <motion.span className="absolute inset-0 flex items-center justify-center" initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: [0, 1, 0] }} transition={{ duration: 0.6 }}>
              <Candy className="h-6 w-6 text-accent" aria-hidden="true" />
            </motion.span>
          )}
        </motion.div>
        <p className="font-display text-[10px] uppercase tracking-widest text-primary" aria-live="polite">{hint}</p>
      </div>
      <div className="relative grid grid-cols-5 gap-2">
        {lockedBtns(locked.slice(0, 2))}
        <Button type="button" variant="outline" aria-label="Toss a treat" onClick={onToss}
          className="h-14 min-w-0 flex-col gap-1 border-accent/60 bg-accent/10 px-1 text-accent shadow-[0_0_14px_hsl(var(--accent)/0.4)] active:scale-95">
          <Candy className="h-5 w-5" aria-hidden="true" /><span className="font-display text-[9px] tracking-widest">TOSS</span>
        </Button>
        {lockedBtns(locked.slice(2))}
      </div>
    </div>
  );
}

/**
 * Top Companion Stage — the pet as the homepage hero: showcase pod on the
 * left, dossier + daily craving + duel launcher on the right.
 */
export default function CompanionStage({ onBountyChange }: { onBountyChange?: (gameId: string | null) => void }) {
  const navigate = useNavigate();
  const { pet, loading, interactStat, isAuthenticated, reloadPet, postcards, markPostcardRead } = useHomePet();
  const { refreshProfile } = useAuth();
  const petLook = usePetLook();
  const [liveTraits, setLiveTraits] = useState<Record<string, any> | null>(null);
  useEffect(() => { setLiveTraits(null); }, [pet?.id]);
  useEffect(() => {
    const on = (e: Event) => setLiveTraits((e as CustomEvent).detail ?? null);
    window.addEventListener('gamezoo:pet-mutated', on);
    return () => window.removeEventListener('gamezoo:pet-mutated', on);
  }, []);
  const traits = liveTraits ?? (pet as any)?.mutationTraits;
  const ascended = wyrmPreviewForced() || readMutationState(traits).isDragonAscended;
  const [showDragonForm, setShowDragonForm] = useState(true);
  useEffect(() => {
    if (!pet?.id || !ascended) return;
    setShowDragonForm(localStorage.getItem(`gz_pet_form_${pet.id}`) !== 'original');
  }, [pet?.id, ascended]);
  const toggleDragonForm = useCallback(() => {
    if (!pet?.id) return;
    setShowDragonForm((current) => {
      const next = !current;
      localStorage.setItem(`gz_pet_form_${pet.id}`, next ? 'dragon' : 'original');
      return next;
    });
  }, [pet?.id]);
  const dragonProgress = (() => { try { const q = new URLSearchParams(window.location.search).get('dna'); if (q) return Number(q); } catch { /* */ } return readMutationState(traits).ascensionProgress; })();
  const wounded = isPetWounded(traits) || (() => { try { return new URLSearchParams(window.location.search).get('wounded') === '1'; } catch { return false; } })();
  useEffect(() => { if (pet) cacheDragonProgress(readMutationState(traits).ascensionProgress); }, [pet, traits]);
  const duelWins = Number(traits?.duelWins) || 0, duelLosses = Number(traits?.duelLosses) || 0;
  const powerChip = duelWins + duelLosses > 0 ? (
    <div className="relative z-30 mx-auto mt-2 flex w-fit items-center gap-2 rounded-full border border-primary/40 bg-card/80 px-3 py-1 font-display text-[10px] tracking-widest">
      <Swords className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      <span className="text-primary">{rankFor(pet?.duelRating ?? 1000).tier.toUpperCase()} {pet?.duelRating ?? 1000}</span>
      <span className="text-primary">POWER {Number(traits?.duelPower) || 0}</span>
      <span className="text-muted-foreground">{duelWins}W–{duelLosses}L · +{Math.min(25, duelWins)}% PRIZE</span>
    </div>
  ) : null;
  const sheltered = !!(pet?.seizedAt || pet?.donatedAt);
  const shelterPostcard = sheltered && pet
    ? (postcards?.find((c) => c.residentName === (pet.name || pet.species)) ?? postcards?.[0] ?? null)
    : null;
  const triageBanner = sheltered && pet ? (
    <ShelterRescueDock petId={pet.id} petName={pet.name || pet.species || 'your pet'}
      shelteredAt={(pet.seizedAt || pet.donatedAt) as string} serviceTotal={pet.serviceTotal ?? 1}
      fine={pet.seizureFine ?? 50} onRescued={() => reloadPet?.()}
      postcard={shelterPostcard} onMarkRead={(id) => markPostcardRead?.(id)} />
  ) : <>{powerChip}{wounded && <TriageDock petName={pet?.name || pet?.species || 'your pet'} />}</>;
  const openDuel = () => {
    if (sheltered) {
      toast({ title: `Rescue ${pet?.name || 'your pet'} first`, description: 'Sheltered pets can’t enter the Duel Ladder.' });
      return;
    }
    setDuelOpen(true);
  };
  const [token, setToken] = useState<{ id: number; label: string } | null>(null);
  const [duelOpen, setDuelOpen] = useState(false);
  const [tossOpen, setTossOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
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

  const stageRef = useRef<HTMLDivElement | null>(null);


  // Lobby return celebration after a satisfied craving
  useEffect(() => {
    if (!pet) return;
    if (localStorage.getItem('gz_bounty_lobby_celebrate') !== '1') return;
    localStorage.removeItem('gz_bounty_lobby_celebrate');
    const t = setTimeout(() => {
      fireConfetti(stageRef.current ?? undefined);
      setToken({ id: Date.now(), label: `+${BOUNTY_XP} XP ✨` });
      setTimeout(() => setToken(null), 1400);
    }, 400);
    return () => clearTimeout(t);
  }, [pet?.id]);

  // Stage promotion detection
  const [evo, setEvo] = useState<{ from: string; to: string } | null>(null);
  useEffect(() => {
    if (!pet?.id || !pet.stage) return;
    const key = `gz_pet_stage_${pet.id}`;
    const prev = localStorage.getItem(key);
    localStorage.setItem(key, pet.stage);
    if (prev && prev !== pet.stage && STAGE_ORDER.indexOf(pet.stage) > STAGE_ORDER.indexOf(prev)) {
      setEvo({ from: STAGE_LABEL[prev] ?? prev, to: STAGE_LABEL[pet.stage] ?? pet.stage });
      try { fireConfetti(); } catch { /* visual */ }
    }
  }, [pet?.id, pet?.stage]);

  const care = useCallback(
    async (stat: 'nourishment' | 'happiness' | 'rest' | 'cleanliness', label: string) => {
      showToken(label);
      try { ({ nourishment: playPetMunch, happiness: playPetPurr, cleanliness: playPetSplash, rest: playPetYawn })[stat](); } catch { /* audio optional */ }
      try { navigator.vibrate?.(15); } catch { /* haptics optional */ }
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

  // Summon ritual (while loading) + glitch reveal once data lands
  const [summonTosses, setSummonTosses] = useState(0);
  const summonToss = useCallback(() => {
    setSummonTosses((n) => n + 1);
    try { playPetMunch(); } catch { /* audio optional */ }
    try { navigator.vibrate?.(12); } catch { /* haptics optional */ }
  }, []);
  const wasLoading = useRef(loading);
  const [revealKey, setRevealKey] = useState(0);
  useEffect(() => {
    if (wasLoading.current && !loading) setRevealKey((k) => k + 1);
    wasLoading.current = loading;
  }, [loading]);

  // ── Standby stage: toss treats to summon the pet while data loads ──
  if (loading) {
    return <StandbyStage tosses={summonTosses} onToss={summonToss} />;
  }

  if (!pet) {
    return (
      <Link
        to={isAuthenticated ? '/profile' : '/game/flap-dash'}
        onClick={() => { if (!isAuthenticated) sessionStorage.setItem(FIRST_GAME_KEY, '1'); }}

        className="relative mx-auto block w-full max-w-5xl overflow-hidden rounded-2xl border border-primary/30 bg-card shadow-[0_0_30px_hsl(var(--primary)/0.15)] backdrop-blur-md transition-colors hover:border-primary/60 md:bg-card/60"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: 'repeating-linear-gradient(0deg, hsl(var(--foreground)) 0px, hsl(var(--foreground)) 1px, transparent 1px, transparent 4px)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:radial-gradient(circle,hsl(var(--primary))_1px,transparent_1px)] [background-size:24px_24px]"
        />
        <div className="relative flex flex-col items-center gap-3 px-4 py-6 text-center sm:gap-5 sm:py-12 md:py-16">
          <div className="relative">
            <div aria-hidden="true" className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/15 bg-primary/5 sm:h-40 sm:w-40 md:h-56 md:w-56" />
            <motion.div
              className="relative flex h-20 w-20 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-4xl sm:h-28 sm:w-28 sm:text-5xl md:h-36 md:w-36 md:text-6xl"
              animate={{ scale: [1, 1.06, 1], boxShadow: ['0 0 16px hsl(var(--primary)/0.3)', '0 0 36px hsl(var(--primary)/0.5)', '0 0 16px hsl(var(--primary)/0.3)'] }}
              transition={{ duration: 2.4, repeat: Infinity }}
            >
              🥚
            </motion.div>
            <div aria-hidden="true" className="absolute -bottom-2 left-1/2 h-6 w-28 -translate-x-1/2 rounded-[50%] bg-primary/10 blur-xl" />
          </div>
          <div className="space-y-3">
            <p className="font-display text-lg uppercase tracking-wide text-foreground sm:text-xl md:text-2xl">Your pet is waiting to hatch</p>
            {/* Five subtitle styles to choose from — pick one, remove the rest */}
            {(() => {
              const subtitle = isAuthenticated ? 'Tap your animal card to awaken your first pet!' : 'Play 1 game to awaken your first pet card!';
              const optionTag = (n: string) => (
                <span className="font-display text-[9px] tracking-widest text-muted-foreground/60">{n}</span>
              );
              return (
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    {optionTag('STYLE 1 · CYAN QUEST')}
                    <p className="text-base font-medium text-primary sm:text-lg" style={{ textShadow: '0 0 12px hsl(var(--primary)/0.5)' }}>
                      {subtitle}
                    </p>
                  </div>
                  <div className="space-y-1">
                    {optionTag('STYLE 2 · ARCADE GOLD')}
                    <p className="text-base font-semibold tracking-wide text-neon-yellow sm:text-lg">
                      {subtitle}
                    </p>
                  </div>
                  <div className="space-y-1">
                    {optionTag('STYLE 3 · MISSION CAPSULE')}
                    <p className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/15 px-4 py-1.5 text-sm font-semibold text-primary sm:text-base">
                      <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-primary" aria-hidden="true" />
                      {subtitle}
                    </p>
                  </div>
                  <div className="space-y-1">
                    {optionTag('STYLE 4 · WHITE + HIGHLIGHT')}
                    <p className="text-base font-medium text-foreground sm:text-lg">
                      <span className="font-bold text-primary underline decoration-primary/40 underline-offset-2">
                        {isAuthenticated ? 'Tap your animal card' : 'Play 1 game'}
                      </span>{' '}
                      {isAuthenticated ? 'to awaken your first pet!' : 'to awaken your first pet card!'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    {optionTag('STYLE 5 · ATTRACT SCREEN')}
                    <p className="font-mono text-xs font-semibold uppercase tracking-widest text-neon-cyan/90 sm:text-sm">
                      [ {subtitle} ]
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </Link>
    );
  }

  const species = getSpeciesConfig(pet.species);
  const energy = Math.round((pet.nourishmentValue + pet.restValue) / 2);
  const stageLabel = STAGE_LABEL[pet.stage] ?? pet.stage;
  const statsProp = {
    nourishment: pet.nourishmentValue,
    happiness: pet.happinessValue,
    cleanliness: pet.cleanlinessValue,
    rest: pet.restValue,
  };
  const playBounty = () => bounty && !bounty.done && navigate(`/game/${bounty.gameId}`);
  const quickCare = [
    { key: 'nourishment' as const, emoji: '🍎', icon: Apple, label: 'Feed', token: '+20 food' },
    { key: 'happiness' as const, emoji: '🐾', icon: PawPrint, label: 'Pet', token: '+15 happy' },
  ];
  const tossBtn = (
    <Button type="button" variant="ghost" aria-label="Treat Toss" onClick={() => setTossOpen(true)}
      className="h-14 min-w-0 flex-col gap-1.5 rounded-lg border border-border/50 bg-muted/20 px-2 text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary active:scale-95">
      <Candy className="h-4 w-4" aria-hidden="true" /><span className="font-display text-[9px] tracking-widest">TOSS</span>
    </Button>
  );
  const shopBtn = (
    <Button type="button" variant="ghost" aria-label="Pet Shop" onClick={() => setShopOpen(true)}
      className="h-14 min-w-0 flex-col gap-1.5 rounded-lg border border-border/50 bg-muted/20 px-2 text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary active:scale-95">
      <ShoppingBag className="h-4 w-4" aria-hidden="true" /><span className="font-display text-[9px] tracking-widest">SHOP</span>
    </Button>
  );
  const mobileShopBtn = shopBtn;
  const scavengeBtn = pet.id ? (
    <ScavengeRun petId={pet.id} petName={petName} species={pet.species} rarity={pet.rarity}
      mood={pet.dominantMood} energy={energy} look={petLook} stats={statsProp} />
  ) : null;
  const mobileTossBtn = tossBtn;
  const mobileScavengeBtn = pet.id ? (
    <ScavengeRun
      petId={pet.id}
      petName={petName}
      species={pet.species}
      rarity={pet.rarity}
      mood={pet.dominantMood}
      energy={energy}
      look={petLook}
      stats={statsProp}
      className="h-14 min-w-0 flex-col gap-1 px-1"
      showLabel
    />
  ) : null;
  const craving = bounty ? (bounty.done ? 'That hit the spot. Same time tomorrow!' : bounty.line) : null;

  return (
    <>
      <motion.div
        key={`stage-${revealKey}`}
        ref={stageRef}
        initial={revealKey ? { opacity: 0, x: 0, filter: 'brightness(2.2) hue-rotate(90deg) blur(2px)' } : false}
        animate={revealKey ? { opacity: [0, 1, 0.4, 1, 0.8, 1], x: [0, -6, 5, -3, 2, 0], filter: ['brightness(2.2) hue-rotate(90deg) blur(2px)', 'brightness(1.6) hue-rotate(-60deg) blur(0px)', 'brightness(1.8) hue-rotate(40deg) blur(1px)', 'brightness(1) hue-rotate(0deg) blur(0px)'] } : undefined}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="relative mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-primary/30 bg-card md:bg-card/60 md:backdrop-blur-md"
        style={{ boxShadow: vis ? vis.auraGlow : '0 0 30px hsl(var(--primary)/0.15)' }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: 'repeating-linear-gradient(0deg, hsl(var(--foreground)) 0px, hsl(var(--foreground)) 1px, transparent 1px, transparent 4px)' }}
        />

        {/* BATTLE COLOSSEUM — one responsive arena: header strip, spotlight stage, HUD, actions */}
        <div className="relative">
          {/* Header strip */}
          <div className="relative z-20 flex items-start justify-between gap-3 border-b border-primary/20 bg-background/40 px-4 py-3 md:px-7 md:py-4">
            <div className="min-w-0">
              {sheltered ? (
                <p className="font-display text-[9px] tracking-[0.3em] text-destructive">🚨 IMPOUNDED AT SHELTER</p>
              ) : (
              <p className="flex items-center gap-1.5 font-display text-[9px] tracking-[0.3em] text-secondary">
                <Swords className="h-3 w-3" aria-hidden="true" /> ARENA CHAMPION
              </p>
              )}
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-2">
                <Link to="/profile" className="truncate font-display text-xl uppercase text-foreground transition-colors hover:text-primary md:text-3xl">{petName}</Link>
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-display text-[9px] uppercase tracking-widest text-primary">{stageLabel}</span>
                <span className="rounded-full border border-neon-yellow/30 bg-neon-yellow/10 px-2.5 py-0.5 font-display text-[9px] uppercase tracking-widest text-neon-yellow">{pet.rarity}</span>
              </div>
            </div>
            {!sheltered && (
            <div className="shrink-0 text-right">
              <p className="font-display text-[9px] tracking-widest text-muted-foreground">RANK</p>
              <p className="font-display text-sm text-neon-yellow md:text-lg">{rankFor(pet.duelRating ?? 1000).tier.toUpperCase()} {pet.duelRating ?? 1000}</p>
              <p className="font-display text-[9px] tracking-widest text-muted-foreground">PWR {Number(traits?.duelPower) || 0} · {duelWins}W–{duelLosses}L</p>
            </div>
            )}
          </div>

          {/* Spotlight stage with synthwave grid floor */}
          <div className="relative h-[310px] overflow-hidden md:h-[440px]">
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-secondary/10 via-background/0 to-primary/10" />
            <div aria-hidden="true" className="absolute left-1/2 top-0 h-full w-[70%] -translate-x-1/2 bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.22),transparent_65%)] md:w-[50%]" />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[45%] [perspective:300px]">
              <div className="absolute inset-x-[-50%] bottom-0 h-[200%] origin-bottom [transform:rotateX(65deg)] opacity-50 [background-image:linear-gradient(hsl(var(--primary)/0.6)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--primary)/0.6)_1px,transparent_1px)] [background-size:40px_40px]" />
              <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-card to-transparent" />
            </div>
            {ascended && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={toggleDragonForm}
                aria-label={`Switch to ${showDragonForm ? 'original' : 'dragon'} form`}
                className="absolute -m-1 right-4 top-[11px] z-30 h-auto min-h-0 gap-1 rounded-none bg-transparent p-1 font-display text-[9px] font-normal uppercase tracking-widest text-muted-foreground hover:bg-transparent hover:text-foreground focus-visible:ring-1 focus-visible:ring-primary/50 md:right-7"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                {showDragonForm ? 'ORIGINAL' : 'DRAGON'}
              </Button>
            )}

            <div className="absolute bottom-0 left-1/2 z-10 -translate-x-1/2 md:hidden">
              <PetShowcasePod species={pet.species} rarity={pet.rarity} mood={pet.dominantMood} size={150} floatToken={token} stats={statsProp} look={petLook} ascended={ascended && showDragonForm} wounded={wounded} dragonProgress={dragonProgress} onWash={() => care('cleanliness', '+ 🧼')} />
            </div>
            <div className="absolute bottom-2 left-1/2 z-10 hidden -translate-x-1/2 md:block">
              <PetShowcasePod species={pet.species} rarity={pet.rarity} mood={pet.dominantMood} size={220} floatToken={token} stats={statsProp} look={petLook} ascended={ascended && showDragonForm} wounded={wounded} dragonProgress={dragonProgress} onWash={() => care('cleanliness', '+ 🧼')} />
            </div>
            {sheltered && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
                <div className="absolute inset-0 bg-destructive/10" />
                <div className="absolute inset-0 opacity-60 [background-image:repeating-linear-gradient(90deg,hsl(var(--destructive)/0.75)_0px,hsl(var(--destructive)/0.75)_3px,transparent_3px,transparent_44px)] shadow-[inset_0_0_60px_hsl(var(--destructive)/0.35)]" />
                <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded-md border-2 border-destructive/80 bg-background/60 px-4 py-1.5 font-display text-lg tracking-[0.3em] text-destructive backdrop-blur-sm md:text-2xl">
                  IMPOUNDED
                </div>
              </div>
            )}
            {vis && !sheltered && <p className="absolute left-4 top-3 z-20 font-display text-[9px] uppercase tracking-widest text-muted-foreground md:left-7">{vis.label} · {expression?.label}</p>}
            {/* desktop HUD meters flank the stage */}
            {!sheltered && (
            <div className="absolute left-7 top-1/2 z-20 hidden w-44 -translate-y-1/2 space-y-4 rounded-lg border border-border/50 bg-card/70 p-4 backdrop-blur md:block">
              <DesktopMeter label="ENERGY" value={energy} icon={Zap} />
              <DesktopMeter label="HAPPY" value={pet.happinessValue} icon={Heart} />
            </div>
            )}
            {craving && !sheltered && (
              <div className="absolute right-7 top-1/2 z-20 hidden w-56 -translate-y-1/2 rounded-lg border border-primary/30 bg-card/70 p-4 backdrop-blur md:block">
                <p className="font-display text-[8px] tracking-widest text-primary">TODAY'S CRAVING</p>
                <p className="mt-1.5 flex gap-2 text-sm leading-snug text-foreground"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{craving}</p>
              </div>
            )}
          </div>

          <div className="relative z-20 space-y-3 px-4 pb-4 md:px-7 md:pb-6">
            {sheltered ? triageBanner : wounded ? <TriageDock petName={petName} /> : null}

            {!sheltered && (<>
            <div className="grid grid-cols-2 gap-4 md:hidden">
              <DesktopMeter label="ENERGY" value={energy} icon={Zap} />
              <DesktopMeter label="HAPPY" value={pet.happinessValue} icon={Heart} />
            </div>
            {craving && (
              <p className="flex gap-2 border-l-2 border-primary bg-muted/20 px-3 py-2 text-xs leading-relaxed text-foreground md:hidden">
                <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />{craving}
              </p>
            )}

            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="grid flex-1 grid-cols-5 gap-2">
                {quickCare.map((a) => {
                  const CareIcon = a.icon;
                  return (
                    <Button key={a.key} type="button" variant="ghost" aria-label={a.label} onClick={() => care(a.key, a.token)}
                      className="h-14 min-w-0 flex-col gap-1.5 rounded-lg border border-border/50 bg-muted/20 px-2 text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary active:scale-95">
                      <CareIcon className="h-4 w-4" aria-hidden="true" />
                      <span className="font-display text-[9px] tracking-widest">{a.label.toUpperCase()}</span>
                    </Button>
                  );
                })}
                {mobileTossBtn}
                {mobileScavengeBtn}
                {mobileShopBtn}
              </div>
              <div className="flex flex-col gap-2 min-[360px]:flex-row md:w-[380px]">
                {bounty && (
                  <Button variant="outline" onClick={playBounty} disabled={bounty.done}
                    className="h-14 min-w-0 flex-[1.2] overflow-hidden whitespace-nowrap border-primary/40 px-2 font-display text-[10px] tracking-widest text-primary sm:px-3 sm:text-xs">
                    {bounty.done ? <Check className="mr-1 h-4 w-4 shrink-0 sm:mr-1.5 sm:h-5 sm:w-5" /> : <Play className="mr-1 h-4 w-4 shrink-0 sm:mr-1.5 sm:h-5 sm:w-5" />}
                    <span className="truncate">{bounty.done ? 'DONE' : `CRAVING +${BOUNTY_XP}`}</span>
                  </Button>
                )}
                <Button onClick={openDuel}
                  className="h-14 min-w-0 flex-1 overflow-hidden whitespace-nowrap bg-secondary px-2 font-display text-[10px] tracking-widest text-secondary-foreground shadow-[0_0_24px_hsl(var(--secondary)/0.55)] hover:bg-secondary/90 active:scale-[0.98] sm:px-3 sm:text-xs">
                  <Swords className="mr-1 h-4 w-4 shrink-0 sm:mr-1.5 sm:h-5 sm:w-5" aria-hidden="true" />
                  <span className="truncate">DUEL NOW</span>
                </Button>
              </div>
            </div>
            </>)}
          </div>
        </div>

        {pet.id && !sheltered && <PetExhibitStrip petId={pet.id} petName={petName} stage={pet.stage} />}
      </motion.div>

      <EvolutionCelebration
        open={!!evo}
        onClose={() => setEvo(null)}
        petName={petName}
        species={pet.species}
        rarity={pet.rarity}
        mood={pet.dominantMood ?? null}
        from={evo?.from ?? ''}
        to={evo?.to ?? ''}
      />

      <TreatToss open={tossOpen} onClose={() => setTossOpen(false)} species={pet.species} petName={petName}
        onReward={async (caught) => {
          if (caught >= 3) await interactStat('nourishment');
          if (caught >= 8) await interactStat('happiness');
        }}
        onBuyPack={pet.id ? async () => {
          const { supabase } = await import('@/integrations/supabase/client');
          const { toast } = await import('@/hooks/use-toast');
          const { error } = await supabase.rpc('buy_pet_treat_pack', { _pet_id: pet.id });
          if (error) { toast({ title: 'Treat Pack failed', description: error.message, variant: 'destructive' }); return; }
          playPetMunch();
          toast({ title: `🍱 ${petName} is stuffed and happy!`, description: '-30 💎' });
          await reloadPet();
          await refreshProfile();
          setTossOpen(false);
        } : undefined} />

      <PetDuelModal
        open={duelOpen}
        onOpenChange={setDuelOpen}
        petName={petName}
        bountyGameId={bounty?.gameId}
        bountyGameTitle={bounty?.gameTitle}
        species={pet.species}
        rarity={pet.rarity}
        mood={pet.dominantMood}
        look={petLook}
        dragonProgress={dragonProgress}
      />

      <PetShopDialog
        open={shopOpen}
        onOpenChange={setShopOpen}
        species={pet.species}
        rarity={pet.rarity}
        mood={pet.dominantMood ?? null}
        petName={petName}
        stats={statsProp}
        dragonProgress={dragonProgress}
      />
    </>
  );
}
