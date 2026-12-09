# 001b — Tâches de l'espace de travail

> Statut : brouillon, à valider avec la spec et le plan.

## A. Données

- [ ] Migration : `ProjectFieldSource.sheet`, `sourceMessageId` optionnel, `ConversationMessage.undoneAt`, `Conversation.undo` ; relue puis appliquée à la main.
- [ ] Adapter les types du Core (`ProjectFact.source`) et la lecture des faits sans message d'origine.

## B. Service projet

- [ ] `editField` (conservation, retrait, création, version `sheet_edit`, validation conservée) et tests.
- [ ] Test : le tour suivant ne redemande pas une rubrique corrigée.
- [ ] `rename` et tests.
- [ ] Enregistrer `Conversation.undo` à chaque tour ; `undoLastTurn` et tests (restauration, numéro de tour, refus après correction).
- [ ] `welcomeBack` (moteur `rules` et texte déterministe pour `llm`) et tests.
- [ ] Session invitée glissante et tests.

## C. Routes

- [ ] `POST /api/projects/[id]/edits`, `PATCH /api/projects/[id]`.
- [ ] `POST /api/conversations/[id]/undo`, `POST /api/conversations/[id]/resume`.
- [ ] Messages annulés exclus de `GET /api/conversations/[id]`.

## D. Interface

- [ ] Éditeur de rubrique (une idée par ligne, Enregistrer, Annuler) et étiquette « Modifié ».
- [ ] Puces « Encore à aborder » qui ouvrent l'éditeur ; volet mobile ouvert si besoin.
- [ ] Icône d'origine : défilement et focus sur le message source.
- [ ] Renommer le projet depuis la fiche.
- [ ] « Annuler mon dernier message » et texte remis dans la saisie.
- [ ] « Bon retour » une fois par session de navigation.
- [ ] Message de conflit de version et rechargement de la fiche.
- [ ] Jauge de maturité avec ce qui manque pour le niveau suivant, conforme à la maquette.

## E. Recette navigateur

- [ ] Ajouter `@playwright/test`, `playwright.config.ts`, `npm run test:e2e` et la documentation (`E2E_DATABASE_URL`, `E2E_BROWSER_CHANNEL`).
- [ ] Scénarios A à E en 1366 et 390 px.
- [ ] Débordement à 320 px, parcours clavier, actions de la fiche, conflit entre deux onglets.

## F. Livraison

- [ ] `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
- [ ] Migration appliquée à la main en production, puis push sur `main` et vérification du déploiement Vercel.
- [ ] Mettre à jour `docs/maquette-vers-production.md` et `specs/README.md`.
