import type { Metadata } from "next";
import { SiteNotice } from "@/components/site/site-notice";

const title = "Mentions légales";
export const metadata: Metadata = { title: `${title} · BienDecider` };

export default function LegalNoticePage() {
  return (
    <SiteNotice title={title}>
      <section>
        <h2>Éditeur et contact</h2>
        <p>BienDecider est un prototype accessible sur biendecider.com. L’identité juridique de l’éditeur, la direction de la publication et les coordonnées officielles ne sont pas encore publiées.</p>
      </section>
      <section>
        <h2>Hébergement</h2>
        <p>Le site est déployé sur Vercel. Les coordonnées légales de l’hébergeur et les autres mentions obligatoires restent à confirmer avant l’ouverture à des cas réels.</p>
      </section>
    </SiteNotice>
  );
}
