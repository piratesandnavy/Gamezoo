import { useEffect, useRef, useState } from 'react';
import DuelFaceoff from '@/components/home-pet/DuelFaceoff';
import { useAuth } from '@/lib/auth-context';
import { CHALLENGE_COUNTDOWN_SECONDS } from '@/lib/challenge-entry';
import type { ChallengeRun } from './ChallengeRunContext';

export default function ChallengeCountdown({ run, onComplete }: { run: ChallengeRun; onComplete: () => void }) {
  const { isAuthenticated } = useAuth();
  const [count, setCount] = useState(CHALLENGE_COUNTDOWN_SECONDS);
  const complete = useRef(onComplete);
  complete.current = onComplete;
  useEffect(() => {
    const block = (event: KeyboardEvent) => { event.preventDefault(); event.stopImmediatePropagation(); };
    window.addEventListener('keydown', block, true);
    let remaining = CHALLENGE_COUNTDOWN_SECONDS;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      remaining -= 1;
      if (remaining === 0) { window.clearInterval(timer); complete.current(); }
      else setCount(remaining);
    }, 1000);
    return () => { window.clearInterval(timer); window.removeEventListener('keydown', block, true); };
  }, []);
  return <div role="dialog" aria-modal="true" aria-label="Duel countdown" className="fixed inset-0 z-[70] flex items-center justify-center bg-background/95 p-4">
    <div className="w-full max-w-md max-h-full overflow-y-auto scrollbar-hide text-center space-y-3">
      <p className="font-display text-sm text-neon-yellow">BEAT {run.challengerName.toUpperCase()}’S SCORE</p>
      <DuelFaceoff challengerName={run.challengerName} challengerAvatar={run.challengerAvatar} challengerPet={run.challengerPet} scoreToBeat={run.target} isAuthenticated={isAuthenticated} presentation="countdown" />
      <p role="timer" aria-live="polite" className="font-display text-5xl text-neon-yellow">{count}</p>
    </div>
  </div>;
}