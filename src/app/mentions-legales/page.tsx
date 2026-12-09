import type { Metadata } from "next";
import { SiteNotice } from "@/components/site/site-notice";

const title = "Mentions légales";
export const metadata: Metadata = { title: `${title} · BienDecider` };

export default function LegalNoticePage() {
  return (
    <SiteNotice title={title}>
      <section>
        <h2>Éditeur</h2>
        <p>Le site BienDecider est édité par <strong>Rémi Jolivalt</strong>, personne physique exploitant le service BienDecider.</p>
        <p className="mt-2">Contact : <a className="font-semibold text-forest underline" href="mailto:contact@biendecider.com">contact@biendecider.com</a></p>
        <p>Site internet : <a className="font-semibold text-forest underline [overflow-wrap:anywhere]" href="https://www.biendecider.com">https://www.biendecider.com</a></p>
        <p className="mt-2">BienDecider est une plateforme d’assistance à la clarification de projets et de mise en relation avec des développeurs indépendants.</p>
        <p className="mt-2">Les informations relatives à l’immatriculation professionnelle de l’activité BienDecider seront complétées conformément au statut juridique de son exploitant.</p>
      </section>
      <section>
        <h2>Hébergement</h2>
        <p>Le site est déployé sur Vercel. Les coordonnées légales de l’hébergeur et les autres mentions obligatoires restent à confirmer avant l’ouverture à des cas réels.</p>
      </section>
    </SiteNotice>
  );
}
