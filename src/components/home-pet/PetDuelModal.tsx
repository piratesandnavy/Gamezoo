import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swords, Search, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { GAMES } from '@/lib/games-data';

interface PetDuelModalProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  petName: string;
  /** The pet's craved game — offered as "Pet's Choice" */
  bountyGameId?: string;
  bountyGameTitle?: string;
}

/**
 * Upfront duel launcher: pick a game (or let the pet choose), then land on
 * the game page with the challenge sheet already open.
 */
export default function PetDuelModal({
  open, onOpenChange, petName, bountyGameId, bountyGameTitle,
}: PetDuelModalProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const base = GAMES.filter((g) => g.tier === 'free' && !g.externalUrl);
    const q = query.trim().toLowerCase();
    const list = q ? base.filter((g) => g.title.toLowerCase().includes(q)) : base;
    return list.slice(0, 24);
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

        <div className="space-y-3 overflow-y-auto px-4 pb-4 scrollbar-hide">
          {bountyGameId && (
            <Button
              onClick={() => launch(bountyGameId)}
              className="mt-3 h-12 w-full justify-start gap-2 bg-gradient-to-r from-primary/20 to-secondary/20 font-display text-[11px] tracking-widest text-foreground hover:from-primary/30 hover:to-secondary/30"
            >
              <Sparkles className="h-4 w-4 text-primary" />
              PET'S CHOICE — {bountyGameTitle}
            </Button>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a game to duel in..."
              className="h-11 w-full rounded-lg border border-border/50 bg-muted/40 pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {results.map((g) => (
              <button
                key={g.id}
                onClick={() => launch(g.id)}
                className="flex items-center gap-2 rounded-lg border border-border/40 bg-card/60 px-3 py-2.5 text-left transition-colors hover:border-primary/50 hover:bg-card"
              >
                <span className="text-lg">{g.emoji}</span>
                <span className="truncate text-xs text-foreground">{g.title}</span>
              </button>
            ))}
          </div>
          {results.length === 0 && (
            <p className="py-6 text-center text-xs text-muted-foreground">No games match that search.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
