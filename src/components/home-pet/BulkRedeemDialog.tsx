import { useState, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Diamond, Loader2, Home, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById, RARITY_CONFIG, type Rarity } from '@/lib/pixel-animals';
import { toast } from 'sonner';
import type { PetSummary } from './useHomePet';

function makeReceiptId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = (n: number) =>
    Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `RCP-${block(4)}-${block(4)}`;
}

interface BulkRedeemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shelteredPets: PetSummary[];
  userGems: number;
  bulkRedeemFines: (petIds: string[]) => Promise<{
    ok: boolean;
    paidAmount: number;
    redeemedIds: string[];
    failedIds: string[];
    error?: string;
  }>;
  onResolved: () => void;
}

interface BulkReceipt {
  paidAmount: number;
  receiptId: string;
  newGemBalance: number;
  date: Date;
  redeemedIds: string[];
  failedIds: string[];
}

export default function BulkRedeemDialog({
  open, onOpenChange, shelteredPets, userGems, bulkRedeemFines, onResolved,
}: BulkRedeemDialogProps) {
  // Only standard fines — exclude pets already mid-service.
  const eligible = useMemo(
    () => shelteredPets.filter(p => p.communityServiceRemaining === 0),
    [shelteredPets],
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(eligible.map(p => p.id)),
  );
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<BulkReceipt | null>(null);

  const total = useMemo(
    () => eligible
      .filter(p => selectedIds.has(p.id))
      .reduce((sum, p) => sum + p.seizureFine, 0),
    [eligible, selectedIds],
  );

  const canAfford = userGems >= total;
  const selectedCount = selectedIds.size;

  const toggle = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirm = useCallback(async () => {
    if (selectedCount === 0 || !canAfford) return;
    setPaying(true);
    try {
      const ids = Array.from(selectedIds);
      const result = await bulkRedeemFines(ids);
      if (!result.ok && result.redeemedIds.length === 0) {
        toast.error(result.error || 'Bulk redemption failed');
        setPaying(false);
        return;
      }
      setReceipt({
        paidAmount: result.paidAmount,
        receiptId: makeReceiptId(),
        newGemBalance: userGems - result.paidAmount,
        date: new Date(),
        redeemedIds: result.redeemedIds,
        failedIds: result.failedIds,
      });
      if (result.failedIds.length > 0) {
        toast.warning(`${result.redeemedIds.length} rescued, ${result.failedIds.length} failed`);
      }
    } catch (e: any) {
      toast.error(e?.message || 'Bulk redemption failed');
    } finally {
      setPaying(false);
    }
  }, [bulkRedeemFines, canAfford, selectedCount, selectedIds, userGems]);

  const handleClose = () => {
    if (receipt) onResolved();
    setReceipt(null);
    setSelectedIds(new Set(eligible.map(p => p.id)));
    onOpenChange(false);
  };

  // Receipt mode
  if (receipt) {
    const dateStr = receipt.date.toLocaleDateString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
    });
    const redeemedPets = shelteredPets.filter(p => receipt.redeemedIds.includes(p.id));
    const failedPets = shelteredPets.filter(p => receipt.failedIds.includes(p.id));

    return (
      <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center font-display tracking-widest text-primary text-sm">
              ✨ {redeemedPets.length} {redeemedPets.length === 1 ? 'PET' : 'PETS'} RESCUED ✨
            </DialogTitle>
            <DialogDescription className="sr-only">
              Bulk rescue receipt
            </DialogDescription>
          </DialogHeader>

          {/* Mini sprite row */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex justify-center gap-2 flex-wrap py-3"
          >
            {redeemedPets.map((p) => {
              const sprite = getAnimalById(p.species);
              const rarityKey = (p.rarity as Rarity) in RARITY_CONFIG ? (p.rarity as Rarity) : 'common';
              const cfg = RARITY_CONFIG[rarityKey];
              return (
                <div
                  key={p.id}
                  className="flex flex-col items-center gap-1 rounded-lg border-2 p-2"
                  style={{
                    background: `linear-gradient(145deg, ${cfg.bgFrom}, ${cfg.bgTo})`,
                    borderColor: cfg.borderColor,
                    boxShadow: `0 0 8px ${cfg.glowColor}`,
                    width: 56,
                  }}
                >
                  <div style={{ width: 32, height: 32 }} className="flex items-center justify-center">
                    {sprite ? (
                      <PixelAnimal sprite={sprite} scale={1} staticOnly />
                    ) : (
                      <span className="text-xl">{p.emoji}</span>
                    )}
                  </div>
                  <span className="text-[8px] font-display tracking-wider truncate max-w-full" style={{ color: cfg.textColor }}>
                    {p.name || p.species.slice(0, 5)}
                  </span>
                </div>
              );
            })}
          </motion.div>

          {/* Receipt rows */}
          <div className="rounded-xl border border-border/40 bg-background/40 p-4 space-y-2 text-xs">
            <ReceiptRow label="Total paid">
              <span className="flex items-center gap-1 font-display tracking-wider text-foreground">
                <Diamond className="w-3 h-3" />
                {receipt.paidAmount}
              </span>
            </ReceiptRow>
            <ReceiptRow label="Pets rescued">
              <span className="font-display tracking-wider text-foreground">
                {redeemedPets.length}
              </span>
            </ReceiptRow>
            <ReceiptRow label="Date">
              <span className="font-display tracking-wider text-foreground">{dateStr}</span>
            </ReceiptRow>
            <ReceiptRow label="Receipt #">
              <span className="font-mono text-[10px] text-muted-foreground">{receipt.receiptId}</span>
            </ReceiptRow>
            <div className="border-t border-border/40 pt-2">
              <ReceiptRow label="Gem balance">
                <span className="flex items-center gap-1 font-display tracking-wider text-primary">
                  <Diamond className="w-3 h-3" />
                  {receipt.newGemBalance}
                </span>
              </ReceiptRow>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground leading-relaxed text-center">
            Each pet still needs to complete community service before coming home.
            Tap any pet in the Habitat to start their service.
          </p>

          {failedPets.length > 0 && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 space-y-1">
              <p className="text-[10px] font-display tracking-widest text-destructive uppercase">
                {failedPets.length} failed
              </p>
              <p className="text-[11px] text-destructive/80">
                {failedPets.map(p => p.name || p.species).join(', ')} couldn't be redeemed.
                Try them individually from their carousel tile.
              </p>
            </div>
          )}

          <Button onClick={handleClose} className="w-full font-display tracking-wider gap-2">
            <Home className="w-4 h-4" />
            Back to Habitat
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  // Selection mode
  return (
    <Dialog open={open} onOpenChange={(o) => !paying && onOpenChange(o)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center font-display tracking-widest text-sm">
            💸 RESCUE {selectedCount} {selectedCount === 1 ? 'PET' : 'PETS'} AT ONCE
          </DialogTitle>
          <DialogDescription className="text-center text-xs">
            Pay all standard fines in one flow. Each pet still serves community time.
          </DialogDescription>
        </DialogHeader>

        {/* Pet list */}
        <div className="space-y-1.5 max-h-[40vh] overflow-y-auto scrollbar-hide -mx-1 px-1">
          {eligible.map((p) => {
            const sprite = getAnimalById(p.species);
            const rarityKey = (p.rarity as Rarity) in RARITY_CONFIG ? (p.rarity as Rarity) : 'common';
            const cfg = RARITY_CONFIG[rarityKey];
            const checked = selectedIds.has(p.id);
            const insufficient = p.seizureFine > userGems;

            return (
              <button
                key={p.id}
                onClick={() => toggle(p.id)}
                className={`w-full flex items-center gap-3 rounded-lg border px-3 py-2 transition-all text-left ${
                  checked
                    ? 'border-primary/60 bg-primary/5'
                    : 'border-border/40 hover:border-border/80'
                }`}
              >
                <Checkbox checked={checked} className="pointer-events-none" />
                <div style={{ width: 32, height: 32 }} className="shrink-0 flex items-center justify-center">
                  {sprite ? (
                    <PixelAnimal sprite={sprite} scale={1} staticOnly />
                  ) : (
                    <span className="text-lg">{p.emoji}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-display tracking-wider truncate text-foreground">
                    {p.name || p.species}
                  </p>
                  <p className="text-[9px] font-display tracking-widest uppercase truncate" style={{ color: cfg.color }}>
                    {sprite?.name || p.species} · {cfg.label}
                  </p>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-0.5">
                  <span className="flex items-center gap-1 text-xs font-display tracking-wider text-foreground">
                    <Diamond className="w-3 h-3" />
                    {p.seizureFine}
                  </span>
                  {insufficient && (
                    <span className="text-[8px] text-destructive font-display tracking-widest uppercase">
                      Insufficient
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Totals */}
        <div className="rounded-xl border border-border/40 bg-background/40 p-3 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground font-display tracking-wider text-[10px] uppercase">Total</span>
            <span className={`flex items-center gap-1 font-display tracking-wider ${canAfford ? 'text-foreground' : 'text-destructive'}`}>
              <Diamond className="w-3 h-3" />
              {total}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground font-display tracking-wider text-[10px] uppercase">Your balance</span>
            <span className="flex items-center gap-1 font-display tracking-wider text-primary">
              <Diamond className="w-3 h-3" />
              {userGems}
            </span>
          </div>
          {!canAfford && total > 0 && (
            <p className="text-[10px] text-destructive text-center pt-1">
              Need {total - userGems} more gems
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="space-y-2">
          <Button
            onClick={handleConfirm}
            disabled={selectedCount === 0 || !canAfford || paying}
            className="w-full font-display tracking-wider gap-2"
          >
            {paying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Pay {total} 💎 — Redeem {selectedCount} pet{selectedCount !== 1 ? 's' : ''}
          </Button>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={paying}
            className="w-full text-xs font-display tracking-wider"
          >
            Cancel
          </Button>
        </div>

        <p className="text-[10px] text-muted-foreground/60 text-center leading-relaxed">
          Need instant rescue? Open a pet individually for the buyout option.
        </p>
      </DialogContent>
    </Dialog>
  );
}

function ReceiptRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground font-display tracking-wider text-[10px] uppercase">{label}</span>
      {children}
    </div>
  );
}
