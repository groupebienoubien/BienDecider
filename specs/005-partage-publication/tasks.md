# 005 — Tâches du partage et de la publication

> Statut : brouillon, à valider avec la spec et le plan.

## A. Données

- [ ] Migration : `Publication`, `PublicationVersion`, enums, `Consent.projectId`, `ConsentType.publication` ; relue puis appliquée à la main.

## B. Domaine

- [ ] `buildBrief` et `BriefView`, avec tests (liste blanche, formulations conservées, blocs).
- [ ] `contacts.ts`, avec tests positifs et faux positifs.
- [ ] `canPublish` et `publish`, avec tests des conditions côté serveur.
- [ ] `republish`, `changeVisibility`, `regenerateLink`, `withdraw`, avec tests.
- [ ] Suppression en cascade avec le projet et le compte (004), avec test.

## C. Pages

- [ ] `/projets/[id]/partager` : non mûr (liste de contrôle), compte sur place, aperçu, alerte de coordonnée avec accès à l'éditeur, visibilité, consentement.
- [ ] État publié : lien, copier, régénérer, changer de visibilité, retirer, « Modifié depuis la publication ».
- [ ] `/fiches/[jeton]` en `noindex`.
- [ ] Statuts de publication dans « Mes projets » et accès « Proposer à des développeurs » depuis la fiche.
- [ ] E2E : scénario F jusqu'à la publication, lien privé, republication, retrait.

## D. Livraison

- [ ] `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
- [ ] Migration appliquée à la main ; push sur `main` et vérification du déploiement Vercel.
- [ ] Mettre à jour `docs/maquette-vers-production.md` (route `/projets/[id]/partager`) et `specs/README.md`.
