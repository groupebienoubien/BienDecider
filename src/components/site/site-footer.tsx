import Link from "next/link";
import { configuredEngine } from "@/lib/conversation/engine.mts";

export function SiteFooter() {
  const engine = configuredEngine() === "llm" ? "Compagnon IA (Claude)" : "Moteur à règles";
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 border-t border-line px-3 text-center text-xs text-ink-3">
      <p className="py-2">{engine} · WhatsApp simulé en local uniquement</p>
      <Link className="inline-flex min-h-11 items-center text-forest underline" href="/a-propos">Ce qui est réel</Link>
      <Link className="inline-flex min-h-11 items-center text-forest underline" href="/developpeurs">Espace développeurs</Link>
    </footer>
  );
}
