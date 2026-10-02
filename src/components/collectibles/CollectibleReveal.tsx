import React from 'react';
import { PixelAnimalSprite, RARITY_CONFIG, Rarity } from '@/lib/pixel-animals';
import PixelAnimal from './PixelAnimal';
import { supabase } from '@/integrations/supabase/client';
import HatchingRitual from '@/components/home-pet/HatchingRitual';
import { ensurePetExists } from '@/components/home-pet/create-pet-helper';

interface CollectibleRevealProps {
  sprite: PixelAnimalSprite;
  onClose: () => void;
}

const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

/**
 * Welcome-gift entry into the single hatching ritual. Naming here creates
 * the home pet already named, so the Profile never asks a second time.
 */
const CollectibleReveal: React.FC<CollectibleRevealProps> = ({ sprite, onClose }) => {
  const config = RARITY_CONFIG[sprite.rarity];

  const handleName = async (name: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const gameId = sprite.id.startsWith('welcome-gift-') ? sprite.id : `welcome-gift-${sprite.id}`;
    await supabase.from('collectibles').update({ name }).eq('user_id', user.id).eq('game_id', gameId);
    const pet = await ensurePetExists(user.id);
    if (pet?.id) {
      await supabase.from('home_pets').update({ name, naming_complete: true }).eq('id', pet.id);
    }
    window.dispatchEvent(new CustomEvent('gamezoo:pet-hatched'));
    import('@/hooks/use-quest-tracker')
      .then(({ emitQuestComplete }) => emitQuestComplete('rung4_pet_bond', 'Bond +1'))
      .catch(() => {});
  };

  return (
    <HatchingRitual
      pet={<PixelAnimal sprite={sprite} scale={5} />}
      defaultName={sprite.name}
      speciesLabel={`${sprite.emoji} ${sprite.name}`}
      rarityLabel={config.label}
      rarityColor={config.color}
      rarityIndex={RARITY_ORDER.indexOf(sprite.rarity)}
      onConfirmName={handleName}
      onDone={onClose}
    />
  );
};

export default CollectibleReveal;
