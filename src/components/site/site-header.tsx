import Link from "next/link";
import { WebBrand } from "@/app/web-brand";

export function SiteHeader({ variant = "home" }: { variant?: "home" | "workspace" }) {
  return (
    <header className="web-topbar">
      <nav aria-label="Navigation principale">
        <WebBrand />
        {variant === "workspace" && (
          <Link className="web-nav-link" href="/">Accueil</Link>
        )}
      </nav>
    </header>
  );
}
