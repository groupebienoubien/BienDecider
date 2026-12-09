"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  changePasswordAction, deleteAccountAction, forgotPasswordAction, generateWhatsAppLinkCodeAction,
  loginAction, notificationsAction, registerAction, resetPasswordAction, revokeWhatsAppLinkAction,
  updateProfileAction,
} from "@/app/(compte)/actions";
import { AccountForm, Field, initialFormState, Submit } from "./form";

const linkStyle = "inline-flex min-h-11 items-center text-forest underline";

export function LoginForm({ retour }: { retour?: string }) {
  const [state, action] = useActionState(loginAction, initialFormState);
  return (
    <AccountForm action={action} label="Connexion" state={state}>
      {retour && <input name="retour" type="hidden" value={retour} />}
      <Field autoComplete="email" label="Adresse e-mail" name="email" state={state} type="email" />
      <Field autoComplete="current-password" label="Mot de passe" name="password" state={state} type="password" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Submit>Se connecter</Submit>
        <Link className={linkStyle} href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
      </div>
    </AccountForm>
  );
}

export function RegisterForm({
  retour,
  initialRole,
  entrepreneurOnly = false,
}: {
  retour?: string;
  initialRole: "entrepreneur" | "developer";
  entrepreneurOnly?: boolean;
}) {
  const [state, action] = useActionState(registerAction, initialFormState);
  const [role, setRole] = useState(entrepreneurOnly ? "entrepreneur" : state.values?.role || initialRole);
  const termsError = state.errors?.terms;
  const roleChoice = (value: string, title: string, description: string) => (
    <label className="flex min-h-11 cursor-pointer gap-3 rounded-md border border-line-2 p-3 has-checked:border-forest has-checked:bg-forest-50">
      <input checked={role === value} name="role" onChange={() => setRole(value)} type="radio" value={value} />
      <span><b className="block">{title}</b><span className="text-sm text-ink-2">{description}</span></span>
    </label>
  );
  return (
    <AccountForm action={action} label="Créer un compte" state={state}>
      {retour && <input name="retour" type="hidden" value={retour} />}
      {entrepreneurOnly ? (
        <>
          <input name="role" type="hidden" value="entrepreneur" />
          <p className="font-semibold">Compte entrepreneur</p>
        </>
      ) : (
        <fieldset className="grid gap-2">
          <legend className="mb-2 font-semibold">Vous êtes</legend>
          {roleChoice("entrepreneur", "Entrepreneur", "Je veux clarifier et confier un projet.")}
          {roleChoice("developer", "Développeur", "Je veux proposer mes services.")}
          {state.errors?.role && <small className="text-danger">{state.errors.role}</small>}
        </fieldset>
      )}
      <Field autoComplete="name" label="Nom ou pseudonyme" name="name" state={state} />
      <Field autoComplete="email" label="Adresse e-mail" name="email" state={state} type="email" />
      <Field
        autoComplete="new-password" hint="Au moins 8 caractères." label="Mot de passe"
        name="password" state={state} type="password"
      />
      {role === "developer" && (
        <>
          <Field hint="Une phrase visible des entrepreneurs." label="Accroche" name="headline" required={false} state={state} />
          <Field hint="Séparées par des virgules, par exemple : React, automatisation." label="Compétences" name="skills" state={state} />
        </>
      )}
      <div className="grid gap-1">
        <label className="flex items-start gap-2">
          <input
            aria-describedby={termsError ? "terms-erreur" : undefined}
            aria-invalid={termsError ? true : undefined}
            className="mt-1.5"
            defaultChecked={state.values?.terms === "on"}
            name="terms"
            type="checkbox"
          />
          <span>J’accepte les conditions d’utilisation <span className="text-ink-3">(version provisoire)</span>.</span>
        </label>
        {termsError && <small className="text-danger" id="terms-erreur">{termsError}</small>}
      </div>
      <Submit>Créer mon compte</Submit>
    </AccountForm>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, initialFormState);
  if (state.saved) {
    return (
      <p className="mt-6 rounded-lg border border-line-2 bg-surface p-5" role="status">
        Si un compte existe pour <b>{state.values?.email}</b>, un lien de réinitialisation vient d’être envoyé.
        Il est valable une heure.
      </p>
    );
  }
  return (
    <AccountForm action={action} label="Mot de passe oublié" state={state}>
      <Field autoComplete="email" label="Adresse e-mail du compte" name="email" state={state} type="email" />
      <Submit>Recevoir un lien</Submit>
    </AccountForm>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, initialFormState);
  return (
    <AccountForm action={action} label="Nouveau mot de passe" state={state}>
      <input name="token" type="hidden" value={token} />
      <Field
        autoComplete="new-password" hint="Au moins 8 caractères." label="Nouveau mot de passe"
        name="password" state={state} type="password"
      />
      <Submit>Enregistrer</Submit>
    </AccountForm>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="font-serif text-xl font-semibold text-forest">{children}</h2>;
}

type PublicProfile = {
  headline: string | null; skills: string[]; location: string | null;
  experience: string | null; availability: string | null; approach: string | null;
};

export function ProfileForm({ user }: {
  user: { name: string; email: string; role: "entrepreneur" | "developer" } & PublicProfile;
}) {
  const [state, action] = useActionState(updateProfileAction, initialFormState);
  const developer = user.role === "developer";
  return (
    <AccountForm action={action} label="Informations" state={state}>
      <SectionTitle>{developer ? "Informations et profil public" : "Informations"}</SectionTitle>
      <Field autoComplete="name" defaultValue={user.name} label="Nom ou pseudonyme" name="name" state={state} />
      <Field autoComplete="email" defaultValue={user.email} label="Adresse e-mail" name="email" state={state} type="email" />
      <Field
        autoComplete="current-password" hint="Demandé uniquement pour changer d’adresse e-mail."
        label="Mot de passe actuel" name="currentPassword" required={false} state={state} type="password"
      />
      {developer && (
        <>
          <p className="text-sm text-ink-2">
            Visible par les entrepreneurs à qui vous vous manifestez, avec la mention « Profil déclaratif, non vérifié ».
          </p>
          <Field defaultValue={user.headline ?? ""} label="Accroche" name="headline" required={false} state={state} />
          <Field
            defaultValue={user.skills.join(", ")} hint="Séparées par des virgules."
            label="Compétences" name="skills" state={state}
          />
          <Field defaultValue={user.location ?? ""} label="Localisation" name="location" required={false} state={state} />
          <Field defaultValue={user.experience ?? ""} hint="Par exemple : 6 ans, projets pour des commerces."
            label="Expérience" name="experience" required={false} state={state} />
          <Field defaultValue={user.availability ?? ""} hint="Par exemple : deux jours par semaine dès janvier."
            label="Disponibilité" name="availability" required={false} state={state} />
          <Field defaultValue={user.approach ?? ""} label="Façon de travailler" name="approach" required={false} state={state} />
        </>
      )}
      <Submit variant="secondary">Enregistrer</Submit>
    </AccountForm>
  );
}

export function NotificationsForm({ notifyByEmail, role }: { notifyByEmail: boolean; role: "entrepreneur" | "developer" }) {
  const [state, action] = useActionState(notificationsAction, initialFormState);
  const checked = state.values ? state.values.notify === "on" : notifyByEmail;
  return (
    <AccountForm action={action} label="Notifications" state={state}>
      <SectionTitle>Notifications</SectionTitle>
      <label className="flex items-start gap-2">
        <input className="mt-1.5" defaultChecked={checked} name="notify" type="checkbox" />
        <span>
          {role === "developer"
            ? "M’avertir par e-mail quand un porteur accepte un échange"
            : "M’avertir par e-mail quand un développeur se manifeste"}
        </span>
      </label>
      <Submit variant="secondary">Enregistrer</Submit>
    </AccountForm>
  );
}

export function DeleteAccountForm({ role }: { role: "entrepreneur" | "developer" }) {
  const [state, action] = useActionState(deleteAccountAction, initialFormState);
  return (
    <AccountForm action={action} label="Supprimer mon compte" state={state}>
      <SectionTitle>Supprimer mon compte</SectionTitle>
      <p className="text-ink-2">
        {role === "entrepreneur"
          ? "Votre compte et tous vos projets, conversations et fiches seront effacés définitivement."
          : "Votre compte, votre profil public, vos manifestations d’intérêt et vos échanges seront effacés définitivement."}
      </p>
      <Field autoComplete="current-password" label="Mot de passe" name="currentPassword" state={state} type="password" />
      <Submit variant="danger">Supprimer définitivement</Submit>
    </AccountForm>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePasswordAction, initialFormState);
  return (
    <AccountForm action={action} label="Mot de passe" state={state}>
      <SectionTitle>Mot de passe</SectionTitle>
      <Field autoComplete="current-password" label="Mot de passe actuel" name="currentPassword" state={state} type="password" />
      <Field
        autoComplete="new-password" hint="Au moins 8 caractères. Vos autres sessions seront fermées."
        label="Nouveau mot de passe" name="password" state={state} type="password"
      />
      <Submit variant="secondary">Modifier le mot de passe</Submit>
    </AccountForm>
  );
}

function RevokeWhatsAppLinkForm({ identityId }: { identityId: string }) {
  const [state, action] = useActionState(revokeWhatsAppLinkAction, initialFormState);
  return (
    <AccountForm action={action} label="Révoquer le rattachement WhatsApp" state={state}>
      <input name="identityId" type="hidden" value={identityId} />
      <Submit variant="secondary">Révoquer</Submit>
    </AccountForm>
  );
}

export function WhatsAppLinkSection({ enabled, consentText, linkedChannels }: {
  enabled: boolean;
  consentText: string;
  linkedChannels: { id: string }[];
}) {
  const [state, action] = useActionState(generateWhatsAppLinkCodeAction, initialFormState);
  return (
    <section className="mt-6 rounded-lg border border-line-2 bg-surface p-5 sm:p-8">
      <h2 className="font-serif text-xl font-semibold text-forest">WhatsApp simulé</h2>
      {enabled ? (
        <AccountForm action={action} label="Connecter mon WhatsApp" state={state}>
          <p className="text-ink-2">
            Générez un code valable dix minutes, puis envoyez <code>LIER &lt;code&gt;</code> depuis le numéro
            à associer dans le simulateur local. Aucun message WhatsApp réel n’est envoyé.
          </p>
          <div className="grid gap-1">
            <label className="flex items-start gap-2">
              <input
                aria-describedby={state.errors?.consent ? "channel-link-consent-error" : undefined}
                aria-invalid={state.errors?.consent ? true : undefined}
                className="mt-1.5"
                defaultChecked={state.values?.consent === "on"}
                name="consent"
                type="checkbox"
              />
              <span>{consentText}</span>
            </label>
            {state.errors?.consent && (
              <small className="text-danger" id="channel-link-consent-error">{state.errors.consent}</small>
            )}
          </div>
          <Submit>Générer un code</Submit>
          {state.values?.code && (
            <p className="rounded-md border border-line-2 bg-white p-4" role="status">
              Code de liaison : <output className="font-mono text-lg font-bold">{state.values.code}</output>
              <span className="block text-sm text-ink-2">Ce code n’est affiché qu’à sa création.</span>
            </p>
          )}
        </AccountForm>
      ) : (
        <p className="mt-4 text-ink-2">La liaison WhatsApp simulée est disponible uniquement dans l’environnement local.</p>
      )}
      {enabled && state.values?.code && (
        <form action={action} className="mt-3">
          <input name="intent" type="hidden" value="cancel" />
          <Submit variant="secondary">Annuler le code de liaison</Submit>
        </form>
      )}
      {linkedChannels.length > 0 && (
        <ul className="mt-5 divide-y divide-line-2">
          {linkedChannels.map((channel) => (
            <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={channel.id}>
              <span>Un numéro WhatsApp est associé à votre compte.</span>
              <RevokeWhatsAppLinkForm identityId={channel.id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
