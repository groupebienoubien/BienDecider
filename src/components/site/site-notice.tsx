import type { ReactNode } from "react";
import { getSiteVisitor } from "@/lib/site/visitor";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export async function SiteNotice({ title, children }: { title: string; children: ReactNode }) {
  const visitor = await getSiteVisitor();
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-3xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        <h1 className="web-hero-title">{title}</h1>
        <div className="mt-6 space-y-6 rounded-lg border border-line-2 bg-surface p-5 leading-7 text-ink-2 sm:p-8 [&_h2]:font-serif [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-forest">
          <p className="rounded-md bg-amber-100 p-4">
            <strong>Version provisoire du POC.</strong> Réservée à la démonstration sur des cas fictifs. Ne saisissez pas de données personnelles réelles et ne déposez pas de documents réels.
          </p>
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
