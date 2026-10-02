import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swords, Search, Sparkles, History, Flame } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { DUEL_READY_GAMES, isDuelReady, type Game } from '@/lib/games-data';
import { getRecentGamesFromStorage } from '@/hooks/use-game-session';
import PetShowcasePod from './PetShowcasePod';
import OpenChallengesCarousel from './OpenChallengesCarousel';
import { getExpression } from './pet-expression';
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
    <Button
      type="button"
      variant="ghost"
      onClick={() => onPick(game.id)}
      className="h-12 w-full justify-start gap-2 rounded-lg border border-border/30 bg-muted/40 px-3 text-left font-normal text-foreground transition-all hover:border-neon-yellow/30 hover:bg-neon-yellow/5 active:scale-[0.98]"
    >
      <span className="text-lg">{game.emoji}</span>
      <span className="truncate text-xs text-foreground">{game.title}</span>
    </Button>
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
  const expression = getExpression({
    nourishment: 100, happiness: 100, cleanliness: 100, rest: 100, mood: mood ?? null,
  });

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
      <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-sm overflow-hidden rounded-2xl border-primary/40 bg-card p-0 shadow-[0_0_24px_hsl(var(--primary)/0.12)]">
        <DialogHeader className="space-y-1 border-b border-border/30 px-6 pb-4 pt-6 text-center">
          <Swords className="mx-auto h-8 w-8 text-neon-yellow" />
          <DialogTitle className="font-display text-lg font-bold tracking-wider text-foreground">
            1V1 CHALLENGE
          </DialogTitle>
          <p className="text-xs text-muted-foreground">Choose a game for {petName}</p>
        </DialogHeader>

        {/* Your champion — the pet that fights for you */}
        {species && (
          <div className="flex items-center justify-center gap-3 border-b border-border/30 px-6 py-2">
            <PetShowcasePod
              species={species}
              rarity={rarity ?? 'common'}
              mood={mood ?? null}
              size={52}
              look={look}
              stats={{ nourishment: 100, happiness: 100, cleanliness: 100, rest: 100 }}
              minimal
            />
            <div className="text-left">
              <p className="font-display text-[9px] tracking-widest text-muted-foreground">YOUR CHAMPION</p>
              <p className="font-display text-xs tracking-wider text-foreground">{petName.toUpperCase()}</p>
              {/* Mood pill lives under the pet's name, not under the sprite */}
              <span className="mt-1 inline-block rounded-full border border-primary/30 bg-card/90 px-2.5 py-0.5 font-display text-[10px] tracking-widest text-primary">
                {expression.face}
              </span>
            </div>
          </div>
        )}

        <div className="space-y-4 overflow-y-auto px-6 pb-6 pt-4 scrollbar-hide">
          {/* 0. Search — pick any duel game */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search duel games..."
                className="h-11 w-full rounded-lg border border-border/30 bg-muted/40 pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus:border-neon-yellow/40 focus:outline-none"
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

          {/* 1. Pet's Choice — the star of the show */}
          {duelBounty && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => launch(duelBounty)}
              className="h-14 w-full justify-start gap-3 rounded-lg border border-neon-yellow/40 bg-neon-yellow/15 px-4 font-display tracking-widest text-foreground transition-all hover:bg-neon-yellow/20 active:scale-[0.99]"
            >
              <Sparkles className="h-5 w-5 shrink-0 text-neon-yellow" />
              <span className="flex flex-col items-start gap-0.5">
                <span className="text-[9px] text-neon-yellow">PET'S CHOICE</span>
                <span className="text-xs">{bountyGameTitle}</span>
              </span>
              <Flame className="ml-auto h-4 w-4 text-neon-yellow" />
            </Button>
          )}

          {/* 2. Recently played — zero typing, instant rematch */}
          {recentGames.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 font-display text-[10px] tracking-widest text-muted-foreground">
                <History className="h-3 w-3" /> YOUR RECENT GAMES
              </p>
              <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 scrollbar-hide">
                {recentGames.map((g) => (
                  <div key={g.id} className="w-32 shrink-0">
                    <GameTile game={g} onPick={launch} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Live open challenges from other players */}
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 font-display text-[10px] tracking-widest text-muted-foreground">
              <Flame className="h-3 w-3 text-neon-yellow" /> OPEN CHALLENGES
            </p>
            <OpenChallengesCarousel open={open} onTake={() => onOpenChange(false)} />
          </div>

          {/* 4. Search — for everything else */}
          <div className="space-y-2 border-t border-border/30 pt-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search duel games..."
                className="h-11 w-full rounded-lg border border-border/30 bg-muted/40 pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus:border-neon-yellow/40 focus:outline-none"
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
