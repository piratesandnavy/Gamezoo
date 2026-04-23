import { Trophy, Gift, Users, Target, Diamond, Handshake, Crown } from 'lucide-react';

interface SourceRow {
  icon: React.ElementType;
  label: string;
  detail: string;
  iconClass: string;
}

const SOURCES: SourceRow[] = [
  { icon: Trophy, label: 'Win games', detail: 'Random card drop on victory — rarity scales with score', iconClass: 'text-neon-yellow' },
  { icon: Gift, label: 'Daily Challenge', detail: 'Top-10 finish = guaranteed card', iconClass: 'text-primary' },
  { icon: Users, label: 'Referrals', detail: 'Milestone 3 = uncommon · 10 = rare · 25 = epic', iconClass: 'text-neon-green' },
  { icon: Target, label: 'Achievements', detail: 'First-win-of-game card pack', iconClass: 'text-secondary' },
  { icon: Diamond, label: 'Gem Shop', detail: 'Buy a Mystery Egg pack (50 / 200 / 500 gems)', iconClass: 'text-primary' },
  { icon: Handshake, label: 'Friend Trades (Pro)', detail: 'Gift a card to anyone, once per week', iconClass: 'text-muted-foreground' },
  { icon: Crown, label: 'Ultra Card Packs', detail: 'Monthly guaranteed-rare drop', iconClass: 'text-neon-yellow' },
];

interface CardSourcesPanelProps {
  /** Compact = denser rows, smaller icons. Use inside dialogs. */
  compact?: boolean;
}

export default function CardSourcesPanel({ compact }: CardSourcesPanelProps) {
  return (
    <div className="rounded-xl border border-border/40 bg-muted/20 p-3 space-y-2">
      <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase text-center">
        🎴 How to get animal cards
      </p>
      <div className="space-y-1.5">
        {SOURCES.map(({ icon: Icon, label, detail, iconClass }) => (
          <div key={label} className="flex items-start gap-2">
            <Icon className={`shrink-0 mt-0.5 ${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${iconClass}`} />
            <div className="flex-1 min-w-0">
              <p className={`font-display tracking-wider text-foreground ${compact ? 'text-[10px]' : 'text-xs'}`}>
                {label}
              </p>
              <p className={`text-muted-foreground/80 leading-snug ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
                {detail}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
