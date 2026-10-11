import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gem, Share2, Swords, RotateCcw, X, ChevronDown, Play, TrendingUp, TrendingDown, Hourglass } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { setActiveChallengeId } from "@/hooks/use-challenge";
import { rankFor } from "@/lib/duel-rank";
import { Button } from "@/components/ui/button";
import { GAMES } from "@/lib/games-data";
import { useAuth } from "@/lib/auth-context";
import { useChallenge } from "@/hooks/use-challenge";
import { toast } from "sonner";
import { fireConfetti } from "@/lib/confetti";
import DuelChat from "@/components/DuelChat";
import { nextDifficulty } from "@/lib/duel-difficulty";

export interface ResolvedChallenge {
  id: string;
  game_id: string;
  challenger_id: string;
  opponent_id: string | null;
  challenger_score: number | null;
  opponent_score: number | null;
  wager_gems: number;
  winner_id: string | null;
  status: string;
  challenger_message?: string | null;
  difficulty?: string | null;
  challengerName?: string;
  opponentName?: string;
  pending?: boolean;
  ratingBefore?: number;
  ratingAfter?: number;
}

interface NextDuel { id: string; game_id: string; wager_gems: number }

/** Start a duel run immediately — the game reloads with the challenge active. */
function playDuel(challengeId: string, gameId: string) {
  setActiveChallengeId(challengeId);
  window.location.assign(`/game/${gameId}`);
}

async function shareLink(link: string, text: string) {
  if (navigator.share) {
    try { await navigator.share({ title: "🎮 GameZoo Duel", text, url: link }); return; } catch {}
  }
  try { await navigator.clipboard.writeText(link); toast.success("Duel link copied ⚔️"); } catch {}
}

interface ResolutionCardProps {
  challenge: ResolvedChallenge;
  onClose: () => void;
}

