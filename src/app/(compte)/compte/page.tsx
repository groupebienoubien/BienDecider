import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/app/(compte)/actions";
import {
  DeleteAccountForm, NotificationsForm, PasswordForm, ProfileForm, WhatsAppLinkSection,
} from "@/components/account/forms";
import { DocumentManager } from "@/components/attachments/documents";
import { CHANNEL_LINK_CONSENT, channelHashKey, channelLinkService } from "@/lib/auth/channel-link";
import { requireUser } from "@/lib/auth/current";
import { isDeveloperReviewer } from "@/lib/auth/developer-dossier";
import { developerDossierPath, developerPolicy } from "@/lib/auth/developer-policy";
import { simulatorEnabled } from "@/lib/conversation/whatsapp-simulator";
import { getPrisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Mon compte · BienDecider" };

const roles = { entrepreneur: "Entrepreneur", developer: "Développeur" } as const;

export default async function AccountPage() {
  const { user } = await requireUser({ retour: "/compte" });
  const linkedChannels = await channelLinkService(getPrisma()).listLinked(user.id);
  return (
    <>
      <p className="web-eyebrow">Mon compte</p>
      <h1 className="web-hero-title">{user.name}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-2 text-ink-2">
        <span className="web-tag">{roles[user.role]}</span> <span className="break-all">{user.email}</span>
      </p>
      {user.role === "developer" && (
        <Link className="mt-3 inline-flex min-h-11 items-center font-semibold text-forest underline" href={developerDossierPath}>Dossier développeur</Link>
      )}
      {developerPolicy() && isDeveloperReviewer(user.id) && (
        <Link className="mt-3 block w-fit py-3 font-semibold text-forest underline" href="/compte/revue-developpeurs">Revue des dossiers développeurs</Link>
      )}
      <ProfileForm user={user} />
      {user.role === "developer" && (
        <div id="documents-profil">
          <DocumentManager
            intro="CV, références ou autres documents utiles. Ils ne sont pas publics : seuls vous et les entrepreneurs auprès desquels vous vous manifestez pouvez les télécharger, même avant leur réponse. Retirer un intérêt coupe l’accès de cet entrepreneur."
            scope={{ context: "profile" }}
            title="Documents du profil"
          />
        </div>
      )}
      <NotificationsForm notifyByEmail={user.notifyByEmail} role={user.role} />
      <PasswordForm />
      <WhatsAppLinkSection
        consentText={CHANNEL_LINK_CONSENT.text}
        enabled={simulatorEnabled() && Boolean(channelHashKey())}
        linkedChannels={linkedChannels}
      />
      <section className="mt-6 rounded-lg border border-line-2 bg-surface p-5 sm:p-8">
        <h2 className="font-serif text-xl font-semibold text-forest">Session</h2>
        <form action={logoutAction} className="mt-4">
          <button className="min-h-11 rounded-full border border-line-2 bg-surface px-5 font-semibold text-forest">
            Se déconnecter
          </button>
        </form>
      </section>
      <DeleteAccountForm role={user.role} />
    </>
  );
}
