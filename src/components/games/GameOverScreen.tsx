import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Diamond, Trophy, RotateCcw, Home, ChevronDown, PawPrint } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { GAMES, isDuelReady } from '@/lib/games-data';
import { comparePersonalBest, resolveGameOutcome, type GameOutcome } from '@/lib/game-result';
import { useGameSession, type SaveSessionResult } from '@/hooks/use-game-session';
import { checkAchievements, type AchievementDef } from '@/lib/achievements';
import { CONSUMABLES, spendGemsOnConsumable } from '@/lib/gem-store';
import { playVictory, playSelect } from '@/lib/game-sounds';
import PetGameReaction from '@/components/home-pet/PetGameReaction';
import PetHomecoming from '@/components/home-pet/PetHomecoming';
import ChallengeButton from '@/components/ChallengeButton';
import { useChallengeRun } from '@/components/ChallengeRunContext';
import DuelFaceoff from '@/components/home-pet/DuelFaceoff';
import { revengePostUrl } from '@/lib/challenge-entry';
import ScoreComparison from './ScoreComparison';

interface GameOverScreenProps {
  gameId: string;
  score: number;
  isWin?: boolean;
  outcome?: GameOutcome;
  completionSummary?: string;
  statLine?: string;
  onRestart: () => void;
  onNext?: () => void;
  nextLabel?: string;
  onRevive?: () => void;
  durationSeconds?: number;
  /** Host already owns the single session write. */
  skipSave?: boolean;
}

