import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { configuredEngine } from "@/lib/conversation/engine.mts";
import { guestSessionDays } from "@/lib/conversation/web-api";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Ce qui est réel · BienAIder" };

export default async function AboutPage() {
  const visitor = await getSiteVisitor();
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-3xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        <p className="web-eyebrow">À propos de BienAIder</p>
        <h1 className="web-hero-title">Ce qui est réel, ce qui est simulé</h1>
        <div className="mt-6 space-y-6 rounded-lg border border-line-2 bg-surface p-5 leading-7 text-ink-2 sm:p-8">
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Ce que fait BienAIder</h2>
            <p>Vous décrivez votre idée dans une conversation. BienAIder en tire une fiche que vous pouvez relire. Rien n’est publié automatiquement.</p>
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Qui vous répond</h2>
            {configuredEngine() === "llm" ? (
              <p>Pour les nouveaux projets, le compagnon est une IA générative (Claude, d’Anthropic) guidée par les règles de dialogue de BienAIder. Le contenu de la conversation lui est transmis pour produire les réponses. Elle peut se tromper : vous relisez et corrigez chaque élément de votre fiche.</p>
            ) : (
              <p>Pour les nouveaux projets, le compagnon applique des règles de dialogue, sans IA générative.</p>
            )}
            <p>Un projet en cours conserve le moteur avec lequel il a démarré.</p>
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Ce que deviennent vos messages</h2>
            <p>Vos messages et votre fiche sont enregistrés sur le serveur. Sans compte, ce navigateur retrouve vos projets tant que votre session invitée est active. Elle dure {guestSessionDays} jours et peut être renouvelée quand vous utilisez votre projet. La fin de cet accès ne supprime pas ces données. Avec un compte entrepreneur, vous pouvez supprimer vos projets depuis « Mes projets » ou supprimer votre compte. La durée de conservation reste à valider ; n’indiquez pas de données personnelles réelles dans la conversation.</p>
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Partager votre fiche et échanger</h2>
            <p>Quand votre fiche est prête, vous pouvez la garder privée ou, avec un compte, la partager par lien ou la publier dans <Link className="text-forest underline" href="/developpeurs">l’espace développeurs</Link>. Seule la fiche est partagée, pas votre conversation.</p>
            <p>Un développeur peut se manifester. Vous choisissez d’ouvrir ou non un échange privé. Les profils des développeurs sont déclaratifs et non vérifiés.</p>
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Ce qui est simulé</h2>
            <p>WhatsApp est simulé pour les tests locaux. Aucun message n’est envoyé sur WhatsApp et le simulateur n’est pas accessible en production.</p>
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Ce qui n’existe pas encore</h2>
            <p>BienAIder ne gère ni les paiements ni les contrats.</p>
          </section>
          <p className="text-sm text-ink-3">Texte provisoire, en cours de relecture.</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
