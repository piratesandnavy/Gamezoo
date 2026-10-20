import { motion } from 'framer-motion';
import PetShowcasePod from './PetShowcasePod';
import { useActivePet } from '@/lib/pet-sprite';

const CHEER = ['LET\'S GOOO!', 'We\'re unstoppable!', 'That was legendary!'];
const SAD = ['Noooo… again?', 'I believe in you. One more!', 'We\'ll get them next time…'];

/** The player's pet reacting on the game over screen. */
export default function PetGameReaction({ celebrate, gentle = false }: { celebrate: boolean; gentle?: boolean }) {
  const pet = useActivePet();
  if (!pet) return null;
  const lines = celebrate ? CHEER : gentle ? ['Ready when you are.', 'One more together?', 'A fresh round awaits.'] : SAD;
  const line = lines[0];
  const stats = celebrate
    ? { nourishment: 100, happiness: 100, cleanliness: 100, rest: 100 }
    : { nourishment: 60, happiness: gentle ? 60 : 15, cleanliness: 60, rest: gentle ? 60 : 30 };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="relative mx-auto flex w-fit items-center gap-3"
    >
      <motion.div
        className="relative"
        animate={celebrate ? { y: [0, -14, 0] } : { rotate: [0, -3, 3, 0] }}
        transition={{ duration: celebrate ? 0.6 : 1.2, repeat: Infinity }}
      >
        <PetShowcasePod species={pet.species} rarity={pet.rarity} mood={pet.mood} size={64} stats={stats} />
        {!celebrate && !gentle && (
          <>
            {[0, 1].map((i) => (
              <motion.span
                key={i}
                className="pointer-events-none absolute text-sm"
                style={{ left: i ? '60%' : '32%', top: '30%' }}
                animate={{ y: [0, 18], opacity: [1, 0] }}
                transition={{ duration: 1, repeat: Infinity, delay: i * 0.5 }}
              >
                💧
              </motion.span>
            ))}
          </>
        )}
      </motion.div>
      <div className="max-w-[160px] rounded-xl border border-border/50 bg-muted/40 px-3 py-2 text-left">
        <p className="font-display text-[9px] tracking-widest text-primary">{pet.name.toUpperCase()}</p>
         <p className="text-xs text-foreground">{celebrate ? '🎉 ' : gentle ? '' : '😭 '}{line}</p>
      </div>
    </motion.div>
  );
}
