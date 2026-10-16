import { useState } from "react";
import { Bug, Loader2 } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import BugReportForm from "@/components/BugReportForm";
import { GAMES } from "@/lib/games-data";
import { toast } from "sonner";

export default function QuickBugReport() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [screenshot, setScreenshot] = useState<File | null>(null);

  const gameMatch = location.pathname.match(/^\/game\/([^/]+)/);
  const gameName = gameMatch
    ? GAMES.find((g) => g.id === gameMatch[1])?.title ?? gameMatch[1]
    : "";

  const handleClick = async () => {
    setCapturing(true);
    setScreenshot(null);
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500));
    const capture = (async () => {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(document.body, {
        useCORS: true,
        logging: false,
        scale: Math.min(window.devicePixelRatio || 1, 2),
        imageTimeout: 1500,
      });
      return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    })().catch(() => null);
    try {
      const blob = await Promise.race([capture, timeout]);
      if (blob) {
        setScreenshot(new File([blob], `gamezoo-bug-${Date.now()}.png`, { type: "image/png" }));
      } else {
        toast.info("Couldn't capture the screen — you can still describe the bug");
      }
    } finally {
      setCapturing(false);
      setOpen(true);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleClick}
        disabled={capturing}
        className="h-8 w-8 text-muted-foreground hover:text-foreground"
        title="Report a bug"
      >
        {capturing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Bug className="h-4 w-4" />
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-2xl gradient-card neon-border p-0 shadow-[0_0_28px_hsl(var(--primary)/0.12)] max-h-[85vh] overflow-y-auto scrollbar-hide">
          <BugReportForm
            key={open ? "open" : "closed"}
            externalOpen
            defaultGameName={gameName}
            screenshotFile={screenshot}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
