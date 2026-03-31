import { useState, useEffect } from "react";
import { Swords, Copy, Gem, Loader2, ShoppingCart, ArrowLeft, Share2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useChallenge } from "@/hooks/use-challenge";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const WAGER_OPTIONS = [10, 25, 50, 100, 1000, 10000, 100000, 1000000];

const TRASH_TALK = [
  "Not even close 💀",
  "Come at me 😤",
  "Easy money 💰",
  "You won't beat this 🔥",
  "Try your best 😏",
];

const WAGER_LABELS = [
  "Loser buys coffee ☕",
  "Winner picks the movie 🎬",
  "Bragging rights only 👑",
  "Loser does 20 pushups 💪",
];

const GEM_PACKS = [
  { amount: 100, price: "$0.99", priceId: "price_1T9wRDJ1lLcvh7oPsA0a8729", popular: false },
  { amount: 500, price: "$3.99", priceId: "price_1T9wRlJ1lLcvh7oP8tqB4Dlp", popular: true },
  { amount: 1200, price: "$7.99", priceId: "price_1T9wSJJ1lLcvh7oPq2c9Fk3m", popular: false },
];

interface ChallengeButtonProps {
  gameId: string;
  gameTitle: string;
  autoOpen?: boolean;
  score?: number;
  /** Compact mode: icon-only button for game-over screen */
  compact?: boolean;
}

