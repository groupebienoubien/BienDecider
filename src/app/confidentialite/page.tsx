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
        <p className="mt-2">L’accès aux projets invités dure {guestSessionDays} jours et peut être renouvelé par l’usage. Son expiration ne supprime pas les données.</p>
      </section>
      <section>
        <h2>Utilisation de l’intelligence artificielle</h2>
        <p>BienDecider utilise les modèles Claude, développés par Anthropic, par l’intermédiaire de son API. Pour les projets qui utilisent le compagnon IA, les informations nécessaires à la génération des réponses sont transmises à Anthropic. Elles peuvent notamment comprendre :</p>
        <ul className="mt-2 list-disc pl-5">
          <li>Des messages échangés avec l’assistant.</li>
          <li>Les descriptions de projets.</li>
          <li>Les objectifs et contraintes communiqués.</li>
          <li>Les éléments de contexte nécessaires à la conversation.</li>
        </ul>
        <p className="mt-2">Anthropic intervient en qualité de prestataire technique pour le traitement des requêtes. La conservation des données par Anthropic et les éventuels transferts internationaux sont régis par les conditions contractuelles applicables à l’API utilisée.</p>
        <p className="mt-2">Le moteur à règles ne transmet pas ces informations à Anthropic. Un projet garde le moteur avec lequel il a démarré. Le compagnon ne lit ni le nom ni le contenu des fichiers joints.</p>
        <p className="mt-2">Ne communiquez pas d’informations sensibles ou confidentielles qui ne sont pas nécessaires à la clarification du projet.</p>
      </section>
      <section>
        <h2>Partage et échanges</h2>
        <p>Le partage par lien ou la publication expose la fiche, pas la conversation. La fiche reste privée tant que vous ne confirmez pas un partage. Un développeur peut se manifester ; vous choisissez d’ouvrir ou non un échange privé.</p>
        <p className="mt-2">Les fichiers joints ne sont pas publics. Un document de projet n’est visible dans un échange que si vous l’y joignez. Les documents du profil développeur peuvent être consultés par les porteurs de projet auprès desquels le développeur se manifeste. Retirer un fichier n’efface pas les copies déjà téléchargées.</p>
      </section>
      <section>
        <h2>Suivi d’exploitation</h2>
        <p>Pour surveiller le service et maîtriser ses coûts, BienDecider journalise les connexions aux comptes (date, heure et type d’appareil, sans adresse IP) et la consommation du compagnon IA par projet (date, nombre de tokens, durée et résultat de chaque appel, sans le contenu des messages). Ces journaux ne sont consultables que par les administrateurs de la plateforme et sont supprimés au bout de 30 jours.</p>
      </section>
      <section>
        <h2>Conservation et suppression des données</h2>
        <h3 className="mt-3 font-semibold text-ink">Suppression des conversations</h3>
        <p>Avec un compte entrepreneur, vous pouvez supprimer un projet depuis « Mes projets ». Cette action efface aussi sa conversation et sa fiche des données actives de BienDecider, sous réserve des éventuelles obligations légales de conservation.</p>
        <h3 className="mt-3 font-semibold text-ink">Suppression du compte</h3>
        <p>Depuis « Mon compte », utilisez « Supprimer mon compte » pour supprimer votre compte et les données personnelles qui lui sont associées, sauf celles qui doivent être conservées pour satisfaire une obligation légale ou défendre des droits.</p>
        <p className="mt-2">Certaines données peuvent temporairement subsister dans des sauvegardes techniques sécurisées, conformément aux durées de conservation applicables. La suppression des données détenues par BienDecider n’entraîne pas nécessairement leur effacement immédiat chez les prestataires techniques, qui appliquent leurs propres délais de conservation contractuels.</p>
        <p className="mt-2">Pour toute question concernant la suppression des données : <a className="font-semibold text-forest underline" href="mailto:contact@biendecider.com">contact@biendecider.com</a>.</p>
        <p className="mt-2">Cette notice provisoire ne remplace pas l’information validée requise avant tout usage de données réelles. Le responsable du traitement, les bases légales, les durées de conservation et les modalités d’exercice des droits restent à confirmer.</p>
      </section>
    </SiteNotice>
  );
}
