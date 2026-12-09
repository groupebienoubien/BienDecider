# 001 — Tâches des fondations et de l'accueil

> Statut : validées, implémentation et recette terminées.

## A. Composants communs

- [x] `SkipLink`, `id="contenu"` sur chaque `<main>` ; test clavier sur l'accueil, l'espace de travail et la page introuvable.
- [x] `LiveRegion` et contexte `announce` montés dans le layout.
- [x] `SiteHeader` (variantes `home` et `workspace`, visiteur invité) et `SiteFooter` ; remplacer les en-têtes et pieds actuels de l'accueil et de l'espace de travail.

## B. Accueil

- [x] `projectService.latestForSession` et ses tests d'intégration.
- [x] `src/lib/site/visitor.ts` et `page.tsx` serveur ; carte « Reprendre » dans l'accueil.
- [x] Amorces : remplissage sans envoi, curseur en fin de saisie, focus sur la saisie.

## C. Ce qui est réel

- [x] Exporter la durée de session invitée depuis `web-api.ts`.
- [x] Page `/a-propos` avec moteur réellement disponible et durée d'accès issue de la configuration de session ; lien depuis l'en-tête et le pied de page.

## D. Responsive et accessibilité

- [x] Règle `prefers-reduced-motion` dans `globals.css`.
- [x] Revue 320, 390 et 1366 px de l'accueil, de `/a-propos` et de l'en-tête de l'espace de travail ; corrections.
- [x] Vérification des cibles de 44 px et du focus visible.

## E. Livraison

- [x] `npm run lint`, `npm test` et `npm run build` ; recette sur PostgreSQL local jetable.
- [x] Pousser sur `main` et vérifier le déploiement Vercel (`7ff4253`, accueil et `/a-propos`).
- [x] Mettre à jour `docs/maquette-vers-production.md` (route `/a-propos`) et l'index `specs/README.md`.

## F. Évolution de l'accroche

- [x] Intégrer et recetter la démonstration animée en trois étapes sans modifier le parcours de démarrage ou de reprise.
- [x] Clarifier la discussion ouverte, le relais facultatif vers un expert et le rôle de l'IA pour accélérer le prototypage.

## G. Information publique

- [x] Aligner `/a-propos` sur le partage et la mise en relation livrés, sans modifier le traitement des données ; rendu HTTP vérifié.