export default function ChallengeButton({ gameId, gameTitle, autoOpen = false, score, compact = false }: ChallengeButtonProps) {
  const { user, isAuthenticated } = useAuth();
  const { createChallenge } = useChallenge();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (autoOpen && isAuthenticated) {
      setOpen(true);
    }
  }, [autoOpen, isAuthenticated]);
  const [wager, setWager] = useState(25);
  const [creating, setCreating] = useState(false);
  const [challengeLink, setChallengeLink] = useState<string | null>(null);
  const [vanityLink, setVanityLink] = useState<string | null>(null);
  const [showGemShop, setShowGemShop] = useState(false);
  const [selectedPack, setSelectedPack] = useState<typeof GEM_PACKS[0] | null>(null);
  const [message, setMessage] = useState("");
  const [wagerLabel, setWagerLabel] = useState("");

  const handleCreate = async () => {
    setCreating(true);
    const result = await createChallenge(gameId, wager, score ?? undefined, message || undefined, wagerLabel || undefined);
    if (result) {
      // Share link uses edge function for OG support
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const shareLink = `${supabaseUrl}/functions/v1/challenge-share?slug=${encodeURIComponent(result.slug)}`;
      setChallengeLink(shareLink);
      // Vanity link for display
      const username = user?.username || "player";
      setVanityLink(`${window.location.origin}/challenge/${username}/${gameId}`);
    }
    setCreating(false);
  };

  const copyLink = () => {
    if (challengeLink) {
      navigator.clipboard.writeText(challengeLink);
      toast.success("Challenge link copied! Send it to a friend ⚔️");
    }
  };

  if (!isAuthenticated) return null;

  return (
    <>
      {compact ? (
        <button
          onClick={() => { setOpen(true); setChallengeLink(null); setVanityLink(null); setMessage(""); setWagerLabel(""); }}
          className="flex items-center gap-1.5 rounded-lg border border-neon-yellow/30 bg-neon-yellow/5 px-3 py-2 text-neon-yellow hover:bg-neon-yellow/10 transition-all"
          title="Challenge a friend"
        >
          <Swords className="h-4 w-4" />
          <span className="font-display text-[10px] tracking-widest">CHALLENGE</span>
        </button>
      ) : (
        <Button
          onClick={() => { setOpen(true); setChallengeLink(null); setVanityLink(null); setMessage(""); setWagerLabel(""); }}
          variant="outline"
          className="w-full font-display text-xs tracking-wider border-neon-yellow/30 text-neon-yellow hover:bg-neon-yellow/10 hover:text-neon-yellow"
        >
          <Swords className="h-4 w-4 mr-2" /> CHALLENGE A FRIEND
        </Button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="w-full max-w-sm rounded-2xl gradient-card neon-border p-6 space-y-5 mx-4 relative overflow-hidden max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-center space-y-1">
                <Swords className="h-8 w-8 text-neon-yellow mx-auto" />
                <h2 className="font-display text-lg font-bold tracking-wider text-foreground">1v1 CHALLENGE</h2>
                <p className="text-xs text-muted-foreground">{gameTitle}</p>
                {score != null && (
                  <p className="text-xs text-neon-yellow font-display">Your score: <span className="text-lg font-bold">{score}</span></p>
                )}
              </div>

              {!challengeLink ? (
                <>
                  {/* Trash talk input */}
                  <div className="space-y-1">
                    <p className="font-display text-[10px] tracking-widest text-muted-foreground">TRASH TALK (optional)</p>
                    <input
                      type="text"
                      value={message}
                      onChange={(e) => setMessage(e.target.value.slice(0, 80))}
                      placeholder="Say something to your opponent..."
                      className="w-full rounded-lg bg-muted/30 border border-border/40 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-neon-yellow/40"
                      maxLength={80}
                    />
                    <div className="flex flex-wrap gap-1">
                      {TRASH_TALK.map((t) => (
                        <button
                          key={t}
                          onClick={() => setMessage(t)}
                          className={`rounded-full px-2 py-0.5 text-[10px] border transition-all ${
                            message === t
                              ? "border-neon-yellow/40 bg-neon-yellow/10 text-neon-yellow"
                              : "border-border/30 text-muted-foreground hover:border-neon-yellow/20"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Wager label */}
                  <div className="space-y-1">
                    <p className="font-display text-[10px] tracking-widest text-muted-foreground">FUN WAGER (optional)</p>
                    <input
                      type="text"
                      value={wagerLabel}
                      onChange={(e) => setWagerLabel(e.target.value.slice(0, 60))}
                      placeholder="Loser buys coffee ☕"
                      className="w-full rounded-lg bg-muted/30 border border-border/40 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-accent/40"
                      maxLength={60}
                    />
                    <div className="flex flex-wrap gap-1">
                      {WAGER_LABELS.map((l) => (
                        <button
                          key={l}
                          onClick={() => setWagerLabel(l)}
                          className={`rounded-full px-2 py-0.5 text-[10px] border transition-all ${
                            wagerLabel === l
                              ? "border-accent/40 bg-accent/10 text-accent"
                              : "border-border/30 text-muted-foreground hover:border-accent/20"
                          }`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="font-display text-[10px] tracking-widest text-muted-foreground">WAGER GEMS</p>
                    <div className="grid grid-cols-4 gap-2">
                      {WAGER_OPTIONS.slice(0, 4).map((w) => (
                        <button
                          key={w}
                          onClick={() => setWager(w)}
                          className={`rounded-lg py-2 font-display text-sm font-bold transition-all ${
                            wager === w
                              ? "bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40"
                              : "bg-muted/40 text-muted-foreground border border-border/30 hover:border-neon-yellow/20"
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {WAGER_OPTIONS.slice(4).map((w) => (
                        <button
                          key={w}
                          onClick={() => setWager(w)}
                          className={`rounded-lg py-2 font-display text-[11px] font-bold transition-all ${
                            wager === w
                              ? "bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40"
                              : "bg-muted/40 text-muted-foreground border border-border/30 hover:border-neon-yellow/20"
                          }`}
                        >
                          {w >= 1000000 ? `${w / 1000000}M` : w >= 1000 ? `${w / 1000}K` : w}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-muted-foreground text-center flex items-center justify-center gap-1">
                      <Gem className="h-3 w-3" /> You have {user?.gems ?? 0} gems
                      {(user?.gems ?? 0) < wager && (
                        <span className="ml-1">
                          — <button onClick={() => { setShowGemShop(true); setSelectedPack(null); }} className="text-secondary underline hover:text-secondary/80 transition-colors">Buy more in the Gem Shop</button>
                        </span>
                      )}
                    </p>

                    {/* Gem Shop overlay */}
                    <AnimatePresence>
                      {showGemShop && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="absolute inset-0 z-10 rounded-2xl bg-card/98 backdrop-blur-sm p-6 flex flex-col justify-center space-y-4"
                        >
                          <div className="text-center space-y-1">
                            <p className="font-display text-sm tracking-widest text-neon-yellow flex items-center justify-center gap-2">
                              <Gem className="h-4 w-4" /> GEM SHOP
                            </p>
                            <p className="text-xs text-muted-foreground">
                              You need more gems. You have <span className="text-neon-yellow font-bold">{user?.gems ?? 0}</span>.
                            </p>
                          </div>

                          <div className="space-y-2">
                            {GEM_PACKS.map((pack) => (
                              <button
                                key={pack.amount}
                                onClick={() => setSelectedPack(pack)}
                                className={`w-full flex items-center justify-between rounded-lg px-4 py-3 text-sm font-display tracking-wider transition-all ${
                                  selectedPack?.amount === pack.amount
                                    ? "bg-accent/20 border-2 border-accent text-accent ring-1 ring-accent/30"
                                    : pack.popular
                                      ? "bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20"
                                      : "bg-muted/30 border border-border/40 text-foreground hover:bg-muted/50"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <Gem className="h-4 w-4 text-neon-yellow" />
                                  {pack.amount} gems
                                  {pack.popular && (
                                    <span className="text-[9px] rounded-full bg-accent/20 border border-accent/40 px-1.5 py-0.5 tracking-widest text-accent">
                                      POPULAR
                                    </span>
                                  )}
                                </span>
                                <span className="text-xs text-muted-foreground">{pack.price}</span>
                              </button>
                            ))}
                          </div>

                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setShowGemShop(false)}
                              className="flex-1 font-display text-[10px] tracking-widest text-muted-foreground"
                            >
                              <ArrowLeft className="h-3 w-3 mr-1" /> BACK
                            </Button>
                            <Button
                              size="sm"
                              disabled={!selectedPack}
                              onClick={async () => {
                                if (!selectedPack) return;
                                try {
                                  toast.loading("Opening checkout...");
                                  const { data, error } = await supabase.functions.invoke("create-gem-payment", {
                                    body: { priceId: selectedPack.priceId },
                                  });
                                  toast.dismiss();
                                  if (error) throw error;
                                  if (data?.url) {
                                    window.open(data.url, "_blank");
                                  }
                                } catch (err: any) {
                                  toast.dismiss();
                                  toast.error("Failed to start checkout", { description: err.message });
                                }
                              }}
                              className="flex-1 font-display text-[10px] tracking-widest bg-accent text-accent-foreground hover:bg-accent/90 disabled:opacity-40"
                            >
                              <ShoppingCart className="h-3 w-3 mr-1" /> PURCHASE
                            </Button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="rounded-lg bg-muted/30 p-3 space-y-1">
                    <p className="text-[10px] font-display tracking-widest text-muted-foreground">HOW IT WORKS</p>
                    <p className="text-xs text-muted-foreground">
                      {score != null ? (
                        <>Your score of <span className="text-neon-yellow font-bold">{score}</span> is locked in. </>
                      ) : null}
                      Both players wager <span className="text-neon-yellow font-bold">{wager}</span> gems. 
                      {score != null ? " Your opponent plays to beat your score. " : " Play the same game, compare scores. "}
                      Winner takes <span className="text-neon-yellow font-bold">{wager * 2}</span> gems! 
                      Tie = gems returned.
                      {wagerLabel && <><br /><span className="text-accent">Fun wager: {wagerLabel}</span></>}
                    </p>
                  </div>

                  <Button
                    onClick={handleCreate}
                    disabled={creating || (user?.gems ?? 0) < wager}
                    className="w-full font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30"
                  >
                    {creating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Swords className="h-4 w-4 mr-2" />}
                    {creating ? "CREATING..." : `WAGER ${wager >= 1000000 ? `${wager / 1000000}M` : wager >= 1000 ? `${wager / 1000}K` : wager} GEMS & CREATE LINK`}
                  </Button>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-lg bg-neon-green/10 border border-neon-green/30 p-3 text-center space-y-3">
                    <p className="font-display text-xs tracking-widest text-neon-green">CHALLENGE CREATED!</p>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(challengeLink!)}&bgcolor=0a0a0a&color=4ade80&format=png`}
                      alt="Challenge QR Code"
                      className="mx-auto rounded-lg w-[120px] h-[120px]"
                    />
                    <p className="text-xs text-muted-foreground">Share this link — it has a preview card for social media!</p>
                  </div>

                  <div className="flex gap-2">
                    <div className="flex-1 rounded-lg bg-background/60 border border-border/40 px-3 py-2 text-xs text-muted-foreground font-mono truncate">
                      {vanityLink || challengeLink}
                    </div>
                    <Button onClick={copyLink} size="sm" className="shrink-0 font-display text-xs tracking-wider">
                      <Copy className="h-3 w-3 mr-1" /> COPY
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      className="shrink-0 h-9 w-9"
                      onClick={async () => {
                        if (navigator.share) {
                          try {
                            await navigator.share({ title: '🎮 GameZoo Challenge', text: message || '🎮 I challenge you!', url: challengeLink! });
                          } catch { /* cancelled */ }
                        } else {
                          await navigator.clipboard.writeText(challengeLink!);
                          toast.success("Link copied!");
                        }
                      }}
                    >
                      <Share2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <p className="text-xs text-muted-foreground text-center">
                    {score != null
                      ? `Your score of ${score} is locked in. Share this link — anyone can play!`
                      : "Now play the game to set your score! Share this link — anyone can play!"}
                  </p>

                  <Button
                    onClick={() => setOpen(false)}
                    variant="outline"
                    className="w-full font-display text-xs tracking-wider animate-pulse"
                  >
                    {score != null ? "DONE" : "PLAY NOW"}
                  </Button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
