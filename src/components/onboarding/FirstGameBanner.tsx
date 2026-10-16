import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

export const FIRST_GAME_KEY = 'gz_onboard_first_game';

/** "Awaken Mission" briefing a guest must acknowledge before their first game. */
export default function FirstGameBanner() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [badge, setBadge] = useState(false);

  useEffect(() => {
    const flagged = sessionStorage.getItem(FIRST_GAME_KEY) === '1';
    const onGame = pathname.startsWith('/game/');
    setOpen(flagged && onGame);
    setBadge(false);
  }, [pathname]);

  // Hide the in-game badge once the pet is awarded.
  useEffect(() => {
    const off = () => setBadge(false);
    window.addEventListener('gamezoo:guest-pet-awarded', off);
    return () => window.removeEventListener('gamezoo:guest-pet-awarded', off);
  }, []);

  const start = () => { setOpen(false); setBadge(true); };

  const isFlapDash = pathname.startsWith('/game/flap-dash');

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1000] flex items-start justify-center bg-background/90 px-4 pt-[10vh] backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm rounded-2xl border border-primary/50 bg-card p-6 text-center"
              style={{ boxShadow: '0 0 40px hsl(var(--primary)/0.35)' }}
            >
              <motion.div
                className="mx-auto mb-4 text-6xl"
                animate={{ rotate: [0, -8, 8, -4, 0], scale: [1, 1.06, 1] }}
                transition={{ duration: 1.6, repeat: Infinity }}
              >
                🥚
              </motion.div>
              <h2 className="font-display text-lg tracking-widest text-foreground">AWAKEN YOUR FIRST PET</h2>
              <p className="mt-3 text-sm text-muted-foreground">
                {isFlapDash
                  ? "Prove your skills: clear at least 5 pipes to crack the shell and awaken your companion!"
                  : "Finish 1 run to crack the shell and awaken your companion!"}
              </p>
              <button
                onClick={start}
                className="mt-6 min-h-12 w-full rounded-lg bg-primary px-6 py-3 font-display text-sm tracking-widest text-primary-foreground shadow-lg"
              >
                LET'S HATCH IT!
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {badge && (
        <div className="pointer-events-none fixed right-3 top-16 z-40 flex items-center gap-1 rounded-full border border-primary/50 bg-card/90 px-3 py-1 backdrop-blur">
          <motion.span animate={{ rotate: [0, -10, 10, 0] }} transition={{ duration: 1.2, repeat: Infinity }}>🥚</motion.span>
          <span className="font-display text-[10px] tracking-widest text-foreground">{isFlapDash ? "5 PIPES TO HATCH" : "1 RUN TO HATCH"}</span>
        </div>
      )}
    </>
  );
}
