import { motion } from "framer-motion";
import { MessageCircle, Shield, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function VipCommunity() {
  return (
    <section className="space-y-6 pb-8">
      <div className="space-y-1">
        <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-foreground flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-secondary" /> VIP COMMUNITY
        </h2>
        <p className="text-sm text-muted-foreground">Your exclusive perks are active.</p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid gap-4 sm:grid-cols-2"
      >
        {/* Discord */}
        <div className="rounded-xl gradient-card neon-border-magenta glow-magenta p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-secondary/10 p-2.5">
              <MessageCircle className="h-5 w-5 text-secondary" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold tracking-wide text-foreground">Discord VIP Role</h3>
              <p className="text-xs text-muted-foreground">Your VIP role is active</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Access the #vip-lounge channel, exclusive giveaways, and direct chat with the dev team.
          </p>
          <Button asChild size="sm" className="w-full font-display text-[10px] tracking-widest bg-secondary text-secondary-foreground hover:bg-secondary/90">
            <a href="https://discord.gg/lovable-dev" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
              JOIN DISCORD <ExternalLink className="h-3 w-3" />
            </a>
          </Button>
        </div>

        {/* Priority support */}
        <div className="rounded-xl gradient-card neon-border p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2.5">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold tracking-wide text-foreground">Priority Support</h3>
              <p className="text-xs text-muted-foreground">Enabled for your account</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Fast-track support with average response time under 2 hours. Bug reports and feature requests are prioritized.
          </p>
          <div className="flex items-center gap-2 rounded-lg bg-neon-green/10 border border-neon-green/30 px-3 py-2">
            <div className="h-2 w-2 rounded-full bg-neon-green animate-pulse" />
            <span className="text-[10px] font-display tracking-widest text-neon-green">PRIORITY STATUS ACTIVE</span>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="text-center pt-4 pb-2 space-y-2"
      >
        <p className="text-xs text-muted-foreground font-display tracking-widest">
          👑 YOU'RE PART OF THE <span className="text-accent font-bold">TOP 1%</span> OF PLAYERS
        </p>
        <p className="text-[10px] text-muted-foreground/60 max-w-md mx-auto leading-relaxed">
          Ultra members shape the future of GameZoo. Your feedback drives what we build next.
        </p>
      </motion.div>
    </section>
  );
}
