import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Trophy } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useSpaceStart } from "@/hooks/use-space-start";
import PocketZoo from "./zoo-keeper/PocketZoo";
import { ZOO_SKINS, type ZooSkinId } from "@/lib/zoo-keeper/zoo-config";

const SKIN_STORAGE_KEY = "pocket-zoo-active-skin";

export default function ZooKeeperRebornGame({ gameId, onGameOver }: GameComponentProps) {
  const { user } = useAuth();
  const isPro = !!(user?.isSubscribed || user?.subscriptionTier === "pro" || user?.subscriptionTier === "ultra");
  const isUltra = user?.subscriptionTier === "ultra";

  const [phase, setPhase] = useState<"intro" | "play">("intro");
  const [joy, setJoy] = useState(0);
  const [skinId, setSkinId] = useState<ZooSkinId>(() => {
    if (typeof localStorage === "undefined") return "default";
    return ((localStorage.getItem(SKIN_STORAGE_KEY) as ZooSkinId) ?? "default") || "default";
  });
  const [ownedSkins, setOwnedSkins] = useState<Set<ZooSkinId>>(new Set(["default"]));
  const [showShop, setShowShop] = useState(false);

  // Load owned skins from gem store
  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      const { data } = await supabase
        .from("user_purchases")
        .select("item_id, gem_store_items!inner(metadata, sub_category)")
        .eq("user_id", user.id);
      if (data) {
        const owned = new Set<ZooSkinId>(["default"]);
        for (const row of data as any[]) {
          const meta = row.gem_store_items?.metadata;
          if (row.gem_store_items?.sub_category === "zoo_skin" && meta?.skinId) {
            owned.add(meta.skinId as ZooSkinId);
          }
        }
        setOwnedSkins(owned);
      }
    })();
  }, [user?.id]);

  const start = useCallback(() => {
    setPhase("play");
    setJoy(0);
  }, []);

  useSpaceStart(start, phase === "intro");

  const handleExit = useCallback(() => {
    onGameOver(Math.floor(joy));
  }, [joy, onGameOver]);

  const setSkin = (id: ZooSkinId) => {
    setSkinId(id);
    if (typeof localStorage !== "undefined") localStorage.setItem(SKIN_STORAGE_KEY, id);
    setShowShop(false);
  };

  if (phase === "intro") {
    return (
      <div className="w-full max-w-5xl mx-auto px-2">
        <div className="relative h-[70vh] min-h-[480px] rounded-xl overflow-hidden border border-border bg-gradient-to-br from-card to-muted">
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-6 text-center">
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring" }}
              className="text-7xl"
              aria-hidden
            >
              🦒✨
            </motion.div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Pocket Zoo</h1>
              <p className="text-sm text-muted-foreground mt-1">Tiny Worlds — a no-effort tamagotchi diorama</p>
            </div>
            <ul className="text-sm text-muted-foreground space-y-1 max-w-xs">
              <li>👀 Animals stroll, idle, and ask for things</li>
              <li>🍖 Tap an animal → match its need bubble</li>
              <li>🏠 Long-tap "Home" → adopt as a pet</li>
              <li>🌟 Catch shooting stars for surprise cards</li>
            </ul>
            <div className="flex flex-col gap-2 w-full max-w-xs">
              <Button size="lg" onClick={start} className="w-full">
                <Sparkles className="h-4 w-4" /> Enter the zoo
              </Button>
              <p className="text-xs text-muted-foreground">or press SPACE</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-0 sm:px-2">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <Button size="sm" variant="ghost" onClick={handleExit}>
          <ArrowLeft className="h-4 w-4" /> End visit
        </Button>
        <div className="flex items-center gap-2 text-sm font-medium">
          <Trophy className="h-4 w-4 text-primary" />
          <span>{Math.floor(joy)} Joy</span>
        </div>
        <Button size="sm" variant="outline" onClick={() => setShowShop(s => !s)}>
          🎨 Skin
        </Button>
      </div>

      {/* Skin shop drawer */}
      {showShop && (
        <div className="px-3 pb-2">
          <div className="rounded-lg border border-border bg-card/60 backdrop-blur p-3">
            <div className="text-xs text-muted-foreground mb-2">Your zoo skins</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.values(ZOO_SKINS).map(skin => {
                const owned = ownedSkins.has(skin.id);
                const isUltraSkin = skin.tier === "ultra";
                const canEquip = owned || skin.id === "default";
                return (
                  <button
                    key={skin.id}
                    type="button"
                    disabled={!canEquip}
                    onClick={() => canEquip && setSkin(skin.id)}
                    className={`text-left rounded-md border p-2 transition-colors ${
                      skinId === skin.id
                        ? "border-primary bg-primary/10"
                        : "border-border hover:bg-accent/50 disabled:opacity-50"
                    }`}
                  >
                    <div className="text-xs font-medium">{skin.name}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {canEquip ? "Tap to equip" : isUltraSkin ? "🔒 Ultra only" : `💎 ${skin.cost} (Shop)`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Scene */}
      <div className="relative h-[68vh] min-h-[460px] mx-1 sm:mx-0">
        <PocketZoo
          joy={joy}
          setJoy={setJoy}
          isPro={isPro}
          isUltra={!!isUltra}
          skinId={skinId}
        />
      </div>
    </div>
  );
}
