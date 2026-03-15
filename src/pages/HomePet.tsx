import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useHomePet } from '@/components/home-pet/useHomePet';
import NamingCeremony from '@/components/home-pet/NamingCeremony';
import PetRoom from '@/components/home-pet/PetRoom';

export default function HomePet() {
  const { pet, loading, error, namePet, isAuthenticated } = useHomePet();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      navigate('/login');
    }
  }, [loading, isAuthenticated, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-3 h-3 rounded-full bg-primary/40 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground text-sm">
        Something went wrong. Please try again.
      </div>
    );
  }

  if (!pet) return null;

  return (
    <div className="min-h-screen pb-8">
      {/* Naming ceremony overlay — shows if pet hasn't been named yet */}
      <AnimatePresence>
        {!pet.namingComplete && (
          <NamingCeremony
            species={pet.species}
            emoji={pet.emoji}
            rarity={pet.rarity}
            onNameConfirm={namePet}
          />
        )}
      </AnimatePresence>

      {/* Main room — visible after naming */}
      {pet.namingComplete && (
        <div className="pt-4 px-4">
          <PetRoom pet={pet} />
        </div>
      )}
    </div>
  );
}
