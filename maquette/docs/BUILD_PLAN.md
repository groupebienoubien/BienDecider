# Plan de build · BienDecider

Chaque lot se termine par `npm test` vert. Statut au 8 décembre 2026.

| Lot | Objectif | Périmètre | Dépend de | Critères d'acceptation | Validation | Statut |
|---|---|---|---|---|---|---|
| 0 | Socle et pilotage | Arborescence `js/ css/ docs/`, polices OFL, `package.json`, documents de pilotage | — | `npm test` exécutable ; six documents présents | Exécution des tests | Fait |
| 1 | Modèle de projet v2 | `model.js` : 10 rubriques, statuts, provenance, maturité en 3 niveaux, brief sans conversation ni identité ; `store.js` : sauvegarde v3, réinitialisation annoncée de la v1 | 0 | La maturité ne dépend jamais du nombre de questions ; brief sans conversation | `engine.test.cjs` | Fait |
| 2 | Moteur conversationnel v2 | `understand.js`, `companion.js`, `lexicon.js`, `adapter.js` | 1 | Bruit ignoré ; changement d'avis annoncé ; contradiction arbitrée ; exclusions ; « je ne sais pas » aidé puis tracé ; pistes à trois niveaux ; récapitulatif ; reprise ; annulation ; vouvoiement et une seule question par réponse | 13 tests moteur | Fait |
| 3 | Fiche vivante | Panneau/volet, deux lectures, édition sur place, lien vers l'origine, renommage, appel à l'action selon la maturité | 2 | Correction visible immédiatement ; l'origine mène au message ; la validation est conservée après correction manuelle | E2E « Traçabilité », « Correction directe » | Fait |
| 4 | Direction artistique et accueil | Variables de style, composants, accueil (promesse, 3 étapes, aperçu de fiche, reprise) | 0 | Pas de débordement à 320, 390 et 1366 px ; contrastes AA | E2E « Accueil », « 320 px » ; calcul des contrastes | Fait |
| 5 | Partage et mise en relation | Aperçu exact, privé/partagé, public, consentement, détection de coordonnées, 3 profils simulés, profil, échange, retenir, décliner, rôle développeur | 3 | Publication impossible sans maturité ni consentement ; brouillon privé après publication ; échanges dans les deux sens | E2E A, F, G | Fait |
| 6 | Reprise et recette | Message de reprise par session, recette A à G, mobile, clavier, vouvoiement | 4, 5 | 24 contrôles E2E réussis | `npm run test:e2e` | Fait |
| 7 | Audit de lisibilité | Notes « ajouté à votre fiche » séparées de la question, cartes pistes et récapitulatif, fiche « acquis / encore à aborder », icône d'origine discrète, titres « sujet · secteur », barre de saisie allégée, code d'interface réécrit en fonctions courtes | 6 | Une question mise en avant par réponse ; aucune répétition de ce qui est noté | E2E « reformulation séparée », « pistes en cartes », « récapitulatif en carte » | Fait |
| 8 | Comptes et sessions | `store.js` v4 (comptes, session, projets multiples, droits), `auth.js` (inscription, connexion, déconnexion, mot de passe oublié, modification, suppression), comptes de démonstration | 7 | Validations, unicité de l'e-mail, rattachement du projet invité, accès réservé au propriétaire | `accounts.test.cjs` (7 tests) | Fait |
| 9 | Espaces par rôle | Compte demandé à la publication, « Mes projets », « Mon compte », profil public développeur, « Mes échanges », pages protégées avec retour, menu du compte, pastilles | 8 | Parcours invité → compte → publication → échange dans les deux sens ; mauvais rôle refusé | 30 contrôles E2E | Fait |

## Prochains lots proposés (non engagés)

| Lot | Objectif | Critère d'acceptation |
|---|---|---|
| 10 | Évaluation avec de vrais entrepreneurs (5 sessions) sur prototype | Taux de fiches jugées fidèles par leur auteur ; questions jugées redondantes ; abandon au moment de la création de compte |
| 11 | Lecture par des développeurs tiers | Reformulation correcte du premier usage et des inconnues sans la conversation |
| 12 | Adaptateur LLM côté serveur, évalué sur les scénarios du banc moteur | Mêmes assertions que `engine.test.cjs`, plus évaluation humaine |
| 13 | Backend : comptes réels (hachage robuste, vérification d'e-mail, réinitialisation par e-mail), persistance, autorisations côté serveur, modération | Revue de sécurité et de confidentialité préalable ; reprise des règles d'accès de `accounts.test.cjs` |
