import { Share2 } from "lucide-react";
import ChallengeButton from "@/components/ChallengeButton";
import { GAMES } from "@/lib/games-data";
import { toast } from "@/hooks/use-toast";

export default function ShareButton({ gameTitle, gameId, autoOpenChallenge = false }: { gameTitle: string; gameId: string; autoOpenChallenge?: boolean }) {
  const game = GAMES.find((g) => g.id === gameId);
  if (game && !game.externalUrl && game.status !== "vaulted") {
    return <ChallengeButton gameId={gameId} gameTitle={gameTitle} autoOpen={autoOpenChallenge} />;
  }
  const share = async () => {
    const url = `https://www.gamezoo.app/game/${gameId}`;
    const text = `Play ${gameTitle} on GameZoo!`;
    try {
      if (navigator.share) await navigator.share({ title: gameTitle, text, url });
      else { await navigator.clipboard.writeText(url); toast({ title: "Link copied!" }); }
    } catch { /* cancelled */ }
  };
  return (
    <button
      onClick={share}
      className="w-full min-h-11 flex items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 px-4 py-2 font-display text-sm tracking-wider text-foreground hover:bg-muted/70"
    >
      <Share2 className="h-4 w-4" /> SHARE GAME
    </button>
  );
}
