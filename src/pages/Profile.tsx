import { useState, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { Navigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Calendar, Crown, Pencil, X, Check, Rocket, Zap, ArrowUpRight, Camera, Copy, Gift, Users, Gem, Star, Trophy, Sparkles } from "lucide-react";
import StatsBar from "@/components/StatsBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const rarityColors: Record<string, string> = {
  common: "bg-muted text-muted-foreground border-border",
  rare: "bg-primary/10 text-primary neon-border",
  epic: "bg-secondary/10 text-secondary neon-border-magenta",
  legendary: "bg-accent/10 text-accent border border-accent/30",
};

const tierConfig: Record<string, { label: string; icon: React.ElementType; next: string | null; nextLabel: string }> = {
  free: { label: "FREE", icon: Zap, next: "pro", nextLabel: "Upgrade to PRO" },
  pro: { label: "PRO", icon: Crown, next: "ultra", nextLabel: "Upgrade to ULTRA" },
  ultra: { label: "ULTRA", icon: Rocket, next: null, nextLabel: "" },
};

export default function Profile() {
  const { user, isAuthenticated, loading, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [editUsername, setEditUsername] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  if (loading) return <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center text-muted-foreground">Loading...</div>;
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
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl gradient-card neon-border p-6 flex items-center gap-6"
        >
          <div className="relative group">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 neon-border text-3xl font-display font-bold text-primary overflow-hidden">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                user.username.charAt(0).toUpperCase()
              )}
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 flex items-center justify-center rounded-full bg-background/70 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <Camera className="h-5 w-5 text-primary" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>
          <div className="flex-1 space-y-1">
            {editing ? (
              <div className="space-y-2">
                <Input
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  placeholder="Username"
                  className="h-8 text-sm bg-background/50"
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveEdit} className="h-7 text-xs font-display tracking-wider">
                    <Check className="h-3 w-3 mr-1" /> SAVE
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(false)} className="h-7 text-xs">
                    <X className="h-3 w-3 mr-1" /> CANCEL
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl font-bold tracking-wide text-foreground">{user.username}</h1>
                  <button onClick={startEdit} className="text-muted-foreground hover:text-primary transition-colors">
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-sm text-muted-foreground">{user.email}</p>
                <div className="flex items-center gap-3 mt-1">
                  {user.isSubscribed && (
                    <span className="flex items-center gap-1 rounded-full bg-secondary/10 neon-border-magenta px-3 py-0.5 text-[10px] font-display text-secondary tracking-widest">
                      <Crown className="h-3 w-3" /> {user.subscriptionTier.toUpperCase()}
                    </span>
                  )}
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" /> Joined {new Date(user.joinedAt).toLocaleDateString()}
                  </span>
                </div>
              </>
            )}
          </div>
        </motion.div>

        {/* Current Plan */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-2xl gradient-card neon-border p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold tracking-wide text-foreground">CURRENT PLAN</h2>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 neon-border shrink-0">
                <tier.icon className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-display text-base font-bold tracking-widest text-foreground">{tier.label}</p>
                <p className="text-xs text-muted-foreground">
                  {user.subscriptionTier === "free" ? "Free forever" : user.subscriptionTier === "pro" ? "All Pro games + leaderboards" : "All games + VIP Club + early access"}
                </p>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              {tier.next && (
                <Button asChild size="sm" className="font-display text-[10px] tracking-wider bg-secondary text-secondary-foreground hover:bg-secondary/90 whitespace-nowrap">
                  <Link to="/subscribe">
                    <ArrowUpRight className="h-3 w-3 mr-1" /> {tier.nextLabel}
                  </Link>
                </Button>
              )}
              {user.subscriptionTier !== "free" && (
                <Button asChild variant="outline" size="sm" className="font-display text-[10px] tracking-wider whitespace-nowrap">
                  <Link to="/subscribe">MANAGE PLAN</Link>
                </Button>
              )}
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <StatsBar />

        {/* Collectibles */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-4"
        >
          <h2 className="font-display text-lg font-bold tracking-wide text-foreground">COLLECTIBLES</h2>
          {user.collectibles.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {user.collectibles.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-xl p-4 text-center space-y-1 ${rarityColors[c.rarity]}`}
                >
                  <span className="text-3xl">{c.icon}</span>
                  <p className="text-sm font-medium">{c.name}</p>
                  <p className="text-[10px] font-display tracking-widest uppercase opacity-70">{c.rarity}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Play games to earn collectibles!</p>
          )}
        </motion.div>
      </div>
    </div>
  );
}
