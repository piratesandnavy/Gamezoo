import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Gem, CheckCircle, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";

const PaymentSuccess = () => {
  const { user } = useAuth();
  const [gems, setGems] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    const fetchGems = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("gems")
        .eq("user_id", user.id)
        .single();
      if (data) setGems(data.gems);
    };
    // Small delay to allow webhook to process
    const timer = setTimeout(fetchGems, 2000);
    return () => clearTimeout(timer);
  }, [user]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, type: "spring" }}
        className="max-w-md w-full text-center space-y-6"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
          className="mx-auto w-20 h-20 rounded-full bg-green-500/20 border-2 border-green-500/50 flex items-center justify-center"
        >
          <CheckCircle className="h-10 w-10 text-green-400" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="space-y-2"
        >
          <h1 className="font-display text-3xl tracking-wider text-foreground">
            PURCHASE COMPLETE
          </h1>
          <p className="text-muted-foreground">
            Your gems have been added to your account!
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="rounded-xl bg-card border border-border/40 p-6 space-y-3"
        >
          <div className="flex items-center justify-center gap-2 text-neon-yellow">
            <Gem className="h-6 w-6" />
            <span className="font-display text-2xl tracking-wider">
              {gems !== null ? `${gems} gems` : "Loading..."}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">Current balance</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="flex flex-col gap-3 pt-2"
        >
          <Button asChild className="font-display tracking-wider">
            <Link to="/vip-club">
              <Sparkles className="h-4 w-4 mr-2" />
              BACK TO VIP CLUB
            </Link>
          </Button>
          <Button variant="ghost" asChild className="font-display tracking-wider text-muted-foreground">
            <Link to="/">
              BROWSE GAMES
              <ArrowRight className="h-4 w-4 ml-2" />
            </Link>
          </Button>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default PaymentSuccess;
