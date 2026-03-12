export default function Footer() {
  return (
    <footer className="w-full py-4 text-center">
      <p className="text-[11px] text-muted-foreground/50">
        © {new Date().getFullYear()} Nex3 Studios
      </p>
    </footer>
  );
}