export default function ResolutionCard({ challenge, onClose }: ResolutionCardProps) {
  const { user } = useAuth();
  const { createChallenge } = useChallenge();
  const [rematchCreating, setRematchCreating] = useState(false);
  const [showChat, setShowChat] = useState(false);

  const game = GAMES.find((g) => g.id === challenge.game_id);
  const isChallenger = user ? challenge.challenger_id === user.id : false;
  const myScore = isChallenger ? challenge.challenger_score : challenge.opponent_score;
  const theirScore = isChallenger ? challenge.opponent_score : challenge.challenger_score;
  const theirName = isChallenger ? (challenge.opponentName || "Opponent") : (challenge.challengerName || "Opponent");

  const won = user ? challenge.winner_id === user.id : false;
  const tied = challenge.winner_id === null && challenge.status === "completed";
  const lost = !won && !tied;

  const resultText = won ? "YOU WON! 🏆" : tied ? "IT'S A TIE! 🤝" : "YOU LOST 💔";
  const resultColor = won ? "text-neon-green" : tied ? "text-neon-yellow" : "text-destructive";
  const gemsText = won
    ? `+${challenge.wager_gems * 2} gems won!`
    : tied
      ? `${challenge.wager_gems} gems returned`
      : `${challenge.wager_gems} gems lost`;

  const [nextUp, setNextUp] = useState<NextDuel[]>([]);
  useEffect(() => {
    if (!user) return;
    supabase.from("challenges").select("id, game_id, wager_gems, challenger_id, challenger_score, opponent_score")
      .eq("status", "accepted").neq("id", challenge.id)
      .or(`challenger_id.eq.${user.id},opponent_id.eq.${user.id}`)
      .order("created_at", { ascending: false }).limit(10)
      .then(({ data }) => {
        const mine = (data ?? []).filter((c: any) =>
          (c.challenger_id === user.id ? c.challenger_score : c.opponent_score) === null);
        setNextUp(mine.slice(0, 3) as NextDuel[]);
      });
  }, [user, challenge.id]);

  // Confetti on win
  useEffect(() => {
    if (won && !challenge.pending) {
      setTimeout(() => fireConfetti(), 300);
    }
  }, [won]);

  if (!user) return null;

  const delta = challenge.ratingBefore != null && challenge.ratingAfter != null
    ? challenge.ratingAfter - challenge.ratingBefore : null;
  const rank = challenge.ratingAfter != null ? rankFor(challenge.ratingAfter) : null;

  const nextUpList = nextUp.length > 0 && (
    <div className="space-y-1.5 text-left">
      <p className="font-display text-[10px] tracking-widest text-muted-foreground">NEXT UP — YOUR TURN</p>
      {nextUp.map((d) => {
        const g = GAMES.find((x) => x.id === d.game_id);
        return (
          <button key={d.id} onClick={() => playDuel(d.id, d.game_id)}
            className="w-full flex items-center gap-2 rounded-lg border border-neon-cyan/30 bg-neon-cyan/5 px-3 py-2 hover:bg-neon-cyan/10 transition-colors">
            <span>{g?.emoji || "🎮"}</span>
            <span className="flex-1 truncate font-display text-xs tracking-wider">{g?.title || d.game_id}</span>
            <span className="flex items-center gap-1 text-[10px] text-neon-yellow"><Gem className="h-3 w-3" />{d.wager_gems}</span>
            <Play className="h-3.5 w-3.5 text-neon-cyan" />
          </button>
        );
      })}
    </div>
  );

  if (challenge.pending) {
    const link = `${window.location.origin}/challenge/${challenge.id}`;
    const myLocked = isChallenger ? challenge.challenger_score : challenge.opponent_score;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm" onClick={onClose}>
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm rounded-2xl gradient-card neon-border p-6 mx-4 relative space-y-4 text-center"
          onClick={(e) => e.stopPropagation()}>
          <button onClick={onClose} className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          <Hourglass className="h-7 w-7 mx-auto text-neon-cyan" />
          <p className="font-display text-xl font-bold tracking-wider text-neon-cyan">SCORE LOCKED</p>
          <p className="font-display text-4xl font-bold">{myLocked?.toLocaleString() ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{challenge.opponent_id ? `Waiting for @${theirName} to beat it.` : "Send the link — the first friend to accept has to beat this."}</p>
          <Button onClick={() => shareLink(link, `Beat my ${myLocked} in ${game?.title || "this game"} 🔥`)} className="w-full font-display text-xs tracking-wider">
            <Share2 className="h-4 w-4 mr-2" /> SEND DUEL LINK
          </Button>
          {nextUpList}
          <Button variant="outline" onClick={onClose} className="w-full font-display text-xs tracking-wider">KEEP PLAYING SOLO</Button>
        </motion.div>
      </div>
    );
  }

  const escalateTo = won ? nextDifficulty(challenge.difficulty) : null;
  const escalateWager = Math.max(10, Math.round(challenge.wager_gems * 1.5));

  const handleRematch = async (escalate = false) => {
    setRematchCreating(true);
    const wager = escalate ? escalateWager : challenge.wager_gems;
    const difficulty = escalate ? escalateTo ?? undefined : challenge.difficulty ?? undefined;
    const created = await createChallenge(challenge.game_id, wager, undefined, undefined, undefined, difficulty);
    if (created) {
      // Run it back: copy the link, then drop straight into your turn so momentum never stalls.
      const link = `${window.location.origin}/challenge/${created.id}`;
      const text = escalate ? `I beat ${challenge.difficulty?.toUpperCase()}. Face me on ${difficulty?.toUpperCase()} 🔥` : "Rematch! 🔥";
      try { await navigator.clipboard.writeText(link); } catch {}
      toast.success("Rematch link copied — your run starts now ⚔️", { description: `Send it to @${theirName} after you set the score.` });
      void text;
      playDuel(created.id, challenge.game_id);
      return;
    }
    setRematchCreating(false);
  };

  const handleShare = async () => {
    const text = won
      ? `🏆 I beat ${theirName} in ${game?.title || "a game"} on GameZoo! ${myScore} vs ${theirScore} 🔥`
      : tied
        ? `🤝 Tied with ${theirName} in ${game?.title || "a game"} on GameZoo! ${myScore} vs ${theirScore}`
        : `GG ${theirName}! Lost ${myScore} vs ${theirScore} in ${game?.title || "a game"} on GameZoo 😤`;
    const url = `${window.location.origin}/game/${challenge.game_id}`;

    if (navigator.share) {
      try { await navigator.share({ title: "GameZoo Challenge Result", text, url }); return; }
      catch (e: any) { if (e?.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast.success("Result copied! Paste it anywhere 📋");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = `${text}\n${url}`;
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      ok ? toast.success("Result copied!") : toast.error("Couldn't share — copy blocked by your browser");
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.85, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: 20 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
          className="w-full max-w-sm rounded-2xl gradient-card neon-border p-6 mx-4 relative overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close */}
          <button onClick={onClose} className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-4 w-4" />
          </button>

          <div className="text-center space-y-4">
            {/* Result header */}
            <motion.div
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 15, delay: 0.1 }}
            >
              <p className={`font-display text-2xl font-bold tracking-wider ${resultColor}`}>{resultText}</p>
            </motion.div>

            {/* Game info */}
            <div className="flex items-center justify-center gap-2">
              <span className="text-xl">{game?.emoji || "🎮"}</span>
              <span className="font-display text-sm tracking-wider text-muted-foreground">{game?.title || challenge.game_id}</span>
            </div>

            {/* Scores face-off */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex items-center justify-center gap-4"
            >
              {/* My side */}
              <div className={`flex-1 rounded-lg p-3 border ${won ? "bg-neon-green/10 border-neon-green/30" : lost ? "bg-destructive/10 border-destructive/30" : "bg-neon-yellow/10 border-neon-yellow/30"}`}>
                <p className="font-display text-[10px] tracking-widest text-muted-foreground truncate">YOU</p>
                <p className={`font-display text-2xl font-bold ${won ? "text-neon-green" : lost ? "text-destructive" : "text-neon-yellow"}`}>
                  {myScore ?? "—"}
                </p>
              </div>

              <div className="text-muted-foreground font-display text-xs">VS</div>

              {/* Their side */}
              <div className={`flex-1 rounded-lg p-3 border ${lost ? "bg-neon-green/10 border-neon-green/30" : won ? "bg-destructive/10 border-destructive/30" : "bg-neon-yellow/10 border-neon-yellow/30"}`}>
                <p className="font-display text-[10px] tracking-widest text-muted-foreground truncate">@{theirName}</p>
                <p className={`font-display text-2xl font-bold ${lost ? "text-neon-green" : won ? "text-destructive" : "text-neon-yellow"}`}>
                  {theirScore ?? "—"}
                </p>
              </div>
            </motion.div>

            {/* Gems result */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.35 }}
              className={`flex items-center justify-center gap-1.5 font-display text-sm tracking-wider ${won ? "text-neon-green" : tied ? "text-neon-yellow" : "text-destructive"}`}
            >
              <Gem className="h-4 w-4" /> {gemsText}
            </motion.div>

            {/* Ladder movement */}
            {rank && (
              <div className="flex items-center justify-center gap-2 font-display text-xs tracking-wider">
                {delta != null && delta !== 0 && (
                  <span className={`flex items-center gap-1 ${delta > 0 ? "text-neon-green" : "text-destructive"}`}>
                    {delta > 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                    {delta > 0 ? "+" : ""}{delta} ELO
                  </span>
                )}
                <span className="text-muted-foreground">{rank.tier.toUpperCase()} · {challenge.ratingAfter}</span>
                {rank.next && <span className="text-muted-foreground/70">{rank.toNext} to {rank.next}</span>}
              </div>
            )}
            {lost && <p className="text-[11px] text-muted-foreground">Your pet took a wound — heal it from the pet stage.</p>}

            {/* Original trash talk */}
            {challenge.challenger_message && (
              <p className="text-xs italic text-muted-foreground/70">"{challenge.challenger_message}"</p>
            )}

            {/* Trash talk — one slim strip that drops down to a text box */}
            {challenge.opponent_id && (
              <div>
                <button
                  onClick={() => setShowChat((s) => !s)}
                  aria-expanded={showChat}
                  className="w-full py-0.5"
                >
                  <span className="block h-px w-full bg-gradient-to-r from-transparent via-neon-yellow/50 to-transparent" />
                  <span className="my-0.5 flex items-center justify-center gap-1.5 font-display text-[10px] leading-none tracking-widest text-muted-foreground transition-colors hover:text-foreground">
                    <motion.span
                      animate={{ rotate: showChat ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </motion.span>
                    {showChat ? "HIDE TRASH TALK" : "ADD TRASH TALK"}
                  </span>
                  <span className="block h-px w-full bg-gradient-to-r from-transparent via-neon-yellow/50 to-transparent" />
                </button>

                <AnimatePresence initial={false}>
                  {showChat && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-2">
                        <DuelChat challengeId={challenge.id} opponentName={theirName} minimal />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Action buttons */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="space-y-2 pt-1"
            >
              {nextUpList}

              {/* Share result */}
              <Button
                onClick={handleShare}
                className="w-full font-display text-xs tracking-wider"
                variant="outline"
              >
                <Share2 className="h-4 w-4 mr-2" />
                {won ? "SHARE YOUR WIN" : "SHARE RESULT"}
              </Button>

              {/* Rematch (shown for loser or tied) */}
              {escalateTo && (
                <Button
                  onClick={() => handleRematch(true)}
                  disabled={rematchCreating}
                  className="w-full font-display text-xs tracking-wider bg-neon-magenta/20 text-neon-magenta border border-neon-magenta/50 hover:bg-neon-magenta/30"
                >
                  <Swords className="h-4 w-4 mr-2" />
                  {rematchCreating ? "CREATING..." : `ESCALATE TO ${escalateTo.toUpperCase()} — ${escalateWager} GEMS`}
                </Button>
              )}
              {(lost || tied || !escalateTo) && (
                <Button
                  onClick={() => handleRematch()}
                  disabled={rematchCreating}
                  className="w-full font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30"
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  {rematchCreating ? "CREATING..." : `RUN IT BACK — ${challenge.wager_gems} GEMS`}
                </Button>
              )}
            </motion.div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
