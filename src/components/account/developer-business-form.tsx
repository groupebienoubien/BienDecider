"use client";

import { useActionState, useState } from "react";
import { saveBusinessAction } from "@/app/(compte)/compte/dossier-developpeur/actions";
import type { DeveloperDossierView } from "@/lib/auth/developer-dossier";
import { AccountForm, Field, initialFormState, Submit } from "./form";

type Business = Pick<DeveloperDossierView,
  "revision" | "country" | "professionalStatus" | "businessIdentifier" | "businessName" |
  "legalForm" | "representsCompany" | "employmentCompatible" | "insurance"
>;
const selectClass = "min-h-11 rounded-md border border-line-2 bg-white px-3";

export function DeveloperBusinessForm({ dossier }: { dossier: Business | null }) {
  const [state, action] = useActionState(saveBusinessAction, initialFormState);
  const [status, setStatus] = useState(dossier?.professionalStatus ?? "none");
  const company = status === "company";
  const foreign = status === "foreign";
  return (
    <AccountForm action={action} label="Votre activité professionnelle" state={state}>
      <h2 className="font-serif text-xl font-semibold text-forest">Votre activité professionnelle</h2>
      <input name="revision" type="hidden" value={dossier?.revision ?? 0} />
      <label className="grid gap-1.5">
        Statut professionnel
        <select className={selectClass} name="professionalStatus" value={status} onChange={(event) => {
          const value = event.target.value;
          if (value === "none" || value === "independent" || value === "company" || value === "foreign") setStatus(value);
        }}>
          <option value="none">Pas encore de statut professionnel</option>
          <option value="independent">Microentreprise ou entreprise individuelle en France</option>
          <option value="company">Société en France</option>
          <option value="foreign">Professionnel établi hors de France</option>
        </select>
      </label>
      {status === "none" ? (
        <>
          <Field defaultValue={dossier?.country} label="Pays d’établissement prévu" name="country" required={false} state={state} />
          <p>Vous pouvez préparer votre profil. Un statut professionnel adapté est nécessaire pour vous manifester sur un projet.</p>
          <a className="text-forest underline" href="https://formalites.entreprises.gouv.fr/">Consulter les formalités officielles en France</a>
        </>
      ) : (
        <>
          {foreign && <Field defaultValue={dossier?.country === "France" ? "" : dossier?.country} label="Pays d’établissement" name="country" state={state} />}
          <Field defaultValue={dossier?.businessIdentifier ?? ""} label={foreign ? "Identifiant professionnel local" : "SIRET à 14 chiffres"} name="businessIdentifier" state={state} />
          <Field defaultValue={dossier?.businessName ?? ""} label="Nom professionnel ou raison sociale" name="businessName" state={state} />
          <Field defaultValue={dossier?.legalForm ?? ""} label="Forme juridique" name="legalForm" state={state} />
          {company && (
            <label className="flex items-start gap-2">
              <input className="mt-1" defaultChecked={state.values ? state.values.representsCompany === "on" : dossier?.representsCompany}
                name="representsCompany" type="checkbox" />
              Je suis habilité à représenter cette société.
            </label>
          )}
          <label className="grid gap-1.5">
            Compatibilité avec vos obligations de salarié
            <select className={selectClass} name="employmentCompatible" defaultValue={state.values?.employmentCompatible ??
              (dossier?.employmentCompatible == null ? "" : dossier.employmentCompatible ? "yes" : "no")}>
              <option value="">Je ne suis pas concerné</option>
              <option value="yes">Mon activité est compatible</option>
              <option value="no">Je dois encore vérifier la compatibilité</option>
            </select>
          </label>
          <p className="text-sm text-ink-2">Vérifiez notamment vos obligations de confidentialité, d’exclusivité, de non-concurrence et de propriété intellectuelle.</p>
        </>
      )}
      <label className="grid gap-1.5">
        Assurance responsabilité civile professionnelle (facultatif)
        <select className={selectClass} name="insurance" defaultValue={state.values?.insurance ?? dossier?.insurance ?? ""}>
          <option value="">Non renseignée</option>
          <option value="yes">Oui, déclarée</option>
          <option value="no">Non</option>
          <option value="pending">En cours</option>
        </select>
      </label>
      <Submit>Enregistrer mon activité</Submit>
    </AccountForm>
  );
}
