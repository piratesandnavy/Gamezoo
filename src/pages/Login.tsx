import { useState } from "react";
import { useNavigate, Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Gamepad2, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import Seo from "@/components/Seo";
import { lovable } from "@/integrations/lovable/index";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const PLAYER_NAME_RE = /^[a-zA-Z0-9_-]{2,20}$/;

export default function Login() {
  const [searchParams] = useSearchParams();
  const isReferral = searchParams.get("ref") === "invite";
  const modeParam = searchParams.get("mode");
  const [isSignup, setIsSignup] = useState(isReferral || modeParam === "signup");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const { login, signup, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const rawRedirect = searchParams.get("redirect") || "";
  const returnTo = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : "/";

  const isHomeScreenApp =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as any).standalone === true);

  const handleForgot = async () => {
    if (!email) return toast.error("Enter your email first");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) toast.error(error.message);
    else toast.success("Reset link sent — check your email.");
  };

  if (isAuthenticated) return <Navigate to={returnTo} replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = username.trim();
    if (isSignup && !PLAYER_NAME_RE.test(cleanName)) {
      toast.error("Player name: 2–20 letters, numbers, - or _");
      return;
    }
    setSubmitting(true);
    let error: string | null;
    if (isSignup) {
      error = await signup(email.trim(), cleanName, password);
      if (!error) toast.success("Account created! Check your email to confirm.");
    } else {
      error = await login(email.trim(), password);
      if (!error) navigate(returnTo, { replace: true });
    }
    if (error) toast.error(error);
    setSubmitting(false);
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + returnTo,
    });
    if (result.error) {
      toast.error(result.error.message || "Google sign-in failed");
      setGoogleLoading(false);
    }
  };

  const handleApple = async () => {
    setAppleLoading(true);
    const result = await lovable.auth.signInWithOAuth("apple", {
      redirect_uri: window.location.origin + returnTo,
    });
    if (result.error) {
      toast.error(result.error.message || "Apple sign-in failed");
      setAppleLoading(false);
    }
    if (result.redirected) return;
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4">
      <Seo title="Sign In" description="Sign in to GameZoo Central to track scores, raise your pet, duel friends and build your own games." path="/login" />
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/3 h-96 w-96 rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute bottom-1/3 right-1/3 h-96 w-96 rounded-full bg-secondary/10 blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md rounded-2xl gradient-card neon-border p-6 sm:p-8 space-y-6"
      >
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 neon-border">
            <Gamepad2 className="h-6 w-6 text-primary" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-wide">
            {isSignup ? "JOIN THE ARENA" : "WELCOME BACK"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isSignup ? "Create your gamer account" : "Sign in to your portal"}
          </p>
        </div>

        {/* Email-first: stays inside the app shell, never ejects to a browser tab */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-display tracking-wider text-muted-foreground">EMAIL</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="player@gamezoo.com"
              autoComplete="email"
              required
              className="bg-muted/50 border-border focus:border-primary text-base"
            />
          </div>

          {isSignup && (
            <div className="space-y-2">
              <Label htmlFor="username" className="text-xs font-display tracking-wider text-muted-foreground">PLAYER NAME</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="NeonSlayer99"
                autoComplete="username"
                maxLength={20}
                required
                className="bg-muted/50 border-border focus:border-primary text-base"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="password" className="text-xs font-display tracking-wider text-muted-foreground">PASSWORD</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
              minLength={6}
              className="bg-muted/50 border-border focus:border-primary text-base"
            />
            {!isSignup && (
              <button type="button" onClick={handleForgot} className="text-xs text-primary hover:underline">
                Forgot password?
              </button>
            )}
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="w-full font-display text-sm tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan"
          >
            {submitting ? "LOADING..." : isSignup ? "CREATE ACCOUNT" : "SIGN IN"}
          </Button>
        </form>

        {/* Secondary: social sign-in, collapsed below the email form */}
        <div className="relative">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground font-display tracking-widest">OR CONTINUE WITH</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="outline"
            className="w-full font-display text-xs tracking-wider border-border/70 bg-muted/30 text-muted-foreground hover:text-foreground"
            onClick={handleGoogle}
            disabled={googleLoading || appleLoading}
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <svg className="h-4 w-4 mr-2 shrink-0" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                GOOGLE
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full font-display text-xs tracking-wider border-border/70 bg-muted/30 text-muted-foreground hover:text-foreground"
            onClick={handleApple}
            disabled={googleLoading || appleLoading}
          >
            {appleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <svg className="h-4 w-4 mr-2 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
                APPLE
              </>
            )}
          </Button>
        </div>

        <p className="text-center text-[11px] leading-relaxed text-muted-foreground/80">
          {isHomeScreenApp
            ? "Email keeps you inside the GameZoo app. Google & Apple open your browser to finish."
            : "Email stays on gamezoo.app. Google & Apple open their own sign-in page."}
        </p>

        <p className="text-center text-sm text-muted-foreground">
          {isSignup ? "Already have an account?" : "New to GameZoo?"}{" "}
          <button onClick={() => setIsSignup(!isSignup)} className="text-primary hover:underline font-medium">
            {isSignup ? "Sign in" : "Create account"}
          </button>
        </p>
      </motion.div>
      
    </div>
  );
}
