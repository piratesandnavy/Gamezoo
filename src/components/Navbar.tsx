import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { User, LogOut, Crown, Volume2, VolumeOff, Joystick, PawPrint } from "lucide-react";
import NotificationToggle from "@/components/NotificationToggle";
import giraffeLogo from "@/assets/giraffe-logo.png";
import { Button } from "@/components/ui/button";
import { setMuted, isMuted } from "@/lib/game-sounds";
import { supabase } from "@/integrations/supabase/client";
import { SPECIES } from "@/components/home-pet/species-config";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const [hasOpenChallenges, setHasOpenChallenges] = useState(false);
  const [petData, setPetData] = useState<{ emoji: string; species: string; needsAttention: boolean } | null>(null);

  useEffect(() => {
    if (!user) { setHasOpenChallenges(false); setPetData(null); return; }
    const check = async () => {
      const { count } = await supabase
        .from("challenges")
        .select("id", { count: "exact", head: true })
        .or(`challenger_id.eq.${user.id},opponent_id.eq.${user.id}`)
        .in("status", ["open", "accepted"]);
      setHasOpenChallenges((count ?? 0) > 0);
    };
    check();
    const interval = setInterval(check, 30000);

    // Fetch pet data
    const loadPet = async () => {
      const { data } = await supabase
        .from("home_pets")
        .select("emoji, species, nourishment_value, happiness_value, cleanliness_value, rest_value")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        const needs = [data.nourishment_value, data.happiness_value, data.cleanliness_value, data.rest_value];
        setPetData({
          emoji: data.emoji,
          species: data.species,
          needsAttention: needs.some(v => (Number(v) ?? 100) < 25),
        });
      }
    };
    loadPet();

    return () => clearInterval(interval);
  }, [user]);
  const location = useLocation();
  const [muted, setMutedState] = useState(() => {
    const stored = localStorage.getItem("gamezoo-muted");
    const m = stored === "true";
    setMuted(m);
    return m;
  });

  const toggleMute = () => {
    const next = !muted;
    setMutedState(next);
    setMuted(next);
    localStorage.setItem("gamezoo-muted", String(next));
  };

  const subscribeLink = (() => {
    if (!user || !user.isSubscribed || user.subscriptionTier === "free") {
      return { to: "/subscribe", label: "Subscribe" };
    }
    if (user.subscriptionTier === "ultra") {
      return { to: "/vip-club", label: "VIP Club" };
    }
    return { to: "/subscribe", label: "Upgrade" };
  })();

  const navLinks = [
    { to: "/", label: "Games" },
    subscribeLink,
  ];

  return (
    <nav className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group shrink-0">
          <img src={giraffeLogo} alt="GameZoo" className="h-10 w-10 object-contain group-hover:drop-shadow-[0_0_8px_hsl(185,100%,50%)] transition-all" />
          <span className="font-display text-lg font-bold tracking-wider text-foreground">
            GAME<span className="text-primary">ZOO</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                location.pathname === link.to
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1.5">
          {location.pathname !== "/profile" && location.pathname !== "/login" && (
            <Button variant="ghost" size="icon" onClick={toggleMute} className="h-8 w-8 text-muted-foreground hover:text-foreground" title={muted ? "Unmute sounds" : "Mute sounds"}>
              {muted ? <VolumeOff className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </Button>
          )}
          {isAuthenticated && location.pathname === "/profile" && <NotificationToggle />}
          {isAuthenticated && user ? (
            <>
              {location.pathname === "/profile" ? (
                <>
                  {petData && (
                    <Link to="/home-pet">
                      <div
                        className="relative h-8 w-8 rounded-full flex items-center justify-center text-base cursor-pointer animate-[pet-breathe_3.5s_ease-in-out_infinite] hover:scale-110 transition-transform"
                        style={{ boxShadow: `0 0 10px 2px ${SPECIES[petData.species]?.frameGlow ?? 'rgba(180,180,180,0.3)'}` }}
                        title="Visit your pet"
                      >
                        {petData.emoji}
                        {petData.needsAttention && (
                          <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-rose-400 border-2 border-background animate-pulse" />
                        )}
                      </div>
                    </Link>
                  )}
                  <Link to="/">
                    <Button size="sm" className="gap-1 sm:gap-1.5 font-display text-[10px] sm:text-xs tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan px-2 sm:px-3">
                      <Joystick className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span className="hidden sm:inline">PLAY</span>
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  {petData && (
                    <Link to="/home-pet">
                      <div
                        className="relative h-8 w-8 rounded-full flex items-center justify-center text-base cursor-pointer animate-[pet-breathe_3.5s_ease-in-out_infinite] hover:scale-110 transition-transform"
                        style={{ boxShadow: `0 0 10px 2px ${SPECIES[petData.species]?.frameGlow ?? 'rgba(180,180,180,0.3)'}` }}
                        title="Visit your pet"
                      >
                        <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 text-primary drop-shadow-[0_0_6px_hsl(var(--primary))]">
                          <ellipse cx="12" cy="17" rx="4" ry="5" />
                          <circle cx="6" cy="8" r="2.5" />
                          <circle cx="18" cy="8" r="2.5" />
                          <circle cx="9" cy="4" r="2" />
                          <circle cx="15" cy="4" r="2" />
                        </svg>
                        {petData.needsAttention && (
                          <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-rose-400 border-2 border-background animate-pulse" />
                        )}
                      </div>
                    </Link>
                  )}
                  <Link to="/profile">
                    <Button variant="ghost" size="sm" className="gap-1 px-1 sm:gap-2 sm:px-2 text-muted-foreground hover:text-foreground">
                      <span className="relative">
                        {user.avatarUrl ? (
                          <img src={user.avatarUrl} alt={user.username} className="h-8 w-8 rounded-full border border-border object-cover" />
                        ) : (
                          <User className="h-8 w-8" />
                        )}
                        {hasOpenChallenges && (
                          <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-destructive border-2 border-background animate-pulse" />
                        )}
                      </span>
                      <span className="hidden sm:inline">{user.username}</span>
                    </Button>
                  </Link>
                </>
              )}
              <Button variant="ghost" size="icon" onClick={logout} className="h-8 w-8 text-muted-foreground hover:text-foreground">
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Link to="/login">
              <Button size="sm" className="font-display text-xs tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan">
                SIGN IN
              </Button>
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
