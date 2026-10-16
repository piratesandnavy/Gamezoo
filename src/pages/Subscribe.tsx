import { motion } from "framer-motion";

import { Check, Crown, Zap, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import Seo from "@/components/Seo";

const plans = [
  {
    id: "free",
    name: "FREE",
    price: "$0",
    period: "forever",
    icon: Zap,
    color: "primary",
    border: "neon-border",
    glow: "",
    features: ["Access to free arcade catalog", "Community leaderboards", "2 pet habitat slots", "Standard gem & XP rewards"],
  },
  {
    id: "pro",
    name: "PRO",
    price: "$4.99",
    period: "/month",
    icon: Rocket,
    color: "secondary",
    border: "neon-border-magenta",
    glow: "glow-magenta",
    popular: true,
    features: ["All Free games + PRO catalog unlocked", "Unlimited in-game Undo & move history", "2x points & score multiplier", "5 pet habitat slots", "Pro pet activities & expedited recovery"],
  },
  {
    id: "ultra",
    name: "ULTRA",
    price: "$9.99",
    period: "/month",
    icon: Crown,
    color: "accent",
    border: "border border-accent/30",
    glow: "glow-purple",
    features: ["All games completely unlocked", "5x points multiplier & accelerated gem earnings", "Unlimited pet habitat slots", "VIP Club access: Daily Lucky Spin wheel & Legendary Shop", "Exclusive Ultra profile aura & community Discord"],
  },
];

export default function Subscribe() {
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="min-h-[calc(100vh-4rem)] py-16">
      <Seo title="Plans & Pricing" description="GameZoo Central plans — Free, Pro and Ultra. Unlock every game, the AI game builder, VIP Club rewards and more." path="/subscribe" />
      <div className="container space-y-12">
        <div className="text-center space-y-4">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-display text-3xl md:text-5xl font-black tracking-tight text-foreground"
          >
            LEVEL UP YOUR <span className="text-secondary text-glow-magenta">ACCESS</span>
          </motion.h1>
          <p className="text-muted-foreground max-w-md mx-auto">
            Choose a plan that fits your playstyle. Upgrade or cancel anytime.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3 max-w-4xl mx-auto">
          {plans.map((plan, i) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`relative rounded-2xl gradient-card ${plan.border} ${plan.glow} p-6 space-y-6 ${plan.popular ? "md:-mt-4 md:mb-0" : ""}`}
            >
              {plan.popular && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-secondary px-4 py-1 text-[10px] font-display tracking-widest text-secondary-foreground">
                  MOST POPULAR
                </span>
              )}

              <div className="text-center space-y-2">
                <plan.icon className={`mx-auto h-8 w-8 text-${plan.color}`} />
                <h3 className="font-display text-lg font-bold tracking-widest text-foreground">{plan.name}</h3>
                <div>
                  <span className="font-display text-3xl font-black text-foreground">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">{plan.period}</span>
                </div>
              </div>

              <ul className="space-y-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check className={`h-4 w-4 shrink-0 mt-0.5 text-${plan.color}`} />
                    {f}
                  </li>
                ))}
              </ul>

              {isAuthenticated && user?.subscriptionTier === plan.id ? (
                <Button disabled className="w-full font-display text-xs tracking-wider">
                  CURRENT PLAN
                </Button>
              ) : (
                <Button
                  className={`w-full font-display text-xs tracking-wider ${
                    plan.popular
                      ? "bg-secondary text-secondary-foreground hover:bg-secondary/90"
                      : "bg-muted text-foreground hover:bg-muted/80"
                  }`}
                >
                  {plan.price === "$0" ? "GET STARTED" : "SUBSCRIBE"}
                </Button>
              )}
            </motion.div>
          ))}
        </div>
      </div>
      
    </div>
  );
}
