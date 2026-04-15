import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { GAMES } from "@/lib/games-data";
import { Eye, EyeOff, Star, StarOff, Gamepad2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useState } from "react";
import { Input } from "@/components/ui/input";

export default function GamesTab() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  const { data: hiddenGames, isLoading: hiddenLoading } = useQuery({
    queryKey: ["hidden-games"],
    queryFn: async () => {
      const { data } = await supabase.from("hidden_games").select("game_id");
      return new Set((data ?? []).map(h => h.game_id));
    },
  });

  const { data: featuredGames, isLoading: featuredLoading } = useQuery({
    queryKey: ["featured-games"],
    queryFn: async () => {
      const { data } = await supabase.from("featured_games").select("game_id, sort_order").order("sort_order");
      return new Set((data ?? []).map(f => f.game_id));
    },
  });

  const { data: nsfwGames, isLoading: nsfwLoading } = useQuery({
    queryKey: ["nsfw-games"],
    queryFn: async () => {
      const { data } = await supabase.from("nsfw_games").select("game_id");
      return new Set((data ?? []).map(n => n.game_id));
    },
  });

  const { data: gameStats } = useQuery({
    queryKey: ["admin-game-stats"],
    queryFn: async () => {
      const { data } = await supabase.rpc("get_game_stats");
      return Object.fromEntries((data ?? []).map(g => [g.game_id, g]));
    },
  });

  const toggleHide = useMutation({
    mutationFn: async ({ gameId, hidden }: { gameId: string; hidden: boolean }) => {
      if (hidden) {
        await supabase.from("hidden_games").delete().eq("game_id", gameId);
      } else {
        await supabase.from("hidden_games").insert({ game_id: gameId, hidden_by: user!.id });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hidden-games"] });
      toast.success("Game visibility updated");
    },
    onError: () => toast.error("Failed to update"),
  });

  const toggleFeature = useMutation({
    mutationFn: async ({ gameId, featured }: { gameId: string; featured: boolean }) => {
      if (featured) {
        await supabase.from("featured_games").delete().eq("game_id", gameId);
      } else {
        await supabase.from("featured_games").insert({
          game_id: gameId,
          featured_by: user!.id,
          sort_order: (featuredGames?.size ?? 0) + 1,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["featured-games"] });
      toast.success("Featured status updated");
    },
    onError: () => toast.error("Failed to update"),
  });

  const toggleNsfw = useMutation({
    mutationFn: async ({ gameId, nsfw }: { gameId: string; nsfw: boolean }) => {
      if (nsfw) {
        await supabase.from("nsfw_games").delete().eq("game_id", gameId);
      } else {
        await supabase.from("nsfw_games").insert({ game_id: gameId, flagged_by: user!.id });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["nsfw-games"] });
      toast.success("NSFW status updated");
    },
    onError: () => toast.error("Failed to update"),
  });

  const loading = hiddenLoading || featuredLoading || nsfwLoading;

  const filteredGames = GAMES.filter(g =>
    g.title.toLowerCase().includes(search.toLowerCase()) ||
    g.genre.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <Input
        placeholder="Filter games..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="font-display text-sm"
      />

      {loading ? (
        Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
      ) : (
        <div className="space-y-2">
          {filteredGames.map(game => {
            const isHidden = hiddenGames?.has(game.id) ?? false;
            const isFeatured = featuredGames?.has(game.id) ?? false;
            const isNsfw = nsfwGames?.has(game.id) ?? false;
            const stats = gameStats?.[game.id];
            return (
              <Card key={game.id} className={`gradient-card neon-border ${isHidden ? "opacity-50" : ""}`}>
                <CardContent className="p-3 flex items-center gap-3">
                  <span className="text-xl">{game.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-sm font-bold text-foreground truncate">{game.title}</span>
                      <span className={`text-[10px] font-display tracking-wider px-1.5 py-0.5 rounded border ${
                        game.tier === "ultra" ? "bg-primary/10 border-primary/20 text-primary" :
                        game.tier === "pro" ? "bg-secondary/10 border-secondary/20 text-secondary" :
                        "bg-muted/30 border-border/30 text-muted-foreground"
                      }`}>
                        {game.tier.toUpperCase()}
                      </span>
                      {isHidden && (
                        <span className="text-[10px] font-display tracking-wider px-1.5 py-0.5 rounded border bg-destructive/10 border-destructive/20 text-destructive">
                          HIDDEN
                        </span>
                      )}
                      {isFeatured && (
                        <span className="text-[10px] font-display tracking-wider px-1.5 py-0.5 rounded border bg-primary/10 border-primary/20 text-primary">
                          ⭐ FEATURED
                        </span>
                      )}
                      {isNsfw && (
                        <span className="text-[10px] font-display tracking-wider px-1.5 py-0.5 rounded border bg-orange-500/10 border-orange-500/20 text-orange-500">
                          🔞 +18
                        </span>
                      )}
                    </div>
                    <div className="flex gap-3 text-[10px] font-display text-muted-foreground mt-0.5">
                      <span>{game.genre}</span>
                      {stats && <span>{Number(stats.total_plays).toLocaleString()} plays</span>}
                      {stats?.avg_rating && <span>★ {stats.avg_rating}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title={isFeatured ? "Unfeature" : "Feature"}
                      onClick={() => toggleFeature.mutate({ gameId: game.id, featured: isFeatured })}
                      disabled={toggleFeature.isPending}
                    >
                      {isFeatured ? <StarOff className="h-4 w-4 text-primary" /> : <Star className="h-4 w-4 text-muted-foreground" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title={isHidden ? "Unhide" : "Hide"}
                      onClick={() => toggleHide.mutate({ gameId: game.id, hidden: isHidden })}
                      disabled={toggleHide.isPending}
                    >
                      {isHidden ? <Eye className="h-4 w-4 text-muted-foreground" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title={isNsfw ? "Remove +18" : "Mark +18"}
                      onClick={() => toggleNsfw.mutate({ gameId: game.id, nsfw: isNsfw })}
                      disabled={toggleNsfw.isPending}
                    >
                      <ShieldAlert className={`h-4 w-4 ${isNsfw ? "text-orange-500" : "text-muted-foreground"}`} />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
