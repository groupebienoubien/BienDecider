import Link from "next/link";
import type { AccountRole } from "@/lib/auth/current";
import { isDeveloperReviewer } from "@/lib/auth/developer-dossier";
import { developerDossierPath, developerPolicy } from "@/lib/auth/developer-policy";

const roles = { entrepreneur: "Entrepreneur", developer: "Développeur" } as const;
const tabs = [
  { id: "profile", href: "/compte", label: "Profil" },
  { id: "notifications", href: "/compte/notifications", label: "Notifications" },
  { id: "security", href: "/compte/securite", label: "Sécurité" },
  { id: "dossier", href: developerDossierPath, label: "Dossier professionnel" },
] as const;

export function AccountHeader({ user, active }: {
  user: { id: string; name: string; email: string; role: AccountRole };
  active?: (typeof tabs)[number]["id"];
}) {
  const policy = developerPolicy();
  const showDossier = user.role === "developer" && Boolean(policy);

  return (
    <header>
      <p className="web-eyebrow">Mon compte</p>
      <h1 className="web-hero-title">{user.name}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-2 text-ink-2">
        <span className="web-tag">{roles[user.role]}</span> <span className="break-all">{user.email}</span>
      </p>
      <nav aria-label="Rubriques de mon compte" className="mt-6">
        <ul className="flex flex-wrap gap-2 border-b border-line-2 pb-3">
          {tabs.filter(({ id }) => id !== "dossier" || showDossier).map(({ id, href, label }) => (
            <li key={id}>
              <Link
                aria-current={active === id ? "page" : undefined}
                className="inline-flex min-h-11 items-center rounded-full border border-line-2 bg-surface px-4 text-sm font-semibold text-forest hover:border-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest aria-[current=page]:border-forest aria-[current=page]:bg-forest aria-[current=page]:text-white"
                href={href}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {policy && isDeveloperReviewer(user.id) && (
        <Link className="mt-2 inline-flex min-h-11 items-center font-semibold text-forest underline" href="/compte/revue-developpeurs">
          Revue des dossiers développeurs
        </Link>
      )}
    </header>
  );
}
