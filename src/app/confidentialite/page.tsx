import type { Metadata } from "next";
import { SiteNotice } from "@/components/site/site-notice";
import { guestSessionDays } from "@/lib/conversation/web-api";

const title = "Politique de confidentialité";
export const metadata: Metadata = { title: `${title} · BienDecider` };

export default function PrivacyPage() {
  return (
    <SiteNotice title={title}>
      <section>
        <h2>Saisie, session et compte</h2>
        <p>Avant l’envoi, le brouillon reste dans l’onglet. Après l’envoi, les messages et la fiche sont enregistrés sur le serveur. Un cookie permet de retrouver une session invitée ou de rester connecté à un compte.</p>
        <p className="mt-2">L’accès aux projets invités dure {guestSessionDays} jours et peut être renouvelé par l’usage. Son expiration ne supprime pas les données. Avec un compte entrepreneur, vous pouvez supprimer vos projets depuis « Mes projets » ou supprimer votre compte.</p>
      </section>
      <section>
        <h2>Compagnon et IA</h2>
        <p>Pour les projets qui utilisent le compagnon IA, des éléments de la conversation sont transmis à Claude (Anthropic) pour produire une réponse. Le moteur à règles ne fait pas cet appel. Un projet garde le moteur avec lequel il a démarré. Le compagnon ne lit ni le nom ni le contenu des fichiers joints.</p>
      </section>
      <section>
        <h2>Partage et échanges</h2>
        <p>Le partage par lien ou la publication expose la fiche, pas la conversation. La fiche reste privée tant que vous ne confirmez pas un partage. Un développeur peut se manifester ; vous choisissez d’ouvrir ou non un échange privé.</p>
        <p className="mt-2">Les fichiers joints ne sont pas publics. Un document de projet n’est visible dans un échange que si vous l’y joignez. Les documents du profil développeur peuvent être consultés par les porteurs de projet auprès desquels le développeur se manifeste. Retirer un fichier n’efface pas les copies déjà téléchargées.</p>
      </section>
      <section>
        <h2>Conservation et droits</h2>
        <p>Le responsable du traitement, le contact pour exercer vos droits, les bases légales, les durées de conservation et les éventuels transferts restent à confirmer. Cette notice provisoire ne remplace pas l’information validée requise avant tout usage de données réelles.</p>
      </section>
    </SiteNotice>
  );
}
