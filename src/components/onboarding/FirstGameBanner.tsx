import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

export const FIRST_GAME_KEY = 'gz_onboard_first_game';

/** Pinned goal banner shown during a guest's first game (started from the hatch card). */
export default function FirstGameBanner() {
  const { pathname } = useLocation();
  const [active, setActive] = useState(false);

  useEffect(() => {
    const flagged = sessionStorage.getItem(FIRST_GAME_KEY) === '1';
    if (!pathname.startsWith('/game/')) {
      if (flagged && pathname !== '/') return setActive(false);
      setActive(false);
      return;
    }
    setActive(flagged);
  }, [pathname]);

  if (!active) return null;
  const dismiss = () => { sessionStorage.removeItem(FIRST_GAME_KEY); setActive(false); };

  return (
    <motion.div
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="sticky top-14 z-30 mx-auto flex w-full max-w-5xl items-center gap-2 border-b border-primary/40 bg-card/90 px-3 py-2 backdrop-blur-md"
      style={{ boxShadow: '0 0 18px hsl(var(--primary)/0.25)' }}
    >
      <span className="text-lg">🥚</span>
      <p className="flex-1 font-display text-[10px] tracking-widest text-foreground">
        GOAL: FINISH 1 RUN TO AWAKEN YOUR FIRST PET CARD
      </p>
      <button aria-label="Dismiss goal" onClick={dismiss} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground">
        <X className="h-4 w-4" />
      </button>
    </motion.div>
  );
}
