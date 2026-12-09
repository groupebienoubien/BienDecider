import type { Metadata } from "next";
import { SiteNotice } from "@/components/site/site-notice";

const title = "Conditions générales d’utilisation";
export const metadata: Metadata = { title: `${title} · BienDecider` };

export default function TermsPage() {
  return (
    <SiteNotice title={title}>
      <section>
        <h2>À quoi sert BienDecider ?</h2>
        <p>Le service vous aide à clarifier une idée et à formuler une fiche projet. Le compagnon peut se tromper ou proposer des pistes inadaptées. Relisez et corrigez la fiche avant de la partager ou d’agir sur ses suggestions.</p>
      </section>
      <section>
        <h2>Utiliser le prototype</h2>
        <p>N’utilisez que des exemples fictifs que vous avez le droit de reproduire. Ne communiquez ni informations confidentielles, ni identifiants, ni coordonnées réelles. Aucun message WhatsApp réel n’est envoyé : la simulation est réservée aux tests locaux.</p>
      </section>
      <section>
        <h2>Échanger avec un développeur</h2>
        <p>Vous choisissez de partager votre fiche et d’accepter ou non un échange. Les profils des développeurs sont déclaratifs et non vérifiés. BienDecider ne garantit ni mise en relation, ni délai, ni réalisation, et ne gère ni contrat ni paiement.</p>
      </section>
    </SiteNotice>
  );
}
