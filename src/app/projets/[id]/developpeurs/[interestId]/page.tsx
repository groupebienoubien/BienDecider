import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { decideInterestAction } from "@/app/developpeurs/actions";
import { MessageForm } from "@/components/matching/forms";
import { DeclarativeProfile, DeveloperDocuments, formatDate, StatusTag, ThreadMessages } from "@/components/matching/panels";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { requireUser } from "@/lib/auth/current";
import { matchingService } from "@/lib/matching/matching-service";
import { getPrisma } from "@/lib/prisma";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Profil du développeur · BienDecider", robots: { index: false, follow: false } };

const decisions = {
  accept: { label: "Accepter l’échange", done: "Échange accepté : le développeur voit désormais votre prénom.", style: "bg-forest text-white" },
  select: { label: "Retenir pour ce projet", done: "Développeur retenu pour ce projet.", style: "bg-forest text-white" },
  decline: { label: "Décliner", done: "Développeur décliné.", style: "border border-line-2 bg-surface text-danger" },
} as const;

export default async function InterestPage({ params, searchParams }: PageProps<"/projets/[id]/developpeurs/[interestId]">) {
  const { id, interestId } = await params;
  const path = `/projets/${id}/developpeurs/${interestId}`;
  const account = await requireUser({ role: "entrepreneur", retour: path });
  const visitor = await getSiteVisitor();
  const thread = await matchingService(getPrisma()).thread(account.userId, interestId);
  if (!thread || thread.viewer !== "owner" || thread.projectId !== id || !thread.developer) notFound();
  const { decision, erreur } = await searchParams;
  const done = typeof decision === "string" && decision in decisions ? decisions[decision as keyof typeof decisions].done : null;
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-3xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        <Link className="inline-flex min-h-11 items-center text-forest underline" href={`/projets/${id}/developpeurs`}>← Développeurs intéressés</Link>
        <p className="web-eyebrow mt-4">{thread.projectTitle}</p>
        <h1 className="web-hero-title [overflow-wrap:anywhere]">{thread.developer.name}</h1>
        <p className="mt-3"><StatusTag state={thread} viewer="owner" /></p>
        {done && <p className="web-tag ok mt-4" role="status">{done}</p>}
        {erreur && <p className="mt-4 rounded-md bg-danger-100 p-3 text-danger" role="alert">
          {erreur === "dossier" ? "Le dossier du développeur ne permet pas cette décision." : "Cette décision n’est plus possible."}
        </p>}
        {!thread.developerEligible && thread.status !== "declined" && (
          <p className="mt-4 text-ink-2">Le dossier du développeur ne permet pas de poursuivre la mise en relation pour le moment.</p>
        )}
        <div className="mt-6 grid gap-6">
          <DeclarativeProfile developer={thread.developer} />
          <DeveloperDocuments documents={thread.developerDocuments} />
          <section aria-label="Message de présentation" className="rounded-lg border border-line-2 bg-surface p-5">
            <h2 className="font-semibold">Son message</h2>
            <p className="mt-1 text-sm text-ink-2">Reçu le {formatDate(thread.createdAt)}</p>
            <p className="mt-2 whitespace-pre-wrap break-words">{thread.message}</p>
          </section>
          {thread.actions.length > 0 && (
            <section aria-label="Décision" className="rounded-lg border border-line-2 bg-surface p-5">
              <h2 className="font-semibold">Votre décision</h2>
              {thread.status === "pending" && (
                <p className="mt-1 text-sm text-ink-2">En acceptant, vous ouvrez un échange privé et le développeur voit votre prénom.</p>
              )}
              <div className="mt-3 flex flex-wrap gap-3">
                {(["accept", "select", "decline"] as const).filter((action) => thread.actions.includes(action)).map((action) => (
                  <form action={decideInterestAction} key={action}>
                    <input name="interestId" type="hidden" value={thread.id} />
                    <input name="projectId" type="hidden" value={id} />
                    <input name="decision" type="hidden" value={action} />
                    <button className={`min-h-11 rounded-full px-5 font-semibold ${decisions[action].style}`} type="submit">
                      {decisions[action].label}
                    </button>
                  </form>
                ))}
              </div>
            </section>
          )}
        </div>
        {thread.open ? (
          <section aria-label="Fil d’échange" className="mt-8">
            <h2 className="font-serif text-xl text-forest">Échange avec {thread.developer.name}</h2>
            <ThreadMessages messages={thread.messages} otherLabel={thread.developer.name} retour={path} viewer="owner" />
            {thread.developerEligible ? <MessageForm interestId={thread.id} projectDocuments={thread.projectDocuments} retour={path} />
              : <p className="mt-4 text-ink-2">Cet échange est en lecture seule.</p>}
          </section>
        ) : thread.status === "declined" && (
          <p className="mt-8 text-ink-2">L’échange est fermé.</p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
