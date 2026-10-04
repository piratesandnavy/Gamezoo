import { useActivePet, isDragonFormActive } from '@/lib/pet-sprite';
import { getAnimalById } from '@/lib/pixel-animals';
import PixelAnimal from '@/components/collectibles/PixelAnimal';

/** Games where the dragon takes the field while the pet rests. */
export const DRAGON_PLAY_GAMES = new Set(['breakout', 'flap-dash', 'ruin-dash']);

export default function DragonPlayingBadge({ gameId }: { gameId: string }) {
  const pet = useActivePet();
  if (!DRAGON_PLAY_GAMES.has(gameId) || !isDragonFormActive(pet)) return null;
  const sprite = getAnimalById(pet!.species);
  return (
    <div className="mx-auto mb-1 flex w-fit items-center gap-2 font-display text-[9px] uppercase tracking-widest text-muted-foreground">
      {sprite && <span className="opacity-70 grayscale-[30%]"><PixelAnimal sprite={sprite} scale={0.6} /></span>}
      <span>{pet!.name} resting · 🐲 dragon playing</span>
    </div>
  );
}
