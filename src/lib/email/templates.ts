import type { EmailMessage } from "./transport.ts";

export function passwordResetEmail(to: string, resetUrl: URL): EmailMessage {
  const url = resetUrl.href;
  const href = url.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const intro = "Utilisez ce lien pour choisir un nouveau mot de passe BienAIder.";
  const expiration = "Il expire dans une heure et ne peut être utilisé qu’une seule fois.";
  const unsolicited = "Si vous n’avez pas demandé cette réinitialisation, ignorez cet e-mail.";
  return {
    to,
    subject: "Réinitialiser votre mot de passe BienAIder",
    text: `${intro}\n\n${url}\n\n${expiration}\n${unsolicited}`,
    html: `<p>${intro}</p><p><a href="${href}">Choisir un nouveau mot de passe</a></p><p>${expiration} ${unsolicited}</p>`,
  };
}
