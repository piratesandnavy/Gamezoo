import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';

interface ZooPostcardProps {
  open: boolean;
  onClose: () => void;
  petName: string;
  petEmoji: string;
  message: string;
  onMarkRead: () => void;
}

export default function ZooPostcard({ open, onClose, petName, petEmoji, message, onMarkRead }: ZooPostcardProps) {
  const handleClose = () => {
    onMarkRead();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-xs p-0 overflow-hidden border-2 border-primary/30">
        <div className="bg-gradient-to-br from-primary/10 to-secondary/10 p-5 space-y-4">
          <DialogHeader>
            <DialogTitle className="text-center font-display tracking-wider text-sm flex items-center justify-center gap-2">
              ✉️ Postcard from the Zoo
            </DialogTitle>
          </DialogHeader>

          <motion.div
            initial={{ rotateZ: -3, scale: 0.95 }}
            animate={{ rotateZ: 0, scale: 1 }}
            className="bg-card rounded-xl border border-border/50 p-4 space-y-3 shadow-lg"
          >
            <div className="flex items-center gap-2 border-b border-border/30 pb-2">
              <span className="text-2xl">{petEmoji}</span>
              <div>
                <p className="font-display text-xs tracking-wider text-foreground">{petName}</p>
                <p className="text-[9px] text-muted-foreground">GameZoo Shelter</p>
              </div>
            </div>

            <p className="text-sm text-foreground leading-relaxed italic">
              "{message}"
            </p>

            <p className="text-right text-[10px] text-muted-foreground font-display tracking-wider">
              — {petName} 🐾
            </p>
          </motion.div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleClose}
            className="w-full font-display tracking-wider text-xs"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
