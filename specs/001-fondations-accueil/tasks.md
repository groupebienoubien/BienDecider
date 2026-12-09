# 001 — Tâches des fondations et de l'accueil

> Statut : brouillon, à valider avec la spec et le plan.

## A. Composants communs

- [ ] `SkipLink`, `id="contenu"` sur chaque `<main>` ; test clavier manuel.
- [ ] `LiveRegion` et contexte `announce` montés dans le layout.
- [ ] `SiteHeader` (variantes `home` et `workspace`, visiteur invité) et `SiteFooter` ; remplacer les en-têtes et pieds actuels de l'accueil et de l'espace de travail.

## B. Accueil

- [ ] `projectService.latestForSession` et ses tests d'intégration.
- [ ] `src/lib/site/visitor.ts` et `page.tsx` serveur ; carte « Reprendre » dans l'accueil.
- [ ] Amorces : remplissage sans envoi, curseur en fin de saisie, focus sur la saisie.

## C. Ce qui est réel

- [ ] Exporter la durée de session invitée depuis `web-api.ts`.
- [ ] Page `/a-propos` avec moteur actif et conservation lus à l'exécution ; lien depuis l'en-tête et le pied de page.

## D. Responsive et accessibilité

- [ ] Règle `prefers-reduced-motion` dans `globals.css`.
- [ ] Revue 320, 390 et 1366 px de l'accueil, de `/a-propos` et de l'en-tête de l'espace de travail ; corrections.
- [ ] Vérification des cibles de 44 px et du focus visible.

## E. Livraison

- [ ] `npm run lint`, `npm test`, `npm run build`, puis push sur `main` et vérification du déploiement Vercel.
- [ ] Mettre à jour `docs/maquette-vers-production.md` (route `/a-propos` livrée) et l'index `specs/README.md`.
