import type { Metadata } from "next";
import Link from "next/link";
import {
  requestDeveloperEmailAction, saveCommitmentsAction, submitDossierAction,
} from "./actions";
import { AccountHeader } from "@/components/account/account-header";
import { DeveloperBusinessForm } from "@/components/account/developer-business-form";
import { Submit } from "@/components/account/form";
import { requireUser } from "@/lib/auth/current";
import { developerDossierService, hasMinimalDeveloperProfile, missingDossierRequirements } from "@/lib/auth/developer-dossier";
import {
  developerCommitments, developerDossierPath, developerPolicy, requiredDeveloperAcceptances,
} from "@/lib/auth/developer-policy";
import { getPrisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Dossier professionnel · Mon compte · BienDecider", robots: { index: false, follow: false } };

const panel = "mt-6 space-y-3 rounded-lg border border-line-2 bg-surface p-5 sm:p-8";
const titles = {
  draft: "À compléter",
  pending: "En cours de vérification",
  approved: "Éligible",
  needs_changes: "À corriger",
  restricted: "Restreint",
} as const;
const requiredLabels = {
  email: "Confirmer votre adresse e-mail",
  business: "Renseigner une activité professionnelle et ses informations",
  profile: "Ajouter une accroche et des compétences dans votre profil",
  acceptances: "Accepter les textes et engagements obligatoires",
};
const notices: Record<string, string> = {
  email: "Lien envoyé. Consultez votre boîte e-mail.",
  confirme: "Votre adresse e-mail est confirmée.",
  engagements: "Vos acceptations ont été enregistrées.",
  soumis: "Votre dossier a été soumis pour vérification.",
};
const errors: Record<string, string> = {
  unavailable: "L’envoi du lien est indisponible pour le moment.",
  already_confirmed: "Votre adresse e-mail est déjà confirmée.",
  rate_limited: "Attendez une minute avant de demander un autre lien.",
  invalid_token: "Ce lien est expiré ou invalide pour ce compte. Demandez un nouveau lien.",
  conflict: "Le dossier ou les textes ont changé. Vérifiez les informations avant de continuer.",
  invalid_input: "Cochez les textes ou les engagements que vous acceptez.",
  incomplete: "Complétez les éléments indiqués avant de soumettre votre dossier.",
  invalid_state: "Votre dossier ne peut pas être soumis dans son état actuel.",
  restricted: "Votre dossier est restreint. Consultez le motif affiché.",
};

export default async function DeveloperDossierPage({ searchParams }: PageProps<"/compte/dossier-developpeur">) {
  const { userId, user } = await requireUser({ role: "developer", retour: developerDossierPath });
  const policy = developerPolicy();
  if (!policy) return (
    <>
      <AccountHeader user={user} />
      <section className={panel}>
        <h2 className="font-serif text-xl font-semibold text-forest">Dossier professionnel</h2>
        <p>La vérification de l’activité professionnelle n’est pas encore ouverte. Vous pouvez préparer votre profil et consulter les fiches publiées, mais pas encore vous manifester pour un projet.</p>
        <Link className="inline-flex min-h-11 items-center text-forest underline" href="/compte">Retour à mon profil</Link>
      </section>
    </>
  );
  const dossier = await developerDossierService(getPrisma(), policy).read(userId);
  const { ok, erreur } = await searchParams;
  const notice = typeof ok === "string" && Object.hasOwn(notices, ok) ? notices[ok] : null;
  const error = typeof erreur === "string" ? (Object.hasOwn(errors, erreur) ? errors[erreur] : "Cette action n’a pas pu aboutir.") : null;
  const missing = dossier ? missingDossierRequirements(dossier, policy)
    : (["email", "business", "profile", "acceptances"] as const).filter((key) => key !== "profile" || !hasMinimalDeveloperProfile(user));
  const state = dossier?.state ?? "draft";
  const restricted = state === "restricted";
  const title = state === "approved" && missing.length ? titles.draft : titles[state];
  const required = requiredDeveloperAcceptances(policy);
  const acceptances = required.map((text) => ({
    ...text,
    accepted: dossier?.acceptances.some(({ document, version }) => document === text.document && version === text.version) ?? false,
  }));
  const lastDecision = dossier?.reviews[0];
  return (
    <>
      <AccountHeader active="dossier" user={user} />
      <h2 className="mt-6 font-serif text-2xl font-semibold text-forest">Dossier professionnel</h2>
      <p className="mt-3">Votre dossier doit être complet et votre activité vérifiée avant toute mise en relation. La vérification ne certifie pas vos compétences.</p>
      {notice && <p className="web-tag ok mt-4" role="status">{notice}</p>}
      {error && <p className="mt-4 rounded-md bg-danger-100 p-3 text-danger" role="alert">{error}</p>}
      <section className={panel} aria-labelledby="etat-dossier">
        <h2 id="etat-dossier" className="font-serif text-xl font-semibold text-forest">État du dossier : {title}</h2>
        <label className="grid gap-1">
          {4 - missing.length} sur 4 éléments complétés
          <progress className="w-full" max={4} value={4 - missing.length} />
        </label>
        {missing.length > 0 && <ul className="list-disc pl-5">{missing.map((item) => <li key={item}>{requiredLabels[item]}</li>)}</ul>}
        {lastDecision && (state === "restricted" || state === "needs_changes") && (
          <>
            <p className="wrap-break-word">Motif : {lastDecision.reason}</p>
            <p>Pour demander un réexamen, utilisez le <Link href="/mentions-legales" className="text-forest underline">contact du service</Link>.</p>
          </>
        )}
        {(state === "draft" || state === "needs_changes") && dossier && !missing.length && (
          <form action={submitDossierAction}>
            <input name="revision" type="hidden" value={dossier.revision} />
            <Submit>Soumettre mon dossier</Submit>
          </form>
        )}
      </section>
      <section className={panel} aria-labelledby="confirmation-email">
        <h2 id="confirmation-email" className="font-serif text-xl font-semibold text-forest">Adresse e-mail</h2>
        <p className="break-all">{user.email} · {dossier?.emailConfirmedAt ? "Confirmée" : "À confirmer"}</p>
        {!dossier?.emailConfirmedAt && (
          <form action={requestDeveloperEmailAction}>
            <Submit>Envoyer le lien de confirmation</Submit>
          </form>
        )}
      </section>
      {!restricted && <DeveloperBusinessForm dossier={dossier && {
        revision: dossier.revision, country: dossier.country, professionalStatus: dossier.professionalStatus,
        businessIdentifier: dossier.businessIdentifier, businessName: dossier.businessName, legalForm: dossier.legalForm,
        representsCompany: dossier.representsCompany, employmentCompatible: dossier.employmentCompatible, insurance: dossier.insurance,
      }} />}
      <section className={panel} aria-labelledby="profil-developpeur">
        <h2 id="profil-developpeur" className="font-serif text-xl font-semibold text-forest">Profil de présentation</h2>
        <Link className="inline-flex min-h-11 items-center text-forest underline" href="/compte">Gérer mon accroche et mes compétences</Link>
      </section>
      <section className={panel} aria-labelledby="engagements-developpeur">
        <h2 id="engagements-developpeur" className="font-serif text-xl font-semibold text-forest">Textes et engagements</h2>
        <p>Consultez les <Link className="text-forest underline" href="/cgu">CGU</Link> et la{" "}
          <Link className="text-forest underline" href="/confidentialite">politique de confidentialité</Link>.
        </p>
        <form action={saveCommitmentsAction} className="space-y-3">
          <input type="hidden" name="termsVersion" value={policy.terms} />
          <input type="hidden" name="commitmentsVersion" value={policy.commitments} />
          {acceptances.map(({ document, version, accepted }) => (
            <label className="flex items-start gap-2" key={document}>
              <input className="mt-1" defaultChecked={accepted} disabled={accepted || restricted}
                name="acceptance" type="checkbox" value={document} />
              <span>{document === "terms" ? "J’accepte les conditions générales d’utilisation." : developerCommitments[document]}{" "}
                <small className="text-ink-2">Version {version}{accepted && " · acceptée"}</small>
              </span>
            </label>
          ))}
          {!restricted && acceptances.some(({ accepted }) => !accepted) && <Submit>Enregistrer mes acceptations</Submit>}
        </form>
      </section>
    </>
  );
}
