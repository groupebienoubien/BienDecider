export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type EmailTransport = {
  send(message: EmailMessage): Promise<void>;
};

export function accountEmailTransport(env: NodeJS.ProcessEnv = process.env): EmailTransport | null {
  const { BREVO_API_KEY: key, EMAIL_FROM: from, NODE_ENV: mode } = env;
  if (!key) {
    if (mode !== "development") return null;
    return {
      async send({ text }) {
        console.info("[comptes] E-mail non envoyé (développement) :", text);
      },
    };
  }
  const address = from?.trim();
  const named = address?.match(/^([^<>]+)\s+<([^<>]+)>$/);
  const email = named?.[2] ?? address;
  if (!email || !/^[^\s<>@]+@[^\s<>@]+$/.test(email)) {
    console.error("[comptes] EMAIL_FROM absent ou invalide.");
    return null;
  }

  return {
    async send({ to, subject, text, html }) {
      let response: Response;
      try {
        response = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({
            sender: { email, name: named?.[1].trim() },
            to: [{ email: to }],
            subject,
            textContent: text,
            htmlContent: html,
          }),
          signal: AbortSignal.timeout(10_000),
          redirect: "error",
        });
      } catch {
        console.error("[comptes] Envoi Brevo : échec réseau.");
        throw new Error("Transactional email delivery failed.");
      }
      if (!response.ok) {
        console.error("[comptes] Envoi Brevo refusé, statut :", response.status);
        throw new Error("Transactional email delivery failed.");
      }
    },
  };
}
