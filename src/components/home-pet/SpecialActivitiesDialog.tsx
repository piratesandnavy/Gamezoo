import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Lock, Crown, Star, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

export type SpecialActivityId =
  | 'birthday_party'
  | 'photo_shoot'
  | 'surprise_gift'
  | 'custom_outfit'
  | 'awaken_ritual'
  | 'aura_burst'
  | 'trophy_pose'
  | 'gem_spa'
  | 'card_conjure';

interface ActivityDef {
  id: SpecialActivityId;
  emoji: string;
  label: string;
  detail: string;
  tier: 'pro' | 'ultra';
  /** True if this activity costs gems even for subscribers. */
  costGems?: number;
}

const PRO_PACK: ActivityDef[] = [
  { id: 'birthday_party', emoji: '🎂', label: 'Birthday Party', detail: '+30 happy · unlock sticker', tier: 'pro' },
  { id: 'photo_shoot', emoji: '📸', label: 'Photo Shoot', detail: 'Export PNG postcard', tier: 'pro' },
  { id: 'surprise_gift', emoji: '🎁', label: 'Surprise Gift', detail: 'Random rare mood', tier: 'pro' },
  { id: 'custom_outfit', emoji: '🎨', label: 'Custom Outfit', detail: '3 cosmetic skins', tier: 'pro' },
];

const ULTRA_PACK: ActivityDef[] = [
  { id: 'awaken_ritual', emoji: '✨', label: 'Awaken Ritual', detail: 'Instant rare mood', tier: 'ultra' },
  { id: 'aura_burst', emoji: '🌈', label: 'Aura Burst', detail: 'Mood persists 24h, shareable', tier: 'ultra' },
  { id: 'trophy_pose', emoji: '🏆', label: 'Trophy Pose', detail: 'Animated sticker', tier: 'ultra' },
  { id: 'gem_spa', emoji: '💎', label: 'Gem Spa', detail: '10× stat boost', tier: 'ultra', costGems: 25 },
  { id: 'card_conjure', emoji: '🎴', label: 'Card Conjure', detail: '1 free uncommon / week', tier: 'ultra' },
];

interface SpecialActivitiesDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  tier: 'free' | 'pro' | 'ultra';
  petName: string;
  userGems: number;
  onActivity: (id: SpecialActivityId) => Promise<void> | void;
}

export default function SpecialActivitiesDialog({
  open, onOpenChange, tier, petName, userGems, onActivity,
}: SpecialActivitiesDialogProps) {
  const navigate = useNavigate();
  const [pending, setPending] = useState<SpecialActivityId | null>(null);

  const canUse = (a: ActivityDef): boolean => {
    if (a.tier === 'pro') return tier === 'pro' || tier === 'ultra';
    if (a.tier === 'ultra') return tier === 'ultra';
    return true;
  };

  const handleClick = async (a: ActivityDef) => {
    if (!canUse(a)) {
      navigate('/subscribe');
      onOpenChange(false);
      return;
    }
    if (a.costGems && userGems < a.costGems) {
      toast.error(`Need ${a.costGems - userGems} more gems`);
      return;
    }
    setPending(a.id);
    try {
      await onActivity(a.id);
    } finally {
      setPending(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto scrollbar-hide">
        <DialogHeader>
          <DialogTitle className="font-display tracking-widest text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" /> Special Activities
          </DialogTitle>
        </DialogHeader>

        <p className="text-[10px] text-muted-foreground/80 font-display tracking-wider text-center -mt-2">
          Extra rituals to bond with <span className="text-foreground">{petName}</span>
        </p>

        <PackSection
          title="PRO PACK"
          subtitle="$4.99/mo"
          icon={<Star className="w-3.5 h-3.5 text-primary" />}
          activities={PRO_PACK}
          tier={tier}
          unlocked={tier === 'pro' || tier === 'ultra'}
          pending={pending}
          userGems={userGems}
          onClick={handleClick}
        />

        <PackSection
          title="ULTRA PACK"
          subtitle="$9.99/mo"
          icon={<Crown className="w-3.5 h-3.5 text-neon-yellow" />}
          activities={ULTRA_PACK}
          tier={tier}
          unlocked={tier === 'ultra'}
          pending={pending}
          userGems={userGems}
          onClick={handleClick}
        />

        {tier !== 'ultra' && (
          <Button
            variant="outline"
            onClick={() => { navigate('/subscribe'); onOpenChange(false); }}
            className="w-full font-display tracking-wider gap-2 text-xs border-neon-yellow/40 text-neon-yellow hover:bg-neon-yellow/10"
          >
            <Crown className="w-3.5 h-3.5" />
            Unlock {tier === 'free' ? 'Pro & Ultra' : 'Ultra'}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PackSection({
  title, subtitle, icon, activities, unlocked, pending, userGems, onClick,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  activities: ActivityDef[];
  tier: 'free' | 'pro' | 'ultra';
  unlocked: boolean;
  pending: SpecialActivityId | null;
  userGems: number;
  onClick: (a: ActivityDef) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between border-b border-border/40 pb-1">
        <p className="text-[10px] font-display tracking-widest uppercase text-foreground flex items-center gap-1.5">
          {icon} {title}
        </p>
        <span className="text-[9px] font-display tracking-wider text-muted-foreground">{subtitle}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {activities.map((a) => {
          const isPending = pending === a.id;
          const cantAfford = !!a.costGems && userGems < a.costGems;
          return (
            <button
              key={a.id}
              onClick={() => onClick(a)}
              disabled={isPending || (unlocked && cantAfford)}
              className={`relative rounded-xl border p-2 text-left transition-all ${
                unlocked
                  ? cantAfford
                    ? 'border-border/40 bg-muted/10 opacity-50 cursor-not-allowed'
                    : 'border-primary/30 bg-card/60 hover:border-primary/60 hover:bg-primary/5'
                  : 'border-muted-foreground/20 bg-muted/10 hover:border-neon-yellow/40 cursor-pointer'
              }`}
            >
              <div className="flex items-start gap-2">
                <span className="text-xl shrink-0">{a.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-display tracking-wider text-foreground truncate">
                    {a.label}
                  </p>
                  <p className="text-[9px] text-muted-foreground/80 leading-tight">
                    {a.detail}
                  </p>
                  {a.costGems && (
                    <p className="text-[9px] text-primary font-display tracking-wider mt-0.5">
                      💎 {a.costGems}
                    </p>
                  )}
                </div>
              </div>
              {!unlocked && (
                <span className="absolute top-1 right-1 text-neon-yellow">
                  <Lock className="w-3 h-3" />
                </span>
              )}
              {isPending && (
                <span className="absolute inset-0 rounded-xl bg-background/40 flex items-center justify-center text-[10px] text-muted-foreground">
                  …
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
