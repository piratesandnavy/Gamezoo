import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useSearchParams } from "react-router-dom";
import { LayoutDashboard, Users, Gamepad2, Bug, Shield, Loader2, Wand2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import OverviewTab from "@/components/admin/OverviewTab";
import UsersTab from "@/components/admin/UsersTab";
import GamesTab from "@/components/admin/GamesTab";
import BugsTab from "@/components/admin/BugsTab";
import CommunityGamesTab from "@/components/admin/CommunityGamesTab";

type PendingCounts = {
  pending_community: number;
  pending_bugs: number;
  flagged_games: number;
};

const TABS = [
  { value: "overview", label: "Overview", icon: LayoutDashboard, pendingKey: null },
  { value: "users", label: "Users", icon: Users, pendingKey: null },
  { value: "games", label: "Games", icon: Gamepad2, pendingKey: "flagged_games" },
  { value: "community", label: "Community", icon: Wand2, pendingKey: "pending_community" },
  { value: "bugs", label: "Bugs", icon: Bug, pendingKey: "pending_bugs" },
] as const;

export default function AdminDashboard() {
  const { isAuthenticated, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") ?? "overview";

  const { data: isAdmin, isLoading: roleLoading } = useQuery({
    queryKey: ["admin-role", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .eq("role", "admin")
        .maybeSingle();
      if (error) return false;
      return !!data;
    },
    enabled: isAuthenticated && !!user?.id,
  });

  const { data: pending } = useQuery<PendingCounts>({
    queryKey: ["admin-pending-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_admin_pending_counts" as any);
      if (error) throw error;
      return (data ?? { pending_community: 0, pending_bugs: 0, flagged_games: 0 }) as PendingCounts;
    },
    enabled: !!isAdmin,
    refetchInterval: 60000,
  });

  if (!isAuthenticated) return <Navigate to="/login" />;

  if (roleLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-4rem)] gap-4">
        <Shield className="h-12 w-12 text-destructive" />
        <p className="font-display text-lg tracking-wider text-foreground">ACCESS DENIED</p>
        <p className="text-sm text-muted-foreground">You don't have admin privileges.</p>
      </div>
    );
  }

  return (
    <div className="container max-w-5xl py-6 space-y-4">
      <div className="flex items-center gap-3">
        <Shield className="h-6 w-6 text-primary" />
        <h1 className="font-display text-2xl font-black tracking-wide text-foreground">ADMIN DASHBOARD</h1>
      </div>

      <Tabs
        defaultValue={initialTab}
        onValueChange={val => setSearchParams({ tab: val })}
        className="space-y-4"
      >
        <TabsList className="bg-muted/30 border border-border/30 w-full overflow-x-auto scrollbar-hide justify-start">
          {TABS.map(tab => {
            const count = tab.pendingKey && pending ? pending[tab.pendingKey as keyof PendingCounts] ?? 0 : 0;
            const showPulse = count > 0;
            return (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="font-display text-xs tracking-wider gap-1.5 data-[state=active]:bg-primary/10 data-[state=active]:text-primary relative"
              >
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
                {showPulse && (
                  <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black bg-destructive text-destructive-foreground animate-[admin-blink_1s_ease-in-out_infinite]">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab />
        </TabsContent>
        <TabsContent value="users">
          <UsersTab />
        </TabsContent>
        <TabsContent value="games">
          <GamesTab />
        </TabsContent>
        <TabsContent value="community">
          <CommunityGamesTab />
        </TabsContent>
        <TabsContent value="bugs">
          <BugsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
