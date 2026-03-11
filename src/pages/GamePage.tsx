import { useParams, Navigate, Link } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { GAMES } from "@/lib/games-data";
import { motion } from "framer-motion";
import { ArrowLeft, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GamePage() {
  const { gameId } = useParams();
  const { user, isAuthenticated } = useAuth();
  const game = GAMES.find((g) => g.id === gameId);

  if (!game) return <Navigate to="/" />;

  const canAccess =
    game.tier === "free" ||
    (isAuthenticated && user?.isSubscribed && (
      game.tier === "pro" || (game.tier === "ultra" && user.subscriptionTier === "ultra")
    ));

  return (
    <div className="min-h-[calc(100vh-4rem)] py-12">
      <div className="container max-w-2xl space-y-6">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to games
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl gradient-card neon-border overflow-hidden"
        >
          <div className="flex h-48 items-center justify-center bg-muted/30 text-8xl select-none">
            {game.emoji}
          </div>
          <div className="p-8 space-y-4">
            <h1 className="font-display text-3xl font-black tracking-wide text-foreground">{game.title}</h1>
            <p className="text-muted-foreground">{game.description}</p>

            {canAccess ? (
              <div className="rounded-xl bg-primary/5 neon-border p-6 text-center space-y-3">
                <p className="font-display text-sm tracking-wider text-primary">✅ ACCESS GRANTED</p>
                <p className="text-sm text-muted-foreground">
                  This is where the game iframe or redirect would load. Your other Lovable projects check <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-primary font-mono">user.isSubscribed</code> to grant access.
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-destructive/5 border border-destructive/20 p-6 text-center space-y-3">
                <Lock className="mx-auto h-8 w-8 text-destructive" />
                <p className="font-display text-sm tracking-wider text-destructive">SUBSCRIPTION REQUIRED</p>
                <p className="text-sm text-muted-foreground">
                  This game requires a <span className="text-secondary font-medium">{game.tier.toUpperCase()}</span> subscription.
                </p>
                <Button asChild className="bg-secondary text-secondary-foreground hover:bg-secondary/90 font-display text-xs tracking-wider">
                  <Link to="/subscribe">UPGRADE NOW</Link>
                </Button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
