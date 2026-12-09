"use client";

import Link from "next/link";
import { useId, useState, useActionState } from "react";
import { initialFormState, AccountForm, Submit } from "@/components/account/form";
import { publicationAction } from "@/app/projets/[id]/partager/actions";
import { publicationConsentText } from "@/lib/publication/consent";

type Publication = {
  status: "published" | "withdrawn";
  visibility: "link" | "public";
  shareToken: string | null;
  currentNumber: number;
  changedSincePublication: boolean;
};

function Consent({ error }: { error?: string }) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label className="flex items-start gap-2" htmlFor={id}>
        <input aria-describedby={error ? `${id}-error` : undefined} aria-invalid={error ? true : undefined}
          id={id}
          className="mt-1.5" name="consent" type="checkbox" />
        <span>{publicationConsentText} <span className="text-ink-3">(version provisoire)</span></span>
      </label>
      {error && <small className="text-danger" id={`${id}-error`}>{error}</small>}
    </div>
  );
}

type Visibility = "private" | "link" | "public";

function VisibilityOptions({ value, onChange }: { value: Visibility; onChange: (value: Visibility) => void }) {
  const options = [
    ["private", "Privé", "Seul vous pouvez consulter le projet."],
    ["link", "Lien privé", "Seules les personnes avec le lien peuvent lire la fiche."],
    ["public", "Public", "La fiche est visible dans l’espace développeurs."],
  ] as const;
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-semibold">Qui peut lire cette fiche ?</legend>
      {options.map(([choice, label, description]) => (
        <label className="flex min-h-11 cursor-pointer gap-3 rounded-md border border-line-2 p-3 has-checked:border-forest has-checked:bg-forest-50" key={choice}>
          <input checked={value === choice} name="visibility" onChange={() => onChange(choice)} type="radio" value={choice} />
          <span><b className="block">{label}</b><span className="text-sm text-ink-2">{description}</span></span>
        </label>
      ))}
    </fieldset>
  );
}

function PublishForm({ projectId, projectVersion, enabled }: { projectId: string; projectVersion: number; enabled: boolean }) {
  const [state, action] = useActionState(publicationAction, initialFormState);
  const [visibility, setVisibility] = useState<Visibility>("public");
  return (
    <AccountForm action={action} label="Publier la fiche" state={state}>
      <input name="projectId" type="hidden" value={projectId} />
      <input name="projectVersion" type="hidden" value={projectVersion} />
      <input name="intent" type="hidden" value="publish" />
      <VisibilityOptions onChange={setVisibility} value={visibility} />
      <Consent error={state.errors?.consent} />
      <Submit disabled={!enabled}>Publier</Submit>
      {!enabled && <p className="text-sm text-ink-2">La publication sera possible lorsque les conditions seront réunies.</p>}
    </AccountForm>
  );
}

function VisibilityForm({ projectId, projectVersion, visibility }: { projectId: string; projectVersion: number; visibility: "link" | "public" }) {
  const [state, action] = useActionState(publicationAction, initialFormState);
  const [selected, setSelected] = useState<Visibility>(visibility);
  return (
    <AccountForm action={action} label="Modifier la visibilité" state={state}>
      <input name="projectId" type="hidden" value={projectId} />
      <input name="projectVersion" type="hidden" value={projectVersion} />
      <input name="intent" type="hidden" value="visibility" />
      <VisibilityOptions onChange={setSelected} value={selected} />
      <p className="text-sm text-ink-2">La visibilité s’applique à la version déjà publiée. Un brouillon modifié ne sera partagé qu’après republication.</p>
      <Consent error={state.errors?.consent} />
      <Submit variant="secondary">Enregistrer la visibilité</Submit>
    </AccountForm>
  );
}

function RepublishForm({ projectId, projectVersion }: { projectId: string; projectVersion: number }) {
  const [state, action] = useActionState(publicationAction, initialFormState);
  return (
    <AccountForm action={action} label="Republier la fiche" state={state}>
      <input name="projectId" type="hidden" value={projectId} />
      <input name="projectVersion" type="hidden" value={projectVersion} />
      <input name="intent" type="hidden" value="republish" />
      <Consent error={state.errors?.consent} />
      <Submit>Publier cette nouvelle version</Submit>
    </AccountForm>
  );
}

function SimpleAction({ projectId, intent, label, button, variant = "secondary" }: {
  projectId: string;
  intent: "regenerate-link" | "withdraw";
  label: string;
  button: string;
  variant?: "secondary" | "danger";
}) {
  const [state, action] = useActionState(publicationAction, initialFormState);
  return (
    <AccountForm action={action} label={label} state={state}>
      <input name="projectId" type="hidden" value={projectId} />
      <input name="intent" type="hidden" value={intent} />
      <Submit variant={variant}>{button}</Submit>
    </AccountForm>
  );
}

export function PrivateLink({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  const href = `/fiches/${token}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${href}`);
      setMessage("Lien copié.");
    } catch {
      setMessage("Impossible de copier le lien automatiquement. Sélectionnez et copiez le lien affiché.");
    }
  }
  return (
    <div className="grid gap-2 rounded-lg border border-line-2 bg-surface p-4">
      <p className="font-semibold">Lien privé à transmettre</p>
      <Link className="break-all text-forest underline" href={href} rel="noreferrer" target="_blank">{href}</Link>
      <button className="min-h-11 justify-self-start rounded-full border border-line-2 px-4 font-semibold text-forest"
        onClick={() => void copy()} type="button">Copier le lien</button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}

export function ShareControls({
  projectId,
  projectVersion,
  enabled,
  publication,
}: {
  projectId: string;
  projectVersion: number;
  enabled: boolean;
  publication: Publication | null;
}) {
  if (!publication || publication.status === "withdrawn") {
    return (
      <>
        {publication?.status === "withdrawn" && <p className="web-tag neutral">Brouillon privé</p>}
        {enabled && publication?.status === "withdrawn" ? (
          <RepublishForm projectId={projectId} projectVersion={projectVersion} />
        ) : (
          publication ? <p className="mt-4 text-ink-2">Complétez la fiche et retirez les coordonnées pour la republier.</p>
            : <PublishForm enabled={enabled} projectId={projectId} projectVersion={projectVersion} />
        )}
      </>
    );
  }
  return (
    <div className="grid gap-3">
      <p className="web-tag ok">
        {publication.visibility === "link" ? "Publié · lien privé" : "Publié · public"}
      </p>
      {publication.visibility === "link" && publication.shareToken && <PrivateLink token={publication.shareToken} />}
      {publication.changedSincePublication && (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-4">
          <p className="font-semibold">Votre fiche a changé depuis la publication.</p>
          <p className="mt-1 text-sm">Les développeurs voient encore la version publiée. Prévisualisez la nouvelle version, puis confirmez sa republication.</p>
          {enabled && <RepublishForm projectId={projectId} projectVersion={projectVersion} />}
        </section>
      )}
      <VisibilityForm projectId={projectId} projectVersion={projectVersion} visibility={publication.visibility} />
      {publication.visibility === "link" && (
        <SimpleAction button="Régénérer le lien" intent="regenerate-link" label="Régénérer le lien privé" projectId={projectId} />
      )}
      <SimpleAction button="Retirer la publication" intent="withdraw" label="Retirer la publication" projectId={projectId} variant="danger" />
    </div>
  );
}
