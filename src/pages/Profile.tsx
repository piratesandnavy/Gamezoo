import GemPurchaseDialog from "@/components/GemPurchaseDialog";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { getRecentGamesFromStorage } from "@/hooks/use-game-session";
import GameCard from "@/components/GameCard";
import { SPECIES } from "@/components/home-pet/species-config";
import PetStickerWidget from "@/components/home-pet/PetStickerWidget";

import { useAuth } from "@/lib/auth-context";
import PixelAnimal from "@/components/collectibles/PixelAnimal";
import { getAnimalById, RARITY_CONFIG } from "@/lib/pixel-animals";
import { Navigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  Crown,
  Pencil,
  X,
  Check,
  Rocket,
  Zap,
  ArrowUpRight,
  Camera,
  Copy,
  Gift,
  Users,
  Gem,
  Star,
  Trophy,
  Sparkles,
  QrCode,
  ShieldCheck,
  CheckCircle,
  Swords,
  Award,
  Diamond,
  ShoppingBag,
  LayoutDashboard,
  LibraryBig,
  Footprints,
  Gauge,
  Activity,
  MessageCircle,
  Flame } from
"lucide-react";
import StatsBar from "@/components/StatsBar";
import ActiveChallenges from "@/components/ActiveChallenges";
import QuestLog from "@/components/onboarding/QuestLog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ACHIEVEMENTS, fetchUserAchievements } from "@/lib/achievements";
import { GAMES } from "@/lib/games-data";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import DuelLadder from "@/components/DuelLadder";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GemShopContent, useGemShopData, RARITY_COLORS as storeRarityColors } from "@/components/GemShop";

const rarityColors: Record<string, string> = {
  common: "bg-muted text-muted-foreground border-border",
  uncommon: "bg-blue-500/10 text-blue-400 border border-blue-500/30",
  rare: "bg-primary/10 text-primary neon-border",
  epic: "bg-secondary/10 text-secondary neon-border-magenta",
  legendary: "bg-accent/10 text-accent border border-accent/30"
};

const achievementIcons: Record<string, React.ElementType> = {
  first_play: Footprints,
  score_100: Star,
  score_500: Flame,
  score_1000: Crown,
  speed_demon: Gauge,
  marathon: Activity
};

const tierConfig: Record<string, {label: string;icon: React.ElementType;next: string | null;nextLabel: string;}> = {
  free: { label: "FREE", icon: Zap, next: "pro", nextLabel: "Upgrade to PRO" },
  pro: { label: "PRO", icon: Rocket, next: "ultra", nextLabel: "Upgrade to ULTRA" },
  ultra: { label: "ULTRA", icon: Rocket, next: null, nextLabel: "" }
};

