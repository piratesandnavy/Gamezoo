import { useEffect } from 'react';
import { toast } from 'sonner';
import { BOUNTY_EVENT, BOUNTY_XP } from '@/lib/pet-bounties';
import { fireConfetti } from '@/lib/confetti';

/** Global listener: pet cheers when its daily craving is satisfied. */
export default function PetCelebration() {
  useEffect(() => {
    const onDone = (e: Event) => {
      const gems = (e as CustomEvent).detail?.gems ?? 0;
      try { fireConfetti(); } catch { /* visual only */ }
      try { localStorage.setItem('gz_bounty_lobby_celebrate', '1'); } catch { /* optional */ }
      try { navigator.vibrate?.([20, 40, 20]); } catch { /* optional */ }
      toast.success('Your pet is thrilled! 🎉', {
        description: `Craving satisfied: +${BOUNTY_XP} XP and +${gems} gems.`,
      });
    };
    window.addEventListener(BOUNTY_EVENT, onDone);
    return () => window.removeEventListener(BOUNTY_EVENT, onDone);
  }, []);
  return null;
}
