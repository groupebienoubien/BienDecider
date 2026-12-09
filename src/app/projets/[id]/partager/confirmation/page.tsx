import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrivateLink } from "@/components/publication/share-controls";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { currentAccount } from "@/lib/auth/current";
import { getPrisma } from "@/lib/prisma";
import { publicationService } from "@/lib/publication/publication-service";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Votre fiche est publiée · BienDecider", robots: { index: false, follow: false } };

export default async function PublicationConfirmationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await currentAccount();
  if (!account || account.user.role !== "entrepreneur") notFound();
  const result = await publicationService(getPrisma()).read({ kind: "user", userId: account.userId }, id);
  if (result.status !== "found" || result.project.publication?.status !== "published") notFound();
  const publication = result.project.publication;
  const isPublic = publication.visibility === "public";
  const visitor = await getSiteVisitor();

  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home py-10 sm:py-14" id="contenu" tabIndex={-1}>
        <p className="web-eyebrow">{isPublic ? "Fiche publiée · Public" : "Fiche publiée · Lien privé"}</p>
        <h1 className="web-hero-title">Bravo, votre idée sort du brouillon !</h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-2">
          {isPublic
            ? "Votre fiche est en ligne dans l’espace développeurs. Les développeurs intéressés peuvent maintenant se manifester, et c’est vous qui choisissez avec qui aller plus loin."
            : "Votre fiche est prête à être partagée, sans apparaître dans l’espace développeurs. Copiez le lien et envoyez-le aux personnes avec qui vous souhaitez en parler."}
        </p>
        {!isPublic && publication.shareToken && (
          <div className="mt-6 max-w-2xl"><PrivateLink token={publication.shareToken} /></div>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
          {isPublic && (
            <Link className="inline-flex min-h-11 items-center rounded-full bg-forest px-5 font-semibold text-white"
              href={`/projets/${id}/developpeurs`}>Voir les développeurs intéressés</Link>
          )}
          <Link className="inline-flex min-h-11 items-center font-semibold text-forest underline"
            href={`/projets/${id}/partager`}>Gérer ma publication</Link>
          <Link className="inline-flex min-h-11 items-center font-semibold text-forest underline"
            href="/projets">Mes projets</Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
