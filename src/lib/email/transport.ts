import nodemailer from "nodemailer";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type EmailTransport = {
  send(message: EmailMessage): Promise<void>;
};

export function accountEmailBaseUrl(env: NodeJS.ProcessEnv = process.env): URL | null {
  const configured = env.APP_BASE_URL?.trim();
  if (!configured && env.NODE_ENV === "development") return new URL("http://localhost:3000");

  const url = configured && URL.canParse(configured) ? new URL(configured) : null;
  if (url && !url.username && !url.password &&
      (url.protocol === "https:" || (url.protocol === "http:" && env.NODE_ENV === "development"))) {
    return url;
  }
  console.error("[comptes] APP_BASE_URL absente ou invalide.");
  return null;
}

export function accountEmailTransport(env: NodeJS.ProcessEnv = process.env): EmailTransport | null {
  const smtpUrl = env.SERVICE_SMTP_URL?.trim();
  if (!smtpUrl && env.NODE_ENV === "development") {
    return {
      async send({ text }) {
        console.info("[comptes] E-mail non envoyé (développement) :", text);
      },
    };
  }

  const smtp = smtpUrl && URL.canParse(smtpUrl) ? new URL(smtpUrl) : null;
  if (!smtpUrl || !smtp?.hostname || (smtp.protocol !== "smtps:" && smtp.protocol !== "smtp:")) {
    console.error("[comptes] SERVICE_SMTP_URL absente ou invalide.");
    return null;
  }
  const from = env.SERVICE_MAIL_FROM?.trim();
  const email = from?.match(/^[^<>]+\s+<([^<>]+)>$/)?.[1] ?? from;
  if (!from || /[\r\n]/.test(from) || !email || !/^[^\s<>@]+@[^\s<>@]+$/.test(email)) {
    console.error("[comptes] SERVICE_MAIL_FROM absent ou invalide.");
    return null;
  }

  const mailer = nodemailer.createTransport({
    url: smtpUrl,
    requireTLS: true,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return {
    async send(message) {
      try {
        await mailer.sendMail({ ...message, from });
      } catch {
        // SMTP responses can contain addresses or credentials.
        throw new Error("Transactional email delivery failed.");
      }
    },
  };
}
