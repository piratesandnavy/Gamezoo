export default function Footer() {
  return (
    <footer className="mt-16 mb-8 text-center space-y-1">
      <p className="text-sm text-muted-foreground">
        Made with <span className="text-secondary">♥</span> from <span className="font-display tracking-wider text-foreground">Nex3 Studios</span>
      </p>
      <p className="text-[10px] text-muted-foreground/50">
        © {new Date().getFullYear()} Nex3 Studios. All rights reserved.
      </p>
    </footer>
  );
}
