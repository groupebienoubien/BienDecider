import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ExpressPanel } from "@/components/matching/panels";
import { BriefView } from "@/components/publication/brief-view";
import { currentAccount } from "@/lib/auth/current";
import { matchingService } from "@/lib/matching/matching-service";
import { attachmentService } from "@/lib/attachments/attachment-service";
import { getPrisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Fiche projet · BienDecider",
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};

export default async function PrivateBriefPage({ params }: { params: Promise<{ jeton: string }> }) {
  await connection();
  const { jeton } = await params;
  const account = await currentAccount();
  const developerId = account?.user.role === "developer" ? account.userId : null;
  const publication = await matchingService(getPrisma()).readPublication({ token: jeton }, developerId);
  if (!publication) notFound();
  const profileDocuments = developerId && publication.eligibility === "eligible"
    ? await attachmentService(getPrisma()).profileDocumentCount(developerId) : 0;
  const visitorKind = account ? account.user.role : "guest";
  return (
    <main className="web-home max-w-3xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
      <p className="web-eyebrow">BienDecider · Fiche projet</p>
      <h1 className="mb-6 font-serif text-2xl text-forest">Un projet à découvrir</h1>
      <BriefView brief={publication.brief} />
      <p className="mt-6 text-sm text-ink-2">Fiche partagée par son porteur. Les formulations lui appartiennent ; les points à préciser ne sont pas des engagements.</p>
      <div className="mt-8">
        <ExpressPanel
          interest={publication.interest} profileDocuments={profileDocuments} retour={`/fiches/${jeton}`} target={{ token: jeton }}
          visitorKind={visitorKind} withdrawn={false} eligibility={publication.eligibility}
        />
      </div>
    </main>
  );
}
