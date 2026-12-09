# État du projet · BienDecider

Mis à jour le 8 décembre 2026, à la fin des lots 7 à 9 (lisibilité, comptes, espaces par rôle).

## En résumé

La maquette tient de bout en bout pour les deux rôles. Un entrepreneur commence sans compte, clarifie son besoin, ne crée son compte qu'au moment de publier, puis retrouve ses projets et ses échanges. Un développeur consulte, se manifeste avec un profil public et échange après acceptation. `npm test` : 24/24 tests unitaires, 32/32 contrôles navigateur.

## Fonctionnalités

| Fonctionnalité | Développée | Simulée | Testée | Prête pour la production |
|---|---|---|---|---|
| Conversation, compréhension, pistes, récapitulatif | Oui | **Oui** (règles, pas d'IA) | Oui | Non : LLM à évaluer |
| Fiche vivante, deux lectures, édition, traçabilité, maturité | Oui | — | Oui | À valider avec des utilisateurs |
| Comptes : inscription, connexion, déconnexion, mot de passe oublié, réglages, suppression | Oui | **Stockage local, pas de sécurité réelle, pas d'e-mail** | Oui | Non : backend requis |
| Rôles et droits d'accès | Oui | Appliqués dans le navigateur | Oui | Non : à appliquer côté serveur |
| Plusieurs projets par entrepreneur, projet invité rattaché | Oui | — | Oui | Non |
| Publication avec consentement, coordonnées repérées | Oui | Publication locale | Oui | Non : modération et anonymisation |
| Mise en relation : intérêts, profils publics, décisions, messagerie | Oui | Comptes de démonstration | Oui | Non |
| WhatsApp, pièces jointes, paiement, contrats | Non | — | — | Non |

## Réalisé dans ce lot

- Audit de lisibilité : notes séparées des questions, cartes pour les pistes et le récapitulatif, fiche « acquis / encore à aborder », titres « sujet · secteur », interface et code allégés.
- Comptes et sessions, deux rôles, comptes de démonstration en un clic.
- Compte entrepreneur demandé uniquement à la publication, sans quitter la page.
- Mes projets, Mon compte, profil public développeur, Mes échanges, pages protégées avec retour, menu du compte, pastilles.
- Relecture indépendante : deux défauts réels (perte du projet invité, conflit entre onglets) corrigés et couverts par des tests.

## Points d'attention

- **Dossier non versionné** : `maquette/` n'est toujours pas suivi par git. Il est recommandé de commiter cet état.
- Les sauvegardes de la version précédente (un seul projet) sont migrées : le projet en cours est conservé comme projet invité.
- La démonstration se réinitialise depuis « Ce qui est réel, ce qui est simulé ».

## Prochaines priorités recommandées

1. Tester avec 5 entrepreneurs, en mesurant notamment l'abandon au moment de la création de compte.
2. Faire lire 3 fiches par des développeurs tiers, sans la conversation.
3. Prototyper un adaptateur LLM côté serveur, évalué sur le banc moteur.
4. Concevoir le backend (comptes réels, vérification d'e-mail, droits côté serveur, modération) avec une revue de sécurité et de confidentialité.
