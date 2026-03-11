import { createContext, useContext, useState, ReactNode } from "react";

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  avatarUrl: string;
  points: number;
  streak: number;
  level: number;
  isSubscribed: boolean;
  subscriptionTier: "free" | "pro" | "ultra";
  collectibles: Collectible[];
  joinedAt: string;
}

export interface Collectible {
  id: string;
  name: string;
  icon: string;
  rarity: "common" | "rare" | "epic" | "legendary";
  gameId: string;
  earnedAt: string;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => void;
  signup: (email: string, username: string, password: string) => void;
  logout: () => void;
  updateProfile: (updates: Partial<Pick<UserProfile, "username" | "email" | "avatarUrl">>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const MOCK_USER: UserProfile = {
  id: "usr_001",
  username: "NeonSlayer99",
  email: "neon@example.com",
  avatarUrl: "",
  points: 14250,
  streak: 7,
  level: 23,
  isSubscribed: true,
  subscriptionTier: "pro",
  collectibles: [
    { id: "c1", name: "Dragon Flame", icon: "🐉", rarity: "legendary", gameId: "game1", earnedAt: "2026-03-01" },
    { id: "c2", name: "Speed Boots", icon: "👟", rarity: "epic", gameId: "game2", earnedAt: "2026-03-05" },
    { id: "c3", name: "Crystal Shard", icon: "💎", rarity: "rare", gameId: "game1", earnedAt: "2026-03-08" },
    { id: "c4", name: "Star Token", icon: "⭐", rarity: "common", gameId: "game3", earnedAt: "2026-03-10" },
    { id: "c5", name: "Phoenix Feather", icon: "🔥", rarity: "epic", gameId: "game2", earnedAt: "2026-03-09" },
    { id: "c6", name: "Shadow Cloak", icon: "🌑", rarity: "legendary", gameId: "game3", earnedAt: "2026-02-20" },
  ],
  joinedAt: "2025-11-15",
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);

  const login = (email: string, _password: string) => {
    // nex3 user gets ultra access
    const username = email.split("@")[0];
    if (username.toLowerCase() === "nex3" || email.toLowerCase().includes("nex3")) {
      setUser({ ...MOCK_USER, username: "nex3", email, subscriptionTier: "ultra", isSubscribed: true });
    } else {
      setUser({ ...MOCK_USER, email });
    }
  };

  const signup = (email: string, username: string, _password: string) => {
    if (username.toLowerCase() === "nex3") {
      setUser({ ...MOCK_USER, username: "nex3", email, subscriptionTier: "ultra", isSubscribed: true, points: 0, streak: 0, level: 1, collectibles: [] });
    } else {
      setUser({ ...MOCK_USER, username, email, isSubscribed: false, subscriptionTier: "free", points: 0, streak: 0, level: 1, collectibles: [] });
    }
  };

  const logout = () => setUser(null);

  const updateProfile = (updates: Partial<Pick<UserProfile, "username" | "email" | "avatarUrl">>) => {
    setUser((prev) => prev ? { ...prev, ...updates } : prev);
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, signup, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
