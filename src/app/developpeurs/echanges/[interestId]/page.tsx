import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { withdrawInterestAction } from "@/app/developpeurs/actions";
import { MessageForm } from "@/components/matching/forms";
import { declinedNotice, formatDate, StatusTag, ThreadMessages } from "@/components/matching/panels";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { requireUser } from "@/lib/auth/current";
import { developerDossierPath } from "@/lib/auth/developer-policy";
import { matchingService } from "@/lib/matching/matching-service";
import { getPrisma } from "@/lib/prisma";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Échange · BienDecider", robots: { index: false, follow: false } };

export default async function DeveloperThreadPage({ params, searchParams }: PageProps<"/developpeurs/echanges/[interestId]">) {
  const { interestId } = await params;
  const path = `/developpeurs/echanges/${interestId}`;
  const account = await requireUser({ role: "developer", retour: path });
  const visitor = await getSiteVisitor();
  const thread = await matchingService(getPrisma()).thread(account.userId, interestId);
  if (!thread || thread.viewer !== "developer") notFound();
  const { envoye, erreur } = await searchParams;
  const owner = thread.ownerFirstName ?? "Le porteur";
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-3xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        <Link className="inline-flex min-h-11 items-center text-forest underline" href="/developpeurs/echanges">← Mes échanges</Link>
        <p className="web-eyebrow mt-4">Échange</p>
        <h1 className="web-hero-title [overflow-wrap:anywhere]">{thread.projectTitle}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-2">
          <StatusTag state={thread} viewer="developer" />
          {thread.publicationWithdrawn && <span className="web-tag neutral">Fiche retirée</span>}
          {thread.ownerFirstName && <span>Porteur : <b>{thread.ownerFirstName}</b></span>}
        </p>
        {envoye && <p className="web-tag ok mt-4" role="status">Votre intérêt a été transmis au porteur.</p>}
        {erreur && <p className="mt-4 rounded-md bg-danger-100 p-3 text-danger" role="alert">Cette action n’est plus possible.</p>}
        {thread.status === "declined" && <p className="mt-4 rounded-lg border border-line-2 bg-surface p-4">{declinedNotice}</p>}
        {!thread.developerEligible && thread.status !== "declined" && (
          <p className="mt-4 text-ink-2">Votre dossier ne permet pas de poursuivre la mise en relation.{" "}
            <Link className="text-forest underline" href={developerDossierPath}>Voir mon dossier</Link>
          </p>
        )}
        {thread.status === "pending" && thread.developerEligible && (
          <p className="mt-4 text-ink-2">Le porteur n’a pas encore répondu. L’échange s’ouvrira s’il accepte.</p>
        )}
        <section aria-label="Votre message de présentation" className="mt-6 rounded-lg border border-line-2 bg-surface p-5">
          <h2 className="font-semibold">Votre message de présentation</h2>
          <p className="mt-1 text-sm text-ink-2">Envoyé le {formatDate(thread.createdAt)}</p>
          <p className="mt-2 whitespace-pre-wrap break-words">{thread.message}</p>
        </section>
        <Link className="mt-4 inline-flex min-h-11 items-center text-forest underline" href={`/developpeurs/projets/${thread.publicationId}`}>
          Relire la fiche
        </Link>
        {thread.open && (
          <section aria-label="Fil d’échange" className="mt-8">
            <h2 className="font-serif text-xl text-forest">Échange avec {owner}</h2>
            <ThreadMessages messages={thread.messages} otherLabel={owner} retour={path} viewer="developer" />
            {thread.developerEligible ? <MessageForm interestId={thread.id} retour={path} />
              : <p className="mt-4 text-ink-2">Cet échange est en lecture seule.</p>}
          </section>
        )}
        {thread.actions.includes("withdraw") && (
          <details className="mt-8">
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-danger">Retirer mon intérêt</summary>
            <form action={withdrawInterestAction} className="mt-2 grid gap-2 rounded-md bg-danger-100 p-3">
              <input name="interestId" type="hidden" value={thread.id} />
              <p className="text-sm">Votre manifestation et cet échange seront effacés pour vous et pour le porteur.</p>
              <button className="min-h-11 rounded-full bg-danger px-5 font-semibold text-white" type="submit">Confirmer le retrait</button>
            </form>
          </details>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
