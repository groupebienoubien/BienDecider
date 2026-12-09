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
  return (
    <header className="web-topbar">
      <nav aria-label="Navigation principale">
        <WebBrand />
        <div className="flex items-center gap-1">
          {variant === "workspace" && visitor.kind === "guest" && (
            <Link className="web-nav-link max-[479px]:hidden" href="/">Accueil</Link>
          )}
          {visitor.kind === "guest" && (
            <Link className="web-nav-link max-[479px]:hidden" href="/a-propos">Ce qui est réel</Link>
          )}
          {currentProject && (
            <Link aria-label="Reprendre mon projet" className="web-nav-link max-[379px]:hidden" href={projectHref(currentProject)}>
              Reprendre<span className="hidden min-[480px]:inline">&nbsp;mon projet</span>
            </Link>
          )}
          {visitor.kind === "entrepreneur" && (
            <Link className="web-nav-link max-[479px]:hidden" href="/projets">Mes projets</Link>
          )}
          {visitor.kind === "developer" && (
            <>
              <span aria-disabled="true" className="web-nav-link text-ink-3 max-[479px]:hidden" title="Disponible prochainement">
                Projets publiés
              </span>
              <span aria-disabled="true" className="web-nav-link text-ink-3 max-[479px]:hidden" title="Disponible prochainement">
                Mes échanges
              </span>
            </>
          )}
          {visitor.kind === "guest" ? (
            <Link className="web-nav-link font-semibold" href="/connexion">Se connecter</Link>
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
                <Link href="/compte">Mon compte</Link>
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