import Link from "next/link";
import { logoutAction } from "@/app/(compte)/actions";
import { WebBrand } from "@/app/web-brand";
import { projectHref, type SiteVisitor } from "@/lib/site/visitor";

const roles = { entrepreneur: "Entrepreneur", developer: "Développeur" } as const;

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => [...part][0]?.toUpperCase()).join("") || "?";
}

export function SiteHeader({ variant = "home", visitor }: {
  variant?: "home" | "workspace";
  visitor: SiteVisitor;
}) {
  const { currentProject } = visitor;
  const workspace = variant === "workspace";
  return (
    <header className={workspace ? "web-topbar" : "web-topbar web-topbar-public"}>
      <nav aria-label="Navigation principale">
        <WebBrand />
        <div className={workspace ? "flex items-center gap-1" : "flex min-w-0 flex-wrap items-center justify-end gap-1"}>
          {workspace && visitor.kind === "guest" && (
            <Link className="web-nav-link max-[479px]:hidden" href="/">Accueil</Link>
          )}
          {!workspace && visitor.kind !== "entrepreneur" && (
            <Link className="web-nav-link bg-forest text-center font-semibold text-white hover:bg-forest-700 max-[379px]:px-2 max-[379px]:text-xs" href="/developpeurs">
              Espace développeurs
            </Link>
          )}
          {currentProject && visitor.kind === "guest" && (
            <Link aria-label="Reprendre mon projet" className="web-nav-link max-[379px]:hidden" href={projectHref(currentProject)}>
              Reprendre<span className="hidden min-[480px]:inline">&nbsp;mon projet</span>
            </Link>
          )}
          {visitor.kind === "entrepreneur" && (
            <Link className="web-nav-link max-[479px]:hidden" href="/projets">Mes projets</Link>
          )}
          {visitor.kind === "developer" && (
            <>
              {workspace && <Link className="web-nav-link max-[479px]:hidden" href="/developpeurs">Projets publiés</Link>}
              <Link className="web-nav-link max-[479px]:hidden" href="/developpeurs/echanges">Mes échanges</Link>
            </>
          )}
          {visitor.kind === "guest" ? (
            <Link className="web-nav-link font-semibold max-[379px]:px-1 max-[379px]:text-xs" href="/connexion">Se connecter</Link>
          ) : (
            <details className="web-account-menu">
              <summary aria-label={`Mon compte : ${visitor.name}`}>
                <span aria-hidden="true" className="web-account-face">{initials(visitor.name)}</span>
              </summary>
              <div className="web-account-panel">
                <p className="web-account-head">
                  <b>{visitor.name}</b>
                  <small>{roles[visitor.kind]} · {visitor.email}</small>
                </p>
                {visitor.kind === "entrepreneur" && <Link href="/projets">Mes projets</Link>}
                {visitor.kind === "developer" && <Link href="/developpeurs/echanges">Mes échanges</Link>}
                <Link href="/compte">Mon compte</Link>
                {visitor.admin && <Link href="/admin">Administration</Link>}
                <form action={logoutAction}>
                  <button type="submit">Se déconnecter</button>
                </form>
              </div>
            </details>
          )}
        </div>
      </nav>
    </header>
  );
}