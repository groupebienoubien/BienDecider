import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate, StatusTag } from "@/components/matching/panels";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { requireUser } from "@/lib/auth/current";
import { matchingService } from "@/lib/matching/matching-service";
import { getPrisma } from "@/lib/prisma";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Développeurs intéressés · BienDecider", robots: { index: false, follow: false } };

export default async function InterestedDevelopersPage({ params }: PageProps<"/projets/[id]/developpeurs">) {
  const { id } = await params;
  const account = await requireUser({ role: "entrepreneur", retour: `/projets/${id}/developpeurs` });
  const visitor = await getSiteVisitor();
  const project = await matchingService(getPrisma()).listForProject(account.userId, id);
  if (!project) notFound();
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-3xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        <Link className="inline-flex min-h-11 items-center text-forest underline" href="/projets">← Mes projets</Link>
        <p className="web-eyebrow mt-4">Développeurs intéressés</p>
        <h1 className="web-hero-title [overflow-wrap:anywhere]">{project.title ?? "Projet sans titre"}</h1>
        {!project.publication && (
          <section className="mt-6 rounded-lg border border-line-2 bg-surface p-6">
            <h2 className="font-serif text-xl">Fiche non publiée</h2>
            <p className="mt-2 mb-4 text-ink-2">Les développeurs pourront se manifester une fois votre fiche partagée.</p>
            <Link className="inline-flex min-h-11 items-center rounded-full bg-forest px-5 font-semibold text-white"
              href={`/projets/${id}/partager`}>Partager ma fiche</Link>
          </section>
        )}
        {project.publication?.status === "withdrawn" && (
          <p className="mt-6 rounded-lg border border-line-2 bg-surface p-4" role="status">
            Publication retirée : aucune nouvelle manifestation n’est possible. Les échanges ouverts continuent.
          </p>
        )}
        {project.publication && (
          <div className="mt-8 grid gap-4">
            {project.interests.length ? project.interests.map((interest) => (
              <article className="rounded-lg border border-line-2 bg-surface p-5" key={interest.id}>
                <p className="flex flex-wrap gap-2"><StatusTag state={interest} viewer="owner" /></p>
                <h2 className="mt-3 font-serif text-xl [overflow-wrap:anywhere]">{interest.developer.name}</h2>
                {interest.developer.headline && <p className="mt-1">{interest.developer.headline}</p>}
                {interest.developer.skills.length > 0 && (
                  <p className="mt-2 text-sm text-ink-2">{interest.developer.skills.join(" · ")}</p>
                )}
                <p className="mt-3 line-clamp-3 whitespace-pre-wrap break-words">{interest.message}</p>
                <p className="mt-1 text-sm text-ink-2">Le {formatDate(interest.createdAt)}</p>
                <Link className="mt-4 inline-flex min-h-11 items-center rounded-full bg-forest px-5 font-semibold text-white"
                  href={`/projets/${id}/developpeurs/${interest.id}`}>
                  Voir le profil<span className="sr-only"> de {interest.developer.name}</span>&nbsp;→
                </Link>
              </article>
            )) : (
              <section className="rounded-lg border border-line-2 bg-surface p-6">
                <h2 className="font-serif text-xl">Aucun développeur ne s’est encore manifesté</h2>
                <p className="mt-2 text-ink-2">
                  Vous serez averti par e-mail si vous l’avez choisi dans « Mon compte ». Votre identité reste protégée tant que vous n’acceptez pas d’échanger.
                </p>
              </section>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
