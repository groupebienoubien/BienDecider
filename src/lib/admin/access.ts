export type AdminEnvironment = Readonly<Record<string, string | undefined>>;

export function isAdminEmail(email: string | null | undefined, env: AdminEnvironment = process.env) {
  if (!email) return false;
  const wanted = email.trim().toLowerCase();
  return Boolean(env.ADMIN_EMAILS?.split(",").some((entry) => entry.trim().toLowerCase() === wanted));
}

// Coarse device label: no IP and no raw User-Agent is ever stored.
export function deviceFrom(userAgent: string | null | undefined) {
  if (!userAgent) return null;
  const kind = /Mobi|Android|iPhone|iPad/i.test(userAgent) ? "Mobile" : "Ordinateur";
  const browser = /Edg(e|A|iOS)?\//.test(userAgent) ? "Edge"
    : /OPR\//.test(userAgent) ? "Opera"
      : /Firefox\/|FxiOS\//.test(userAgent) ? "Firefox"
        : /Chrome\/|CriOS\//.test(userAgent) ? "Chrome"
          : /Safari\//.test(userAgent) ? "Safari" : "Autre navigateur";
  return `${kind} · ${browser}`;
}
