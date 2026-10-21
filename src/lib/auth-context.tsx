import { claimAvatarBounty } from "@/lib/avatar-bounty";
import { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { rollRandomAnimal, type PixelAnimalSprite } from "@/lib/pixel-animals";

export interface Collectible {
  id: string;
  name: string;
  icon: string;
  rarity: "common" | "uncommon" | "rare" | "epic" | "legendary";
  gameId: string;
  earnedAt: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  avatarUrl: string;
  points: number;
  gems: number;
  streak: number;
  level: number;
  isSubscribed: boolean;
  subscriptionTier: "free" | "pro" | "ultra";
  collectibles: Collectible[];
  joinedAt: string;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<string | null>;
  signup: (email: string, username: string, password: string) => Promise<string | null>;
  loginWithGoogle: () => Promise<string | null>;
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<Pick<UserProfile, "username" | "avatarUrl">>) => Promise<void>;
  refreshProfile: () => Promise<void>;
  pendingReveal: PixelAnimalSprite | null;
  clearReveal: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const PROFILE_CACHE_KEY = "gamezoo_cached_profile";

function cacheProfile(profile: UserProfile) {
  try {
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
  } catch {}
}

function loadCachedProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearCachedProfile() {
  try {
    localStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {}
}

function seedProfile(authUser: User): UserProfile {
  const cached = loadCachedProfile();
  if (cached && cached.id === authUser.id) return cached;
  const meta = (authUser.user_metadata || {}) as Record<string, any>;
  return {
    id: authUser.id,
    username: meta.username || meta.full_name || authUser.email?.split("@")[0] || "Player",
    email: authUser.email || "",
    avatarUrl: meta.avatar_url || "",
    points: 0, gems: 0, streak: 0, level: 1,
    isSubscribed: false, subscriptionTier: "free",
    collectibles: [], joinedAt: authUser.created_at,
  };
}

async function fetchProfile(authUser: User): Promise<UserProfile> {
  const [{ data: profile }, { data: collectibles }] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", authUser.id).single(),
    supabase.from("collectibles").select("*").eq("user_id", authUser.id),
  ]);

  // One-time migration: move legacy base64 avatars into storage.
  if (profile?.avatar_url?.startsWith("data:")) {
    const legacy = profile.avatar_url;
    import("@/lib/avatar-upload")
      .then(({ uploadAvatar }) => uploadAvatar(authUser.id, legacy))
      .then((url) => supabase.from("profiles").update({ avatar_url: url }).eq("user_id", authUser.id))
      .catch(() => {});
  }

  return {
    id: authUser.id,
    username: profile?.username || authUser.email?.split("@")[0] || "Player",
    email: authUser.email || "",
    avatarUrl: profile?.avatar_url || "",
    points: profile?.points || 0,
    gems: (profile as any)?.gems ?? 50,
    streak: profile?.streak || 0,
    level: profile?.level || 1,
    isSubscribed: profile?.is_subscribed || false,
    subscriptionTier: (profile?.subscription_tier as "free" | "pro" | "ultra") || "free",
    collectibles: (collectibles || []).map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      rarity: c.rarity as Collectible["rarity"],
      gameId: c.game_id,
      earnedAt: c.earned_at,
    })),
    joinedAt: profile?.created_at || authUser.created_at,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // Strategy 4: Hydrate instantly from cached profile
  const [user, setUser] = useState<UserProfile | null>(() => loadCachedProfile());
  const [loading, setLoading] = useState(true);
  const [pendingReveal, setPendingReveal] = useState<PixelAnimalSprite | null>(null);

  const clearReveal = () => setPendingReveal(null);

  /** Existing accounts: move a pet hatched while signed out into the habitat (or collection if full). */
  const migrateGuestPetToExisting = async (userId: string) => {
    const { readGuestPet, guestPetSprite, clearGuestPet } = await import("@/lib/guest-pet");
    const guest = readGuestPet();
    const sprite = guestPetSprite(guest);
    if (!guest || !sprite) return;
    // Lock so INITIAL_SESSION + SIGNED_IN can't transfer the same pet twice.
    if ((window as any).__gzGuestMigrating) return;
    (window as any).__gzGuestMigrating = true;
    try { await doMigrate(userId, guest, sprite, clearGuestPet); }
    finally { (window as any).__gzGuestMigrating = false; }
  };

  const doMigrate = async (
    userId: string,
    guest: import("@/lib/guest-pet").GuestPet,
    sprite: PixelAnimalSprite,
    clearGuestPet: () => void,
  ) => {
    const petName = guest.named ? guest.name : sprite.name;
    const { data: col, error } = await supabase.from("collectibles").insert({
      user_id: userId,
      name: petName,
      icon: sprite.emoji,
      rarity: sprite.rarity,
      game_id: `guest-hatch-${sprite.id}`,
    }).select("id").single();
    if (error || !col) return;
    clearGuestPet();

    // Try to place the pet into the habitat (free — it was earned in play).
    let placement: "active" | "habitat" | "collection" = "collection";
    try {
      const [{ data: profile }, { data: pets }] = await Promise.all([
        supabase.from("profiles").select("subscription_tier").eq("user_id", userId).maybeSingle(),
        supabase.from("home_pets").select("id").eq("user_id", userId),
      ]);
      const tier = (profile?.subscription_tier as string) || "free";
      const limit = tier === "ultra" ? Infinity : tier === "pro" ? 5 : 2;
      const count = pets?.length ?? 0;
      if (count < limit) {
        const isActive = count === 0;
        const { error: petErr } = await supabase.from("home_pets").insert({
          user_id: userId,
          species: sprite.id,
          emoji: sprite.emoji,
          rarity: sprite.rarity,
          collectible_id: col.id,
          name: guest.named ? guest.name : null,
          naming_complete: guest.named,
          is_active: isActive,
          stage: "awake",
          ...(guest.mutationTraits ? { mutation_traits: guest.mutationTraits } : {}),
        });
        if (!petErr) placement = isActive ? "active" : "habitat";
      }
    } catch { /* stays in collection */ }

    const { toast } = await import("sonner");
    if (placement === "active") {
      toast.success(`✨ ${petName} is now your active companion!`);
    } else if (placement === "habitat") {
      toast.success(`✨ ${petName} joined your habitat!`, {
        description: "Switch to them anytime from your habitat strip.",
      });
    } else {
      toast.success(`📦 ${petName} saved to your Collection!`, {
        description: "Free a habitat slot or upgrade to bring them home.",
      });
    }
    queryClient.invalidateQueries();
    window.dispatchEvent(new CustomEvent("gamezoo:pet-hatched"));
  };

  const grantWelcomeGift = async (userId: string) => {
    // Hardened idempotency: check the dedicated audit log first.
    // Even if the collectibles table was somehow cleared, the log
    // ensures we never grant twice.
    const { data: logRow } = await supabase
      .from("welcome_gift_log" as any)
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    if (logRow) { await migrateGuestPetToExisting(userId); return; }

    // Belt-and-suspenders: skip if any collectible already exists.
    const { data: existing } = await supabase
      .from("collectibles")
      .select("id")
      .eq("user_id", userId)
      .limit(1);

    if (existing && existing.length > 0) {
      // Backfill log so we never re-check.
      await supabase
        .from("welcome_gift_log" as any)
        .insert({ user_id: userId, collectible_id: (existing[0] as any).id });
      await migrateGuestPetToExisting(userId);
      return;
    }

    // A guest who already earned a starter pet keeps it on sign-up.
    const { readGuestPet, guestPetSprite, clearGuestPet } = await import("@/lib/guest-pet");
    const guest = readGuestPet();
    const guestSprite = guestPetSprite(guest);
    const animal = guestSprite ?? rollRandomAnimal();
    const { data: insertedCol, error } = await supabase
      .from("collectibles")
      .insert({
        user_id: userId,
        name: guest?.named ? guest.name : animal.name,
        icon: animal.emoji,
        rarity: animal.rarity,
        game_id: `welcome-gift-${animal.id}`,
      })
      .select("id")
      .single();

    if (!error && insertedCol) {
      // Record exactly-once grant in the audit log.
      await supabase
        .from("welcome_gift_log" as any)
        .insert({ user_id: userId, collectible_id: insertedCol.id });
      clearGuestPet();
      if (guestSprite && guest?.named) {
        const { ensurePetExists } = await import("@/components/home-pet/create-pet-helper");
        const pet = await ensurePetExists(userId);
        if (pet?.id) await supabase.from("home_pets").update({ name: guest.name, naming_complete: true, ...(guest.mutationTraits ? { mutation_traits: guest.mutationTraits } : {}) }).eq("id", pet.id);
        window.dispatchEvent(new CustomEvent("gamezoo:pet-hatched"));
      } else {
        setPendingReveal(animal);
      }
    }
  };

  useEffect(() => {
    // Strategy 1: Single source of truth — onAuthStateChange only.
    // It fires INITIAL_SESSION on mount, covering the initial load.
    // No separate getSession() call to race against it.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        const authUser = session.user;
        // Instant: show signed-in state right away from session/cache.
        setUser((prev) => (prev && prev.id === authUser.id ? prev : seedProfile(authUser)));
        // Use setTimeout to avoid potential Supabase deadlock during callback
        setTimeout(async () => {
          if (event === "INITIAL_SESSION") {
            // Restored session (e.g. OAuth redirect) with a device guest pet waiting.
            migrateGuestPetToExisting(authUser.id).catch(() => {});
          }
          if (event === "SIGNED_IN") {
            // Non-blocking side tasks: referral, welcome gift, quest.
            (async () => {
              try {
                const referrer = localStorage.getItem("gamezoo_referrer");
                if (referrer) {
                  localStorage.removeItem("gamezoo_referrer");
                  const { data: referrerProfile } = await supabase
                    .from("profiles").select("user_id").eq("username", referrer).single();
                  if (referrerProfile && referrerProfile.user_id !== authUser.id) {
                    await supabase.from("referrals").insert({
                      referrer_id: referrerProfile.user_id,
                      referred_id: authUser.id,
                    });
                  }
                }
                await grantWelcomeGift(authUser.id);
                const { emitQuestComplete } = await import("@/hooks/use-quest-tracker");
                emitQuestComplete("rung1_signup", "+50 💎 + a free pet 🐣");
              } catch {/* no-op */}
            })();
          }
          try {
            const profile = await fetchProfile(authUser);
            setUser(profile);
            cacheProfile(profile);
          } catch {/* keep seeded profile */}
          setLoading(false);
        }, 0);
      } else {
        // Strategy 2: Session recovery — don't immediately clear user on transient failures.
        // When onAuthStateChange fires with no session, retry once after 1s.
        if (event === "SIGNED_OUT") {
          // Explicit sign-out: clear immediately
          setUser(null);
          clearCachedProfile();
          queryClient.clear();
          setLoading(false);
        } else {
          // Could be a transient failure (network blip, SW interference).
          // Retry getSession once after a delay before clearing.
          setTimeout(async () => {
            try {
              const { data: { session: retrySession } } = await supabase.auth.getSession();
              if (retrySession?.user) {
                const profile = await fetchProfile(retrySession.user);
                setUser(profile);
                cacheProfile(profile);
              } else {
                setUser(null);
                clearCachedProfile();
              }
            } catch {
              setUser(null);
              clearCachedProfile();
            }
            setLoading(false);
          }, 1000);
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Proactive session refresh when user returns to the app (tab/PWA)
  const lastRefreshRef = useRef(0);
  useEffect(() => {
    const THROTTLE_MS = 5 * 60 * 1000; // 5 minutes
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastRefreshRef.current < THROTTLE_MS) return;
      lastRefreshRef.current = now;
      supabase.auth.getSession(); // triggers token refresh → onAuthStateChange handles result
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  const login = async (email: string, password: string): Promise<string | null> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message;
    if (data.user) {
      // Show signed-in state instantly; full profile loads in the background
      // (onAuthStateChange SIGNED_IN also refreshes it).
      setUser(seedProfile(data.user));
      fetchProfile(data.user).then((profile) => { setUser(profile); cacheProfile(profile); }).catch(() => {});
    }
    return null;
  };

  const signup = async (email: string, username: string, password: string): Promise<string | null> => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
        emailRedirectTo: window.location.origin,
      },
    });
    return error ? error.message : null;
  };

  const loginWithGoogle = async (): Promise<string | null> => {
    const { lovable } = await import("@/integrations/lovable/index");
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) return result.error.message || "Google sign-in failed";
    return null;
  };

  const logout = async () => {
    // Clear local state first so the UI flips to guest mode instantly,
    // even if the network sign-out is slow or fails.
    setUser(null);
    clearCachedProfile();
    queryClient.clear();
    try { await supabase.auth.signOut(); } catch { /* local state already cleared */ }
  };

  const updateProfile = async (updates: Partial<Pick<UserProfile, "username" | "avatarUrl">>) => {
    if (!user) return;
    const dbUpdates: Record<string, unknown> = {};
    if (updates.username !== undefined) dbUpdates.username = updates.username;
    if (updates.avatarUrl !== undefined) dbUpdates.avatar_url = updates.avatarUrl;

    await supabase.from("profiles").update(dbUpdates).eq("user_id", user.id);
    const updated = { ...user, ...updates };
    setUser(updated);
    cacheProfile(updated);
    if (updates.avatarUrl) {
      const got = await claimAvatarBounty(true, true);
      if (got) await refreshProfile();
    }
  };

  const refreshProfile = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const profile = await fetchProfile(session.user);
      setUser(profile);
      cacheProfile(profile);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, loading, login, signup, loginWithGoogle, logout, updateProfile, refreshProfile, pendingReveal, clearReveal }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
