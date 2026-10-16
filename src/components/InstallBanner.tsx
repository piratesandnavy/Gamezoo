import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { readGuestPet } from "@/lib/guest-pet";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Download, X, Share, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

const DISMISSED_KEY = "gamezoo-install-dismissed";

export default function InstallBanner() {
  const { installPrompt, isInstalled, isIOS, triggerInstall } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISSED_KEY) === "1"
  );
  const [expanded, setExpanded] = useState(false);
  const { pathname } = useLocation();
  const { isAuthenticated } = useAuth();

  const dismiss = () => {
    setDismissed(true);
    localStorage.setItem(DISMISSED_KEY, "1");
  };

  if (dismissed || isInstalled) return null;
  // Never cover gameplay; first-time guests see it only after hatching their pet.
  if (pathname.startsWith("/game/")) return null;
  if (!isAuthenticated && !readGuestPet()) return null;
  if (!installPrompt && !isIOS) return null;

  /* ── iOS full-screen tutorial ── */
  if (isIOS && expanded) {
    return (
      <AnimatePresence>
        <motion.div
          className="fixed inset-0 z-[999] flex flex-col bg-black/95 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Close */}
          <button
            onClick={() => setExpanded(false)}
            className="absolute right-4 top-4 z-10 rounded-full bg-muted/20 p-2 text-foreground"
            aria-label="Close tutorial"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Header */}
          <div className="flex-1 flex flex-col items-center justify-center gap-8 px-6">
            <motion.p
              className="text-2xl font-bold text-foreground text-center"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.15 }}
            >
              🎮 Install GameZoo
            </motion.p>

            {/* Step cards */}
            {[
              {
                num: 1,
                icon: <Share className="h-8 w-8 text-primary" />,
                label: "Tap the Share button",
                desc: "It's in the Safari toolbar at the bottom of your screen",
              },
              {
                num: 2,
                icon: <span className="text-3xl">➕</span>,
                label: '"Add to Home Screen"',
                desc: "Scroll down the share sheet and tap this option",
              },
              {
                num: 3,
                icon: <span className="text-3xl">✅</span>,
                label: "Tap Add",
                desc: "GameZoo will appear on your home screen!",
              },
            ].map((step, i) => (
              <motion.div
                key={step.num}
                className="flex items-center gap-4 w-full max-w-xs rounded-xl border border-primary/20 bg-card/80 p-4"
                initial={{ x: -30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.25 + i * 0.15 }}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary font-bold text-lg">
                  {step.num}
                </div>
                <div className="flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    {step.icon}
                    <span className="font-semibold text-sm text-foreground">{step.label}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Pulsing arrow pointing down to Safari share button area */}
          <div className="flex flex-col items-center pb-10 gap-2">
            <motion.div
              animate={{ y: [0, 10, 0] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
              className="flex flex-col items-center"
            >
              <ChevronDown className="h-8 w-8 text-primary" />
              <ChevronDown className="h-8 w-8 -mt-4 text-primary/60" />
            </motion.div>

            {/* Mock Safari toolbar */}
            <div className="w-72 rounded-xl border border-muted/30 bg-muted/10 px-4 py-3 flex items-center justify-around">
              <span className="text-muted-foreground/40 text-xl">◁</span>
              <span className="text-muted-foreground/40 text-xl">▷</span>
              <motion.div
                className="relative"
                animate={{ scale: [1, 1.25, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                <Share className="h-6 w-6 text-primary" />
                <motion.div
                  className="absolute -inset-2 rounded-full border-2 border-primary/50"
                  animate={{ scale: [1, 1.5], opacity: [0.8, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
              </motion.div>
              <span className="text-muted-foreground/40 text-xl">▣</span>
              <span className="text-muted-foreground/40 text-xl">⬡</span>
            </div>

            <Button variant="ghost" size="sm" onClick={dismiss} className="mt-2 text-muted-foreground">
              Maybe later
            </Button>
          </div>
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-primary/30 bg-card/95 p-4 shadow-lg backdrop-blur-sm">
      <button
        onClick={dismiss}
        className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
        aria-label="Dismiss"
      >
        <X className="h-4 w-4" />
      </button>

      {isIOS ? (
        <button
          onClick={() => setExpanded(true)}
          className="w-full text-left space-y-1 pr-4"
        >
          <p className="text-sm font-semibold text-foreground">
            🎮 Install GameZoo on your device
          </p>
          <p className="text-xs text-primary underline">Tap here for instructions →</p>
        </button>
      ) : (
        <div className="flex items-center gap-3 pr-4">
          <p className="flex-1 text-sm text-foreground">
            🎮 Add GameZoo to your home screen for instant access
          </p>
          <Button size="sm" onClick={triggerInstall} className="shrink-0 gap-1.5">
            <Download className="h-3.5 w-3.5" />
            Install
          </Button>
        </div>
      )}
    </div>
  );
}
