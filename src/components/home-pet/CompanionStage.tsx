import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { playPetMunch, playPetPurr, playPetSplash, playPetYawn } from '@/lib/game-sounds';
import PetExhibitStrip from './PetExhibitStrip';
import TreatToss from './TreatToss';
import ScavengeRun from './ScavengeRun';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Apple, Candy, Check, Heart, MessageCircle, PawPrint, Play, ShoppingBag, Sparkles, Swords, Zap } from 'lucide-react';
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

const STAGE_LABEL: Record<string, string> = {
  dormant: 'Dormant',
  awake: 'Awake',
  playful: 'Playful',
  bonded: 'Bonded',
};
const STAGE_ORDER = ['dormant', 'awake', 'playful', 'bonded'];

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

/** Desktop-only arcade vitality capsule — chunky segmented neon gauge. */
function HoloCapsule({ label, value, tone, icon: Icon }: { label: string; value: number; tone: string; icon: typeof Zap }) {
  const v = Math.max(0, Math.min(100, value));
  const low = v < 30;
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 font-display text-[9px] tracking-[0.2em] text-muted-foreground">
          <Icon className="h-3 w-3" style={{ color: tone }} aria-hidden="true" /> {label}
        </span>
        <span className="font-display text-[11px] tabular-nums" style={{ color: tone }}>{Math.round(v)}%</span>
      </div>
      <div
        className="relative h-3 overflow-hidden rounded-full border border-border/60 bg-background/70"
        style={{ boxShadow: `inset 0 0 8px hsl(var(--background))` }}
      >
        <motion.div
          className="h-full rounded-full"
          style={{
            background: `linear-gradient(90deg, ${tone}, ${tone})`,
            boxShadow: `0 0 12px ${tone}`,
          }}
          initial={{ width: 0 }}
          animate={{ width: `${v}%`, opacity: low ? [1, 0.45, 1] : 1 }}
          transition={{ width: { duration: 0.6 }, opacity: { duration: 1.2, repeat: low ? Infinity : 0 } }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: 'repeating-linear-gradient(90deg, hsl(var(--background)/0.55) 0px, hsl(var(--background)/0.55) 2px, transparent 2px, transparent 7px)' }}
        />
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

  // ── Guest / no-pet capsule ─────────────────────────────────────────
  if (loading) {
    return <div className="mx-auto h-[96px] w-full max-w-5xl md:h-[220px] animate-pulse rounded-2xl border border-border/40 bg-card/40" />;
  }

  if (!pet) {
    return (
      <Link
        to={isAuthenticated ? '/profile' : '/game/flap-dash'}
        onClick={() => { if (!isAuthenticated) sessionStorage.setItem(FIRST_GAME_KEY, '1'); }}

        className="relative mx-auto block w-full max-w-5xl overflow-hidden rounded-2xl border border-primary/30 bg-card/60 p-4 backdrop-blur-md transition-colors hover:border-primary/60"
      >
        <div className="flex items-center gap-4">
          <motion.div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-3xl"
            animate={{ scale: [1, 1.06, 1], boxShadow: ['0 0 12px hsl(var(--primary)/0.3)', '0 0 28px hsl(var(--primary)/0.5)', '0 0 12px hsl(var(--primary)/0.3)'] }}
            transition={{ duration: 2.4, repeat: Infinity }}
          >
            🥚
          </motion.div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-display text-sm tracking-wide text-foreground">Your pet is waiting to hatch</p>
            <p className="text-xs text-muted-foreground">
              {isAuthenticated ? 'Tap your animal card to awaken your first pet!' : 'Play 1 game to awaken your first pet card!'}
            </p>
          </div>
          <Sparkles className="h-5 w-5 shrink-0 text-primary" />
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
    <button aria-label="Treat Toss" onClick={() => setTossOpen(true)}
      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-accent/50 bg-accent/10 px-2.5 text-sm text-accent shadow-[0_3px_0_hsl(var(--accent)/0.35)] transition-all hover:bg-accent/20 active:translate-y-[3px] active:shadow-none">
      🍬<span className="ml-1 hidden font-display text-[10px] tracking-widest md:inline">TOSS</span>
    </button>
  );
  const shopBtn = (
    <button aria-label="Pet Shop" onClick={() => setShopOpen(true)}
      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-primary/50 bg-primary/10 px-2.5 text-sm text-primary shadow-[0_3px_0_hsl(var(--primary)/0.35)] transition-all hover:bg-primary/20 active:translate-y-[3px] active:shadow-none">
      <ShoppingBag className="h-4 w-4" aria-hidden="true" /><span className="ml-1 hidden font-display text-[10px] tracking-widest md:inline">SHOP</span>
    </button>
  );
  const mobileShopBtn = (
    <Button
      type="button"
      variant="outline"
      aria-label="Pet Shop"
      onClick={() => setShopOpen(true)}
      className="h-14 min-w-0 flex-col gap-1 border-primary/40 bg-primary/10 px-1 text-primary active:scale-95"
    >
      <ShoppingBag className="h-5 w-5" aria-hidden="true" />
      <span className="font-display text-[9px] tracking-widest">SHOP</span>
    </Button>
  );
  const scavengeBtn = pet.id ? (
    <ScavengeRun petId={pet.id} petName={petName} species={pet.species} rarity={pet.rarity}
      mood={pet.dominantMood} energy={energy} look={petLook} stats={statsProp} />
  ) : null;
  const mobileTossBtn = (
    <Button
      type="button"
      variant="outline"
      aria-label="Treat Toss"
      onClick={() => setTossOpen(true)}
      className="h-14 min-w-0 flex-col gap-1 border-accent/40 bg-accent/10 px-1 text-accent active:scale-95"
    >
      <Candy className="h-5 w-5" aria-hidden="true" />
      <span className="font-display text-[9px] tracking-widest">TOSS</span>
    </Button>
  );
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
      <div
        ref={stageRef}
        className="relative mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-primary/30 bg-card md:bg-card/60 md:backdrop-blur-md"
        style={{ boxShadow: vis ? vis.auraGlow : '0 0 30px hsl(var(--primary)/0.15)' }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: 'repeating-linear-gradient(0deg, hsl(var(--foreground)) 0px, hsl(var(--foreground)) 1px, transparent 1px, transparent 4px)' }}
        />

        {/* MOBILE — pet-first arcade card */}
        <div className="relative px-4 pb-4 pt-4 md:hidden">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link to="/profile" className="block truncate font-display text-lg uppercase tracking-wide text-primary">
                {petName}
              </Link>
              <p className="mt-1 font-display text-[9px] uppercase tracking-widest text-muted-foreground">
                {pet.rarity} pet
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span className="inline-flex rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 font-display text-[9px] uppercase tracking-widest text-primary">
                {stageLabel}
              </span>
              <p className="mt-1.5 flex items-center justify-end gap-1 font-display text-[9px] text-muted-foreground">
                <Zap className="h-3 w-3" aria-hidden="true" /> {energy}% <span>·</span> <Heart className="h-3 w-3" aria-hidden="true" /> {Math.round(pet.happinessValue)}%
              </p>
            </div>
          </div>

          <div className="relative flex justify-center py-2">
            <PetShowcasePod species={pet.species} rarity={pet.rarity} mood={pet.dominantMood} size={96} floatToken={token} stats={statsProp} look={petLook} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <StatBar label="ENERGY" value={energy} tone="hsl(var(--neon-green, 145 90% 50%))" />
            <StatBar label="HAPPY" value={pet.happinessValue} tone="hsl(var(--secondary))" />
          </div>

          {craving && (
            <div className="mt-3 border-l-2 border-primary bg-muted/30 px-3 py-2.5 text-left">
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
                variant="outline"
                aria-label={a.label}
                onClick={() => care(a.key, a.token)}
                className="h-14 min-w-0 flex-col gap-1 border-border/60 bg-muted/30 px-1 active:scale-95"
              >
                <CareIcon className="h-5 w-5" aria-hidden="true" />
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

        {/* DESKTOP — holo trading-card showcase */}
        <div className="relative hidden min-h-[240px] md:block">
          {/* iridescent foil sheen */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-30 mix-blend-screen"
            style={{
              backgroundImage:
                'linear-gradient(115deg, transparent 30%, hsl(var(--primary)/0.35) 45%, hsl(var(--secondary)/0.35) 52%, hsl(var(--accent)/0.3) 58%, transparent 72%)',
              backgroundSize: '260% 100%',
            }}
            animate={{ backgroundPosition: ['140% 0%', '-40% 0%'] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
          />
          {/* collector corner brackets */}
          {[
            'left-2 top-2 border-l-2 border-t-2',
            'right-2 top-2 border-r-2 border-t-2',
            'left-2 bottom-2 border-b-2 border-l-2',
            'right-2 bottom-2 border-b-2 border-r-2',
          ].map((c) => (
            <span key={c} aria-hidden="true" className={`pointer-events-none absolute h-4 w-4 rounded-[3px] border-primary/40 ${c}`} />
          ))}

          <div className="relative flex items-center gap-6 p-5">
            <div className="flex w-[200px] shrink-0 flex-col items-center gap-3">
              <div
                className="rounded-2xl border border-primary/25 bg-background/40 p-2"
                style={{ boxShadow: vis ? vis.auraGlow : '0 0 22px hsl(var(--primary)/0.2)' }}
              >
                <PetShowcasePod species={pet.species} rarity={pet.rarity} mood={pet.dominantMood} size={112} floatToken={token} stats={statsProp} look={petLook} />
              </div>
              <div className="grid w-full grid-cols-3 justify-items-stretch gap-1.5 [&>*]:w-full">
                {quickCare.map((a) => (
                  <button key={a.key} onClick={() => care(a.key, a.token)}
                    className="min-h-[44px] rounded-xl border border-border/60 bg-muted/40 px-3 font-display text-[10px] tracking-widest text-foreground shadow-[0_3px_0_hsl(var(--border))] transition-all hover:border-primary/50 hover:bg-muted/70 active:translate-y-[3px] active:shadow-none">
                    <span className="mr-1">{a.emoji}</span>{a.label.toUpperCase()}
                  </button>
                ))}
                {tossBtn}
                {scavengeBtn}
                {shopBtn}
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <Link to="/profile" className="font-display text-xl uppercase tracking-wide text-foreground transition-colors hover:text-primary">
                  {species.emoji} {petName}
                </Link>
                <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 font-display text-[9px] tracking-widest text-primary">{stageLabel}</span>
                <motion.span
                  className="rounded-full border border-accent/40 px-2.5 py-0.5 font-display text-[9px] uppercase tracking-widest text-accent"
                  style={{
                    backgroundImage: 'linear-gradient(110deg, hsl(var(--accent)/0.12), hsl(var(--primary)/0.22), hsl(var(--secondary)/0.18), hsl(var(--accent)/0.12))',
                    backgroundSize: '220% 100%',
                  }}
                  animate={{ backgroundPosition: ['0% 0%', '200% 0%'] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
                >
                  ★ {pet.rarity}
                </motion.span>
                {vis && <span className="font-display text-[9px] tracking-widest text-muted-foreground">{vis.label} · {expression?.label}</span>}
              </div>

              <div className="grid grid-cols-2 gap-5">
                <HoloCapsule label="ENERGY" value={energy} tone="hsl(var(--neon-green, 145 90% 50%))" icon={Zap} />
                <HoloCapsule label="HAPPY" value={pet.happinessValue} tone="hsl(var(--secondary))" icon={Heart} />
              </div>

              {craving && (
                <motion.div
                  className="relative rounded-2xl border border-primary/40 bg-primary/5 px-4 py-3"
                  animate={{ boxShadow: ['0 0 10px hsl(var(--primary)/0.12)', '0 0 22px hsl(var(--primary)/0.28)', '0 0 10px hsl(var(--primary)/0.12)'] }}
                  transition={{ duration: 3, repeat: Infinity }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rotate-45 border-b border-l border-primary/40 bg-primary/5"
                  />
                  <p className="flex items-start gap-2 text-sm font-medium leading-snug text-foreground">
                    <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    {craving}
                  </p>
                </motion.div>
              )}

              <div className="flex gap-2">
                {bounty && (
                  <Button onClick={playBounty} disabled={bounty.done} className="h-11 flex-1 font-display text-[10px] tracking-widest shadow-[0_3px_0_hsl(var(--primary)/0.45)] transition-all active:translate-y-[3px] active:shadow-none disabled:opacity-50">
                    {bounty.done ? <Check className="mr-1 h-3.5 w-3.5" /> : <Play className="mr-1 h-3.5 w-3.5" />}
                    {bounty.done ? 'CRAVING SATISFIED' : `PLAY BOUNTY (+${BOUNTY_XP} XP)`}
                  </Button>
                )}
                <Button variant="outline" onClick={() => setDuelOpen(true)}
                  className="h-11 flex-1 border-secondary/50 font-display text-[10px] tracking-widest text-secondary shadow-[0_3px_0_hsl(var(--secondary)/0.35)] transition-all hover:bg-secondary/10 active:translate-y-[3px] active:shadow-none">
                  <Swords className="mr-1 h-3.5 w-3.5" /> DUEL FRIEND WITH PET
                </Button>
              </div>
            </div>
          </div>
        </div>

        {pet.id && <PetExhibitStrip petId={pet.id} petName={petName} stage={pet.stage} />}
      </div>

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
