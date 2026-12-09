import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExpressPanel, formatDate } from "@/components/matching/panels";
import { BriefView } from "@/components/publication/brief-view";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { currentAccount } from "@/lib/auth/current";
import { matchingService } from "@/lib/matching/matching-service";
import { attachmentService } from "@/lib/attachments/attachment-service";
import { getPrisma } from "@/lib/prisma";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Fiche projet · BienDecider" };

export default async function PublishedBriefPage({ params }: PageProps<"/developpeurs/projets/[publicationId]">) {
  const { publicationId } = await params;
  const visitor = await getSiteVisitor();
  const account = await currentAccount();
  const developerId = account?.user.role === "developer" ? account.userId : null;
  const publication = await matchingService(getPrisma()).readPublication({ publicationId }, developerId);
  if (!publication) notFound();
  const profileDocuments = developerId && publication.eligibility === "eligible"
    ? await attachmentService(getPrisma()).profileDocumentCount(developerId) : 0;
  const retour = `/developpeurs/projets/${publicationId}`;
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home py-10 sm:py-14" id="contenu" tabIndex={-1}>
        <Link className="inline-flex min-h-11 items-center text-forest underline" href="/developpeurs">← Projets publiés</Link>
        <p className="web-eyebrow mt-4">Fiche projet</p>
        <p className="text-sm text-ink-2">Dernière version publiée le {formatDate(publication.publishedAt)}</p>
        {publication.status === "withdrawn" && <p className="web-tag mt-3">Publication retirée par le porteur</p>}
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <BriefView brief={publication.brief} />
            <p className="mt-4 text-sm text-ink-2">Les formulations appartiennent au porteur ; les points à préciser ne sont pas des engagements.</p>
          </div>
          <aside aria-label="Votre intérêt" className="min-w-0">
            <ExpressPanel
              interest={publication.interest} profileDocuments={profileDocuments} retour={retour} target={{ publicationId }}
              visitorKind={visitor.kind} withdrawn={publication.status === "withdrawn"} eligibility={publication.eligibility}
            />
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
