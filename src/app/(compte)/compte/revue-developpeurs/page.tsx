import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { reviewDossierAction } from "../dossier-developpeur/actions";
import { Submit } from "@/components/account/form";
import { requireUser } from "@/lib/auth/current";
import { developerDossierService, isDeveloperReviewer, missingDossierRequirements } from "@/lib/auth/developer-dossier";
import { developerPolicy } from "@/lib/auth/developer-policy";
import { getPrisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Revue des dossiers · BienDecider", robots: { index: false, follow: false } };

const path = "/compte/revue-developpeurs";
const states = {
  draft: "À compléter",
  pending: "En cours de vérification",
  approved: "Contrôle professionnel approuvé",
  needs_changes: "À corriger",
  restricted: "Restreint",
} as const;
const panel = "mt-6 space-y-3 rounded-lg border border-line-2 bg-surface p-5 sm:p-8";
const input = "min-h-11 min-w-0 rounded-md border border-line-2 bg-white px-3";
const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });

export default async function DeveloperReviewPage({ searchParams }: PageProps<"/compte/revue-developpeurs">) {
  const { userId } = await requireUser({ retour: path });
  const policy = developerPolicy();
  if (!policy || !isDeveloperReviewer(userId)) notFound();
  const service = developerDossierService(getPrisma(), policy);
  const { dossier: target, resultat, apres } = await searchParams;
  if (typeof target !== "string") {
    const queue = await service.reviewQueue(userId, typeof apres === "string" ? apres : undefined);
    if (!queue) notFound();
    return (
      <>
        <h1 className="web-hero-title">Revue des dossiers développeurs</h1>
        <section className={panel} aria-label="Dossiers soumis">
          {!queue.items.length && <p>Aucun dossier à afficher.</p>}
          <ul className="space-y-2">
            {queue.items.map((item) => (
              <li key={item.userId} className="break-words">
                <Link className="inline-flex min-h-11 items-center font-semibold text-forest underline" href={`${path}?dossier=${item.userId}`}>
                  {item.user.name}
                </Link>{" · "}{states[item.state]}{item.submittedAt && ` · ${date.format(item.submittedAt)}`}
              </li>
            ))}
          </ul>
          {queue.next && <Link className="text-forest underline" href={`${path}?apres=${queue.next}`}>Dossiers suivants</Link>}
        </section>
      </>
    );
  }
  const dossier = await service.readForReview(userId, target);
  if (!dossier) notFound();
  const missing = missingDossierRequirements(dossier, policy);
  return (
    <>
      <Link className="inline-flex min-h-11 items-center text-forest underline" href={path}>← Dossiers soumis</Link>
      <h1 className="web-hero-title break-words">{dossier.user.name}</h1>
      <p className="mt-3">{states[dossier.state]}</p>
      {resultat === "reviewed" && <p role="status">Décision enregistrée.</p>}
      {resultat && resultat !== "reviewed" && (
        <p className="mt-3 text-danger" role="alert">{resultat === "conflict"
          ? "Le dossier a changé. Relisez cette révision avant de décider."
          : "Décision refusée. Pour approuver, le dossier doit être soumis et complet, avec une source et une référence de contrôle."}
        </p>
      )}
      <section className={panel} aria-label="Éléments déclarés">
        <h2 className="font-serif text-xl font-semibold text-forest">Activité et pièces du dossier</h2>
        <dl className="grid gap-1 break-words">
          <dt className="font-semibold">Pays d’établissement</dt><dd>{dossier.country || "Non renseigné"}</dd>
          <dt className="font-semibold">Nom professionnel</dt><dd>{dossier.businessName ?? "Non renseigné"}</dd>
          <dt className="font-semibold">Identifiant</dt><dd>{dossier.businessIdentifier ?? "Non renseigné"}</dd>
          <dt className="font-semibold">Forme juridique</dt><dd>{dossier.legalForm ?? "Non renseignée"}</dd>
          {dossier.professionalStatus === "company" && (
            <><dt className="font-semibold">Pouvoir de représentation déclaré</dt><dd>{dossier.representsCompany ? "Oui" : "Non"}</dd></>
          )}
          <dt className="font-semibold">Adresse e-mail confirmée</dt><dd>{dossier.emailConfirmedAt ? date.format(dossier.emailConfirmedAt) : "Non"}</dd>
          <dt className="font-semibold">Exigences remplies</dt><dd>{4 - missing.length} sur 4</dd>
          <dt className="font-semibold">Accroche du profil</dt><dd>{dossier.user.headline || "Non renseignée"}</dd>
          <dt className="font-semibold">Compétences déclarées</dt><dd>{dossier.user.skills.join(", ") || "Non renseignées"}</dd>
        </dl>
        <h3 className="font-semibold">Acceptations consignées</h3>
        {dossier.acceptances.length ? (
          <ul className="list-disc pl-5">{dossier.acceptances.map(({ document, version, acceptedAt }) => (
            <li key={`${document}:${version}`}>{document} · {version} · {date.format(acceptedAt)}</li>
          ))}</ul>
        ) : <p>Aucune acceptation.</p>}
      </section>
      <form action={reviewDossierAction} className={panel}>
        <h2 className="font-serif text-xl font-semibold text-forest">Décision de revue</h2>
        <p>Vérifiez l’activité et la cohérence du dossier sur une source officielle ou un justificatif adapté. N’inscrivez aucune donnée confidentielle dans le motif communiqué au développeur.</p>
        <a className="text-forest underline" href="https://annuaire-entreprises.data.gouv.fr/" rel="noreferrer" target="_blank">Consulter l’Annuaire des entreprises (nouvel onglet)</a>
        <input type="hidden" name="developerId" value={dossier.userId} />
        <input type="hidden" name="revision" value={dossier.revision} />
        <label className="grid gap-1">Décision
          <select className={input} name="decision" required defaultValue="">
            <option value="" disabled>Choisir une décision</option>
            {dossier.state === "pending" && !missing.length && <option value="approved">Approuver le contrôle professionnel</option>}
            <option value="needs_changes">Demander une correction ou un réexamen</option>
            <option value="restricted">Restreindre</option>
          </select>
        </label>
        <label className="grid gap-1">Source de la vérification (obligatoire pour approuver)
          <input className={input} name="source" maxLength={160} />
        </label>
        <label className="grid gap-1">Référence du contrôle (obligatoire pour approuver)
          <input className={input} name="reference" maxLength={160} />
        </label>
        <label className="grid gap-1">Motif de la décision
          <textarea className={input} name="reason" maxLength={600} required rows={3} />
        </label>
        <label className="flex items-start gap-2">
          <input className="mt-1" name="confirmDecision" required type="checkbox" /> Je confirme la décision pour cette révision.
        </label>
        <Submit>Enregistrer la décision</Submit>
      </form>
      <section className={panel} aria-label="Historique des décisions">
        <h2 className="font-serif text-xl font-semibold text-forest">Historique des décisions</h2>
        {dossier.reviews.length ? <ul className="space-y-2 break-words">{dossier.reviews.map((decision) => (
          <li key={decision.id}>
            {date.format(decision.reviewedAt)} · {states[decision.decision]} · révision {decision.revision} · revue {decision.reviewerId ?? "compte supprimé"}
            {decision.source && ` · ${decision.source}`}{decision.reference && ` · ${decision.reference}`}<br />
            {decision.reason}
          </li>
        ))}</ul> : <p>Aucune décision.</p>}
      </section>
    </>
  );
}
