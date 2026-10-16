import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Diamond, Glasses, Loader2, ShoppingBag, Crown } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { toast } from '@/hooks/use-toast';
import { playSelect } from '@/lib/game-sounds';
import PetShowcasePod from './PetShowcasePod';
import PrestigeKennel from './PrestigeKennel';
import GemPurchaseDialog from '@/components/GemPurchaseDialog';
import { PET_OVERLAYS, PET_COSMETICS_EVENT, type PetLook } from './pet-cosmetics';
import {
  fetchStoreItems,
  fetchUserPurchases,
  fetchActiveCosmetics,
  purchaseItem,
  equipCosmetic,
  unequipCosmetic,
  type StoreItem,
} from '@/lib/gem-store';

type PetSlot = 'pet_head' | 'pet_face';

const RARITY_STYLE: Record<string, string> = {
  common: 'border-border text-muted-foreground',
  rare: 'border-primary/50 text-primary',
  epic: 'border-secondary/50 text-secondary',
  legendary: 'border-neon-yellow/60 text-neon-yellow',
};

const TABS: { key: 'all' | PetSlot | 'prestige'; label: string }[] = [
  { key: 'all', label: 'ALL' },
  { key: 'pet_head', label: 'HATS' },
  { key: 'pet_face', label: 'SHADES' },
  { key: 'prestige', label: 'PRESTIGE' },
];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  species: string;
  rarity: string;
  mood: string | null;
  petName: string;
  stats: { nourishment: number; happiness: number; cleanliness: number; rest: number };
  dragonProgress?: number;
}

