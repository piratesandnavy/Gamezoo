import LegalDialog from "@/components/LegalDialog";

export default function Footer() {
  return (
    <footer className="w-full border-t border-border/30 bg-muted/10 py-4 text-center space-y-1">
      <p className="text-sm text-muted-foreground">
        Made with <span className="text-secondary">♥</span> from <a href="https://www.nex3.xyz" target="_blank" rel="noopener noreferrer" className="font-display tracking-wider text-foreground hover:text-primary transition-colors">Nex3 Studios</a>
      </p>
      <p className="text-[10px] text-muted-foreground/50">
        © {new Date().getFullYear()} Nex3 Studios. All rights reserved. <LegalDialog />
      </p>
    </footer>
  );
}
