import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { getAnimalById } from "@/lib/pixel-animals";
import PixelAnimal from "@/components/collectibles/PixelAnimal";
import { rankFor } from "@/lib/duel-rank";
import { playScore, playUIClick } from "@/lib/game-sounds";
import type { ZooAnimalRuntime } from "@/lib/zoo-keeper/animal-ai";

const NOTES_KEY = "gz_zoo_field_notes";
const TIPS = [
  { amount: 1, emoji: "🍎", label: "FRUIT" },
  { amount: 3, emoji: "🥩", label: "GOURMET" },
  { amount: 5, emoji: "👑", label: "CROWN" },
];

function logDiscovery(species: string): boolean {
  try {
    const seen: string[] = JSON.parse(localStorage.getItem(NOTES_KEY) ?? "[]");
    if (seen.includes(species)) return false;
    localStorage.setItem(NOTES_KEY, JSON.stringify([...seen, species]));
    return true;
  } catch { return false; }
}

interface Props {
  animal: ZooAnimalRuntime | null;
  onClose: () => void;
  onTipped: (a: ZooAnimalRuntime) => void;
}

/** Field Dossier for a real player's pet on exhibit — snack or tip the owner. */
export default function ExhibitPlaque({ animal, onClose, onTipped }: Props) {
  const { user, refreshProfile } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [done, setDone] = useState(false);
  const ex = animal?.exhibit;

  useEffect(() => {
    if (!ex) return;
    setDone(false);
    setIsNew(logDiscovery(ex.species));
  }, [ex?.petId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!animal || !ex) return null;
  const sprite = getAnimalById(ex.species);
  const rank = rankFor(ex.duelRating ?? 1000);

  const send = async (kind: "snack" | "tip", amount: number) => {
    if (!user) { toast("Sign in to treat exhibit pets"); return; }
    setBusy(`${kind}${amount}`);
    playUIClick();
    const { data, error } = await supabase.rpc("tip_exhibit_pet", { _pet_id: ex.petId, _kind: kind, _amount: amount });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    const d = data as { amount: number; emoji: string; snacks_left: number };
    playScore();
    toast.success(`${d.emoji} ${ex.name} loved it! @${ex.ownerName} gets +${d.amount} 💎`, {
      description: kind === "snack" ? `${d.snacks_left} zoo snack${d.snacks_left === 1 ? "" : "s"} left today` : undefined,
    });
    setDone(true);
    onTipped(animal);
    if (kind === "tip") refreshProfile();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm rounded-2xl border-primary/50 bg-card/95 p-0 backdrop-blur-xl">
        <div className="border-b border-primary/30 px-4 py-2 font-display text-[10px] tracking-widest text-primary">
          🎟️ POCKET ZOO EXHIBIT · FIELD DOSSIER
        </div>
        <div className="flex flex-col items-center gap-2 px-5 pb-5 pt-2 text-center">
          <div className="flex h-28 w-28 items-center justify-center rounded-xl border border-border/60 bg-muted/30">
            {sprite ? <PixelAnimal sprite={sprite} scale={3} /> : <span className="text-6xl">{animal.emoji}</span>}
          </div>
          <DialogTitle className="font-display text-xl tracking-wider">{ex.name.toUpperCase()}</DialogTitle>
          <DialogDescription className="font-display text-[10px] tracking-widest text-muted-foreground">
            {ex.stage.toUpperCase()} · {ex.species.toUpperCase()} · <span className="text-neon-yellow">{animal.rarity.toUpperCase()}</span>
          </DialogDescription>
          <div className="grid w-full grid-cols-2 gap-2 text-left text-xs">
            <div className="rounded-lg border border-border/50 p-2"><div className="text-[9px] tracking-widest text-muted-foreground">TRAINER</div>@{ex.ownerName}</div>
            <div className="rounded-lg border border-border/50 p-2"><div className="text-[9px] tracking-widest text-muted-foreground">DUEL RANK</div>{rank.tier} ({ex.duelRating})</div>
            <div className="col-span-2 rounded-lg border border-border/50 p-2"><div className="text-[9px] tracking-widest text-muted-foreground">CARE STREAK</div>{ex.streak} day{ex.streak === 1 ? "" : "s"}</div>
          </div>
          {isNew && (
            <div className="w-full rounded-lg border border-neon-yellow/50 bg-neon-yellow/10 px-3 py-2 font-display text-[10px] tracking-widest text-neon-yellow">
              📖 NEW SPECIES LOGGED IN YOUR FIELD NOTES
            </div>
          )}
          {ex.isMine ? (
            <p className="text-xs text-muted-foreground">This is your pet on loan. Visitors' tips wait in your tip jar on the home screen.</p>
          ) : done ? (
            <p className="text-sm text-primary">Thanks for visiting! Come back tomorrow to treat {ex.name} again.</p>
          ) : (
            <div className="flex w-full flex-col gap-2 pt-1">
              <Button disabled={!!busy} onClick={() => send("snack", 1)} className="min-h-11 font-display text-[11px] tracking-widest">
                {busy === "snack1" ? <Loader2 className="h-4 w-4 animate-spin" /> : "🥕 TOSS FREE ZOO SNACK"}
              </Button>
              <div className="grid grid-cols-3 gap-2">
                {TIPS.map((t) => (
                  <Button key={t.amount} variant="outline" disabled={!!busy} onClick={() => send("tip", t.amount)}
                    className="min-h-11 flex-col gap-0 border-primary/40 px-1 py-1 font-display text-[9px] tracking-widest">
                    {busy === `tip${t.amount}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <><span className="text-base">{t.emoji}</span>TIP {t.amount} 💎</>}
                  </Button>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground">Snacks are on the zoo (3/day). Tips come from your gems. One treat per pet per day.</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
