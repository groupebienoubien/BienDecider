import type { Metadata } from "next";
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
        <p className="web-eyebrow">À propos de cette démonstration</p>
        <h1 className="web-hero-title">Ce qui est réel, ce qui est simulé</h1>
        <div className="mt-6 space-y-6 rounded-lg border border-line-2 bg-surface p-5 leading-7 text-ink-2 sm:p-8">
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Ce que fait BienAIder</h2>
            <p>Vous décrivez votre idée dans une conversation. BienAIder en tire une fiche que vous pouvez relire. Rien n’est publié automatiquement.</p>
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Qui vous répond</h2>
            {configuredEngine() === "llm" ? (
              <p>Le compagnon est une IA générative (Claude, d’Anthropic) guidée par les règles de dialogue de BienAIder. Vos messages lui sont transmis pour produire les réponses. Elle peut se tromper : vous relisez et corrigez chaque élément de votre fiche. Les conversations commencées avant son activation continuent avec le moteur à règles.</p>
            ) : (
              <p>Le compagnon applique des règles de dialogue, sans IA générative.</p>
            )}
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Ce que deviennent vos messages</h2>
            <p>Vos messages et votre fiche sont enregistrés sur le serveur. Sans compte, votre navigateur peut retrouver vos projets pendant {guestSessionDays} jours à compter de la création de votre session invitée. La fin de cet accès ne supprime pas ces données. Avec un compte entrepreneur, vos projets restent accessibles depuis « Mes projets », et vous pouvez les supprimer ou supprimer votre compte. La durée de conservation reste à valider ; n’indiquez pas de données personnelles réelles.</p>
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Ce qui est simulé</h2>
            <p>WhatsApp est simulé pour les tests locaux. Aucun message n’est envoyé sur WhatsApp et le simulateur n’est pas accessible en production.</p>
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold text-forest">Ce qui n’existe pas encore</h2>
            <p>Les comptes développeur existent, mais leur espace n’est pas encore ouvert. Il n’y a pas de publication de fiche, de mise en relation avec un développeur ni de paiement.</p>
          </section>
          <p className="text-sm text-ink-3">Texte provisoire, en cours de relecture.</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
