import { useState, useEffect } from "react";
import { Swords, Copy, Gem, Loader2, ShoppingCart, ArrowLeft, Share2, ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useChallenge, setActiveChallengeId } from "@/hooks/use-challenge";
import { GAMES } from "@/lib/games-data";
import PetShowcasePod from "@/components/home-pet/PetShowcasePod";
import PixelEgg from "@/components/home-pet/PixelEgg";
import { usePetLook } from "@/components/home-pet/pet-cosmetics";
import { readMutationState } from "@/lib/pet-mutation";
import type { MoodKey } from "@/components/home-pet/mood-config";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const POD_STATS = { nourishment: 100, happiness: 100, cleanliness: 100, rest: 100 };

const WAGER_OPTIONS = [10, 25, 50, 100, 250, 500, 1000];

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
  compact?: boolean;
  className?: string;
}

export default function ChallengeButton({ gameId, gameTitle, autoOpen = false, score, compact = false, className }: ChallengeButtonProps) {
  const { user, isAuthenticated } = useAuth();
  const { createChallenge } = useChallenge();
  const [open, setOpen] = useState(false);
  const look = usePetLook();
  const [pet, setPet] = useState<{ name: string | null; species: string; rarity: string; mood: string | null; dragonProgress: number } | null>(null);
  const gameEmoji = GAMES.find((g) => g.id === gameId)?.emoji ?? "🎮";

  useEffect(() => {
    if (autoOpen && isAuthenticated) {
      setOpen(true);
    }
  }, [autoOpen, isAuthenticated]);

  // Load the signer-in's active pet for the face-off row under the title.
  useEffect(() => {
    if (!open || !user) { setPet(null); return; }
    let cancelled = false;
    supabase
      .from("home_pets")
      .select("name, species, rarity, dominant_mood, mutation_traits")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) {
          setPet({
            name: data.name,
            species: data.species,
            rarity: data.rarity,
            mood: (data as any).dominant_mood ?? null,
            dragonProgress: readMutationState((data as any).mutation_traits).ascensionProgress,
          });
        }
      });
    return () => { cancelled = true; };
  }, [open, user?.id]);

  const [wager, setWager] = useState(25);
  const [creating, setCreating] = useState(false);
  const [challengeLink, setChallengeLink] = useState<string | null>(null);
  const [vanityLink, setVanityLink] = useState<string | null>(null);
  const [showGemShop, setShowGemShop] = useState(false);
  const [selectedPack, setSelectedPack] = useState<typeof GEM_PACKS[0] | null>(null);
  const [message, setMessage] = useState("");
  const [wagerLabel, setWagerLabel] = useState("");
  const [showExtras, setShowExtras] = useState(false);

  const handleCreate = async () => {
    if (!isAuthenticated) {
      toast("Sign in to challenge friends ⚔️", { action: { label: "Sign in", onClick: () => window.location.href = "/login" } });
      window.dispatchEvent(new Event("flash-signin"));
      setOpen(false);
      return;
    }
    setCreating(true);
    const result = await createChallenge(gameId, wager, score ?? undefined, message || undefined, wagerLabel || undefined);
    if (result) {
      // No locked score yet: link the creator's next run to this challenge.
      if (score == null) setActiveChallengeId(result.id);
      const username = user?.username || "player";
      const vanityUrl = `https://www.gamezoo.app/challenge/${username}/${gameId}`;
      // Share a real app link (the backend preview page is delivered as plain text by messaging apps).
      const shareUrl = `https://www.gamezoo.app/challenge/${result.id}`;
      setChallengeLink(shareUrl);
      setVanityLink(vanityUrl);
    }
    setCreating(false);
  };

  const copyLink = () => {
    if (challengeLink) {
      navigator.clipboard.writeText(vanityLink || challengeLink);
      toast.success("Challenge link copied! Send it to a friend ⚔️");
    }
  };

  const resetAndOpen = () => {
    if (!isAuthenticated) {
      toast("Sign in to challenge friends ⚔️", { action: { label: "Sign in", onClick: () => window.location.href = "/login" } });
      window.dispatchEvent(new Event("flash-signin"));
      return;
    }
    setOpen(true);
    setChallengeLink(null);
    setVanityLink(null);
    setMessage("");
    setWagerLabel("");
    setShowExtras(false);
  };

  return (
    <>
      {compact ? (
        <button
          onClick={resetAndOpen}
          className={`flex items-center justify-center gap-1.5 rounded-lg border border-neon-yellow/30 bg-neon-yellow/5 px-3 py-2 text-neon-yellow hover:bg-neon-yellow/10 transition-all ${className || ""}`}
          title="Challenge a friend"
        >
          <Swords className="h-4 w-4" />
          <span className="font-display tracking-widest text-sm">CHALLENGE</span>
        </button>
      ) : (
        <div
          onClick={resetAndOpen}
          className="w-full rounded-xl gradient-card neon-border overflow-hidden cursor-pointer"
        >
          <div className="w-full flex items-center justify-between p-6 sm:px-8">
            <div className="flex items-center gap-3">
              <Swords className="h-5 w-5 text-neon-yellow" />
              <h2 className="font-display text-lg font-bold tracking-wide text-neon-yellow whitespace-nowrap">
                CHALLENGE A FRIEND
              </h2>
            </div>
          </div>
        </div>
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
              className="w-full max-w-sm rounded-2xl gradient-card neon-border p-6 space-y-4 mx-4 relative overflow-hidden max-h-[90vh] overflow-y-auto scrollbar-hide"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="text-center space-y-1">
                <Swords className="h-8 w-8 text-neon-yellow mx-auto" />
                <h2 className="font-display text-lg font-bold tracking-wider text-foreground">1v1 CHALLENGE</h2>
                {/* Pet vs game vs opponent in one row under the title */}
                <div className="flex items-end justify-center gap-3 pt-4">
                  <div className="flex flex-col items-center gap-1">
                    {pet ? (
                      <PetShowcasePod
                        species={pet.species}
                        rarity={pet.rarity || "common"}
                        mood={(pet.mood as MoodKey | null)}
                        size={64}
                        look={look}
                        stats={POD_STATS}
                        dragonProgress={pet.dragonProgress}
                        minimal
                      />
                    ) : (
                      <span className="flex h-16 w-16 items-center justify-center">
                        <PixelEgg size={64} />
                      </span>
                    )}
                    <span className="font-display text-[8px] tracking-widest text-muted-foreground max-w-[76px] truncate">
                      {pet ? (pet.name || "PET").toUpperCase() : "YOUR PET"}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="flex h-16 w-16 items-center justify-center rounded-lg border border-border/30 bg-muted/40">
                      <span className="text-[48px] leading-none">{gameEmoji}</span>
                    </span>
                    <span className="text-[10px] text-muted-foreground max-w-[92px] truncate">{gameTitle}</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="flex h-16 w-16 items-center justify-center" aria-label="Opponent unknown">
                      <PixelEgg size={64} dim />
                    </span>
                    <span className="font-display text-[8px] tracking-widest text-muted-foreground">OPPONENT</span>
                  </div>
                </div>
                {score != null && (
                  <p className="text-xs text-neon-yellow font-display">Your score: <span className="text-lg font-bold">{score}</span></p>
                )}
              </div>

              {!challengeLink ? (
                <>
                  {/* Gem wager grid */}
                  <div className="space-y-2">
                    <p className="font-display text-[10px] tracking-widest text-muted-foreground">WAGER GEMS</p>
                    <div className="grid grid-cols-4 gap-2">
                      {WAGER_OPTIONS.map((w) => (
                        <button
                          key={w}
                          onClick={() => setWager(w)}
                          className={`rounded-lg py-2 font-display text-sm font-bold transition-all ${
                            wager === w
                              ? "bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40"
                              : "bg-muted/40 text-muted-foreground border border-border/30 hover:border-neon-yellow/20"
                          }`}
                        >
                          {w >= 1000 ? `${w / 1000}K` : w}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-muted-foreground text-center flex items-center justify-center gap-1">
                      <Gem className="h-3 w-3" /> You have {user?.gems ?? 0} gems
                      {(user?.gems ?? 0) < wager && (
                        <span className="ml-1">
                          — <button onClick={() => { setShowGemShop(true); setSelectedPack(null); }} className="text-secondary underline hover:text-secondary/80 transition-colors">Buy more</button>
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

                  {/* Optional extras — collapsed by default */}
                  <div>
                    <button
                      onClick={() => setShowExtras(!showExtras)}
                      className="glow-border-travel flex items-center gap-1.5 whitespace-nowrap text-xs font-display tracking-widest text-muted-foreground hover:text-foreground transition-colors px-2.5 py-1.5"
                    >
                      <motion.div animate={{ rotate: showExtras ? 180 : 0 }} transition={{ duration: 0.2 }}>
                        <ChevronDown className="h-3.5 w-3.5" />
                      </motion.div>
                      ADD TRASH TALK OR FUN WAGER
                    </button>

                    <AnimatePresence>
                      {showExtras && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <div className="pt-3 space-y-3">
                            {/* Trash talk */}
                            <div className="space-y-1">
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

                            {/* Fun wager label */}
                            <div className="space-y-1">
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
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* CTA */}
                  <Button
                    onClick={handleCreate}
                    disabled={creating || (user?.gems ?? 0) < wager}
                    className="w-full font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30"
                  >
                    {creating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Swords className="h-4 w-4 mr-2" />}
                    {creating ? "CREATING..." : "CREATE CHALLENGE ⚔️"}
                  </Button>
                </>
              ) : (
                /* Step 2 — Share */
                <div className="space-y-4">
                  <div className="glow-border-travel rounded-lg bg-neon-yellow/10 border border-neon-yellow/30 p-3 text-center space-y-3">
                    <p className="font-display text-xs tracking-widest text-neon-yellow flex items-center justify-center gap-2">
                      <Swords className="h-4 w-4" /> CHALLENGE CREATED!
                    </p>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(vanityLink || challengeLink!)}&bgcolor=0a0a0a&color=facc15&format=png`}
                      alt="Challenge QR Code"
                      className="mx-auto rounded-lg w-[120px] h-[120px]"
                    />
                    <p className="text-xs text-muted-foreground font-display tracking-widest uppercase">SCAN TO PLAY</p>
                  </div>

                  <div className="flex gap-2">
                    <div className="flex-1 rounded-lg bg-muted/40 border border-border/30 px-3 py-2 text-xs text-muted-foreground font-mono truncate">
                      {vanityLink || challengeLink}
                    </div>
                    <Button
                      onClick={copyLink}
                      size="sm"
                      className="shrink-0 font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30"
                    >
                      <Copy className="h-3 w-3 sm:mr-1" /> <span className="hidden sm:inline">COPY</span>
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      className="shrink-0 h-9 w-9 border-neon-yellow/40 text-neon-yellow hover:bg-neon-yellow/10"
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
                      : "Time to set your score! Share this link — and PLAY NOW!"}
                  </p>

                  <Button
                    onClick={() => setOpen(false)}
                    className="w-full font-display text-xs tracking-wider bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30"
                  >
                    <Swords className="h-4 w-4 mr-2" />
                    {score != null ? "DONE" : "PLAY YOUR TURN"}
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
