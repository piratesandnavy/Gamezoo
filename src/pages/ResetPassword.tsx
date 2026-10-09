import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Password updated — you're in!");
    navigate("/", { replace: true });
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4">
      <Seo title="Reset Password" description="Set a new GameZoo password." path="/reset-password" />
      <form onSubmit={submit} className="relative w-full max-w-md rounded-2xl gradient-card neon-border p-8 space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 neon-border">
            <KeyRound className="h-6 w-6 text-primary" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-wide">NEW PASSWORD</h1>
        </div>
        <div className="space-y-2">
          <Label htmlFor="np" className="text-xs font-display tracking-wider text-muted-foreground">PASSWORD</Label>
          <Input id="np" type="password" minLength={6} required value={password}
            onChange={(e) => setPassword(e.target.value)} className="bg-muted/50 text-base" />
        </div>
        <Button type="submit" disabled={busy} className="w-full font-display tracking-wider glow-cyan">
          {busy ? "SAVING..." : "SAVE PASSWORD"}
        </Button>
      </form>
    </div>
  );
}
