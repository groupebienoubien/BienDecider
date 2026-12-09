import type { Metadata } from "next";
import { logoutAction } from "@/app/(compte)/actions";
import {
  DeleteAccountForm, NotificationsForm, PasswordForm, ProfileForm, WhatsAppLinkSection,
} from "@/components/account/forms";
import { CHANNEL_LINK_CONSENT, channelHashKey, channelLinkService } from "@/lib/auth/channel-link";
import { requireUser } from "@/lib/auth/current";
import { simulatorEnabled } from "@/lib/conversation/whatsapp-simulator";
import { getPrisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Mon compte · BienAIder" };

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
      <ProfileForm user={{ name: user.name, email: user.email, role: user.role, headline: user.headline, skills: user.skills }} />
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
