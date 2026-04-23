import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import PetRedemption from './PetRedemption';

interface PetRedemptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  petId: string;
  petName: string;
  petEmoji: string;
  petSpecies?: string;
  petRarity?: string;
  userId: string;
  fineAmount: number;
  serviceTotal: number;
  communityServiceRemaining: number;
  userGems: number;
  /**
   * Called after a successful redemption action (fine paid, service complete,
   * buyout, or new egg). Use this to refresh `loadPet()` + `loadAllPets()`
   * and close the dialog.
   */
  onResolved: () => void;
}

/**
 * Wraps the existing PetRedemption flow in a Dialog so any sheltered pet
 * can be redeemed from the Habitat carousel without unmounting the active
 * pet's room.
 */
export default function PetRedemptionDialog({
  open, onOpenChange, petId, petName, petEmoji, petSpecies, petRarity, userId,
  fineAmount, serviceTotal, communityServiceRemaining, userGems, onResolved,
}: PetRedemptionDialogProps) {
  const handleResolved = () => {
    onOpenChange(false);
    onResolved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 bg-transparent border-none shadow-none max-h-[90vh] overflow-y-auto scrollbar-hide">
        <DialogHeader className="sr-only">
          <DialogTitle>Rescue {petName}</DialogTitle>
        </DialogHeader>
        <PetRedemption
          petId={petId}
          petName={petName}
          petEmoji={petEmoji}
          petSpecies={petSpecies}
          petRarity={petRarity}
          userId={userId}
          fineAmount={fineAmount}
          serviceTotal={serviceTotal}
          communityServiceRemaining={communityServiceRemaining}
          userGems={userGems}
          onFinePaid={handleResolved}
          onServiceComplete={handleResolved}
          onNewEgg={handleResolved}
          onBuyout={handleResolved}
        />
      </DialogContent>
    </Dialog>
  );
}

