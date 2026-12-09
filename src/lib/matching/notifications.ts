import { matchingEmail, type MatchingEmailKind } from "../email/templates.ts";
import type { EmailTransport } from "../email/transport.ts";

export type MatchingNotifier = { transport: EmailTransport; appUrl: URL };

export const messageEmailInterval = 60 * 60 * 1000;

export function messageEmailDue(lastNotifiedAt: Date | null, now: Date) {
  return !lastNotifiedAt || now.getTime() - lastNotifiedAt.getTime() >= messageEmailInterval;
}

export type Notification = {
  kind: MatchingEmailKind;
  recipient: { email: string; notifyByEmail: boolean };
  projectTitle: string;
  path: string;
};

// Called after the transaction commits; a delivery failure never fails the user action.
export async function notify(notifier: MatchingNotifier | null, notification: Notification | null) {
  if (!notifier || !notification?.recipient.notifyByEmail) return false;
  const { kind, recipient, projectTitle, path } = notification;
  try {
    await notifier.transport.send(matchingEmail(kind, recipient.email, projectTitle, new URL(path, notifier.appUrl)));
    return true;
  } catch {
    console.error(`[mise en relation] Envoi de l’e-mail « ${kind} » impossible.`);
    return false;
  }
}
