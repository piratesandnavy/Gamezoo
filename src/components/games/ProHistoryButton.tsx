import type { ComponentType } from "react";
import { Lock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

interface ProHistoryButtonProps {
  action: "Undo" | "Redo";
  available: boolean;
  icon: ComponentType<{ className?: string; size?: number }>;
  onActivate: () => void;
  className?: string;
  iconClassName?: string;
}

export default function ProHistoryButton({
  action,
  available,
  icon: ActionIcon,
  onActivate,
  className,
  iconClassName,
}: ProHistoryButtonProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const hasAccess = user?.subscriptionTier === "pro" || user?.subscriptionTier === "ultra";

  const activate = () => {
    if (!hasAccess) {
      navigate("/subscribe");
      return;
    }
    onActivate();
  };

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={activate}
      disabled={hasAccess && !available}
      aria-label={hasAccess ? `${action} move` : `${action} move, locked`}
      title={hasAccess ? `${action} move` : `Unlock ${action.toLowerCase()}`}
      className={cn("h-auto", className)}
    >
      {hasAccess ? <ActionIcon className={iconClassName} /> : <Lock className={cn("text-neon-yellow", iconClassName)} />}
      <span>{action.toUpperCase()}</span>
    </Button>
  );
}