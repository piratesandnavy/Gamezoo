import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Gamepad2 } from "lucide-react";
import { motion } from "framer-motion";

export default function Login() {
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { login, signup } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSignup) {
      signup(email, username, password);
    } else {
      login(email, password);
    }
    navigate("/");
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/3 h-96 w-96 rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute bottom-1/3 right-1/3 h-96 w-96 rounded-full bg-secondary/10 blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md rounded-2xl gradient-card neon-border p-8 space-y-6"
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-display tracking-wider text-muted-foreground">EMAIL</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="player@gamezoo.com"
              required
              className="bg-muted/50 border-border focus:border-primary"
            />
          </div>

          {isSignup && (
            <div className="space-y-2">
              <Label htmlFor="username" className="text-xs font-display tracking-wider text-muted-foreground">USERNAME</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="NeonSlayer99"
                required
                className="bg-muted/50 border-border focus:border-primary"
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
              required
              className="bg-muted/50 border-border focus:border-primary"
            />
          </div>

          <Button type="submit" className="w-full font-display text-sm tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan">
            {isSignup ? "CREATE ACCOUNT" : "SIGN IN"}
          </Button>
        </form>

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
