# 006 — Tâches des développeurs et de la mise en relation

> Statut : livrées ; recette et fonctionnement confirmés par le porteur le 9 décembre 2026. La recette E2E automatisée de ce lot a été lancée sur le projet desktop seulement.

## A. Données

- [x] Migration : `Interest`, `ThreadMessage`, enums, index unique partiel du développeur retenu, champs de profil de `User` ; relue puis appliquée à la main.

## B. Domaine

- [x] `transitions.ts` et tests de toutes les transitions.
- [x] `feed` et lecture d'une fiche publique, avec tests de filtrage.
- [x] `express` (unicité, limite quotidienne, publication retirée) et `withdraw`, avec tests.
- [x] `accept`, `decline`, `select`, avec tests (retenu unique).
- [x] `post` et lecture du fil, avec tests de droits.
- [x] Révélation du prénom après acceptation, avec tests.
- [x] Cascades à la suppression du compte développeur et du projet, avec tests.

## C. Notifications

- [x] Règles d'envoi et limitation horaire, avec tests sur le transport de test.
- [x] Modèles d'e-mail (nouvel intérêt, intérêt accepté, nouveau message).

## D. Pages développeur

- [x] `/developeurs` (liste, pagination, vide) et page de fiche avec « Se manifester ».
- [x] Bouton « Se manifester » sur `/fiches/[jeton]` (005).
- [x] Inscription développeur depuis une fiche avec retour (004).
- [x] « Mes échanges » et fil côté développeur.
- [x] Profil public dans `/compte` (champs de 006) avec mention déclarative.

## E. Pages entrepreneur

- [x] `/projets/[id]/developpeurs` (liste, vide, publication retirée) et accès depuis la fiche et « Mes projets ».
- [x] Profil, accepter, retenir, décliner, fil.
- [x] Pastille des intérêts en attente.

## F. Recette et livraison

- [x] E2E : scénario G et fin du scénario F.
- [x] `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
- [x] Migration appliquée à la main ; push sur `main` et vérification du déploiement Vercel.
- [x] Mettre à jour `docs/maquette-vers-production.md` (route `/developpeurs`) et `specs/README.md`.
