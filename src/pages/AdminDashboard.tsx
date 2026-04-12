import { useState } from "react";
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

const TABS = [
  { value: "overview", label: "Overview", icon: LayoutDashboard },
  { value: "users", label: "Users", icon: Users },
  { value: "games", label: "Games", icon: Gamepad2 },
  { value: "community", label: "Community", icon: Wand2 },
  { value: "bugs", label: "Bugs", icon: Bug },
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
          {TABS.map(tab => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="font-display text-xs tracking-wider gap-1.5 data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </TabsTrigger>
          ))}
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
