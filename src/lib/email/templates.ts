import type { EmailMessage } from "./transport.ts";

export function passwordResetEmail(to: string, resetUrl: URL): EmailMessage {
  const url = resetUrl.href;
  const href = url.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const intro = "Utilisez ce lien pour choisir un nouveau mot de passe BienDecider.";
  const expiration = "Il expire dans une heure et ne peut être utilisé qu’une seule fois.";
  const unsolicited = "Si vous n’avez pas demandé cette réinitialisation, ignorez cet e-mail.";
  return {
    to,
    subject: "Réinitialiser votre mot de passe BienDecider",
    text: `${intro}\n\n${url}\n\n${expiration}\n${unsolicited}`,
    html: `<p>${intro}</p><p><a href="${href}">Choisir un nouveau mot de passe</a></p><p>${expiration} ${unsolicited}</p>`,
  };
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function developerConfirmationEmail(to: string, link: URL): EmailMessage {
  const action = "Confirmer mon adresse e-mail";
  const details = "Le lien expire dans une heure et ne peut être utilisé qu’une fois. Si vous n’avez pas demandé cette confirmation, ignorez cet e-mail.";
  return {
    to,
    subject: `${action} · BienDecider`,
    text: `${action} : ${link.href}\n\n${details}`,
    html: `<p><a href="${escapeHtml(link.href)}">${action}</a></p><p>${details}</p>`,
  };
}

export type MatchingEmailKind = "interest_created" | "interest_accepted" | "message_posted";

const matchingTexts = {
  interest_created: {
    subject: "Un développeur s’est manifesté pour votre projet",
    intro: "Un développeur s’est manifesté pour votre projet",
    action: "Voir les développeurs intéressés",
  },
  interest_accepted: {
    subject: "Un porteur a accepté d’échanger avec vous",
    intro: "Le porteur a accepté d’échanger avec vous à propos du projet",
    action: "Ouvrir l’échange",
  },
  message_posted: {
    subject: "Un nouveau message vous attend sur BienDecider",
    intro: "Un nouveau message vous attend à propos du projet",
    action: "Lire le message",
  },
} as const;

// Never includes the message, the brief or the owner's name: only the project title and a link.
export function matchingEmail(kind: MatchingEmailKind, to: string, projectTitle: string, url: URL): EmailMessage {
  const { subject, intro, action } = matchingTexts[kind];
  const footer = "Vous pouvez désactiver ces e-mails depuis « Mon compte ».";
  return {
    to,
    subject,
    text: `${intro} « ${projectTitle} ».\n\n${action} : ${url.href}\n\n${footer}`,
    html: `<p>${intro} « ${escapeHtml(projectTitle)} ».</p><p><a href="${escapeHtml(url.href)}">${action}</a></p><p>${footer}</p>`,
  };
}
