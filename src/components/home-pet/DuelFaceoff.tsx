import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Swords, Sparkles } from "lucide-react";
import PetShowcasePod from "./PetShowcasePod";
import { usePetLook } from "./pet-cosmetics";
import { useHomePet } from "./useHomePet";
import { getStagePerk } from "@/lib/pet-stage-perks";
import { DUEL_WIN_XP } from "@/lib/duel-rewards";
import type { PetLook } from "./pet-cosmetics";

export interface FaceoffPet {
  name?: string | null;
  species?: string | null;
  rarity?: string | null;
  mood?: string | null;
  level?: number | null;
  look?: PetLook;
}

interface DuelFaceoffProps {
  challengerName: string;
  challengerPet: FaceoffPet | null;
  scoreToBeat: number | null;
  /** Viewer's personal best on this game, when known */
  yourBest?: number | null;
  isAuthenticated: boolean;
  /** Challenger's trash talk, spoken by their pet */
  trashTalk?: string | null;
  /** Gems each player wagered; shown once in the prize row */
  wagerGems?: number;
  /** Primary action rendered directly under the pet corners */
  action?: ReactNode;
}

const FULL_STATS = { nourishment: 90, happiness: 90, cleanliness: 90, rest: 90 };

function Corner({
  label,
  sub,
  pet,
  score,
  scoreLabel,
  accent,
  dormantHint,
}: {
  label: string;
  sub: string;
  pet: FaceoffPet | null;
  score: number | null | undefined;
  scoreLabel: string;
  accent: "yellow" | "cyan";
  dormantHint?: string;
}) {
  const color = accent === "yellow" ? "text-neon-yellow" : "text-primary";
  const border = accent === "yellow" ? "border-neon-yellow/30" : "border-primary/30";
  const bg = accent === "yellow" ? "bg-neon-yellow/5" : "bg-primary/5";

  return (
    <div className={`flex-1 rounded-xl border ${border} ${bg} p-3 flex flex-col items-center gap-2`}>
      <p className={`font-display text-[10px] tracking-widest ${color}`}>{label}</p>
      <p className="font-display text-xs tracking-wider text-foreground truncate max-w-full">{sub}</p>

      {pet?.species ? (
        <>
          <PetShowcasePod
            species={pet.species}
            rarity={pet.rarity || "common"}
            mood={pet.mood ?? null}
            size={64}
            look={pet.look}
            stats={FULL_STATS}
          />
          <p className="font-display text-[9px] tracking-widest text-secondary text-center">
            {String(pet.name || "PET").toUpperCase()} · LV {pet.level ?? 1}
          </p>
        </>
      ) : (
        <div className="flex flex-col items-center gap-1 py-3">
          <motion.span
            className="text-4xl"
            animate={{ rotate: [-4, 4, -4], scale: [1, 1.05, 1] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            🥚
          </motion.span>
          <p className="text-[9px] text-muted-foreground text-center leading-tight px-1">
            {dormantHint || "No pet yet"}
          </p>
        </div>
      )}

      <div className="w-full rounded-lg bg-background/40 py-1.5 text-center">
        <p className="font-display text-[9px] tracking-widest text-muted-foreground">{scoreLabel}</p>
        <p className={`font-display text-2xl font-bold ${color}`}>
          {score == null ? "—" : score}
        </p>
      </div>
    </div>
  );
}

/**
 * Two-sided stadium faceoff: the challenger's pet squares off against the
 * viewer's pet (or a dormant egg for guests), with the duel stakes between them.
 */
export default function DuelFaceoff({
  challengerName,
  challengerPet,
  scoreToBeat,
  yourBest,
  isAuthenticated,
  trashTalk,
  wagerGems,
  action,
}: DuelFaceoffProps) {
  const { pet } = useHomePet();
  const yourLook = usePetLook();
  const duelBonus = pet ? Math.round(getStagePerk(pet.stage).duelBonus * 100) : 0;

  const yourPet: FaceoffPet | null =
    isAuthenticated && pet && pet.stage !== "dormant" && !pet.donatedAt
      ? {
          name: pet.name || "Your pet",
          species: pet.species,
          rarity: pet.rarity,
          mood: pet.dominantMood,
          level: Math.max(1, Math.floor((pet.gamesPlayedCount ?? 0) / 5) + 1),
          look: yourLook,
        }
      : null;

  const cleaned = (trashTalk ?? "").trim().replace(/^["'“”]+|["'“”]+$/g, "").trim();
  const taunt = cleaned || "My human doesn't miss. Good luck! 🔥";

  return (
    <div className="rounded-2xl border border-border/40 bg-background/30 p-3 space-y-3">
      {taunt && (
        <div className="flex">
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="relative max-w-[70%] rounded-xl border-2 border-neon-yellow/50 bg-card px-3 py-2 text-left shadow-[0_0_14px_hsl(var(--neon-yellow)/0.35)]"
          >
            <p className="font-display text-[9px] tracking-widest text-neon-yellow">
              {String(challengerPet?.name || challengerName).toUpperCase()} SAYS
            </p>
            <p className="text-sm font-semibold text-foreground leading-snug">"{taunt}"</p>
            <span
              aria-hidden
              className="absolute -bottom-2 left-8 h-3 w-3 rotate-45 border-b-2 border-r-2 border-neon-yellow/50 bg-card"
            />
          </motion.div>
        </div>
      )}
      <div className="flex items-stretch gap-2">
        <Corner
          label="CHALLENGER"
          sub={`@${challengerName}`}
          pet={challengerPet}
          score={scoreToBeat}
          scoreLabel="SCORE TO BEAT"
          accent="yellow"
        />

        <div className="flex flex-col items-center justify-center gap-1 px-0.5">
          <motion.div
            animate={{ scale: [1, 1.12, 1] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
            className="rounded-full border-2 border-neon-yellow/50 bg-background p-2 shadow-[0_0_18px_hsl(var(--neon-yellow)/0.5)]"
          >
            <Swords className="h-4 w-4 text-neon-yellow" />
          </motion.div>
          <span className="font-display text-[10px] tracking-widest text-muted-foreground">VS</span>
        </div>

        <Corner
          label="YOU"
          sub={isAuthenticated ? "Your corner" : "Guest"}
          pet={yourPet}
          score={yourBest ?? null}
          scoreLabel="YOUR BEST"
          accent="cyan"
          dormantHint={
            isAuthenticated ? "Awaken a pet to fight alongside you" : "Win to awaken your mystery pet"
          }
        />
      </div>

      {action}


      <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-muted/20 px-3 py-2">
        <span className="flex items-center gap-1 font-display text-[10px] tracking-widest text-neon-yellow">
          <Sparkles className="h-3 w-3" /> WINNER GETS {wagerGems && wagerGems > 0 ? `${wagerGems * 2} 💎 + ` : ""}{DUEL_WIN_XP} XP
        </span>
        {duelBonus > 0 && (
          <span className="font-display text-[10px] tracking-widest text-secondary">
            · PET STAGE BONUS +{duelBonus}%
          </span>
        )}
      </div>
    </div>
  );
}
