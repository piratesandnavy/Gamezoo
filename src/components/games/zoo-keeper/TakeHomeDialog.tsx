import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Home } from "lucide-react";
import type { ZooAnimalRuntime } from "@/lib/zoo-keeper/animal-ai";

interface Props {
  animal: ZooAnimalRuntime | null;
  open: boolean;
  onClose: () => void;
  onConfirm: (a: ZooAnimalRuntime) => Promise<{ ok: boolean; error?: string }>;
}

export default function TakeHomeDialog({ animal, open, onClose, onConfirm }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!animal) return null;

  const handle = async () => {
    setBusy(true);
    setError(null);
    const res = await onConfirm(animal);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Could not take home");
      return;
    }
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Home className="h-5 w-5 text-primary" />
            Take {animal.speciesId} home?
          </DialogTitle>
          <DialogDescription>
            You'll receive {animal.emoji} as a fully awakened pet, ready to live with you. They'll wave goodbye and walk off-screen.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center py-4">
          <div
            className="text-7xl"
            style={{
              filter:
                animal.rarity === "legendary"
                  ? "drop-shadow(0 0 14px hsl(45 100% 60% / 0.9))"
                  : "drop-shadow(0 4px 8px rgba(0,0,0,0.4))",
            }}
            aria-hidden
          >
            {animal.emoji}
          </div>
        </div>

        {error && (
          <p className="text-sm text-destructive text-center break-words">{error}</p>
        )}

        <DialogFooter className="flex-col sm:flex-col gap-2">
          <Button onClick={handle} disabled={busy} className="w-full">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Bringing them home…</> : "🏠 Yes, take home"}
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={busy} className="w-full">
            Not now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
