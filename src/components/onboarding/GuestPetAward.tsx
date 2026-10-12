import { useEffect, useState } from 'react';
import HatchingRitual from '@/components/home-pet/HatchingRitual';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { RARITY_CONFIG } from '@/lib/pixel-animals';
import { GUEST_PET_EVENT, guestPetSprite, readGuestPet, writeGuestPet } from '@/lib/guest-pet';

/** Shows the hatching ritual when a guest earns their starter pet. */
export default function GuestPetAward() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const h = () => setOpen(true);
    window.addEventListener(GUEST_PET_EVENT, h);
    return () => window.removeEventListener(GUEST_PET_EVENT, h);
  }, []);
  const pet = readGuestPet();
  const sprite = guestPetSprite(pet);
  if (!open || !pet || !sprite) return null;
  const cfg = RARITY_CONFIG[sprite.rarity];
  return (
    <HatchingRitual
      pet={<PixelAnimal sprite={sprite} scale={5} />}
      defaultName={sprite.name}
      speciesLabel={`${sprite.emoji} ${sprite.name}`}
      rarityLabel={cfg.label}
      rarityColor={cfg.color}
      rarityIndex={0}
      onConfirmName={async (name: string) => { writeGuestPet({ ...pet, name, named: true }); }}
      onDone={() => { setOpen(false); window.dispatchEvent(new CustomEvent('gamezoo:pet-hatched')); }}
    />
  );
}