export default function GameOverScreen({ gameId, score, isWin, outcome, completionSummary, statLine, onRestart, onNext, nextLabel = 'NEXT LEVEL', onRevive, durationSeconds, skipSave = false }: GameOverScreenProps) {
  const { user, refreshProfile, loading: authLoading } = useAuth();
  const { saveSession } = useGameSession();
  const navigate = useNavigate();
  const challengeRun = useChallengeRun();
  const game = GAMES.find(g => g.id === gameId);
  const verdict = resolveGameOutcome(outcome, isWin);
  const successful = verdict === 'win' || verdict === 'complete';
  const [result, setResult] = useState<SaveSessionResult | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [newAchievements, setNewAchievements] = useState<AchievementDef[]>([]);
  const [guestHatchMissed, setGuestHatchMissed] = useState<{ target: number; unit: string } | null>(null);
  const [seizedPet, setSeizedPet] = useState<{ name: string; emoji: string; serviceRemaining: number; serviceTotal: number } | null>(null);
  const [showHomecoming, setShowHomecoming] = useState(false);
  const [buyingRevive, setBuyingRevive] = useState(false);
  const [reviveUsed, setReviveUsed] = useState(false);
  const rescuePetIdRef = useRef<string | null>(null);
  const saved = useRef(false);
  const record = comparePersonalBest(score, result?.previousPersonalBest ?? null);
  const hatch = new URLSearchParams(window.location.search).has('hatch') && result ? { completed: result.hatchCompleted === true, error: result.hatchError } : null;

  useEffect(() => {
    if (!skipSave) return;
    const handler = (event: Event) => {
      const data = (event as CustomEvent<SaveSessionResult>).detail;
      if (!data || data.gameId !== gameId || data.rawScore !== score) return;
      setResult(data);
      setSaveFailed(Boolean(user && data.saved === false));
    };
    window.addEventListener('gamezoo:session-saved', handler);
    return () => window.removeEventListener('gamezoo:session-saved', handler);
  }, [skipSave, gameId, score, user?.id]);

  useEffect(() => {
    if (skipSave || saved.current) return;
    saved.current = true;
    saveSession({ gameId, score, isWin: successful ? true : isWin, durationSeconds })
      .then(data => { setResult(data); setSaveFailed(Boolean(user && data.saved === false)); })
      .catch(() => setSaveFailed(true));
  }, [skipSave, saveSession, gameId, score, successful, isWin, durationSeconds, user?.id]);

  // Pet rescue reads only after this session's write has completed.
  useEffect(() => {
    if (!user?.id || !result?.saved) return;
    let cancelled = false;
    const load = async () => {
      const { data: pets } = await supabase.from('home_pets')
        .select('id, emoji, species, name, seized_at, donated_at, community_service_remaining, service_total, is_active')
        .eq('user_id', user.id);
      const pet = pets?.find(p => (p.seized_at || p.donated_at) && (p.community_service_remaining ?? 0) > 0);
      if (!pet) return;
      const since = pet.seized_at || pet.donated_at;
      if (!since) return;
      const { count } = await supabase.from('game_sessions').select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).eq('is_win', true).gte('played_at', since);
      if (cancelled) return;
      rescuePetIdRef.current = pet.id;
      const total = pet.service_total ?? 1;
      const remaining = Math.max(0, total - (count ?? 0));
      setSeizedPet({ name: pet.name || 'Your pet', emoji: pet.emoji, serviceRemaining: remaining, serviceTotal: total });
      // Celebration is optional, so it cannot cover the next-game actions.
    };
    void load();
    return () => { cancelled = true; };
  }, [user?.id, result]);

  useEffect(() => {
    if (authLoading || user?.id) return;
    import('@/lib/guest-pet').then(m => {
      if (!m.awardGuestPetIfFirstGame(gameId, score)) setGuestHatchMissed(m.guestHatchGoal(gameId));
    }).catch(() => {});
  }, [authLoading, user?.id, gameId, score]);

  useEffect(() => {
    if (successful) playVictory(); else playSelect();
  }, [successful]);

  useEffect(() => {
    if (!result?.saved || !user?.id) return;
    checkAchievements(user.id, gameId, score, { duration: durationSeconds }).then(setNewAchievements);
  }, [result?.saved, user?.id, gameId, score, durationSeconds]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const element = event.target;
      if (event.code !== 'Space' || event.repeat || (element instanceof HTMLElement && element.closest('button, input, textarea, [role="dialog"], [contenteditable="true"]')) || document.querySelector('[role="dialog"], [aria-modal="true"]')) return;
      event.preventDefault();
      onRestart();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onRestart]);

  // Handle homecoming placement
  const handlePlaceHome = useCallback(async () => {
    if (!user?.id) return;
    const now = new Date().toISOString();
    await supabase.from('home_pets').update({
      seized_at: null,
      seized_reason: null,
      donated_at: null,
      neglect_strikes: 0,
      community_service_remaining: 0,
      nourishment_value: 50,
      happiness_value: 50,
      cleanliness_value: 50,
      rest_value: 50,
      nourishment_updated_at: now,
      happiness_updated_at: now,
      cleanliness_updated_at: now,
      rest_updated_at: now,
    } as any).eq('user_id', user.id).eq('id', rescuePetIdRef.current ?? '');

    // Mark zoo resident as rescued
    await supabase.from('zoo_residents').update({
      rescued_at: now,
    }).eq('original_owner_id', user.id).is('rescued_at', null);

    setShowHomecoming(false);
    setSeizedPet(null);
  }, [user?.id]);


  const title = verdict === 'complete' ? 'VISIT COMPLETE' : verdict === 'win' ? 'YOU WIN!' : verdict === 'loss' ? 'THIS ROUND IS OVER' : 'RUN COMPLETE';
  const canChallenge = isDuelReady(gameId) && !game?.externalUrl;
  const canRevive = !successful && onRevive && user && !reviveUsed;
  const hasProgress = Boolean(hatch || guestHatchMissed || seizedPet);

  return (
    <section aria-label="Game result" className="mx-auto w-full max-w-sm max-h-full overflow-y-auto overscroll-contain scrollbar-hide px-2 py-4 text-center">
      {showHomecoming && seizedPet && <PetHomecoming petName={seizedPet.name} petEmoji={seizedPet.emoji} onPlaceHome={handlePlaceHome} />}
      <p className="mb-2 font-display text-xs text-muted-foreground">{game?.title ?? 'GameZoo'}</p>
      <h2 className={`font-display text-xl ${successful ? 'text-neon-green' : 'text-foreground'}`}>{title}</h2>
      {challengeRun && <div className="mt-3 space-y-2">
        <p className="font-display text-sm text-neon-yellow">{score > challengeRun.target ? 'TARGET BEATEN!' : score === challengeRun.target ? 'SCORES TIED' : 'REMATCH?'}</p>
        <DuelFaceoff challengerName={challengeRun.challengerName} challengerAvatar={challengeRun.challengerAvatar} challengerPet={challengeRun.challengerPet} scoreToBeat={challengeRun.target} yourBest={score} isAuthenticated={!!user} presentation="result" />
      </div>}
      {record.isNewBest && <p className="mt-2 flex items-center justify-center gap-2 font-display text-xs text-neon-yellow"><Trophy /> NEW PERSONAL BEST</p>}
      <div className="py-4">
        <p className="font-display text-5xl text-foreground">{score.toLocaleString()}</p>
        <p className="mt-1 text-xs text-muted-foreground">{statLine || 'Score'}</p>
        {verdict !== 'complete' && result?.previousPersonalBest != null && <p className="mt-2 text-xs text-muted-foreground">{record.isNewBest ? `Previous best ${result.previousPersonalBest.toLocaleString()}` : record.isTiedBest ? 'Matched your best' : `${record.gap?.toLocaleString()} points to your best · ${result.previousPersonalBest.toLocaleString()}`}</p>}
        {completionSummary && <p className="mt-3 text-sm text-neon-green">{completionSummary}</p>}
        {(result?.dnaGain ?? 0) > 0 && <p className="mx-auto mt-3 w-fit rounded-full border border-primary/40 bg-primary/10 px-3 py-1 font-display text-[10px] tracking-widest text-primary">🧬 +{result!.dnaGain}% DRAGON DNA · {result!.dnaAfter}%</p>}
        {user && result?.saved && (result.gemsAwarded > 0 || result.xpAwarded > 0) && <p className="mt-3 flex items-center justify-center gap-4 text-xs">
          {result.gemsAwarded > 0 && <span className="flex items-center gap-1 text-neon-yellow"><Diamond /> +{result.gemsAwarded} gems</span>}
          {result.xpAwarded > 0 && <span className="text-primary">+{result.xpAwarded} XP</span>}
        </p>}
        {saveFailed && <p role="status" className="mt-2 text-xs text-destructive">Your result couldn't be saved. Rewards aren't confirmed.</p>}
      </div>
      <div className="space-y-2">
        {onNext ? <Button size="lg" className="w-full font-display" onClick={onNext}>{nextLabel}</Button> : verdict === 'complete' ? <Button size="lg" className="w-full font-display" onClick={() => navigate('/')}><PawPrint /> BACK TO MY PET</Button> : <Button size="lg" className="w-full font-display" onClick={onRestart}><RotateCcw />{successful || record.isNewBest ? 'PLAY AGAIN' : 'TRY AGAIN'}</Button>}
        {onNext && <Button variant="outline" className="w-full min-h-11 font-display" onClick={onRestart}><RotateCcw /> PLAY AGAIN</Button>}
        {challengeRun ? <Button asChild variant="outline" size="lg" className="w-full font-display"><a href={revengePostUrl(challengeRun.challengerName, score, challengeRun.target, challengeRun.url)} target="_blank" rel="noopener noreferrer">𝕏 POST REVENGE SCORE</a></Button> : canChallenge && <ChallengeButton gameId={gameId} gameTitle={game?.title ?? gameId} score={score} compact className="w-full min-h-11" />}
        {verdict === 'complete' ? <Button size="lg" variant="outline" className="w-full font-display" onClick={onRestart}><RotateCcw /> ANOTHER VISIT</Button> : <Button size="lg" variant="outline" className="w-full font-display" onClick={() => navigate('/')}><Home /> BACK TO ARCADE</Button>}
      </div>
      <div className="py-3"><PetGameReaction celebrate={successful || record.isNewBest} gentle={!successful && !record.isNewBest} /></div>
      <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" aria-expanded={showDetails} aria-controls="game-result-details" onClick={() => setShowDetails(v => !v)}>
        {showDetails ? 'Less' : newAchievements.length ? `Details · ${newAchievements.length} achievements` : hasProgress ? 'Pet progress & details' : 'Run details'}<ChevronDown className={showDetails ? 'rotate-180' : ''} />
      </Button>
      {showDetails && <div id="game-result-details" className="space-y-4 border-t border-border pt-3 text-left text-xs">
        {newAchievements.length > 0 && <div className="space-y-2"><p className="font-display text-neon-yellow">ACHIEVEMENTS UNLOCKED</p>{newAchievements.map(achievement => <p key={achievement.key} className="text-muted-foreground">{achievement.emoji} {achievement.label}</p>)}</div>}
        {hatch && <div className="space-y-2">
          <p className="font-display text-primary">{hatch.completed ? 'YOUR MYSTERY EGG IS READY' : 'MYSTERY EGG PROGRESS'}</p>
          <p className="text-muted-foreground">{hatch.completed ? 'Meet your new companion.' : hatch.error ?? 'Try again with the same game and difficulty.'}</p>
          {hatch.completed && <Button className="w-full" onClick={() => navigate('/profile')}>HATCH & NAME MY PET</Button>}
        </div>}
        {guestHatchMissed && <div className="space-y-2">
          <p className="text-primary">🥚 {Math.min(score, guestHatchMissed.target)}/{guestHatchMissed.target} {guestHatchMissed.unit} toward your companion</p>
          <Progress value={Math.min(100, score / guestHatchMissed.target * 100)} className="h-1.5" />
        </div>}
        {seizedPet && <div className="space-y-2">
          <p className="text-primary">{seizedPet.name} · {seizedPet.serviceTotal - seizedPet.serviceRemaining}/{seizedPet.serviceTotal} rescue wins</p>
          <Progress value={(seizedPet.serviceTotal - seizedPet.serviceRemaining) / seizedPet.serviceTotal * 100} className="h-1.5" />
          <Button variant="outline" className="w-full" onClick={() => seizedPet.serviceRemaining === 0 ? setShowHomecoming(true) : navigate('/')}>
            {seizedPet.serviceRemaining === 0 ? 'BRING MY PET HOME' : 'VISIT SHELTER'}
          </Button>
        </div>}
        {result?.capNotice && <p className="text-muted-foreground">{result.capNotice}</p>}
        {result?.petBonus && <p className="text-neon-green">{result.petBonus.petName} contributed +{result.petBonus.bonusXp} XP · +{result.petBonus.bonusGems} gems (included above)</p>}
        {durationSeconds != null && <p className="text-muted-foreground">Played for {durationSeconds}s</p>}
        {user && <ScoreComparison gameId={gameId} score={score} />}
        {canRevive && <Button variant="outline" className="w-full" disabled={buyingRevive || user.gems < CONSUMABLES.revive.cost} onClick={async () => {
          setBuyingRevive(true);
          try {
            const purchase = await spendGemsOnConsumable(user.id, 'revive', user.gems);
            if (purchase.success) { await refreshProfile(); setReviveUsed(true); onRevive(); }
          } finally { setBuyingRevive(false); }
        }}>{buyingRevive ? 'Restoring…' : `Revive · ${CONSUMABLES.revive.cost} gems`}</Button>}
      </div>}
    </section>
  );
}
