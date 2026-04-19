import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { GAMES } from "@/lib/games-data";
import {
  Users, Gamepad2, Gem, TrendingUp, Car, Sparkles, Swords, Crown,
  Heart, Calendar, ShoppingCart, ArrowUp, ArrowDown, RefreshCw, Activity
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Metrics = {
  days: number;
  dau: { current: number; previous: number };
  signups: { current: number; previous: number };
  sessions: { current: number; previous: number };
  gems_spent: number;
  top_games: { game_id: string; sessions: number }[];
  feature_usage: {
    ai_builds: number;
    challenges_created: number;
    paid_conversions: number;
    pet_interactions: number;
    daily_challenge_plays: number;
    gem_purchases: number;
  };
  funnel: { signups: number; played: number; returned: number; paid: number };
  generated_at: string;
};

function pctDelta(cur: number, prev: number) {
  if (prev === 0) return cur > 0 ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 100);
}

function DeltaBadge({ delta }: { delta: number }) {
  if (delta === 0) return <span className="text-[10px] text-muted-foreground">—</span>;
  const positive = delta > 0;
  return (
    <span className={cn(
      "inline-flex items-center gap-0.5 text-[10px] font-display tracking-wider",
      positive ? "text-emerald-400" : "text-destructive"
    )}>
      {positive ? <ArrowUp className="h-2.5 w-2.5" /> : <ArrowDown className="h-2.5 w-2.5" />}
      {Math.abs(delta)}%
    </span>
  );
}

