# 006 — Tâches des développeurs et de la mise en relation

> Statut : brouillon, à valider avec la spec et le plan.

## A. Données

- [ ] Migration : `Interest`, `ThreadMessage`, enums, index unique partiel du développeur retenu, champs de profil de `User` ; relue puis appliquée à la main.

## B. Domaine

- [ ] `transitions.ts` et tests de toutes les transitions.
- [ ] `feed` et lecture d'une fiche publique, avec tests de filtrage.
- [ ] `express` (unicité, limite quotidienne, publication retirée) et `withdraw`, avec tests.
- [ ] `accept`, `decline`, `select`, avec tests (retenu unique).
- [ ] `post` et lecture du fil, avec tests de droits.
- [ ] Révélation du prénom après acceptation, avec tests.
- [ ] Cascades à la suppression du compte développeur et du projet, avec tests.

## C. Notifications

- [ ] Règles d'envoi et limitation horaire, avec tests sur le transport de test.
- [ ] Modèles d'e-mail (nouvel intérêt, intérêt accepté, nouveau message).

## D. Pages développeur

- [ ] `/developeurs` (liste, pagination, vide) et page de fiche avec « Se manifester ».
- [ ] Bouton « Se manifester » sur `/fiches/[jeton]` (005).
- [ ] Inscription développeur depuis une fiche avec retour (004).
- [ ] « Mes échanges » et fil côté développeur.
- [ ] Profil public dans `/compte` (champs de 006) avec mention déclarative.

## E. Pages entrepreneur

- [ ] `/projets/[id]/developpeurs` (liste, vide, publication retirée) et accès depuis la fiche et « Mes projets ».
- [ ] Profil, accepter, retenir, décliner, fil.
- [ ] Pastille des intérêts en attente.

## F. Recette et livraison

- [ ] E2E : scénario G et fin du scénario F.
- [ ] `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
- [ ] Migration appliquée à la main ; push sur `main` et vérification du déploiement Vercel.
- [ ] Mettre à jour `docs/maquette-vers-production.md` (route `/developpeurs`) et `specs/README.md`.
