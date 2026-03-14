import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { toast } from "sonner";

export default function NotificationToggle() {
  const { isSupported, isSubscribed, permission, subscribe, unsubscribe } =
    usePushNotifications();

  if (!isSupported) return null;

  const handleToggle = async () => {
    if (isSubscribed) {
      await unsubscribe();
      toast.info("Notifications turned off");
    } else {
      const success = await subscribe();
      if (success) {
        toast.success("🔔 You'll get daily challenge reminders!");
      } else if (permission === "denied") {
        toast.error("Notifications blocked — enable them in browser settings");
      }
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      title={isSubscribed ? "Disable notifications" : "Enable notifications"}
      className="relative h-8 w-8"
    >
      {isSubscribed ? (
        <Bell className="h-4 w-4 text-primary" />
      ) : (
        <BellOff className="h-4 w-4 text-muted-foreground" />
      )}
    </Button>
  );
}
