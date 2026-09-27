import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swords, Search, Sparkles, History, Flame } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DUEL_READY_GAMES, isDuelReady, type Game } from '@/lib/games-data';
import { getRecentGamesFromStorage } from '@/hooks/use-game-session';
import PetShowcasePod from './PetShowcasePod';
import type { MoodKey } from './mood-config';
import type { PetLook } from './pet-cosmetics';

interface PetDuelModalProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  petName: string;
  /** The pet's craved game — offered as "Pet's Choice" */
  bountyGameId?: string;
  bountyGameTitle?: string;
  species?: string;
  rarity?: string;
  mood?: MoodKey | null;
  look?: PetLook;
}

/** Only certified Duel-Ready games can be picked for a duel. */
const FREE_GAMES = DUEL_READY_GAMES;

/** Curated duel-friendly picks (fast, score-driven classics). */
const SUGGESTED_IDS = ['flap-dash', 'ruin-dash', 'snake', 'space-invaders', 'stack-snap', 'asteroids'];

function GameTile({ game, onPick }: { game: Game; onPick: (id: string) => void }) {
  return (
    <button
      onClick={() => onPick(game.id)}
      className="flex min-h-[44px] items-center gap-2 rounded-lg border border-border/40 bg-card/60 px-3 py-2.5 text-left transition-colors hover:border-primary/50 hover:bg-card active:scale-[0.98]"
    >
      <span className="text-lg">{game.emoji}</span>
      <span className="truncate text-xs text-foreground">{game.title}</span>
    </button>
  );
}

/**
 * One-tap duel launcher: Pet's Choice first, then Recently Played and
 * Suggested picks — most duels start without typing. Search sits at the
 * bottom for everything else.
 */
export default function PetDuelModal({
  open, onOpenChange, petName, bountyGameId, bountyGameTitle, species, rarity, mood, look,
}: PetDuelModalProps) {
  const navigate = useNavigate();
  const duelBounty = isDuelReady(bountyGameId) ? bountyGameId : undefined;
  const [query, setQuery] = useState('');

  const recentGames = useMemo(() => {
    const ids = getRecentGamesFromStorage();
    return ids
      .map((id) => FREE_GAMES.find((g) => g.id === id))
      .filter((g): g is Game => !!g)
      .filter((g) => g.id !== bountyGameId)
      .slice(0, 4);
  }, [open, bountyGameId]);

  const suggested = useMemo(() => {
    const recentIds = new Set(recentGames.map((g) => g.id));
    const curated = SUGGESTED_IDS
      .map((id) => FREE_GAMES.find((g) => g.id === id))
      .filter((g): g is Game => !!g)
      .filter((g) => g.id !== bountyGameId && !recentIds.has(g.id));
    // Fill up to 6 with popular free games if curated ones are taken
    if (curated.length < 6) {
      for (const g of FREE_GAMES) {
        if (curated.length >= 6) break;
        if (g.id !== bountyGameId && !recentIds.has(g.id) && !curated.includes(g)) curated.push(g);
      }
    }
    return curated.slice(0, 6);
  }, [recentGames, bountyGameId]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return FREE_GAMES.filter((g) => g.title.toLowerCase().includes(q)).slice(0, 12);
  }, [query]);

  const launch = (gameId: string) => {
    onOpenChange(false);
    navigate(`/game/${gameId}`, { state: { openChallenge: true } });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-md overflow-hidden p-0">
        <DialogHeader className="border-b border-border/40 px-4 py-3">
          <DialogTitle className="flex items-center gap-2 font-display text-sm tracking-widest">
            <Swords className="h-4 w-4 text-secondary" />
            DUEL WITH {petName.toUpperCase()}
          </DialogTitle>
        </DialogHeader>

        {/* Your champion — the pet that fights for you */}
        {species && (
          <div className="flex flex-col items-center gap-1 border-b border-border/30 pb-2 pt-1">
            <PetShowcasePod
              species={species}
              rarity={rarity ?? 'common'}
              mood={mood ?? null}
              size={72}
              look={look}
              stats={{ nourishment: 100, happiness: 100, cleanliness: 100, rest: 100 }}
            />
            <p className="font-display text-[9px] tracking-widest text-muted-foreground">YOUR CHAMPION</p>
          </div>
        )}

        <div className="space-y-4 overflow-y-auto px-4 pb-4 pt-3 scrollbar-hide">
          {/* 1. Pet's Choice — the star of the show */}
          {duelBounty && (
            <button
              onClick={() => launch(duelBounty)}
              className="flex h-14 w-full items-center justify-start gap-3 rounded-lg border border-primary/40 bg-gradient-to-r from-primary/20 to-secondary/20 px-4 font-display text-[11px] tracking-widest text-foreground transition-colors hover:from-primary/30 hover:to-secondary/30 active:scale-[0.99]"
            >
              <Sparkles className="h-5 w-5 shrink-0 text-primary" />
              <span className="flex flex-col items-start gap-0.5">
                <span className="text-[9px] text-primary">PET'S CHOICE 🔥</span>
                <span>{bountyGameTitle}</span>
              </span>
            </button>
          )}

          {/* 2. Recently played — zero typing, instant rematch */}
          {recentGames.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 font-display text-[10px] tracking-widest text-muted-foreground">
                <History className="h-3 w-3" /> YOUR RECENT GAMES
              </p>
              <div className="grid grid-cols-2 gap-2">
                {recentGames.map((g) => <GameTile key={g.id} game={g} onPick={launch} />)}
              </div>
            </div>
          )}

          {/* 3. Suggested duel classics */}
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 font-display text-[10px] tracking-widest text-muted-foreground">
              <Flame className="h-3 w-3 text-secondary" /> GREAT FOR DUELS
            </p>
            <div className="grid grid-cols-2 gap-2">
              {suggested.map((g) => <GameTile key={g.id} game={g} onPick={launch} />)}
            </div>
          </div>

          {/* 4. Search — for everything else */}
          <div className="space-y-2 border-t border-border/30 pt-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search duel games..."
                className="h-11 w-full rounded-lg border border-border/50 bg-muted/40 pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
              />
            </div>
            {query.trim() && (
              <div className="grid grid-cols-2 gap-2">
                {searchResults.map((g) => <GameTile key={g.id} game={g} onPick={launch} />)}
                {searchResults.length === 0 && (
                  <p className="col-span-2 py-4 text-center text-xs text-muted-foreground">No games match that search.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
