import { motion } from "framer-motion";

import { Crown, Lock, Rocket } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useTypewriter } from "@/hooks/use-typewriter";
import VipHeroBanner from "@/components/vip/VipHeroBanner";
import Seo from "@/components/Seo";
import DailySpinWheel from "@/components/vip/DailySpinWheel";
import LegendaryRewardsShop from "@/components/vip/LegendaryRewardsShop";
import UltraGamesShowcase from "@/components/vip/UltraGamesShowcase";
import VipCommunity from "@/components/vip/VipCommunity";

function TypewriterText() {
  const text = useTypewriter(30, 2000);
  return (
    <p className="text-muted-foreground max-w-sm mx-auto h-16">
      {text}
      <span className="animate-pulse text-accent">|</span>
    </p>
  );
}

export default function VipClub() {
  const { user, isAuthenticated } = useAuth();
  const isUltra = isAuthenticated && user?.subscriptionTier === "ultra";

  if (!isUltra) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-lg w-full text-center space-y-8 py-20"
        >
          <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-secondary/20 animate-ping opacity-20" style={{ animationDuration: "3s" }} />
            <div className="absolute inset-2 rounded-full bg-secondary/15 animate-pulse" style={{ animationDuration: "4s" }} />
            <div className="absolute inset-0 rounded-full bg-secondary/10 blur-xl animate-pulse" style={{ animationDuration: "3.5s" }} />
            <div className="relative rounded-full bg-secondary/20 neon-border-magenta p-5 glow-magenta">
              <Lock className="h-10 w-10 text-secondary" />
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl md:text-4xl font-black tracking-tight text-foreground">
              VIP <span className="text-accent">CLUB</span>
            </h1>
            <TypewriterText />
          </div>

          <div className="grid grid-cols-3 gap-4 max-w-xs mx-auto text-center mb-4">
            {[
              { icon: "🎰", label: "Daily Spins" },
              { icon: "✨", label: "Legendaries" },
              { icon: "🚀", label: "Ultra Games" },
            ].map((perk) => (
              <div key={perk.label} className="rounded-xl gradient-card neon-border p-3 space-y-1">
                <span className="text-2xl">{perk.icon}</span>
                <p className="text-[10px] font-display tracking-wider text-muted-foreground">{perk.label}</p>
              </div>
            ))}
          </div>

          <Link to="/subscribe" className="mt-8">
            <Button size="lg" className="font-display text-sm tracking-wider bg-accent text-accent-foreground hover:bg-accent/90 glow-purple">
              <Rocket className="h-4 w-4 mr-2" />
              UPGRADE TO ULTRA
            </Button>
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <Seo title="VIP Club" description="The Ultra-exclusive VIP Club on GameZoo Central — daily spin wheel, legendary rewards and member-only perks." path="/vip-club" />
      <VipHeroBanner user={user} />

      <div className="container space-y-16 py-12">
        <DailySpinWheel userPoints={user.points} userGems={user.gems} userId={user.id} multiplier={5} />
        <LegendaryRewardsShop />
        <UltraGamesShowcase />
        <VipCommunity />
      </div>
      
    </div>
  );
}
