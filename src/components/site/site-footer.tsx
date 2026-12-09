import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 border-t border-line px-3 text-center text-xs text-ink-3">
      <p className="py-2">Moteur à règles · WhatsApp simulé en local uniquement</p>
      <Link className="inline-flex min-h-11 items-center text-forest underline" href="/a-propos">Ce qui est réel</Link>
    </footer>
  );
}
