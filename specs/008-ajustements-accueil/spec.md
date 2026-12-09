# 008 — Ajustements de l'accueil

> Statut : livrée ; US-085 validée et implémentée le 9 décembre 2026.
>
> Origine : cahier de rework externe « BienAIder V2 » (9 décembre 2026), confronté au dépôt et au site lancé en local. Seuls les écarts constatés en navigateur sont retenus ici.

## Pourquoi
L'accueil livré en 001 respecte déjà l'essentiel du cahier : accroche « Faites-en un projet clair », saisie avec libellé, bouton désactivé si la saisie est vide, protection contre le double envoi, message conservé en cas d'erreur, amorces sans envoi, démonstration « Exemple fictif » avec pause, choix d'étape, suspension hors écran et respect des mouvements réduits, aucun débordement de 320 à 1440 px.

Il reste quatre défauts confirmés qui font perdre du texte ou qui promettent plus que le produit.

## Constats vérifiés (navigateur, 9 décembre 2026)
1. Cliquer sur une amorce **efface le texte déjà saisi**. Exemple : « Je ressaisis tout dans Excel chaque soir » devient « J'ai une idée à explorer : ».
2. Recharger la page ou revenir en arrière **perd le texte saisi** avant l'envoi.
3. Le titre de l'onglet annonce « un projet prêt à développer ». Or une fiche claire ne prouve pas que le projet est faisable.
4. Dans la démonstration, seule la couleur de fond distingue l'étape active.

## User stories
- **US-080 Amorce non destructive.** Si j'ai déjà écrit quelque chose, choisir une amorce ajoute le début de phrase avant mon texte sans l'effacer. Changer d'amorce remplace seulement l'amorce précédente.
- **US-081 Brouillon conservé.** Si je recharge la page ou si je reviens sur l'accueil dans le même onglet avant d'avoir envoyé mon idée, je retrouve mon texte. Il reste dans mon navigateur et n'est jamais envoyé ailleurs tant que je n'ai pas cliqué sur « Commencer mon projet ».
- **US-082 Promesse prudente.** Le titre de la page parle d'un projet clair, pas d'un projet prêt à développer.
- **US-083 Étape active lisible sans couleur.** L'étape active de la démonstration se reconnaît par un autre repère que la couleur.
- **US-085 Accueil simplifié.** Je comprends l'aide proposée sans paragraphe d'introduction encombrant et peux lire le texte de présentation sous la zone de saisie.

## Critères d'acceptation
- [ ] Saisie vide + amorce : la saisie contient « <amorce> : », curseur à la fin, rien n'est envoyé (comportement actuel conservé).
- [ ] Saisie « Je ressaisis… » + amorce A : la saisie devient « <A> : Je ressaisis… ». Puis amorce B : « <B> : Je ressaisis… ». Le texte de l'utilisateur n'est jamais perdu.
- [ ] Après un rechargement ou un retour dans le même onglet, le brouillon non envoyé réapparaît. Il est effacé après un envoi réussi, et n'est pas gardé après la fermeture de l'onglet.
- [ ] Le brouillon n'apparaît dans aucun journal, aucune requête réseau ni aucun outil de mesure avant l'envoi explicite.
- [ ] Le titre de l'onglet et la description de la page ne disent plus « prêt à développer » ni « prêt à confier » : la mise en relation y reste facultative.
- [ ] L'étape active de la démonstration porte un repère visible autre que la couleur (par exemple un soulignement ou une coche), y compris en contraste élevé.
- [x] L'accueil n'affiche plus l'eyebrow « POUR LES ENTREPRENEURS ET LES PETITES ENTREPRISES » ni les deux paragraphes d'introduction actuels.
- [x] Le texte suivant est affiché sous le champ et les amorces, dans la colonne de saisie, sans en changer le contenu :

  > Une idée, un besoin ou simplement une envie ?
  >
  > BienAIder vous aide à y voir plus clair, à structurer votre projet et, si vous le souhaitez, à trouver le bon développeur pour le concrétiser grâce à l'IA.

- [ ] Aucune régression : pause et reprise, choix d'étape, mouvements réduits, reprise de projet, erreurs d'envoi et absence de débordement à 320, 375, 768 et 1440 px.

## Hors périmètre, avec la raison
Points du cahier écartés ou renvoyés à une autre spec :

| Recommandation du cahier | Décision | Raison |
|---|---|---|
| Fichiers `AUDIT_AS_IS.md`, `REWORK_PLAN.md`, `TEST_REPORT.md`, `CHANGELOG_REWORK.md` | Écartée | Les specs `NNN/` (spec, plan, tâches) et l'historique Git jouent déjà ce rôle. Des fichiers en plus feraient doublon (constitution §1). |
| Nouveau sous-titre « … à trouver un expert pour avancer » (proposition du cahier) | Écartée | En 006, c'est le développeur qui se manifeste. BienAIder ne garantit pas de trouver un expert. |
| Boutons « Continuer à préciser » et « Comprendre la mise en relation » dans la démonstration | Écartée | Des boutons inactifs dans un exemple fictif embrouilleraient le visiteur, qui pourrait les prendre pour de vraies actions. |
| Statuts confirmé, déduit et inconnu dans la fiche | Déjà fait | Ces statuts sont déjà gérés dans la fiche vivante (001b, 003). |
| Mise en relation avec les états `submitted`, `matched`… | Déjà fait, autrement | En 006, le développeur manifeste son intérêt et le porteur accepte ou refuse. Il n'y a ni appariement automatique ni faux profil. |
| Banc de 12 conversations | Renvoyée | Le banc existe déjà (003). Ce qui manque, c'est le rapport complet du banc 003b. Il faut le terminer avant d'ajouter des scénarios. |
| Événements analytiques | Renvoyée à 007 | Aucun outil de mesure n'est en place. Il faut d'abord une décision sur l'outil et une validation RGPD (US-061). |
| Ouverture aux particuliers, WhatsApp réel, export, tests A/B | Hors périmètre | Ces sujets demandent une décision produit ou sont déjà listés hors périmètre dans le backlog. |
| Envoi avec Entrée | Inchangée | Entrée passe à la ligne et le bouton envoie. Ce comportement est explicite et évite les envois par erreur. |

## Décisions
- Brouillon : conservé dans l'onglet seulement et effacé à sa fermeture, ce qui est plus discret sur un poste partagé (choix du porteur).
- Libellés de la démonstration (US-084, choix du porteur, 9 décembre 2026) : titre « Voyez votre idée prendre forme », étapes « 💡 Imaginez », « ✨ Construisez », « 🚀 Concrétisez ». Le sous-titre de l'étape 2 devient « Votre projet se dessine » pour ne pas répéter le titre. Les emojis sont décoratifs et masqués aux lecteurs d'écran. Le contenu des étapes reste inchangé : l'étape 3 continue de présenter la mise en relation comme facultative.
- US-085 : texte et emplacement validés par le porteur le 9 décembre 2026 ; affiché sous le champ et les amorces.
