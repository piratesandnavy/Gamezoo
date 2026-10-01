import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { playPetMunch, playPetPurr, playPetSplash, playPetYawn } from '@/lib/game-sounds';
import PetExhibitStrip from './PetExhibitStrip';
import TreatToss from './TreatToss';
import ScavengeRun from './ScavengeRun';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Apple, Bandage, Candy, Check, Heart, MessageCircle, PawPrint, Play, ShoppingBag, Sparkles, Swords, Zap } from 'lucide-react';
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
  const v = Math.max(0, Math.min(100, value));
  const low = v < 30;
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-display text-[9px] tracking-widest text-primary">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
        </span>
        <span className="font-display text-[10px] tabular-nums text-foreground">{Math.round(v)}%</span>
      </div>
      <div className="relative h-1.5 overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full rounded-full bg-primary shadow-[0_0_10px_hsl(var(--primary)/0.55)]"
          initial={{ width: 0 }}
          animate={{ width: `${v}%`, opacity: low ? [1, 0.45, 1] : 1 }}
          transition={{ width: { duration: 0.6 }, opacity: { duration: 1.2, repeat: low ? Infinity : 0 } }}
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
  const { pet, loading, interactStat, isAuthenticated, reloadPet } = useHomePet();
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
  const triageBanner = sheltered && pet ? (
    <ShelterRescueDock petId={pet.id} petName={pet.name || pet.species || 'your pet'}
      shelteredAt={(pet.seizedAt || pet.donatedAt) as string} serviceTotal={pet.serviceTotal ?? 1}
      fine={pet.seizureFine ?? 50} onRescued={() => reloadPet?.()} />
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
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setCollapsed(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, [pet?.id, loading]);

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
          <div className="space-y-2">
            <p className="font-display text-lg uppercase tracking-wide text-foreground sm:text-xl md:text-2xl">Your pet is waiting to hatch</p>
            <p className="text-sm text-muted-foreground">
              {isAuthenticated ? 'Tap your animal card to awaken your first pet!' : 'Play 1 game to awaken your first pet card!'}
            </p>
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

        {/* MOBILE — pet-first arcade card, same visual language as desktop */}
        <div className="relative px-4 pb-4 pt-4 md:hidden">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:radial-gradient(circle,hsl(var(--primary))_1px,transparent_1px)] [background-size:24px_24px]" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Link to="/profile" className="block truncate font-display text-lg uppercase tracking-wide text-foreground transition-colors hover:text-primary">
                {petName}
              </Link>
              <span className="inline-flex rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 font-display text-[9px] uppercase tracking-widest text-primary">
                {stageLabel}
              </span>
              <span className="inline-flex rounded-full border border-border/60 bg-muted/30 px-2.5 py-1 font-display text-[9px] uppercase tracking-widest text-muted-foreground">
                {pet.rarity}
              </span>
            </div>
          </div>

          <div className="relative flex justify-center py-3">
            <div aria-hidden="true" className="absolute bottom-2 h-8 w-32 rounded-[50%] bg-primary/10 blur-xl" />
            <PetShowcasePod species={pet.species} rarity={pet.rarity} mood={pet.dominantMood} size={104} floatToken={token} stats={statsProp} look={petLook} ascended={ascended} wounded={wounded} dragonProgress={dragonProgress} />
          </div>
          {triageBanner}

          <div className="grid grid-cols-2 gap-4">
            <DesktopMeter label="ENERGY" value={energy} icon={Zap} />
            <DesktopMeter label="HAPPY" value={pet.happinessValue} icon={Heart} />
          </div>

          {craving && (
            <div className="mt-3 border-l-2 border-primary bg-muted/20 px-3 py-2.5 text-left">
              <p className="flex gap-2 text-xs leading-relaxed text-foreground"><MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />{craving}</p>
            </div>
          )}

          <div className="mt-3 grid grid-cols-5 gap-2">
            {quickCare.map((a) => {
              const CareIcon = a.icon;
              return (
              <Button
                key={a.key}
                type="button"
                variant="ghost"
                aria-label={a.label}
                onClick={() => care(a.key, a.token)}
                className="h-14 min-w-0 flex-col gap-1.5 rounded-lg border border-border/50 bg-muted/20 px-2 text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary active:scale-95"
              >
                <CareIcon className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-[9px] tracking-widest">{a.label.toUpperCase()}</span>
              </Button>
              );
            })}
            {mobileTossBtn}
            {mobileScavengeBtn}
            {mobileShopBtn}
          </div>

          <div className="mt-3 flex gap-2">
            {bounty && (
              <Button onClick={playBounty} disabled={bounty.done} className="h-12 min-w-0 flex-[1.35] font-display text-[10px] tracking-widest">
                {bounty.done ? <Check className="mr-1.5 h-4 w-4" /> : <Play className="mr-1.5 h-4 w-4" />}
                {bounty.done ? 'DONE' : 'PLAY NOW'}
              </Button>
            )}
            <Button variant="outline" onClick={() => setDuelOpen(true)}
              className="h-12 min-w-0 flex-1 border-secondary/40 font-display text-[10px] tracking-widest text-secondary">
              <Swords className="mr-1.5 h-4 w-4" /> DUEL
            </Button>
          </div>
        </div>

        {/* DESKTOP — spatial care layout: the pet is the stage, controls orbit it. */}
        <div className="relative hidden min-h-[430px] md:block">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle,hsl(var(--primary))_1px,transparent_1px)] [background-size:24px_24px]" />

          <div className="relative p-7 lg:p-9">
            <div className="grid grid-cols-[minmax(310px,0.9fr)_minmax(0,1.45fr)] gap-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-12">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link to="/profile" className="font-display text-2xl uppercase text-foreground transition-colors hover:text-primary lg:text-3xl">
                    {petName}
                  </Link>
                  <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-display text-[9px] uppercase tracking-widest text-primary">{stageLabel}</span>
                  <span className="rounded-full border border-neon-yellow/30 bg-neon-yellow/10 px-3 py-1 font-display text-[9px] uppercase tracking-widest text-neon-yellow">{pet.rarity}</span>
                </div>
                {vis && <p className="mt-2 font-display text-[9px] uppercase tracking-widest text-muted-foreground">{vis.label} · {expression?.label}</p>}
                {triageBanner}

                <div className="relative mt-2 h-[300px]" aria-label={`${petName}'s care controls`}>
                  <div aria-hidden="true" className="absolute left-1/2 top-[49%] h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/15 bg-primary/5" />
                  <div aria-hidden="true" className="absolute left-1/2 top-[52%] h-44 w-64 -translate-x-1/2 rounded-[50%] border border-primary/30 bg-primary/5 shadow-[0_0_30px_hsl(var(--primary)/0.16)]" />
                  <div className="absolute left-1/2 top-[48%] z-10 -translate-x-1/2 -translate-y-1/2">
                    <PetShowcasePod species={pet.species} rarity={pet.rarity} mood={pet.dominantMood} size={160} floatToken={token} stats={statsProp} look={petLook} ascended={ascended} wounded={wounded} dragonProgress={dragonProgress} />
                  </div>

                  <Button type="button" variant="outline" aria-label="Feed" onClick={() => care('nourishment', '+20 food')}
                    className="group absolute left-2 top-8 z-20 h-16 w-[76px] flex-col gap-1 rounded-lg border-neon-yellow/35 bg-card/90 px-2 text-neon-yellow shadow-[0_8px_24px_hsl(var(--background)/0.55)] hover:border-neon-yellow/70 hover:bg-neon-yellow/10 active:scale-95">
                    <Apple className="h-5 w-5 transition-transform group-hover:-translate-y-0.5" aria-hidden="true" />
                    <span className="font-display text-[9px] tracking-widest">FEED</span>
                  </Button>
                  <Button type="button" variant="outline" aria-label="Pet" onClick={() => care('happiness', '+15 happy')}
                    className="group absolute bottom-12 left-0 z-20 h-16 w-[76px] flex-col gap-1 rounded-lg border-secondary/35 bg-card/90 px-2 text-secondary shadow-[0_8px_24px_hsl(var(--background)/0.55)] hover:border-secondary/70 hover:bg-secondary/10 active:scale-95">
                    <PawPrint className="h-5 w-5 transition-transform group-hover:-translate-y-0.5" aria-hidden="true" />
                    <span className="font-display text-[9px] tracking-widest">PET</span>
                  </Button>
                  <Button type="button" variant="outline" aria-label="Treat Toss" onClick={() => setTossOpen(true)}
                    className="group absolute right-2 top-8 z-20 h-16 w-[76px] flex-col gap-1 rounded-lg border-accent/35 bg-card/90 px-2 text-accent shadow-[0_8px_24px_hsl(var(--background)/0.55)] hover:border-accent/70 hover:bg-accent/10 active:scale-95">
                    <Candy className="h-5 w-5 transition-transform group-hover:-translate-y-0.5" aria-hidden="true" />
                    <span className="font-display text-[9px] tracking-widest">TOSS</span>
                  </Button>
                  {pet.id && (
                    <div className="absolute bottom-12 right-0 z-20 w-[76px] [&>button]:h-16 [&>button]:w-full [&>button]:flex-col [&>button]:gap-1 [&>button]:border-primary/35 [&>button]:bg-card/90 [&>button]:px-2 [&>button]:shadow-[0_8px_24px_hsl(var(--background)/0.55)]">
                      <ScavengeRun petId={pet.id} petName={petName} species={pet.species} rarity={pet.rarity}
                        mood={pet.dominantMood} energy={energy} look={petLook} stats={statsProp} showLabel />
                    </div>
                  )}
                  <Button type="button" variant="ghost" aria-label="Pet Shop" onClick={() => setShopOpen(true)}
                    className="group absolute bottom-0 left-1/2 z-20 h-12 w-24 -translate-x-1/2 gap-2 rounded-lg border border-border/60 bg-card/90 px-2 text-muted-foreground shadow-[0_8px_24px_hsl(var(--background)/0.55)] hover:border-primary/40 hover:bg-primary/5 hover:text-primary active:scale-95">
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span className="font-display text-[9px] tracking-widest">SHOP</span>
                  </Button>
                </div>
              </div>

              <div className="flex min-w-0 flex-col justify-center gap-5 py-2">
                <div className="grid grid-cols-2 gap-6 rounded-lg border border-border/50 bg-muted/15 p-4">
                  <DesktopMeter label="ENERGY" value={energy} icon={Zap} />
                  <DesktopMeter label="HAPPY" value={pet.happinessValue} icon={Heart} />
                </div>

                {craving && (
                  <div className="relative rounded-lg border border-primary/30 bg-primary/5 px-5 py-4 shadow-[0_10px_30px_hsl(var(--background)/0.35)]">
                    <div aria-hidden="true" className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rotate-45 border-b border-l border-primary/30 bg-card" />
                    <p className="relative flex items-start gap-3 text-base font-medium leading-snug text-foreground">
                      <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      <span>{craving}</span>
                    </p>
                    <p className="relative mt-2 pl-8 font-display text-[8px] uppercase tracking-widest text-primary">TODAY'S CRAVING</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  {bounty && (
                    <Button onClick={playBounty} disabled={bounty.done} className="h-14 min-w-0 font-display text-[10px] tracking-widest shadow-[0_0_18px_hsl(var(--primary)/0.2)] active:scale-[0.98] disabled:opacity-50">
                      {bounty.done ? <Check className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}
                      {bounty.done ? 'CRAVING SATISFIED' : `PLAY BOUNTY (+${BOUNTY_XP} XP)`}
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => setDuelOpen(true)}
                    className="h-14 min-w-0 border-secondary/40 font-display text-[10px] tracking-widest text-foreground hover:bg-secondary/10 hover:text-secondary active:scale-[0.98]">
                    <Swords className="mr-2 h-4 w-4 text-secondary" /> DUEL FRIEND
                  </Button>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-border/40 pt-4">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Care for {petName}, complete the craving, then collect exhibit rewards.
                  </p>
                  <span className="shrink-0 rounded-full border border-neon-yellow/30 bg-neon-yellow/10 px-3 py-1 font-display text-[9px] tracking-widest text-neon-yellow">+{BOUNTY_XP} XP</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {pet.id && <PetExhibitStrip petId={pet.id} petName={petName} stage={pet.stage} />}
      </motion.div>

      {/* Sticky mini chip once the stage scrolls away */}
      {collapsed && (
        <motion.button
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => (bounty && !bounty.done ? playBounty() : stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }))}
          className="fixed left-1/2 top-16 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-primary/40 bg-card/90 px-3 py-1.5 backdrop-blur-md"
          style={{ boxShadow: '0 0 16px hsl(var(--primary)/0.3)' }}
        >
          <span className="text-sm">{species.emoji}</span>
          <span className="font-display text-[10px] tracking-widest text-foreground">{petName}</span>
          <span className="font-display text-[9px] text-muted-foreground">⚡{energy}% ❤️{Math.round(pet.happinessValue)}%</span>
          {bounty && !bounty.done && <span className="font-display text-[9px] tracking-widest text-primary">▶ PLAY</span>}
        </motion.button>
      )}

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
      />

      <PetShopDialog
        open={shopOpen}
        onOpenChange={setShopOpen}
        species={pet.species}
        rarity={pet.rarity}
        mood={pet.dominantMood ?? null}
        petName={petName}
        stats={statsProp}
      />
    </>
  );
}
