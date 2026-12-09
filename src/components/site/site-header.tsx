import Link from "next/link";
import { WebBrand } from "@/app/web-brand";
import { projectHref, type SiteVisitor } from "@/lib/site/visitor";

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
          {variant === "workspace" && (
            <Link className="web-nav-link max-[479px]:hidden" href="/">Accueil</Link>
          )}
          <Link className="web-nav-link" href="/a-propos">Ce qui est réel</Link>
          {currentProject && (
            <Link aria-label="Reprendre mon projet" className="web-nav-link" href={projectHref(currentProject)}>
              Reprendre<span className="hidden min-[480px]:inline">&nbsp;mon projet</span>
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
