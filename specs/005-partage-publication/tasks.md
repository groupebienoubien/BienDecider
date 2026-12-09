# 005 — Tâches du partage et de la publication

> Statut : implémentation et recette locale terminées ; push sur `main` autorisé par le porteur le 9 décembre 2026. Migration de production appliquée à la main le 9 décembre 2026.

## A. Données

- [x] Migration : `Publication`, `PublicationVersion`, enums, `Consent.projectId`, `ConsentType.publication` ; relue, validée et appliquée à la main sur base locale isolée. Application en production reportée en D.

## B. Domaine

- [x] `buildBrief` et `BriefView`, avec tests (liste blanche, formulations conservées, blocs).
- [x] `contacts.ts`, avec tests positifs et faux positifs, titres de blocs et noms de rubriques compris.
- [x] `canPublish` et `publish`, avec tests des conditions côté serveur et de la version de l'aperçu.
- [x] `republish`, `changeVisibility`, `regenerateLink`, `withdraw`, avec tests.
- [x] Suppression en cascade avec le projet et le compte (004), avec test.

## C. Pages

- [x] `/projets/[id]/partager` : non mûr (liste de contrôle), compte sur place, aperçu, alerte de coordonnée avec accès à l'éditeur, visibilité, consentement.
- [x] État publié : lien, copier, régénérer, changer de visibilité, retirer, « Modifié depuis la publication ».
- [x] `/fiches/[jeton]` en `noindex`, sans référent et sans cache partagé.
- [x] Statuts de publication dans « Mes projets » et accès « Proposer à des développeurs » depuis la fiche.
- [x] E2E : scénario F jusqu'à la publication, lien privé, republication, retrait.
- [x] Présélectionner « Public » à la première publication sans précocher le consentement ; couvrir ce choix dans le scénario F.
- [x] Afficher la confirmation après une première publication, avec un prochain pas adapté à la visibilité et une recette navigateur pour les deux modes.

## D. Livraison

- [x] `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
- [x] Migration appliquée à la main ; push sur `main` et vérification du déploiement Vercel.
- [x] Mettre à jour `docs/maquette-vers-production.md` (route `/projets/[id]/partager`) et `specs/README.md`.

Recette locale du 9 décembre 2026 : 100 tests unitaires/intégration/HTTP réussis sans aucun ignoré, 18 tests navigateur réussis sur le build de production (1366 et 390 px, contrôle à 320 px). Migration `20261209140000_publication` appliquée uniquement à une base locale dédiée à cette session. Un blocage TypeScript extérieur au lot a disparu pendant la session ; le fichier temporaire concerné n'a pas été modifié par ce lot. Livraison autorisée ensuite par le porteur.
