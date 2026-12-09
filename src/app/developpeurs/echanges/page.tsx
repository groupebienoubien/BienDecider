import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, StatusTag } from "@/components/matching/panels";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { requireUser } from "@/lib/auth/current";
import { matchingService } from "@/lib/matching/matching-service";
import { getPrisma } from "@/lib/prisma";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Mes échanges · BienDecider" };

export default async function ExchangesPage({ searchParams }: PageProps<"/developpeurs/echanges">) {
  const account = await requireUser({ role: "developer", retour: "/developpeurs/echanges" });
  const visitor = await getSiteVisitor();
  const interests = await matchingService(getPrisma()).listForDeveloper(account.userId);
  const { retire } = await searchParams;
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-3xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        <p className="web-eyebrow">Mon espace</p>
        <h1 className="web-hero-title">Mes échanges</h1>
        {retire && <p className="web-tag ok mt-6" role="status">Intérêt retiré.</p>}
        <div className="mt-8 grid gap-4">
          {interests.length ? interests.map((interest) => (
            <article className="rounded-lg border border-line-2 bg-surface p-5" key={interest.id}>
              <p className="flex flex-wrap gap-2">
                <StatusTag state={interest} viewer="developer" />
                {interest.publicationWithdrawn && <span className="web-tag neutral">Fiche retirée</span>}
              </p>
              <h2 className="mt-3 font-serif text-xl [overflow-wrap:anywhere]">{interest.projectTitle}</h2>
              <p className="mt-1 text-sm text-ink-2">
                Manifesté le {formatDate(interest.createdAt)}
                {interest.ownerFirstName && <> · Porteur : {interest.ownerFirstName}</>}
              </p>
              <Link className="mt-4 inline-flex min-h-11 items-center rounded-full bg-forest px-5 font-semibold text-white"
                href={`/developpeurs/echanges/${interest.id}`}>
                Ouvrir<span className="sr-only"> l’échange « {interest.projectTitle} »</span>&nbsp;→
              </Link>
            </article>
          )) : (
            <section className="rounded-lg border border-line-2 bg-surface p-6">
              <h2 className="font-serif text-xl">Aucune manifestation pour l’instant</h2>
              <p className="mt-2 mb-4 text-ink-2">Parcourez les projets publiés et manifestez-vous auprès des porteurs.</p>
              <Link className="inline-flex min-h-11 items-center rounded-full bg-forest px-5 font-semibold text-white" href="/developpeurs">
                Voir les projets publiés
              </Link>
            </section>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
