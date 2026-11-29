import { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Share2, Download, BookImage } from 'lucide-react';
import { toPng } from 'html-to-image';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { postcardEdition } from '@/lib/postcard-scenes';
import PostcardScene from './PostcardScene';

interface ZooPostcardProps {
  open: boolean;
  onClose: () => void;
  petName: string;
  petEmoji: string;
  petSpecies?: string;
  petRarity?: string;
  message: string;
  postcardId?: string;
  createdAt?: string;
  onMarkRead: () => void;
  fromAlbum?: boolean;
}

export function Stamp({ stamp }: { stamp: string }) {
  return <span className={`postcard-stamp border border-dashed px-2 py-1 font-mono text-[10px] ${stamp === 'Golden Postmark' ? 'border-neon-yellow text-neon-yellow bg-neon-yellow/10' : stamp === 'Holo' ? 'border-secondary text-secondary bg-secondary/10' : 'border-primary/40 text-primary bg-primary/10'}`}>{stamp.toUpperCase()}</span>;
}

export default function ZooPostcard({ open, onClose, petName, petSpecies = '', message, postcardId, createdAt, onMarkRead, fromAlbum = false }: ZooPostcardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const { scene, stamp } = postcardEdition(postcardId ?? `${petName}:${message}`);
  const date = createdAt ? new Date(createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'A LITTLE MEMORY';
  const handleClose = () => { onMarkRead(); onClose(); };
  const handleShare = async () => {
    if (!cardRef.current) return;
    setSharing(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 3, cacheBust: true });
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `${petName}-${scene.id}.png`, { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${petName} · ${scene.title}`, text: `A little adventure from my GameZoo pet.` });
      } else {
        const a = document.createElement('a'); a.href = dataUrl; a.download = file.name; a.click(); toast.success('Postcard saved!');
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast.error('Could not share postcard');
    } finally { setSharing(false); }
  };
  return <Dialog open={open} onOpenChange={value => { if (!value) handleClose(); }}>
    <DialogContent className="w-[calc(100%-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto scrollbar-hide rounded-lg p-4 sm:p-5">
      <DialogTitle className="pr-7 font-display text-sm text-primary">POSTCARD FROM {petName.toUpperCase()}</DialogTitle>
      <DialogDescription className="sr-only">{scene.title}, a {stamp} souvenir from {petName}.</DialogDescription>
      <div ref={cardRef} className="overflow-hidden rounded-md border border-border bg-card text-card-foreground">
        <div className="flex items-center justify-between gap-2 px-3 py-2 font-mono text-[9px] text-muted-foreground"><span>GAMEZOO / FIELD NOTES</span><span>{date}</span></div>
        <PostcardScene scene={scene} species={petSpecies} name={petName} />
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-[10px] text-primary">{scene.set.toUpperCase()} / {String(scene.id).toUpperCase()}</span><Stamp stamp={stamp} /></div>
          <h3 className="font-display text-base text-foreground">{scene.title}</h3>
          <p className="text-sm leading-relaxed text-foreground">{scene.note}</p>
          {message !== scene.note && <p className="text-xs leading-relaxed text-muted-foreground">{message}</p>}
          <p className="text-right font-mono text-xs text-primary">— {petName} ♡</p>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="outline" size="sm" onClick={handleShare} disabled={sharing} className="gap-2">{sharing ? <Download className="h-4 w-4 animate-pulse" /> : <Share2 className="h-4 w-4" />}{sharing ? 'Saving…' : 'Share / save'}</Button>
        {!fromAlbum && <Button variant="secondary" size="sm" asChild><Link to="/profile?tab=collection#postcard-album" onClick={handleClose}><BookImage className="mr-2 h-4 w-4" />Album</Link></Button>}
        <Button variant="ghost" size="sm" onClick={handleClose}>Close</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
