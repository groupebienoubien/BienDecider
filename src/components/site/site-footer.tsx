import Link from "next/link";
import { configuredEngine } from "@/lib/conversation/engine.mts";

const informationLinks = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/confidentialite", label: "Politique de confidentialité" },
  { href: "/cgu", label: "CGU" },
] as const;

export function SiteFooter() {
  const engine = configuredEngine() === "llm" ? "Compagnon IA (Claude)" : "Moteur à règles";
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 border-t border-line px-3 text-center text-xs text-ink-3">
      <p className="py-2">{engine} · WhatsApp simulé en local uniquement</p>
      <nav aria-label="Informations légales" className="flex flex-wrap justify-center gap-x-3">
        {informationLinks.map(({ href, label }) => (
          <Link className="inline-flex min-h-11 items-center text-forest underline" href={href} key={href}>{label}</Link>
        ))}
      </nav>
    </footer>
  );
}
