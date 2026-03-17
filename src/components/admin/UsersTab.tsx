import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Search, Gem, Crown, Minus, Plus, User } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function UsersTab() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const queryClient = useQueryClient();

  // Simple debounce
  const handleSearch = (val: string) => {
    setSearch(val);
    clearTimeout((window as any).__adminUserSearch);
    (window as any).__adminUserSearch = setTimeout(() => setDebouncedSearch(val), 300);
  };

  const { data: users, isLoading } = useQuery({
    queryKey: ["admin-users", debouncedSearch],
    queryFn: async () => {
      let q = supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (debouncedSearch.trim()) {
        q = q.ilike("username", `%${debouncedSearch.trim()}%`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const updateProfile = useMutation({
    mutationFn: async ({ userId, updates }: { userId: string; updates: Record<string, unknown> }) => {
      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success("Profile updated");
    },
    onError: () => toast.error("Failed to update profile"),
  });

  const adjustGems = (userId: string, currentGems: number, delta: number) => {
    const newGems = Math.max(0, currentGems + delta);
    updateProfile.mutate({ userId, updates: { gems: newGems } });
  };

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by username..."
          value={search}
          onChange={e => handleSearch(e.target.value)}
          className="pl-10 font-display text-sm"
        />
      </div>

      {/* User list */}
      {isLoading ? (
        Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
      ) : (
        <div className="space-y-3">
          {(users ?? []).map(u => (
            <Card key={u.id} className="gradient-card neon-border">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-full bg-primary/10">
                    <User className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    {/* Header row */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-sm font-bold text-foreground">{u.username || "—"}</span>
                      <span className={`text-[10px] font-display tracking-wider px-1.5 py-0.5 rounded border ${
                        u.subscription_tier === "ultra" ? "bg-primary/10 border-primary/20 text-primary" :
                        u.subscription_tier === "pro" ? "bg-secondary/10 border-secondary/20 text-secondary" :
                        "bg-muted/30 border-border/30 text-muted-foreground"
                      }`}>
                        {u.subscription_tier?.toUpperCase() ?? "FREE"}
                      </span>
                    </div>

                    {/* Stats row */}
                    <div className="flex flex-wrap gap-3 text-[10px] font-display tracking-wider text-muted-foreground">
                      <span>LVL {u.level}</span>
                      <span>{u.points?.toLocaleString()} pts</span>
                      <span>🔥 {u.streak}</span>
                      <span>Joined {new Date(u.created_at).toLocaleDateString()}</span>
                    </div>

                    {/* Actions row */}
                    <div className="flex items-center gap-4 flex-wrap">
                      {/* Gems adjustment */}
                      <div className="flex items-center gap-1.5">
                        <Gem className="h-3.5 w-3.5 text-primary" />
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => adjustGems(u.user_id, u.gems, -50)}
                          disabled={updateProfile.isPending}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="text-sm font-display font-bold text-foreground min-w-[40px] text-center">
                          {u.gems}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => adjustGems(u.user_id, u.gems, 50)}
                          disabled={updateProfile.isPending}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>

                      {/* Tier selector */}
                      <div className="flex items-center gap-1.5">
                        <Crown className="h-3.5 w-3.5 text-primary" />
                        <Select
                          value={u.subscription_tier ?? "free"}
                          onValueChange={val => updateProfile.mutate({
                            userId: u.user_id,
                            updates: {
                              subscription_tier: val,
                              is_subscribed: val !== "free",
                            },
                          })}
                        >
                          <SelectTrigger className="h-7 w-24 text-[10px] font-display">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="free">Free</SelectItem>
                            <SelectItem value="pro">Pro</SelectItem>
                            <SelectItem value="ultra">Ultra</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {(users ?? []).length === 0 && (
            <p className="text-center text-muted-foreground text-sm py-8">No users found</p>
          )}
        </div>
      )}
    </div>
  );
}
