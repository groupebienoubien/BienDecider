import type { Metadata } from "next";
import { AccountHeader } from "@/components/account/account-header";
import { NotificationsForm, WhatsAppLinkSection } from "@/components/account/forms";
import { CHANNEL_LINK_CONSENT, channelHashKey, channelLinkService } from "@/lib/auth/channel-link";
import { requireUser } from "@/lib/auth/current";
import { simulatorEnabled } from "@/lib/conversation/whatsapp-simulator";
import { getPrisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Notifications · Mon compte · BienDecider" };

export default async function AccountNotificationsPage() {
  const { user } = await requireUser({ retour: "/compte/notifications" });
  const linkedChannels = await channelLinkService(getPrisma()).listLinked(user.id);
  const simulatorAvailable = simulatorEnabled() && Boolean(channelHashKey());

  return (
    <>
      <AccountHeader active="notifications" user={user} />
      <NotificationsForm notifyByEmail={user.notifyByEmail} role={user.role} />
      {(simulatorAvailable || linkedChannels.length > 0) && (
        <WhatsAppLinkSection
          consentText={CHANNEL_LINK_CONSENT.text}
          enabled={simulatorAvailable}
          linkedChannels={linkedChannels}
        />
      )}
    </>
  );
}
