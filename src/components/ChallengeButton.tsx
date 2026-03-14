import { useState, useEffect } from "react";
import { Swords, Copy, Gem, Loader2, ShoppingCart, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useChallenge } from "@/hooks/use-challenge";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const WAGER_OPTIONS = [10, 25, 50, 100, 1000, 10000, 100000, 1000000];

const GEM_PACKS = [
  { amount: 100, price: "$0.99", priceId: "price_1T9wRDJ1lLcvh7oPsA0a8729", popular: false },
  { amount: 500, price: "$3.99", priceId: "price_1T9wRlJ1lLcvh7oP8tqB4Dlp", popular: true },
  { amount: 1200, price: "$7.99", priceId: "price_1T9wSJJ1lLcvh7oPq2c9Fk3m", popular: false },
];

export default function ChallengeButton({ gameId, gameTitle, autoOpen = false }: { gameId: string; gameTitle: string; autoOpen?: boolean }) {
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
  const [showGemShop, setShowGemShop] = useState(false);
  const [selectedPack, setSelectedPack] = useState<typeof GEM_PACKS[0] | null>(null);

  const handleCreate = async () => {
    setCreating(true);
    const id = await createChallenge(gameId, wager);
    if (id) {
      const link = `${window.location.origin}/challenge/${id}`;
      setChallengeLink(link);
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
      <Button
        onClick={() => { setOpen(true); setChallengeLink(null); }}
        variant="outline"
        className="w-full font-display text-xs tracking-wider border-neon-yellow/30 text-neon-yellow hover:bg-neon-yellow/10 hover:text-neon-yellow"
      >
        <Swords className="h-4 w-4 mr-2" /> CHALLENGE A FRIEND
      </Button>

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
              className="w-full max-w-sm rounded-2xl gradient-card neon-border p-6 space-y-5 mx-4 relative overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-center space-y-1">
                <Swords className="h-8 w-8 text-neon-yellow mx-auto" />
                <h2 className="font-display text-lg font-bold tracking-wider text-foreground">1v1 CHALLENGE</h2>
                <p className="text-xs text-muted-foreground">{gameTitle}</p>
              </div>

              {!challengeLink ? (
                <>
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
                      Both players wager <span className="text-neon-yellow font-bold">{wager}</span> gems. 
                      Play the same game, compare scores. Winner takes <span className="text-neon-yellow font-bold">{wager * 2}</span> gems! 
                      Tie = gems returned.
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
                    <p className="text-xs text-muted-foreground">Scan or send this link to your opponent:</p>
                  </div>

                  <div className="flex gap-2">
                    <div className="flex-1 rounded-lg bg-background/60 border border-border/40 px-3 py-2 text-xs text-muted-foreground font-mono truncate">
                      {challengeLink}
                    </div>
                    <Button onClick={copyLink} size="sm" className="shrink-0 font-display text-xs tracking-wider">
                      <Copy className="h-3 w-3 mr-1" /> COPY
                    </Button>
                    <Button
                      size="icon"
                      className="shrink-0 bg-[hsl(142,70%,45%)] hover:bg-[hsl(142,70%,38%)] text-white h-9 w-9"
                      onClick={() => {
                        const url = `https://wa.me/?text=${encodeURIComponent(`🎮 I challenge you! ${challengeLink}`)}`;
                        window.open(url, '_blank');
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                    </Button>
                  </div>

                  <p className="text-[20px] text-muted-foreground text-center">
                    Now play the game to set your score! Your opponent has 24h to accept.
                  </p>

                  <Button
                    onClick={() => setOpen(false)}
                    variant="outline"
                    className="w-full font-display text-xs tracking-wider"
                  >
                    PLAY NOW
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