function MetricCard({
  icon: Icon, label, value, delta, loading,
}: {
  icon: any; label: string; value: string; delta?: number; loading: boolean;
}) {
  return (
    <Card className="gradient-card neon-border">
      <CardContent className="p-3 flex items-start gap-2.5">
        <div className="p-1.5 rounded-lg bg-primary/10 shrink-0">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-display tracking-wider text-muted-foreground truncate">{label}</p>
          {loading ? (
            <Skeleton className="h-5 w-12 mt-0.5" />
          ) : (
            <div className="flex items-baseline gap-1.5">
              <p className="text-lg font-black font-display text-foreground">{value}</p>
              {delta !== undefined && <DeltaBadge delta={delta} />}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

const PERIODS = [
  { value: 1, label: "1D" },
  { value: 7, label: "7D" },
  { value: 30, label: "30D" },
] as const;

export default function OverviewTab() {
  const [days, setDays] = useState<number>(7);

  const { data: metrics, isLoading, refetch, isFetching } = useQuery<Metrics>({
    queryKey: ["admin-metrics", days],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_admin_metrics" as any, { days });
      if (error) throw error;
      return data as Metrics;
    },
    refetchInterval: 60000,
  });

  const { data: teslaStats, isLoading: teslaLoading } = useQuery({
    queryKey: ["admin-tesla-retention"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tesla_retention_stats" as any)
        .select("*")
        .single();
      if (error) return { total_tesla_users: 0, day1_retained: 0, day7_retained: 0 };
      return data as unknown as { total_tesla_users: number; day1_retained: number; day7_retained: number };
    },
  });

  const maxPlays = metrics?.top_games?.[0] ? Number(metrics.top_games[0].sessions) : 1;
  const featureMax = metrics ? Math.max(
    1,
    metrics.feature_usage.ai_builds,
    metrics.feature_usage.challenges_created,
    metrics.feature_usage.paid_conversions,
    metrics.feature_usage.pet_interactions,
    metrics.feature_usage.daily_challenge_plays,
    metrics.feature_usage.gem_purchases,
  ) : 1;

  const features = metrics ? [
    { icon: Sparkles, label: "AI BUILDER RUNS", value: metrics.feature_usage.ai_builds, color: "primary" },
    { icon: Swords, label: "CHALLENGES CREATED", value: metrics.feature_usage.challenges_created, color: "primary" },
    { icon: Crown, label: "PRO/ULTRA UPGRADES", value: metrics.feature_usage.paid_conversions, color: "primary" },
    { icon: Heart, label: "PET INTERACTIONS (TODAY)", value: metrics.feature_usage.pet_interactions, color: "primary" },
    { icon: Calendar, label: "DAILY CHALLENGE PLAYS", value: metrics.feature_usage.daily_challenge_plays, color: "primary" },
    { icon: ShoppingCart, label: "GEM PURCHASES", value: metrics.feature_usage.gem_purchases, color: "primary" },
  ] : [];

  return (
    <div className="space-y-4">
      {/* Header: period toggle + refresh */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 bg-muted/30 border border-border/30 rounded-lg p-1">
          {PERIODS.map(p => (
            <button
              key={p.value}
              onClick={() => setDays(p.value)}
              className={cn(
                "px-3 py-1 text-[10px] font-display tracking-wider rounded-md transition-colors",
                days === p.value
                  ? "bg-primary/20 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-[10px] font-display tracking-wider text-muted-foreground">
          <Activity className="h-3 w-3 text-primary animate-pulse" />
          LIVE · auto-refresh 60s
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={cn("h-3 w-3", isFetching && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Top metric cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <MetricCard
          icon={Users}
          label={`DAU (${days}D)`}
          value={metrics?.dau.current?.toLocaleString() ?? "0"}
          delta={metrics ? pctDelta(metrics.dau.current, metrics.dau.previous) : undefined}
          loading={isLoading}
        />
        <MetricCard
          icon={TrendingUp}
          label="NEW SIGNUPS"
          value={metrics?.signups.current?.toLocaleString() ?? "0"}
          delta={metrics ? pctDelta(metrics.signups.current, metrics.signups.previous) : undefined}
          loading={isLoading}
        />
        <MetricCard
          icon={Gamepad2}
          label="SESSIONS"
          value={metrics?.sessions.current?.toLocaleString() ?? "0"}
          delta={metrics ? pctDelta(metrics.sessions.current, metrics.sessions.previous) : undefined}
          loading={isLoading}
        />
        <MetricCard
          icon={Gem}
          label="GEMS SPENT"
          value={metrics?.gems_spent?.toLocaleString() ?? "0"}
          loading={isLoading}
        />
      </div>

      {/* Top games */}
      <Card className="gradient-card neon-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display tracking-wider flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" /> TOP 10 GAMES BY SESSIONS
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-7 w-full" />)
          ) : (metrics?.top_games ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground font-display tracking-wider">No sessions in this period.</p>
          ) : (
            (metrics?.top_games ?? []).map((g, i) => {
              const game = GAMES.find(gm => gm.id === g.game_id);
              const pct = (Number(g.sessions) / maxPlays) * 100;
              return (
                <div key={g.game_id} className="flex items-center gap-3">
                  <span className="text-[10px] font-display text-muted-foreground w-4">{i + 1}</span>
                  <span className="text-xs font-display text-foreground flex-1 truncate">
                    {game?.emoji ?? "🎮"} {game?.title ?? g.game_id}
                  </span>
                  <div className="w-24 sm:w-40 h-1.5 bg-muted/30 rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-[10px] font-display text-muted-foreground w-12 text-right">
                    {Number(g.sessions).toLocaleString()}
                  </span>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Feature adoption */}
      <Card className="gradient-card neon-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display tracking-wider flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" /> FEATURE ADOPTION
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-7 w-full" />)
          ) : (
            features.map(f => {
              const pct = (f.value / featureMax) * 100;
              return (
                <div key={f.label} className="flex items-center gap-3">
                  <f.icon className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="text-[10px] font-display tracking-wider text-foreground flex-1 truncate">
                    {f.label}
                  </span>
                  <div className="w-24 sm:w-40 h-1.5 bg-muted/30 rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-[10px] font-display text-muted-foreground w-12 text-right">
                    {f.value.toLocaleString()}
                  </span>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Funnel */}
      <Card className="gradient-card neon-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display tracking-wider flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" /> CONVERSION FUNNEL ({days}D)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading || !metrics ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: "SIGNUPS", value: metrics.funnel.signups },
                { label: "PLAYED ≥1", value: metrics.funnel.played },
                { label: "RETURNED", value: metrics.funnel.returned },
                { label: "PAID", value: metrics.funnel.paid },
              ].map((step, i, arr) => {
                const base = arr[0].value || 1;
                const pct = Math.round((step.value / base) * 100);
                return (
                  <div key={step.label} className="space-y-1">
                    <p className="text-2xl font-black font-display text-foreground">{step.value}</p>
                    <p className="text-[9px] font-display tracking-wider text-muted-foreground">{step.label}</p>
                    {i > 0 && (
                      <p className="text-[9px] font-display tracking-wider text-primary">{pct}%</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tesla Retention */}
      <Card className="gradient-card neon-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display tracking-wider flex items-center gap-2">
            <Car className="h-4 w-4 text-primary" /> TESLA RETENTION
          </CardTitle>
        </CardHeader>
        <CardContent>
          {teslaLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-black font-display text-foreground">{teslaStats?.total_tesla_users ?? 0}</p>
                <p className="text-[10px] font-display tracking-wider text-muted-foreground">TESLA USERS</p>
              </div>
              <div>
                <p className="text-2xl font-black font-display text-primary">
                  {teslaStats?.total_tesla_users ? Math.round(((teslaStats.day1_retained ?? 0) / teslaStats.total_tesla_users) * 100) : 0}%
                </p>
                <p className="text-[10px] font-display tracking-wider text-muted-foreground">DAY-1 RETAINED</p>
              </div>
              <div>
                <p className="text-2xl font-black font-display text-accent">
                  {teslaStats?.total_tesla_users ? Math.round(((teslaStats.day7_retained ?? 0) / teslaStats.total_tesla_users) * 100) : 0}%
                </p>
                <p className="text-[10px] font-display tracking-wider text-muted-foreground">DAY-7 RETAINED</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
