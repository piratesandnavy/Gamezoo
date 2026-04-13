import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { GAMES } from "@/lib/games-data";
import { Users, Gamepad2, Gem, Crown, TrendingUp, Car } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function MetricCard({ icon: Icon, label, value, loading }: { icon: any; label: string; value: string; loading: boolean }) {
  return (
    <Card className="gradient-card neon-border">
      <CardContent className="p-4 flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-[10px] font-display tracking-wider text-muted-foreground">{label}</p>
          {loading ? <Skeleton className="h-6 w-16 mt-0.5" /> : (
            <p className="text-xl font-black font-display text-foreground">{value}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function OverviewTab() { // v2
  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ["admin-metrics"],
    queryFn: async () => {
      const [profilesRes, sessionsRes, subsRes] = await Promise.all([
        supabase.from("profiles").select("gems", { count: "exact" }),
        supabase.from("game_sessions").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_subscribed", true),
      ]);
      const totalGems = (profilesRes.data ?? []).reduce((s, p) => s + (p.gems ?? 0), 0);
      return {
        totalUsers: profilesRes.count ?? 0,
        totalSessions: sessionsRes.count ?? 0,
        totalGems,
        subscribers: subsRes.count ?? 0,
      };
    },
  });

  const { data: gameStats, isLoading: statsLoading } = useQuery({
    queryKey: ["admin-game-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_game_stats");
      if (error) throw error;
      const arr = Array.isArray(data) ? data : [];
      return arr
        .sort((a, b) => Number(b.total_plays) - Number(a.total_plays))
        .slice(0, 5);
    },
  });

  const { data: recentSessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ["admin-recent-sessions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("game_sessions")
        .select("id, game_id, score, played_at, user_id")
        .order("played_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      // Fetch usernames for these sessions
      const userIds = [...new Set((data ?? []).map(s => s.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, username")
        .in("user_id", userIds);
      const nameMap = Object.fromEntries((profiles ?? []).map(p => [p.user_id, p.username]));
      return (data ?? []).map(s => ({
        ...s,
        username: nameMap[s.user_id] ?? "Unknown",
        gameTitle: GAMES.find(g => g.id === s.game_id)?.title ?? s.game_id,
      }));
    },
  });

  const maxPlays = gameStats?.[0] ? Number(gameStats[0].total_plays) : 1;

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

  return (
    <div className="space-y-6">
      {/* Metric cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard icon={Users} label="TOTAL USERS" value={metrics?.totalUsers?.toLocaleString() ?? "0"} loading={metricsLoading} />
        <MetricCard icon={Gamepad2} label="TOTAL SESSIONS" value={metrics?.totalSessions?.toLocaleString() ?? "0"} loading={metricsLoading} />
        <MetricCard icon={Gem} label="GEMS IN CIRCULATION" value={metrics?.totalGems?.toLocaleString() ?? "0"} loading={metricsLoading} />
        <MetricCard icon={Crown} label="SUBSCRIBERS" value={metrics?.subscribers?.toLocaleString() ?? "0"} loading={metricsLoading} />
      </div>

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

      {/* Top 5 games */}
      <Card className="gradient-card neon-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display tracking-wider flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" /> TOP GAMES BY PLAYS
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {statsLoading ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)
          ) : (
            (Array.isArray(gameStats) ? gameStats : []).map((g, i) => {
              const game = GAMES.find(gm => gm.id === g.game_id);
              const pct = (Number(g.total_plays) / maxPlays) * 100;
              return (
                <div key={g.game_id} className="flex items-center gap-3">
                  <span className="text-xs font-display text-muted-foreground w-4">{i + 1}</span>
                  <span className="text-sm font-display text-foreground flex-1 truncate">
                    {game?.emoji} {game?.title ?? g.game_id}
                  </span>
                  <div className="w-32 h-2 bg-muted/30 rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs font-display text-muted-foreground w-12 text-right">
                    {Number(g.total_plays).toLocaleString()}
                  </span>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Recent activity */}
      <Card className="gradient-card neon-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display tracking-wider">RECENT ACTIVITY</CardTitle>
        </CardHeader>
        <CardContent>
          {sessionsLoading ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-6 w-full mb-2" />)
          ) : (
            <div className="space-y-1.5">
              {(recentSessions ?? []).map(s => (
                <div key={s.id} className="flex items-center gap-2 text-xs font-display">
                  <span className="text-foreground truncate max-w-[100px]">{s.username}</span>
                  <span className="text-muted-foreground">played</span>
                  <span className="text-primary truncate max-w-[120px]">{s.gameTitle}</span>
                  <span className="text-muted-foreground ml-auto">Score: {s.score}</span>
                  <span className="text-muted-foreground/60 text-[10px]">
                    {new Date(s.played_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
