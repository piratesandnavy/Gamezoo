import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { User, LogOut, Crown, Volume2, VolumeOff } from "lucide-react";
import giraffeLogo from "@/assets/giraffe-logo.png";
import { Button } from "@/components/ui/button";
import { setMuted, isMuted } from "@/lib/game-sounds";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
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
        <Link to="/" className="flex items-center gap-2 group">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 neon-border group-hover:glow-cyan transition-shadow overflow-visible">
            <img src={giraffeLogo} alt="GameZoo" className="absolute -top-2 h-12 w-12 object-contain drop-shadow-[0_0_6px_hsl(185,100%,50%)]" />
          </div>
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

        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="icon" onClick={toggleMute} className="text-muted-foreground hover:text-foreground" title={muted ? "Unmute sounds" : "Mute sounds"}>
            {muted ? <VolumeOff className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </Button>
          {isAuthenticated && user ? (
            <>
              {user.isSubscribed && (
                <span className="hidden sm:flex items-center gap-1 rounded-full bg-secondary/10 neon-border-magenta px-3 py-1 text-xs font-display text-secondary uppercase tracking-wider">
                  <Crown className="h-3 w-3" />
                  {user.subscriptionTier}
                </span>
              )}
              <Link to="/profile">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.username} className="h-8 w-8 rounded-full border border-border object-cover" />
                  ) : (
                    <User className="h-8 w-8" />
                  )}
                  <span className="hidden sm:inline">{user.username}</span>
                </Button>
              </Link>
              <Button variant="ghost" size="icon" onClick={logout} className="text-muted-foreground hover:text-foreground">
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
