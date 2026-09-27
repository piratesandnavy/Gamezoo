import { useState, useMemo } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ACTIVE_GAMES, DUEL_READY_GAMES } from "@/lib/games-data";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

interface GamePickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: "play" | "challenge";
}

export default function GamePickerModal({ open, onOpenChange, mode = "play" }: GamePickerModalProps) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const GAMES = mode === "challenge" ? DUEL_READY_GAMES : ACTIVE_GAMES;
  const filtered = useMemo(() => {
    if (!search.trim()) return GAMES;
    const q = search.toLowerCase();
    return GAMES.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.genre.toLowerCase().includes(q) ||
        g.emoji.includes(q) ||
        g.keywords?.some((k) => k.toLowerCase().includes(q))
    );
  }, [search, GAMES]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-w-sm p-0 gap-0 overflow-hidden", isMobile && "top-[10%] translate-y-0")}>
        <DialogHeader className="px-4 pt-4 pb-2">
          <DialogTitle className="font-display text-base tracking-wider">PICK A GAME</DialogTitle>
        </DialogHeader>

        {/* Search bar */}
        <div className="px-4 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search games..."
              className="pl-9 h-9 text-sm bg-muted/30 border-border/30"
              autoFocus
            />
          </div>
        </div>

        {/* Scrollable game grid */}
        <div className="overflow-y-auto scrollbar-hide max-h-[50vh] px-4 pb-4">
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No games found</p>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {filtered.map((game) => (
                <Link
                  key={game.id}
                  to={`/game/${game.id}`}
                  onClick={(e) => {
                    if (mode === "challenge") {
                      e.preventDefault();
                      onOpenChange(false);
                      navigate(`/game/${game.id}`, { state: { openChallenge: true } });
                    } else {
                      onOpenChange(false);
                    }
                  }}
                  className="flex flex-col items-center gap-1 rounded-lg p-2 hover:bg-primary/10 transition-colors border border-transparent hover:border-primary/20 group"
                >
                  <span className="text-2xl group-hover:scale-110 transition-transform">{game.emoji}</span>
                  <span className="text-[9px] text-muted-foreground text-center leading-tight truncate w-full font-display tracking-wide">
                    {game.title}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
