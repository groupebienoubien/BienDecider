import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getSiteVisitor } from "@/lib/site/visitor";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const visitor = await getSiteVisitor();
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
