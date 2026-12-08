# État du projet · BienAIder

Mis à jour le 8 décembre 2026, à la fin des lots 0 à 6.

## En résumé

La maquette démontre le parcours complet : une idée floue devient, par la conversation, une fiche relue et partageable, puis une mise en relation choisie. Le compagnon est **simulé** (règles), mais il comprend, reformule, propose des pistes, détecte les changements d'avis et s'arrête quand le besoin est mûr. `npm test` : 16/16 tests moteur, 24/24 contrôles navigateur.

## Fonctionnalités

| Fonctionnalité | Développée | Simulée | Testée | Prête pour la production |
|---|---|---|---|---|
| Accueil, saisie, amorces, reprise | Oui | — | Oui | Non (pas de comptes) |
| Compréhension et dialogue | Oui | **Oui** (règles, pas d'IA) | Oui, 16 tests + sondes | Non : LLM à évaluer |
| Fiche vivante, 2 lectures, édition, traçabilité | Oui | — | Oui | Non (stockage local) |
| Maturité en 3 niveaux et récapitulatif | Oui | — | Oui | À valider avec des utilisateurs |
| Annulation, reprise après interruption | Oui | — | Oui | Non |
| Partage : aperçu, consentement, coordonnées repérées | Oui | Publication **simulée** | Oui | Non : modération et anonymisation à concevoir |
| Développeurs intéressés, choix, refus, échanges | Oui | **Profils fictifs** | Oui | Non |
| Rôle développeur | Oui | **Même navigateur, sans authentification** | Oui | Non |
| WhatsApp, pièces jointes, comptes, paiement | Non | — | — | Non |

## Réalisé pendant ce build

- Diagnostic : moteur à cases positionnelles, absence de reformulation, maturité fondée sur le nombre de réponses, brief inexploitable, code compressé.
- Moteur refondu en quatre modules (modèle, compréhension, dialogue, adaptateur), avec un lexique de 12 secteurs et 10 types de difficultés, dont 9 avec pistes.
- Interface refondue : variables de style, polices Fraunces et Inter, espace de travail conversation + fiche, partage, mise en relation, espace développeurs.
- Outillage : `package.json`, banc moteur, recette navigateur, captures.
- Pilotage : six documents dans `docs/`.
- Relecture de code indépendante : cinq défauts trouvés, tous corrigés et couverts par des tests.

## Points d'attention

- **Dossier non versionné** : `maquette/` n'est pas suivi par git. La version précédente a été sauvegardée hors du dépôt avant la refonte, mais il est recommandé de **commiter** cet état.
- `node_modules/` (outillage de test seulement) est ignoré par `.gitignore`.
- L'ancien format de sauvegarde du navigateur est effacé au premier chargement, avec un message.

## Prochaines priorités recommandées

1. Faire tester la maquette par 5 entrepreneurs (scénarios B et C en priorité) : fidélité de la fiche, questions jugées inutiles.
2. Faire lire 3 fiches par des développeurs tiers sans la conversation : compréhension du premier périmètre et des inconnues.
3. Prototyper un adaptateur LLM côté serveur, évalué sur les assertions du banc moteur avant toute exposition.
4. Concevoir comptes, persistance, autorisations et modération, avec une revue de sécurité et de confidentialité avant la mise en production.
