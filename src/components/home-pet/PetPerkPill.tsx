import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { fetchPetPerks, type PetPerks } from "@/lib/pet-perks";

/**
 * Small live indicator shown above a game: which companion perks are
 * currently boosting this run (gems / XP).
 */
export default function PetPerkPill({ gameId }: { gameId: string }) {
  const { user } = useAuth();
  const [perks, setPerks] = useState<PetPerks | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!user?.id) { setPerks(null); return; }
    fetchPetPerks(user.id, gameId).then((p) => {
      if (!cancelled) setPerks(p);
    });
    return () => { cancelled = true; };
  }, [user?.id, gameId]);

  if (!perks?.hasPet || perks.labels.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-2 rounded-lg border border-neon-green/30 bg-neon-green/10 px-3 py-1.5"
    >
      <span className="font-display text-[10px] tracking-[0.2em] text-neon-green shrink-0">
        🐾 {perks.petName.toUpperCase()} BOOST
      </span>
      <span className="text-[11px] text-foreground/75 truncate">
        {perks.labels.join("  ·  ")}
      </span>
    </motion.div>
  );
}
