import { useState } from "react";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Download, X, Share } from "lucide-react";
import { Button } from "@/components/ui/button";

const DISMISSED_KEY = "gamezoo-install-dismissed";

export default function InstallBanner() {
  const { installPrompt, isInstalled, isIOS, triggerInstall } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISSED_KEY) === "1"
  );

  const dismiss = () => {
    setDismissed(true);
    localStorage.setItem(DISMISSED_KEY, "1");
  };

  if (dismissed || isInstalled) return null;
  if (!installPrompt && !isIOS) return null;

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
        <div className="space-y-2 pr-4">
          <p className="text-sm font-semibold text-foreground">
            🎮 Install GameZoo on your device
          </p>
          <ol className="list-inside list-decimal space-y-1 text-xs text-muted-foreground">
            <li>
              Tap <Share className="inline h-3.5 w-3.5" /> <strong>Share</strong> in Safari
            </li>
            <li>
              Scroll &amp; tap <strong>"Add to Home Screen"</strong>
            </li>
            <li>
              Tap <strong>Add</strong> — done!
            </li>
          </ol>
        </div>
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