export default function PetShopDialog({ open, onOpenChange, species, rarity, mood, petName, stats, dragonProgress = 0 }: Props) {
  const { user, refreshProfile } = useAuth();
  const [items, setItems] = useState<StoreItem[]>([]);
  const [owned, setOwned] = useState<Set<string>>(new Set());
  const [equipped, setEquipped] = useState<Partial<Record<PetSlot, string>>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<'all' | PetSlot | 'prestige'>('all');
  const [tryOn, setTryOn] = useState<StoreItem | null>(null);
  const [showGemShop, setShowGemShop] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [store, purchases, actives] = await Promise.all([
      fetchStoreItems('cosmetic'),
      user ? fetchUserPurchases(user.id) : Promise.resolve([]),
      user ? fetchActiveCosmetics(user.id) : Promise.resolve([]),
    ]);
    setItems(store.filter((i) => i.sub_category === 'pet_head' || i.sub_category === 'pet_face'));
    setOwned(new Set(purchases.filter((p) => !p.session_id).map((p) => p.item_id)));
    const eq: Partial<Record<PetSlot, string>> = {};
    actives.forEach((a) => {
      if (a.slot === 'pet_head' || a.slot === 'pet_face') eq[a.slot] = a.item_id;
    });
    setEquipped(eq);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (open) { setTryOn(null); load(); }
  }, [open, load]);

  const overlayOf = (item: StoreItem) => (item.metadata as { overlay?: string })?.overlay ?? '';

  /** What the pet is showing right now: equipped look, with try-on swapped in. */
  const previewLook = useMemo(() => {
    const look: PetLook = {};
    (['pet_head', 'pet_face'] as PetSlot[]).forEach((slot) => {
      const id = equipped[slot];
      const item = items.find((i) => i.id === id);
      const key = item ? overlayOf(item) : '';
      if (key && PET_OVERLAYS[key]) look[slot] = key;
    });
    if (tryOn) {
      const key = overlayOf(tryOn);
      if (key && PET_OVERLAYS[key]) look[tryOn.sub_category as PetSlot] = key;
    }
    return look;
  }, [equipped, items, tryOn]);

  const visible = tab === 'all' ? items : items.filter((i) => i.sub_category === tab);
  const ownedCount = items.filter((i) => owned.has(i.id)).length;

  const handleBuy = async (item: StoreItem) => {
    if (!user) { toast({ title: 'Sign in to shop', description: 'Log in to buy pet items.' }); return; }
    setBusy(item.id);
    const res = await purchaseItem(user.id, item, user.gems);
    if (!res.success) {
      setBusy(null);
      toast({ title: 'Purchase failed', description: res.error, variant: 'destructive' });
      return;
    }
    setOwned((prev) => new Set([...prev, item.id]));
    await equipCosmetic(user.id, item.id, item.sub_category as PetSlot);
    setEquipped((prev) => ({ ...prev, [item.sub_category as PetSlot]: item.id }));
    setTryOn(null);
    window.dispatchEvent(new Event(PET_COSMETICS_EVENT));
    try { playSelect(); } catch { /* audio optional */ }
    try { navigator.vibrate?.(15); } catch { /* haptics optional */ }
    await refreshProfile();
    setBusy(null);
    toast({ title: `${item.icon} ${item.name} is on ${petName}!`, description: `−${item.cost} 💎` });
  };

  const handleEquip = async (item: StoreItem) => {
    if (!user) return;
    setBusy(item.id);
    await equipCosmetic(user.id, item.id, item.sub_category as PetSlot);
    setEquipped((prev) => ({ ...prev, [item.sub_category as PetSlot]: item.id }));
    setTryOn(null);
    window.dispatchEvent(new Event(PET_COSMETICS_EVENT));
    try { playSelect(); } catch { /* audio optional */ }
    setBusy(null);
  };

  const handleUnequip = async (item: StoreItem) => {
    if (!user) return;
    setBusy(item.id);
    await unequipCosmetic(user.id, item.sub_category as PetSlot);
    setEquipped((prev) => {
      const next = { ...prev };
      delete next[item.sub_category as PetSlot];
      return next;
    });
    setTryOn(null);
    window.dispatchEvent(new Event(PET_COSMETICS_EVENT));
    setBusy(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl gradient-card neon-border p-5 scrollbar-hide shadow-[0_0_28px_hsl(var(--primary)/0.12)]">
        <DialogHeader className="text-center sm:text-center">
          <DialogTitle className="flex items-center justify-center gap-2 font-display text-sm tracking-widest text-primary">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" /> PET SHOP
          </DialogTitle>
        </DialogHeader>

        {/* Fitting room */}
        <div className="rounded-2xl border border-primary/25 bg-muted/20 p-4">
          <div className="flex items-center justify-center">
            <PetShowcasePod species={species} rarity={rarity} mood={mood} size={104} stats={stats} look={previewLook} dragonProgress={dragonProgress} />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <p className="font-display text-[10px] uppercase tracking-widest text-muted-foreground">
              {tryOn ? `Trying: ${tryOn.name}` : `${petName}'s look`}
            </p>
            <button
              onClick={() => setShowGemShop(true)}
              aria-label="Buy more gems"
              className="flex items-center gap-1 font-display text-[10px] tracking-widest text-primary transition-colors hover:text-neon-yellow"
            >
              <Diamond className="h-3 w-3" aria-hidden="true" /> {user?.gems ?? 0}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`rounded-lg px-3 py-1.5 font-display text-[10px] tracking-widest transition-colors ${
                  tab === t.key ? 'border border-primary/40 bg-primary/15 text-primary' : 'border border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <span className="font-display text-[9px] tracking-widest text-muted-foreground">
            OWNED {ownedCount}/{items.length}
          </span>
        </div>

        {/* Items */}
        {tab === 'prestige' ? (
          <PrestigeKennel />
        ) : loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : (
          <div className="grid gap-2">
            {visible.map((item) => {
              const isOwned = owned.has(item.id);
              const isOn = equipped[item.sub_category as PetSlot] === item.id;
              const rarityCls = RARITY_STYLE[item.rarity] ?? RARITY_STYLE.common;
              const working = busy === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 rounded-xl border bg-muted/20 p-3 ${isOn ? 'border-primary/60' : 'border-border/50'}`}
                >
                  <button
                    onClick={() => setTryOn(tryOn?.id === item.id ? null : item)}
                    aria-label={`Try on ${item.name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border/50 bg-background/60 text-xl active:scale-95"
                  >
                    {item.sub_category === 'pet_head' ? <Crown className="h-5 w-5 text-primary" /> : <Glasses className="h-5 w-5 text-secondary" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[11px] tracking-wide text-foreground">{item.name}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`rounded-full border px-1.5 py-0.5 font-display text-[8px] uppercase tracking-widest ${rarityCls}`}>
                        {item.rarity}
                      </span>
                      {isOn && (
                        <span className="flex items-center gap-1 font-display text-[8px] uppercase tracking-widest text-primary">
                          <Check className="h-3 w-3" /> WEARING
                        </span>
                      )}
                    </div>
                  </div>

                  {isOwned ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={working}
                      onClick={() => (isOn ? handleUnequip(item) : handleEquip(item))}
                      className="h-9 min-w-[84px] font-display text-[9px] tracking-widest"
                    >
                      {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : isOn ? 'TAKE OFF' : 'WEAR'}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={working}
                      onClick={() => handleBuy(item)}
                      className="h-9 min-w-[84px] font-display text-[9px] tracking-widest"
                    >
                      {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <>{item.cost} 💎</>}
                    </Button>
                  )}
                </div>
              );
            })}
            {!visible.length && (
              <p className="py-8 text-center text-xs text-muted-foreground">Nothing here yet — check back soon.</p>
            )}
          </div>
        )}

        <p className="text-center text-[10px] text-muted-foreground">Tap an item's icon to try it on before buying.</p>
      </DialogContent>
      <GemPurchaseDialog open={showGemShop} onOpenChange={setShowGemShop} />
    </Dialog>
  );
}
