import LegalDialog from "@/components/LegalDialog";

export default function Footer() {
  return (
    <footer className="w-full border-t border-border/30 bg-muted/10 py-4 text-center space-y-1">
      <p className="text-sm text-muted-foreground">
        Made with <span className="text-secondary">♥</span> from <a href="https://www.nex3.xyz" target="_blank" rel="noopener noreferrer" className="font-display tracking-wider text-foreground hover:text-primary transition-colors">Nex3 Studios</a>
      </p>
      <p className="text-[10px] text-muted-foreground/50 space-x-2">
        <span>© {new Date().getFullYear()} Nex3 Studios. All rights reserved.</span>
        <LegalDialog />
        <span>·</span>
        <a href="https://discord.gg/tHe5zC6B" target="_blank" rel="noopener noreferrer" className="text-muted-foreground/70 hover:text-primary transition-colors">Discord</a>
      </p>
    </footer>
  );
}
