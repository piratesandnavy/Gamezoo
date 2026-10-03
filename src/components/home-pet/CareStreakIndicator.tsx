import { Check, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

type CareStreakIndicatorProps = {
  streak: number;
  stage?: string | null;
  lastCareDay?: string | null;
  className?: string;
  showTrack?: boolean;
};

function localDay(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function CareStreakIndicator({
  streak,
  stage,
  lastCareDay,
  className,
  showTrack = false,
}: CareStreakIndicatorProps) {
  const bonded = stage === 'bonded';
  const activeStreak = lastCareDay && lastCareDay !== localDay() && lastCareDay !== localDay(-1) ? 0 : streak;
  const progress = Math.min(7, Math.max(0, activeStreak));
  const caredToday = lastCareDay === localDay();
  const headline = bonded ? `${Math.max(streak, 7)}D BONDED` : `${progress}/7 CARE STREAK`;

  const track = (
    <div className="flex items-center gap-1" aria-label={`${progress} of 7 care days complete`}>
      {Array.from({ length: 7 }, (_, index) => (
        <span
          key={index}
          className={cn(
            'h-1.5 flex-1 rounded-full border transition-colors',
            index < progress
              ? 'border-neon-yellow/70 bg-neon-yellow shadow-[0_0_6px_hsl(var(--neon-yellow)/0.5)]'
              : 'border-border/60 bg-muted/40',
          )}
        />
      ))}
    </div>
  );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className={cn(
            'h-auto rounded-full border border-neon-yellow/40 bg-neon-yellow/10 px-3 py-1.5 text-neon-yellow shadow-[0_0_14px_hsl(var(--neon-yellow)/0.12)] hover:bg-neon-yellow/15 hover:text-neon-yellow',
            showTrack && 'min-w-44 flex-col items-stretch gap-1.5 rounded-lg px-3 py-2',
            className,
          )}
          aria-label={`${headline}. Open care streak details`}
        >
          <span className="flex items-center justify-center gap-1.5 font-display text-[10px] tracking-widest sm:text-xs">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            {headline}
            {caredToday && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
          {showTrack && track}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 border-neon-yellow/30 bg-card" align="center">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-xs tracking-widest text-neon-yellow">PATH TO BONDED</p>
            <span className="font-display text-xs text-foreground">{bonded ? 'UNLOCKED' : `${progress}/7 DAYS`}</span>
          </div>
          {track}
          <p className="text-xs leading-relaxed text-muted-foreground">
            {bonded
              ? 'Bonded unlocked: slower care decay, 2 gems per exhibit hour, and a 20% duel prize bonus.'
              : caredToday
                ? `Today is secured. Care again tomorrow for ${Math.max(0, 7 - progress)} more day${7 - progress === 1 ? '' : 's'} to evolve.`
                : 'Feed, pet, wash, or rest once today. Care on 7 consecutive days to evolve to Bonded.'}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}