export default function Profile() {
  const { user, isAuthenticated, loading, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [editUsername, setEditUsername] = useState("");
  const [referralCount, setReferralCount] = useState(0);
  const [claimedMilestones, setClaimedMilestones] = useState<Set<number>>(new Set());
  const [claimingMilestone, setClaimingMilestone] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeChallengeCount, setActiveChallengeCount] = useState(0);
  const [profileTab, setProfileTab] = useState<"overview" | "collection" | "duels">(() => {
    try {
      const t = new URLSearchParams(window.location.search).get("tab");
      return t === "duels" || t === "collection" ? t : "overview";
    } catch { return "overview"; }
  });
  useEffect(() => {
    if (!window.location.hash) return;
    const id = window.location.hash.slice(1);
    let tries = 0;
    const t = window.setInterval(() => {
      const el = document.getElementById(id);
      if (el || ++tries > 20) {
        window.clearInterval(t);
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 150);
    return () => window.clearInterval(t);
  }, []);
  const [missingPet, setMissingPet] = useState<{ name: string; emoji: string; reason: 'seized' | 'donated' } | null>(null);
  const [hatchedCollectibleIds, setHatchedCollectibleIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) { setHatchedCollectibleIds(new Set()); return; }
    supabase.from("home_pets").select("collectible_id").eq("user_id", user.id).then(({ data }) => {
      setHatchedCollectibleIds(new Set((data || []).map((r: any) => r.collectible_id).filter(Boolean)));
    });
  }, [user?.id]);

  useEffect(() => {
    if (!user) { setMissingPet(null); return; }
    const load = async () => {
      const { data } = await supabase
        .from("home_pets")
        .select("name, emoji, seized_at, donated_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data && (data.seized_at || data.donated_at)) {
        setMissingPet({
          name: data.name || "Your pet",
          emoji: data.emoji || "🐾",
          reason: data.donated_at ? "donated" : "seized",
        });
      } else {
        setMissingPet(null);
      }
    };
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [user]);

  const recentGames = useMemo(() => {
    const ids = getRecentGamesFromStorage();
    if (!ids || ids.length === 0) return [];
    return ids
      .slice(0, 6)
      .map((id) => GAMES.find((g) => g.id === id))
      .filter(Boolean) as typeof GAMES;
  }, []);
  const [userAchievements, setUserAchievements] = useState<any[]>([]);
  const [collectibleVisibleCount, setCollectibleVisibleCount] = useState(6);
  const gemShopData = useGemShopData();
  const [showGemStore, setShowGemStore] = useState(false);
  const [petEmoji, setPetEmoji] = useState<{emoji: string;species: string;} | null>(null);
  const [petNeedsAttention, setPetNeedsAttention] = useState(false);
  const [petAttentionColor, setPetAttentionColor] = useState<string | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboard, setLeaderboard] = useState<{username: string;points: number;level: number;avatar_url: string | null;user_id: string;}[]>([]);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [approvedGames, setApprovedGames] = useState<{id: string; title: string; emoji: string}[]>([]);

  const fetchLeaderboard = async () => {
    const { data } = await supabase.rpc("get_points_leaderboard", { _limit: 10 });
    if (data) setLeaderboard(data as any);
    if (user) {
      const { data: rank } = await supabase.rpc("get_my_points_rank");
      setMyRank((rank as number) ?? 1);
    }
  };

  const handleOpenLeaderboard = () => {
    fetchLeaderboard();
    setShowLeaderboard(true);
  };

  // Admin check
  const { data: isAdmin } = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase.
      from("user_roles").
      select("role").
      eq("user_id", user!.id).
      eq("role", "admin").
      maybeSingle();
      return !!data;
    }
  });

  // Check for pending admin actions (new bugs + pending community games)
  const { data: hasPendingAdmin } = useQuery({
    queryKey: ["admin-pending", user?.id],
    enabled: !!isAdmin,
    refetchInterval: 60_000,
    queryFn: async () => {
      const [bugs, games] = await Promise.all([
        supabase.from("bug_reports").select("id", { count: "exact", head: true }).eq("status", "new"),
        supabase.from("community_games").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);
      return ((bugs.count ?? 0) + (games.count ?? 0)) > 0;
    }
  });

  useEffect(() => {
    if (!user) return;
    const loadOrCreatePet = async () => {
      const { data } = await supabase.
      from("home_pets").
      select("emoji, species, nourishment_value, happiness_value, cleanliness_value, rest_value").
      eq("user_id", user.id).
      maybeSingle();

      if (data) {
        setPetEmoji({ emoji: data.emoji, species: data.species });
        const statEntries = [
        { value: data.nourishment_value, color: 'hsl(25 80% 55%)' },
        { value: data.happiness_value, color: 'hsl(45 80% 55%)' },
        { value: data.cleanliness_value, color: 'hsl(195 70% 55%)' },
        { value: data.rest_value, color: 'hsl(270 50% 60%)' }];

        const lowStats = statEntries.filter((s) => (s.value ?? 100) < 25);
        setPetNeedsAttention(lowStats.length > 0);
        if (lowStats.length > 0) {
          // Use the color of the lowest stat
          const lowest = lowStats.reduce((a, b) => (a.value ?? 100) < (b.value ?? 100) ? a : b);
          setPetAttentionColor(lowest.color);
        } else {
          setPetAttentionColor(null);
        }
      } else {
        // Auto-create pet for users without one
        const { ensurePetExists } = await import("@/components/home-pet/create-pet-helper");
        const created = await ensurePetExists(user.id);
        if (created) {
          setPetEmoji({ emoji: created.emoji, species: created.species });
          setPetNeedsAttention(false);
        }
      }
    };
    loadOrCreatePet();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const check = async () => {
      const { count } = await supabase.
      from("challenges").
      select("id", { count: "exact", head: true }).
      or(`challenger_id.eq.${user.id},opponent_id.eq.${user.id}`).
      in("status", ["open", "accepted"]);
      setActiveChallengeCount(count ?? 0);
    };
    check();
  }, [user]);

  const fetchMilestones = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from("referral_milestone_claims").select("milestone_count").eq("user_id", user.id);
    if (data) setClaimedMilestones(new Set(data.map((d) => d.milestone_count)));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    supabase.
    from("referrals").
    select("id", { count: "exact", head: true }).
    eq("referrer_id", user.id).
    then(({ count }) => setReferralCount(count ?? 0));
    fetchMilestones();
    fetchUserAchievements(user.id).then(setUserAchievements);

    // Check for approved games with notify flag
    supabase
      .from("community_games")
      .select("id, title, emoji")
      .eq("creator_id", user.id)
      .eq("status", "approved")
      .eq("notify_on_approve", true)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setApprovedGames(data as any);
        }
      });
  }, [user, fetchMilestones]);

  const handleClaimMilestone = async (milestoneCount: number, reward: string, gemAmount: number) => {
    if (!user || claimingMilestone !== null) return;
    setClaimingMilestone(milestoneCount);
    try {
      const { error } = await supabase.
      from("referral_milestone_claims").
      insert({ user_id: user.id, milestone_count: milestoneCount, reward_text: reward });
      if (error) throw error;
      // Award gems
      if (gemAmount > 0) {
        await supabase.
        from("profiles").
        update({ gems: (user.gems ?? 0) + gemAmount }).
        eq("user_id", user.id);
      }
      setClaimedMilestones((prev) => new Set([...prev, milestoneCount]));
      toast.success(`🎉 Claimed: ${reward}!`);
    } catch {
      toast.error("Failed to claim reward");
    } finally {
      setClaimingMilestone(null);
    }
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image must be under 2MB");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      updateProfile({ avatarUrl: reader.result as string });
      toast.success("Avatar updated!");
    };
    reader.readAsDataURL(file);
  };

  const openProfileSection = (tab: "overview" | "collection" | "duels", sectionId: string) => {
    setProfileTab(tab);
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  };

  if (loading)
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center text-muted-foreground">Loading...</div>);

  if (!isAuthenticated || !user) return <Navigate to="/login" />;

  const startEdit = () => {
    setEditUsername(user.username);
    setEditing(true);
  };

  const saveEdit = async () => {
    await updateProfile({ username: editUsername.trim() || user.username });
    setEditing(false);
    toast.success("Profile updated!");
  };

  const tier = tierConfig[user.subscriptionTier] || tierConfig.free;

  return (
    <div className="min-h-[calc(100vh-4rem)] py-12">
      <div className="container max-w-3xl space-y-8">
        {/* Approved game notifications */}
        {approvedGames.length > 0 && (
          <div className="space-y-2">
            {approvedGames.map((g) => (
              <motion.div
                key={g.id}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-lg border border-primary/30 bg-primary/5 p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg">{g.emoji}</span>
                  <p className="text-sm text-foreground truncate">
                    Your game <span className="font-semibold text-primary">{g.title}</span> is now live!
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link to={`/game/community-${g.id}`}>
                    <Button size="sm" variant="outline" className="font-display text-xs tracking-wider gap-1">
                      <Rocket className="h-3 w-3" /> PLAY
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    onClick={async () => {
                      await supabase
                        .from("community_games")
                        .update({ notify_on_approve: false } as any)
                        .eq("id", g.id);
                      setApprovedGames((prev) => prev.filter((a) => a.id !== g.id));
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl gradient-card neon-border p-6 flex items-center gap-6">
          
          <div className="relative group">
            <div
              onClick={editing ? undefined : handleOpenLeaderboard}
              className={`flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 neon-border text-3xl font-display font-bold text-primary overflow-hidden ${!editing ? "cursor-pointer hover:ring-2 hover:ring-accent/50 transition-all" : ""}`}>
              
              {user.avatarUrl ?
              <img src={user.avatarUrl} alt="Avatar" className="h-full w-full object-cover" /> :

              user.username.charAt(0).toUpperCase()
              }
            </div>
            {editing &&
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 flex items-center justify-center rounded-full bg-background/70 opacity-0 group-hover:opacity-100 transition-opacity">
              
                <Camera className="h-5 w-5 text-primary" />
              </button>
            }
            {!editing



            }
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            {petEmoji &&
            <div
              onClick={() => openProfileSection("collection", "pet-widget-section")}
              className={`absolute -bottom-4 -right-1 h-10 w-10 rounded-full flex items-center justify-center text-xl bg-background border-[3px] z-10 cursor-pointer ${petEmoji.species === "fish" ? "bg-sky-100/20" : ""}`}
              style={{
                "--pet-attn-color": petAttentionColor ?? "hsl(25 80% 55%)",
                borderColor: petNeedsAttention ? "hsl(0 80% 55%)" : petEmoji.species === "fish" ? "rgba(56,189,248,0.4)" : "hsl(var(--border))",
                boxShadow: petNeedsAttention ? "0 0 10px 2px hsl(0 80% 55% / 0.5)" : `0 0 8px 1px ${SPECIES[petEmoji.species]?.frameGlow ?? "rgba(180,180,180,0.3)"}`,
                animation: petNeedsAttention ? "pet-red-flash 1s ease-in-out infinite, pet-bounce 2s ease-in-out infinite" : undefined
              } as React.CSSProperties}
            >
                {(() => {
                const sprite = getAnimalById(petEmoji.species);
                return sprite ?
                <PixelAnimal sprite={sprite} scale={1.2} className="pointer-events-none" /> :
                <span>{petEmoji.emoji}</span>;
              })()}
            </div>
            }
          </div>
          <div className="flex-1 space-y-1">
            {editing ?
            <div className="space-y-2">
                <Input
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                placeholder="Username"
                className="h-8 text-sm bg-background/50" />
              
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveEdit} className="h-7 text-xs font-display tracking-wider">
                    <Check className="h-3 w-3 mr-1" /> SAVE
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(false)} className="h-7 text-xs">
                    <X className="h-3 w-3 mr-1" /> CANCEL
                  </Button>
                </div>
              </div> :

            <>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl font-bold tracking-wide text-foreground">{user.username}</h1>
                  <button onClick={startEdit} className="text-muted-foreground hover:text-primary transition-colors">
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-sm text-muted-foreground">{user.email}</p>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3" /> Joined {new Date(user.joinedAt).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-3 mt-1">
                  {user.isSubscribed && (
                user.subscriptionTier === "ultra" ?
                <Link
                  to="/vip-club"
                  className="flex items-center gap-1 rounded-full bg-secondary/10 neon-border-magenta px-3 py-0.5 text-[10px] font-display text-secondary tracking-widest hover:bg-secondary/20 transition-colors">
                  
                        <Crown className="h-3 w-3" /> VIP LOUNGE
                      </Link> :

                <span className="flex items-center gap-1 rounded-full bg-secondary/10 neon-border-magenta px-3 py-0.5 text-[10px] font-display text-secondary tracking-widest">
                        <Crown className="h-3 w-3" /> {user.subscriptionTier.toUpperCase()}
                      </span>)
                }
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mt-3 pt-3 border-t border-border/30">
                  <div className="flex-1 min-w-0">
                    <p className="font-display text-xs font-bold tracking-widest text-foreground">{tier.label}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {user.subscriptionTier === "free" ?
                    "Free forever" :
                    user.subscriptionTier === "pro" ?
                    "All Pro games + leaderboards" :
                    "All games + VIP Club + early access"}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {tier.next &&
                  <Button
                    asChild
                    size="sm"
                    className="font-display text-[10px] tracking-wider bg-secondary text-secondary-foreground hover:bg-secondary/90 whitespace-nowrap h-7">
                    
                        <Link to="/subscribe">
                          <ArrowUpRight className="h-3 w-3 mr-1" /> {tier.nextLabel}
                        </Link>
                      </Button>
                  }
                    {user.subscriptionTier !== "free" &&
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="font-display text-[10px] tracking-wider whitespace-nowrap h-7">
                    
                        <Link to="/subscribe">MANAGE PLAN</Link>
                      </Button>
                   }
                    {isAdmin &&
                      <Link to="/admin">
                        <Button size="sm" variant="outline" className={`font-display text-[10px] tracking-widest h-7 gap-1 ${hasPendingAdmin ? "animate-[admin-blink_1s_ease-in-out_infinite] border-destructive text-destructive" : "border-destructive/40 text-destructive hover:bg-destructive/10"}`}>
                          <ShieldCheck className="h-3 w-3" /> <span className="hidden min-[400px]:inline">ADMIN</span>
                        </Button>
                      </Link>
                    }
                  </div>
                </div>
              </>
            }
          </div>
        </motion.div>

        {/* Missing pet sticky banner */}
        {missingPet && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="sticky top-16 z-40 -mx-2 sm:mx-0 mb-2 rounded-xl border border-destructive/40 bg-destructive/10 backdrop-blur px-4 py-2 flex items-center gap-3 shadow-[0_0_24px_hsl(var(--destructive)/0.25)]"
          >
            <span className="text-2xl grayscale opacity-70 missing-pet-silhouette">{missingPet.emoji}</span>
            <div className="flex-1 min-w-0">
              <p className="font-display text-xs sm:text-sm tracking-wide text-destructive truncate">
                {missingPet.name} is at the shelter
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground truncate">
                Win a game — or beat a friend (counts as 2 wins) — to bring them home
              </p>
            </div>
            <div className="flex flex-col gap-1 shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => openProfileSection("collection", "pet-widget-section")}
                className="font-display text-[10px] tracking-widest border-destructive/50 text-destructive hover:bg-destructive/20 h-7"
              >
                RESCUE
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => openProfileSection("duels", "challenges-section")}
                className="font-display text-[9px] tracking-widest text-neon-yellow hover:bg-neon-yellow/10 h-6 px-2"
              >
                <Swords className="mr-1 h-3 w-3" /> CHALLENGE
              </Button>
            </div>
          </motion.div>
        )}

        {/* Stats */}
        <StatsBar hideCenterAvatar />

        <Tabs value={profileTab} onValueChange={(value) => setProfileTab(value as "overview" | "collection" | "duels")} className="w-full space-y-6">
          <div className="sticky top-16 z-30 -mx-1 rounded-xl border border-border/50 bg-background/95 p-1 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <TabsList className="grid h-auto w-full grid-cols-3 gap-1 bg-transparent p-0">
              <TabsTrigger
                value="overview"
                className="min-h-11 gap-1.5 px-2 font-display text-[10px] tracking-wider data-[state=active]:bg-primary/15 data-[state=active]:text-primary sm:text-xs"
              >
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                <span>OVERVIEW</span>
              </TabsTrigger>
              <TabsTrigger
                value="collection"
                className="min-h-11 gap-1.5 px-2 font-display text-[10px] tracking-wider data-[state=active]:bg-primary/15 data-[state=active]:text-primary sm:text-xs"
              >
                <LibraryBig className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">COLLECTION</span>
                <span className="hidden sm:inline">COLLECTION & SHOP</span>
              </TabsTrigger>
              <TabsTrigger
                value="duels"
                className="relative min-h-11 gap-1.5 px-2 font-display text-[10px] tracking-wider data-[state=active]:bg-neon-yellow/10 data-[state=active]:text-neon-yellow sm:text-xs"
              >
                <Swords className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">DUELS</span>
                <span className="hidden sm:inline">DUELS & QUESTS</span>
                {activeChallengeCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[9px] text-destructive-foreground">
                    {activeChallengeCount > 9 ? "9+" : activeChallengeCount}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="overview" className="mt-0 space-y-8 focus-visible:outline-none">

        {/* Pet roster & postcards (care lives on the homepage stage) */}
        <div id="pet-widget-section">
          <PetStickerWidget />
        </div>

        {/* Your Path quests */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <QuestLog />
        </motion.div>

        {/* Continue Playing */}
        {recentGames.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18 }}
            className="space-y-3"
          >
            <h2 className="font-display text-lg font-bold tracking-wide text-foreground flex items-center gap-2">
              <Rocket className="h-5 w-5 text-neon-yellow" /> CONTINUE PLAYING
            </h2>
            <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-hide">
              {recentGames.map((game, i) => (
                <div key={game.id} className="w-[260px] sm:w-[280px] snap-start shrink-0">
                  <GameCard game={game} index={i} />
                </div>
              ))}
            </div>
          </motion.div>
        )}


        {/* Achievements */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="space-y-4">
          
          <h2 className="font-display text-lg font-bold tracking-wide text-foreground flex items-center gap-2">
            <Award className="h-5 w-5 text-neon-yellow" />
            ACHIEVEMENTS
            {userAchievements.length > 0 &&
            <span className="text-xs text-muted-foreground font-normal">({userAchievements.length} unlocked)</span>
            }
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {ACHIEVEMENTS.map((a) => {
              const unlocked = userAchievements.some((ua: any) => ua.achievement_key === a.key);
              const AchievementIcon = achievementIcons[a.key] || Award;
              const gameIds = userAchievements.
              filter((ua: any) => ua.achievement_key === a.key).
              map((ua: any) => ua.game_id);
              const gameCount = new Set(gameIds).size;
              return (
                <div
                  key={a.key}
                  className={`rounded-xl p-4 text-center space-y-1 border transition-colors ${
                  unlocked ? "bg-neon-yellow/5 border-neon-yellow/30" : "bg-muted/30 border-border/30 opacity-50"}`
                  }>
                  
                  <AchievementIcon className={`mx-auto h-6 w-6 ${unlocked ? "text-neon-yellow" : "text-muted-foreground"}`} />
                  <p
                    className={`text-sm font-display font-bold tracking-wide ${unlocked ? "text-foreground" : "text-muted-foreground"}`}>
                    
                    {a.label}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{a.description}</p>
                  {unlocked && gameCount > 0 &&
                  <p className="text-[9px] font-display tracking-widest text-neon-yellow">
                      {gameCount} GAME{gameCount > 1 ? "S" : ""}
                    </p>
                  }
                </div>);

            })}
          </div>
        </motion.div>

          </TabsContent>

          <TabsContent value="collection" className="mt-0 space-y-8 focus-visible:outline-none">
        {/* Collectibles & Shop */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-4">
          
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold tracking-wide text-foreground flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              COLLECTIBLES
            </h2>
            <button
              type="button"
              onClick={() => setShowGemStore(true)}
              aria-label="Buy more gems"
              className="flex items-center gap-1 rounded-full bg-neon-yellow/10 border border-neon-yellow/30 px-3 py-1 text-sm font-display text-neon-yellow cursor-pointer"
            >
              <Gem className="h-3.5 w-3.5" />
              {user.gems.toLocaleString()}
            </button>
            <GemPurchaseDialog open={showGemStore} onOpenChange={setShowGemStore} />
          </div>

          <Tabs defaultValue="collection" className="w-full">
            <TabsList className="w-full bg-muted/30 border border-border/30">
              <TabsTrigger
                value="collection"
                className="flex-1 font-display text-[10px] tracking-widest data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
                
                <Diamond className="h-3 w-3 mr-1 inline" /> MY COLLECTION
              </TabsTrigger>
              <TabsTrigger
                value="shop"
                className="flex-1 font-display text-[10px] tracking-widest data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
                
                <ShoppingBag className="h-3 w-3 mr-1" /> SHOP
              </TabsTrigger>
            </TabsList>

            <TabsContent value="collection">
              {(() => {
                const allItems = [
                ...user.collectibles.map((c) => ({
                  id: c.id,
                  icon: c.icon,
                  name: c.name,
                  rarity: c.rarity,
                  gameId: c.gameId,
                  source: "game" as const
                })),
                ...gemShopData.ownedItems.map((i) => ({
                  id: i.id,
                  icon: i.icon,
                  name: i.name,
                  rarity: i.rarity,
                  gameId: "",
                  source: "shop" as const
                }))];

                if (allItems.length === 0) {
                  return (
                    <p className="text-sm text-muted-foreground py-6 text-center">
                      Play games and buy items to grow your collection!
                    </p>);

                }
                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {allItems.slice(0, collectibleVisibleCount).map((c) => {
                        // Check if this is a pixel art welcome gift animal
                        const isPixelAnimal =
                        c.source === "game" &&
                        typeof c.id === "string" &&
                        (c as any).gameId?.startsWith("welcome-gift-");
                        const pixelAnimalId = isPixelAnimal ? (c as any).gameId?.replace("welcome-gift-", "") : null;
                        const pixelSprite = pixelAnimalId ? getAnimalById(pixelAnimalId) : null;

                        const colors =
                        c.source === "shop" ?
                        `${storeRarityColors[c.rarity]?.bg || "bg-muted/20"} border ${storeRarityColors[c.rarity]?.border || "border-border"}` :
                        rarityColors[c.rarity] || rarityColors.common;

                        if (pixelSprite) {
                          const config = RARITY_CONFIG[pixelSprite.rarity];
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                window.dispatchEvent(new CustomEvent("gamezoo:open-awaken", { detail: { collectibleId: c.id } }));
                              }}
                              className="w-full rounded-xl p-3 text-center space-y-1 border overflow-hidden transition-transform hover:scale-[1.03]"
                              style={{
                                background: `linear-gradient(145deg, ${config.bgFrom}, ${config.bgTo})`,
                                borderColor: config.borderColor,
                                boxShadow: `0 0 12px ${config.glowColor}`
                              }}>
                              
                              
                              <div className="flex justify-center">
                                <PixelAnimal sprite={pixelSprite} scale={2.5} />
                              </div>
                              <p className="text-sm font-medium" style={{ color: config.textColor }}>
                                {pixelSprite.name}
                              </p>
                              <p
                                className="text-[10px] font-display tracking-widest uppercase"
                                style={{ color: config.color }}>
                                
                                {config.label}
                              </p>
                              <p className="text-[9px] font-display tracking-widest uppercase text-primary">
                                {hatchedCollectibleIds.has(String(c.id)) ? "Active Champion" : "Tap to awaken"}
                              </p>
                            </button>);

                        }

                        return (
                          <div key={c.id} className={`rounded-xl p-4 text-center space-y-1 ${colors}`}>
                            <span className="text-3xl">{c.icon}</span>
                            <p className="text-sm font-medium">{c.name}</p>
                            <p className="text-[10px] font-display tracking-widest uppercase opacity-70">{c.rarity}</p>
                          </div>);

                      })}
                    </div>
                    {allItems.length > collectibleVisibleCount &&
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCollectibleVisibleCount((prev) => prev + 6)}
                      className="w-full font-display text-[10px] tracking-widest border-border/40 text-muted-foreground hover:text-foreground">
                      
                        Show more items ({allItems.length - collectibleVisibleCount} remaining)
                      </Button>
                    }
                  </div>);

              })()}
            </TabsContent>

            <TabsContent value="shop">
              <GemShopContent sharedData={gemShopData} />
            </TabsContent>
          </Tabs>
        </motion.div>

          </TabsContent>

          <TabsContent value="duels" className="mt-0 space-y-8 focus-visible:outline-none">
         <DuelLadder />
         <motion.div
          id="challenges-section"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="space-y-3">
          
          <h2 className="font-display text-lg font-bold tracking-wide text-foreground flex items-center gap-2">
            <Swords className="h-5 w-5 text-neon-yellow" /> CHALLENGES
            {activeChallengeCount > 0 && <span className="h-3 w-3 rounded-full bg-destructive animate-pulse" />}
          </h2>
          <div className="rounded-2xl gradient-card neon-border p-4">
            <ActiveChallenges />
          </div>
        </motion.div>

        {/* Invite Friends */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-2xl overflow-hidden">
          
          {/* Hero banner */}
          <div className="relative bg-gradient-to-br from-accent/30 via-secondary/20 to-primary/20 border border-accent/30 rounded-2xl p-6 sm:p-8 space-y-6">
            {/* Floating decorations */}
            <motion.div
              animate={{ y: [-4, 4, -4], rotate: [0, 10, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="absolute top-4 right-6 text-neon-yellow text-2xl opacity-60">
              
              <Sparkles className="h-6 w-6" />
            </motion.div>
            <motion.div
              animate={{ y: [3, -3, 3], rotate: [0, -8, 0] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              className="absolute top-12 right-16 text-secondary text-lg opacity-50">
              
              <Gift className="h-5 w-5" />
            </motion.div>
            <motion.div
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 1 }}
              className="absolute bottom-6 right-8 text-primary text-xl opacity-40">
              
              <Gem className="h-5 w-5" />
            </motion.div>

            {/* Header */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/20 border border-accent/40">
                  <Users className="h-5 w-5 text-accent" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold tracking-wider text-foreground flex items-center gap-2">
                    INVITE FRIENDS
                  </h2>
                  <p className="text-xs text-muted-foreground">Every friend = free rewards for both of you</p>
                </div>
              </div>
            </div>

            {/* Reward tiers */}
            <div className="grid grid-cols-3 sm:grid-cols-7 gap-1.5">
              {[
              {
                count: 1,
                reward: "50 💎",
                gems: 50,
                icon: Gem,
                color: "text-neon-yellow",
                bg: "bg-neon-yellow/10 border-neon-yellow/30"
              },
              {
                count: 3,
                reward: "Badge",
                gems: 0,
                icon: ShieldCheck,
                color: "text-primary",
                bg: "bg-primary/10 border-primary/30"
              },
              {
                count: 5,
                reward: "500 💎",
                gems: 500,
                icon: Sparkles,
                color: "text-secondary",
                bg: "bg-secondary/10 border-secondary/30"
              },
              {
                count: 10,
                reward: "1K 💎",
                gems: 1000,
                icon: Gem,
                color: "text-neon-green",
                bg: "bg-neon-green/10 border-neon-green/30"
              },
              {
                count: 25,
                reward: "5K 💎",
                gems: 5000,
                icon: Sparkles,
                color: "text-neon-yellow",
                bg: "bg-neon-yellow/10 border-neon-yellow/30"
              },
              {
                count: 50,
                reward: "15K 💎",
                gems: 15000,
                icon: Trophy,
                color: "text-accent",
                bg: "bg-accent/10 border-accent/30"
              },
              {
                count: 100,
                reward: "50K 💎",
                gems: 50000,
                icon: Crown,
                color: "text-secondary",
                bg: "bg-secondary/10 border-secondary/30"
              }].
              map((tier, i) => {
                const isClaimed = claimedMilestones.has(tier.count);
                const canClaim = referralCount >= tier.count && !isClaimed;
                return (
                  <motion.div
                    key={tier.count}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 + i * 0.05 }}
                    className={`rounded-lg border p-2 text-center space-y-0.5 relative overflow-hidden ${
                    isClaimed ?
                    "bg-neon-green/10 border-neon-green/40" :
                    canClaim ?
                    `${tier.bg} ring-2 ring-neon-green/50` :
                    tier.bg}`
                    }>
                    
                    {isClaimed && <CheckCircle className="h-3 w-3 text-neon-green absolute top-0.5 right-0.5" />}
                    <p className="font-display text-[9px] tracking-widest text-muted-foreground">{tier.count}</p>
                    <p
                      className={`font-display text-[10px] tracking-wider font-bold ${isClaimed ? "text-neon-green" : tier.color}`}>
                      
                      {tier.reward}
                    </p>
                    {canClaim &&
                    <button
                      onClick={() => handleClaimMilestone(tier.count, tier.reward, tier.gems)}
                      disabled={claimingMilestone !== null}
                      className="w-full rounded bg-neon-green/20 border border-neon-green/40 px-1 py-0.5 font-display text-[8px] tracking-widest text-neon-green hover:bg-neon-green/30 transition-colors disabled:opacity-50">
                      
                        {claimingMilestone === tier.count ? "..." : "CLAIM"}
                      </button>
                    }
                  </motion.div>);

              })}
            </div>

            {/* Referral link */}
            <div className="space-y-3">
              <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">
                Your unique invite link
              </p>
              <div className="flex gap-2">
                <div className="flex-1 rounded-lg bg-background/60 border border-border/40 px-4 py-2.5 text-sm text-muted-foreground font-mono truncate">
                  www.gamezoo.app/invite/{user.username}
                </div>
                <Button
                  onClick={() => {
                    navigator.clipboard.writeText(`https://www.gamezoo.app/invite/${user.username}`);
                    toast.success("Link copied! Share it with friends 🎉");
                  }}
                  className="font-display text-xs tracking-wider shrink-0 bg-accent hover:bg-accent/90 text-accent-foreground">
                  
                  <Copy className="h-4 w-4 mr-1" /> COPY
                </Button>
              </div>
            </div>

            {/* Share buttons */}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="font-display text-[10px] tracking-wider border-border/40"
                onClick={() => {
                  window.open(
                    `https://twitter.com/intent/tweet?text=${encodeURIComponent(`🎮 Join me on GameZoo! Play games, earn gems, and collect epic rewards. Use my link: https://www.gamezoo.app/invite/${user.username}`)}`,
                    "_blank"
                  );
                }}>
                
                𝕏 SHARE ON X
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="font-display text-[10px] tracking-wider border-border/40"
                onClick={() => {
                  window.open(
                    `https://wa.me/?text=${encodeURIComponent(`🎮 Join me on GameZoo and we both get FREE gems! https://www.gamezoo.app/invite/${user.username}`)}`,
                    "_blank"
                  );
                }}>
                
                <MessageCircle className="mr-1 h-3 w-3" /> WHATSAPP
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="font-display text-[10px] tracking-wider border-border/40"
                onClick={() => {
                  navigator.clipboard.writeText(`https://www.gamezoo.app/invite/${user.username}`);
                  toast.success("Link copied!");
                }}>
                
                <Copy className="h-3 w-3 mr-1" /> COPY LINK
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="font-display text-[10px] tracking-wider border-border/40"
                onClick={() => {
                  const url = `https://www.gamezoo.app/invite/${user.username}`;
                  window.open(
                    `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`,
                    "_blank"
                  );
                }}>
                
                <QrCode className="h-3 w-3 mr-1" /> QR CODE
              </Button>
            </div>

            {/* Progress bar */}
            {(() => {
              const milestones = [1, 3, 5, 10, 25, 50, 100];
              const nextMilestone = milestones.find((m) => referralCount < m) ?? 100;
              const prevMilestone = milestones[milestones.indexOf(nextMilestone) - 1] ?? 0;
              const allClaimed = referralCount >= 100;
              const progress = allClaimed ?
              100 :
              (referralCount - prevMilestone) / (nextMilestone - prevMilestone) * 100;
              return (
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display tracking-wider text-muted-foreground">
                      {referralCount} / {nextMilestone} FRIENDS INVITED
                    </span>
                    <span className="font-display tracking-wider text-accent flex items-center gap-1">
                      <Star className="h-3 w-3" /> {allClaimed ? "ALL REWARDS UNLOCKED!" : "NEXT REWARD"}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted/50 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                      transition={{ delay: 0.8, duration: 0.6 }}
                      className="h-full rounded-full bg-gradient-to-r from-accent via-secondary to-primary" />
                    
                  </div>
                </div>);

            })()}
          </div>
        </motion.div>
          </TabsContent>
        </Tabs>
      </div>
      {/* Global Leaderboard Dialog */}
      <Dialog open={showLeaderboard} onOpenChange={setShowLeaderboard}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto themed-scrollbar bg-background border-accent/30">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-foreground flex items-center gap-2">
              <Crown className="h-6 w-6 text-accent" /> Global Leaderboard
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-1">
            {leaderboard.map((entry, idx) => {
              const isMe = entry.user_id === user?.id;
              const rankEmoji = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : null;
              return (
                <motion.div
                  key={entry.user_id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${isMe ? "bg-accent/15 border border-accent/40" : "bg-muted/30"}`}>
                  
                  <span className="font-display text-sm font-bold w-7 text-center shrink-0 text-muted-foreground">
                    {rankEmoji || `#${idx + 1}`}
                  </span>
                  <div className="w-8 h-8 rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden shrink-0">
                    {entry.avatar_url ?
                    <img src={entry.avatar_url} alt="" className="w-full h-full object-cover" /> :

                    <span className="text-xs font-bold text-muted-foreground">{entry.username?.[0]?.toUpperCase() || "?"}</span>
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-display text-sm truncate ${isMe ? "text-accent font-bold" : "text-foreground"}`}>
                        {entry.username}
                      </span>
                      {isMe &&
                      <span className="text-[9px] font-display bg-accent/20 text-accent px-1.5 py-0.5 rounded-full tracking-wider shrink-0">YOU</span>
                      }
                    </div>
                    <p className="text-[11px] text-muted-foreground">Lvl {entry.level}</p>
                  </div>
                  <span className="font-display text-sm font-bold text-primary shrink-0">
                    {entry.points.toLocaleString()} pts
                  </span>
                </motion.div>);

            })}
          </div>
          {myRank && myRank > 10 && user &&
          <div className="mt-3 border-t border-border/30 pt-3">
              <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 bg-accent/15 border border-accent/40">
                <span className="font-display text-sm font-bold w-7 text-center shrink-0 text-accent">#{myRank}</span>
                <div className="w-8 h-8 rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden shrink-0">
                  {user.avatarUrl ?
                <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" /> :

                <span className="text-xs font-bold text-muted-foreground">{user.username?.[0]?.toUpperCase() || "?"}</span>
                }
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm text-accent font-bold truncate">{user.username}</span>
                    <span className="text-[9px] font-display bg-accent/20 text-accent px-1.5 py-0.5 rounded-full tracking-wider shrink-0">YOU</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">Lvl {user.level}</p>
                </div>
                <span className="font-display text-sm font-bold text-primary shrink-0">{user.points.toLocaleString()} pts</span>
              </div>
            </div>
          }
        </DialogContent>
      </Dialog>
    </div>);

}