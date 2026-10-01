import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { User, LogOut, Crown, Volume2, VolumeOff, Joystick, Maximize2, Minimize2 } from "lucide-react";
import NotificationToggle from "@/components/NotificationToggle";
import giraffeLogo from "@/assets/giraffe-logo.png";
import { Button } from "@/components/ui/button";
import { setMuted, isMuted } from "@/lib/game-sounds";
import { supabase } from "@/integrations/supabase/client";
// Pet badge no longer links to /home-pet; pet is on Profile

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const [hasOpenChallenges, setHasOpenChallenges] = useState(false);
  const [petData, setPetData] = useState<{ emoji: string; species: string; needsAttention: boolean; petAway: boolean } | null>(null);
  const [gameFullscreen, setGameFullscreen] = useState(false);
  const isGamePage = location.pathname.startsWith("/game/");

  useEffect(() => {
    const handler = (e: Event) => setGameFullscreen((e as CustomEvent).detail);
    window.addEventListener("game-fullscreen-state", handler);
    return () => window.removeEventListener("game-fullscreen-state", handler);
  }, []);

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

    const loadPet = async () => {
      const { data } = await supabase
        .from("home_pets")
        .select("emoji, species, nourishment_value, happiness_value, cleanliness_value, rest_value, seized_at, donated_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        const needs = [data.nourishment_value, data.happiness_value, data.cleanliness_value, data.rest_value];
        setPetData({
          emoji: data.emoji,
          species: data.species,
          needsAttention: needs.some(v => (Number(v) ?? 100) < 25),
          petAway: !!(data.seized_at || data.donated_at),
        });
      }
    };
    loadPet();

    return () => clearInterval(interval);
  }, [user]);
  const [signinFlashing, setSigninFlashing] = useState(false);
  useEffect(() => {
    const handler = () => {
      setSigninFlashing(true);
      const t = setTimeout(() => setSigninFlashing(false), 3000);
      return () => clearTimeout(t);
    };
    window.addEventListener("flash-signin", handler);
    return () => window.removeEventListener("flash-signin", handler);
  }, []);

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
    <nav className={`sticky top-0 border-b border-border/50 bg-background/80 backdrop-blur-xl ${gameFullscreen && isGamePage ? "z-[55]" : "z-50"}`}>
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
                  <Link to="/">
                    <Button size="sm" className="gap-1 sm:gap-1.5 font-display text-[10px] sm:text-xs tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan glow-border-travel w-10 justify-center px-1 sm:w-auto sm:px-3">
                      <Joystick className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span className="hidden sm:inline">PLAY</span>
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/profile">
                    <Button variant="ghost" size="sm" className="gap-1 px-1 w-10 justify-center sm:gap-2 sm:px-2 sm:w-auto text-muted-foreground hover:text-foreground">
                      <span className="relative">
                        {user.avatarUrl ? (
                          <img src={user.avatarUrl} alt={user.username} className="h-8 w-8 rounded-full border border-border object-cover" />
                        ) : (
                          <User className="h-8 w-8" />
                        )}
                        {(hasOpenChallenges || petData?.needsAttention || petData?.petAway) && (
                          <span className={`absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-destructive border-2 border-background ${petData?.petAway ? "missing-pet-silhouette" : "animate-pulse"}`} title={petData?.petAway ? "Your pet is at the shelter" : undefined} />
                        )}
                      </span>
                      <span className="hidden sm:inline">{user.username}</span>
                    </Button>
                  </Link>
                </>
              )}
              {isGamePage ? (
                <Button variant="ghost" size="icon" onClick={() => window.dispatchEvent(new CustomEvent("navbar-fullscreen-toggle"))} className="h-8 w-8 text-muted-foreground hover:text-foreground" title={gameFullscreen ? "Exit Fullscreen" : "Fullscreen"}>
                  {gameFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </Button>
              ) : (
                <Button variant="ghost" size="icon" onClick={logout} className="h-8 w-8 text-muted-foreground hover:text-foreground" title="Log out">
                  <LogOut className="h-4 w-4" />
                </Button>
              )}
            </>
          ) : (
            <>
              {isGamePage && (
                <Button variant="ghost" size="icon" onClick={() => window.dispatchEvent(new CustomEvent("navbar-fullscreen-toggle"))} className="h-8 w-8 text-muted-foreground hover:text-foreground" title={gameFullscreen ? "Exit Fullscreen" : "Fullscreen"}>
                  {gameFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </Button>
              )}
              <Link to={location.pathname === "/" || location.pathname === "/login" ? "/login" : `/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}>
                <Button size="sm" className={`font-display text-xs tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan ${signinFlashing ? "animate-signin-flash" : ""}`}>
                  SIGN IN
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
