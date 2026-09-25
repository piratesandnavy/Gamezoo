import { motion } from "framer-motion";
import { Lock, Star, Users, Play, ExternalLink, EyeOff, CircleDot } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { type Game, getCategory } from "@/lib/games-data";
import { Button } from "@/components/ui/button";
import { Link, useNavigate } from "react-router-dom";
import { useGameLiveStats } from "@/hooks/use-game-live-stats";
import { isTeslaBrowser } from "@/hooks/use-tesla-input";

const colorMap: Record<string, string> = {
  cyan: "neon-border glow-cyan",
  magenta: "neon-border-magenta glow-magenta",
  purple: "border border-accent/30 glow-purple",
  yellow: "border border-neon-yellow/30",
  green: "border border-neon-green/30",
};

const tierBadge: Record<string, { label: string; cls: string }> = {
  free: { label: "FREE", cls: "bg-neon-green/20 text-neon-green" },
  pro: { label: "PRO", cls: "bg-secondary/20 text-secondary" },
  ultra: { label: "ULTRA", cls: "bg-accent/20 text-accent" },
};

export default function GameCard({ game, index, showRank = false, isHidden = false, craved = false }: { game: Game; index: number; showRank?: boolean; isHidden?: boolean; craved?: boolean }) {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { data: liveStats } = useGameLiveStats();

  const canAccess =
    game.tier === "free" ||
    (isAuthenticated && user?.isSubscribed && (
      game.tier === "pro" || (game.tier === "ultra" && user.subscriptionTier === "ultra")
    ));

  const badge = tierBadge[game.tier];
  const isExternal = !!game.externalUrl;

  // Use live DB stats when available, fall back to hardcoded values
  const stats = liveStats?.[game.id];
  const displayRating = stats?.avgRating ?? game.rating;
  const displayPlays = stats ? stats.totalPlays : game.totalPlays;

  const handleCardClick = () => {
    if (canAccess) {
      if (isExternal) {
        window.open(game.externalUrl, "_blank", "noopener,noreferrer");
      } else {
        navigate(`/game/${game.id}`);
      }
    } else {
      navigate("/subscribe");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08, duration: 0.4 }}
      onClick={handleCardClick}
      className={`group relative overflow-hidden rounded-xl gradient-card ${colorMap[game.color] || "neon-border"} transition-all duration-300 hover:scale-[1.02] cursor-pointer`}
    >
      {/* Hidden badge for admins */}
      {isHidden && (
        <div className="absolute top-2 left-2 z-10 rounded-full bg-destructive/80 backdrop-blur px-2 py-0.5 text-[9px] font-display tracking-widest text-destructive-foreground flex items-center gap-1">
          <EyeOff className="h-2.5 w-2.5" /> HIDDEN
        </div>
      )}

      {/* Lock badge for non-free tiers when not accessible */}
      {!canAccess && game.tier !== "free" && !isExternal && (
        <div className="absolute top-2 right-2 z-10 rounded-full bg-secondary/80 backdrop-blur px-2 py-0.5 text-[9px] font-display tracking-widest text-secondary-foreground flex items-center gap-1">
          <Lock className="h-2.5 w-2.5" /> {game.tier.toUpperCase()}
        </div>
      )}

      {/* External badge */}
      {isExternal && (
        <div className="absolute top-2 right-2 z-10 rounded-full bg-muted/80 backdrop-blur px-2 py-0.5 text-[9px] font-display tracking-widest text-muted-foreground flex items-center gap-1">
          <ExternalLink className="h-2.5 w-2.5" /> EXTERNAL
        </div>
      )}

      {/* Tesla Optimized badge — only on Tesla browsers */}
      {game.teslaOptimized && isTeslaBrowser() && (
        <div className="absolute top-2 left-2 z-10 rounded-full bg-neon-yellow/20 backdrop-blur px-2 py-0.5 text-[9px] font-display tracking-widest text-neon-yellow flex items-center gap-1">
          <CircleDot className="h-2.5 w-2.5" /> TESLA
        </div>
      )}

      {/* Pet craving badge */}
      {craved && (
        <motion.div
          animate={{ opacity: [0.75, 1, 0.75], scale: [1, 1.04, 1] }}
          transition={{ duration: 1.8, repeat: Infinity }}
          className="absolute bottom-2 right-2 z-10 rounded-full bg-primary/20 backdrop-blur px-2 py-0.5 text-[9px] font-display tracking-widest text-primary border border-primary/40"
        >
          PET CRAVES THIS 🔥 (+50 XP)
        </motion.div>
      )}

      {/* Emoji hero */}
      <div className="relative flex h-24 sm:h-40 items-center justify-center bg-muted/30 text-5xl sm:text-8xl select-none">
        {showRank && (
          <span className="absolute top-1 left-1 sm:top-2 sm:left-2 font-display text-2xl sm:text-4xl font-black text-foreground/20 leading-none">
            #{index + 1}
          </span>
        )}
        {game.heroImage ? (
          <img src={game.heroImage} alt={game.title} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          game.emoji
        )}
      </div>

      <div className="p-3 sm:p-5 space-y-2 sm:space-y-3">
        <div className="flex items-start justify-between gap-1 sm:gap-2">
          <h3 className="font-display text-xs sm:text-base font-bold tracking-wide text-foreground line-clamp-1">{game.title}</h3>
          <span className={`shrink-0 rounded-full px-1.5 sm:px-2 py-0.5 text-[8px] sm:text-[10px] font-display tracking-widest hidden sm:inline ${badge.cls}`}>
            {badge.label}
          </span>
        </div>

        <p className="text-[11px] sm:text-sm text-muted-foreground leading-relaxed line-clamp-2 hidden sm:block">{game.description}</p>

        <div className="flex items-center gap-1.5 sm:gap-3 text-[10px] sm:text-xs text-muted-foreground flex-wrap">
          <span className="flex items-center gap-0.5 sm:gap-1"><Star className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-neon-yellow" /> {displayRating}</span>
          <span className="flex items-center gap-0.5 sm:gap-1"><Play className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> {displayPlays >= 1000 ? `${(displayPlays / 1000).toFixed(0)}K` : displayPlays}</span>
          <span className="rounded bg-muted px-1.5 sm:px-2 py-0.5 hidden sm:inline">{getCategory(game)}</span>
        </div>

        {canAccess ? (
          <Button
            size="sm"
            className="w-full font-display text-[10px] sm:text-xs tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 h-7 sm:h-9"
            onClick={(e) => {
              e.stopPropagation();
              if (!isExternal) {
                navigate(`/game/${game.id}`, { state: { autoStart: true } });
              }
            }}
            asChild={isExternal}
          >
            {isExternal ? (
              <a href={game.externalUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 sm:gap-2">
                PLAY <ExternalLink className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              </a>
            ) : (
              <>PLAY NOW</>
            )}
          </Button>
        ) : (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="w-full font-display text-[10px] sm:text-xs tracking-wider border-secondary/40 text-secondary hover:bg-secondary/10 h-7 sm:h-9"
            onClick={(e) => e.stopPropagation()}
          >
            <Link to="/subscribe" className="flex items-center gap-1 sm:gap-2">
              <Lock className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> {game.tier.toUpperCase()}
            </Link>
          </Button>
        )}
      </div>
    </motion.div>
  );
}
