import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/components/matching/panels";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { matchingService } from "@/lib/matching/matching-service";
import { getPrisma } from "@/lib/prisma";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Projets publiés · BienDecider" };

export default async function DevelopersPage({ searchParams }: PageProps<"/developpeurs">) {
  const { apres } = await searchParams;
  const visitor = await getSiteVisitor();
  const { items, nextCursor } = await matchingService(getPrisma()).feed(typeof apres === "string" ? apres : undefined);
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-3xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        <p className="web-eyebrow">Espace développeurs</p>
        <h1 className="web-hero-title">Projets publiés</h1>
        <p className="mt-4 max-w-2xl text-ink-2">
          Des besoins clarifiés par leurs porteurs, les plus récents d’abord. Lisez librement ; un compte développeur est demandé pour vous manifester.
        </p>
        <div className="mt-8 grid gap-4">
          {items.length ? items.map((item) => (
            <article className="rounded-lg border border-line-2 bg-surface p-5" key={item.publicationId}>
              {item.sector && <p><span className="web-tag neutral">{item.sector}</span></p>}
              <h2 className="mt-3 font-serif text-xl [overflow-wrap:anywhere]">{item.title}</h2>
              <p className="mt-1 text-sm text-ink-2">Publié le {formatDate(item.publishedAt)}</p>
              <Link className="mt-4 inline-flex min-h-11 items-center rounded-full bg-forest px-5 font-semibold text-white"
                href={`/developpeurs/projets/${item.publicationId}`}>
                Lire la fiche<span className="sr-only"> « {item.title} »</span>&nbsp;→
              </Link>
            </article>
          )) : (
            <section className="rounded-lg border border-line-2 bg-surface p-6">
              <h2 className="font-serif text-xl">{apres ? "Plus aucune fiche" : "Aucune fiche publique pour le moment"}</h2>
              <p className="mt-2 text-ink-2">Les fiches apparaissent ici dès qu’un porteur choisit de les rendre publiques.</p>
            </section>
          )}
        </div>
        <nav aria-label="Pagination" className="mt-6 flex flex-wrap gap-4">
          {apres && <Link className="inline-flex min-h-11 items-center text-forest underline" href="/developpeurs">Les plus récentes</Link>}
          {nextCursor && (
            <Link className="inline-flex min-h-11 items-center font-semibold text-forest underline"
              href={`/developpeurs?${new URLSearchParams({ apres: nextCursor })}`}>Fiches suivantes →</Link>
          )}
        </nav>
      </main>
      <SiteFooter />
    </>
  );
}
