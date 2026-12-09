# 001b — Tâches de l'espace de travail

> Statut : implémentation, recette et livraison terminées ; migration appliquée en production, déploiement Vercel vérifié.

## A. Données

- [x] Migration : `ProjectFieldSource.sheet`, `sourceMessageId` optionnel, `ConversationMessage.undoneAt`, `Conversation.undo` ; relue puis appliquée à la main.
- [x] Adapter les types du Core (`ProjectFact.source`) et la lecture des faits sans message d'origine.

## B. Service projet

- [x] `editField` (conservation, retrait, création, version `sheet_edit`, validation conservée) et tests.
- [x] Test : le tour suivant ne redemande pas une rubrique corrigée.
- [x] `rename`, titre automatique partagé avec la reprise et « Mes projets », et tests.
- [x] Enregistrer `Conversation.undo` à chaque tour ; `undoLastTurn` et tests (restauration, numéro de tour, refus après correction).
- [x] `welcomeBack` (moteur `rules` et texte déterministe pour `llm`) et tests.
- [x] Session invitée glissante et tests.

## C. Routes

- [x] `POST /api/projects/[id]/edits`, `PATCH /api/projects/[id]`.
- [x] `POST /api/conversations/[id]/undo`, `POST /api/conversations/[id]/resume`.
- [x] Messages annulés exclus de `GET /api/conversations/[id]`.

## D. Interface

- [x] Éditeur de rubrique (une idée par ligne, Enregistrer, Annuler) et étiquette « Modifié ».
- [x] Puces « Encore à aborder » qui ouvrent l'éditeur ; volet mobile ouvert si besoin.
- [x] Icône d'origine : défilement et focus sur le message source.
- [x] Renommer le projet depuis la fiche.
- [x] « Annuler mon dernier message » et texte remis dans la saisie.
- [x] Reprendre dans le fil Web sans encart « Bon retour » ni répétition de la question.
- [x] Message de conflit de version et rechargement de la fiche.
- [x] Jauge de maturité avec ce qui manque pour le niveau suivant, conforme à la maquette.

## E. Recette navigateur

- [x] Ajouter `@playwright/test`, `playwright.config.ts`, `npm run test:e2e` et la documentation (`E2E_DATABASE_URL`, `E2E_BROWSER_CHANNEL`).
- [x] Scénarios A à E en 1366 et 390 px.
- [x] Débordement à 320 px, parcours clavier, actions de la fiche, conflit entre deux onglets.

## F. Livraison

- [x] `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
- [x] Migration appliquée à la main en production, puis push sur `main` et vérification du déploiement Vercel.
- [x] Mettre à jour `docs/maquette-vers-production.md` et `specs/README.md`.

Recette locale du 9 décembre 2026 : 86 tests unitaires/intégration/HTTP réussis, aucun ignoré ; 14 tests navigateur réussis sur le build de production isolé. Migration `20261209120000_workspace` appliquée à la main ; aucune différence entre base et schéma.

## G. Visibilité et compacité

- [x] Afficher les accès à la fiche et au récapitulatif près de la saisie, compacter la fiche et vérifier les deux formats d'écran.
