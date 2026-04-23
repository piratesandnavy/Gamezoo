import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Diamond, Heart, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface AdoptShelterDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  resident: {
    id: string;
    species: string;
    emoji: string;
    name: string | null;
    rarity: string;
  } | null;
  userGems: number;
  /** True if adopter's habitat is full per their tier. */
  habitatFull: boolean;
  onAdopted?: (newPetId: string) => void;
}

const ADOPT_COST = 100;

export default function AdoptShelterDialog({
  open, onOpenChange, resident, userGems, habitatFull, onAdopted,
}: AdoptShelterDialogProps) {
  const [loading, setLoading] = useState(false);

  const handleAdopt = async () => {
    if (!resident) return;
    if (habitatFull) {
      toast.error('Habitat full — upgrade or release a pet first');
      return;
    }
    if (userGems < ADOPT_COST) {
      toast.error(`Need ${ADOPT_COST - userGems} more gems to adopt`);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await (supabase as any).rpc('adopt_shelter_pet', {
        _resident_id: resident.id,
      });
      if (error) throw error;
      toast.success(`💕 You adopted ${resident.name || resident.species}!`);
      onAdopted?.((data as any)?.new_pet_id);
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || 'Adoption failed');
    } finally {
      setLoading(false);
    }
  };

  if (!resident) return null;

  const displayName = resident.name || resident.species;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle className="font-display tracking-widest text-base flex items-center gap-2">
            <Heart className="w-4 h-4 text-primary" /> Adopt {displayName}?
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-2 py-2">
          <span className="text-5xl">{resident.emoji}</span>
          <p className="text-xs font-display tracking-wider text-foreground">{displayName}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest">{resident.rarity}</p>
        </div>

        <p className="text-xs text-muted-foreground text-center leading-relaxed">
          They'll join your habitat as a new pet.<br />
          The original owner will be notified with a farewell postcard. 💔
        </p>

        <div className="rounded-lg border border-border/40 bg-muted/20 px-3 py-2 flex items-center justify-between text-xs">
          <span className="text-muted-foreground font-display tracking-wider">Adoption fee</span>
          <span className="flex items-center gap-1 font-display tracking-wider text-primary">
            <Diamond className="w-3 h-3" />
            {ADOPT_COST}
          </span>
        </div>

        <div className="flex gap-2 mt-1">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
            className="flex-1 font-display tracking-wider text-xs"
          >
            Cancel
          </Button>
          <Button
            onClick={handleAdopt}
            disabled={loading || userGems < ADOPT_COST || habitatFull}
            className="flex-1 font-display tracking-wider text-xs gap-1"
            title={habitatFull ? 'Habitat full' : userGems < ADOPT_COST ? `Need ${ADOPT_COST - userGems} more gems` : undefined}
          >
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : (
              <>
                <Heart className="w-3 h-3" />
                Adopt
              </>
            )}
          </Button>
        </div>
        {habitatFull && (
          <p className="text-[10px] text-destructive text-center font-display tracking-wider">
            Habitat full — upgrade or release a pet first
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
