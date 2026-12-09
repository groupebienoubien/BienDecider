# BienDecider — règles de travail

## Stack
Next.js 16 (App Router, `src/`), React 19, TypeScript strict, Tailwind 4, Prisma 7 + PostgreSQL (Vercel Postgres), déploiement Vercel sur `main`. Alias `@/*` → `src/*`.

## Méthode : Spec-Driven Development
Une fonctionnalité = un dossier `specs/NNN-nom/` avec trois fichiers, dans cet ordre :
1. `spec.md` : le quoi et le pourquoi, utilisateurs, critères d'acceptation. Pas de technique.
2. `plan.md` : le comment (modèles Prisma, routes, composants, risques).
3. `tasks.md` : checklist ordonnée, cochée au fil du code.

Règles :
- Pas de code applicatif sans `spec.md` validée par l'utilisateur.
- Le code découle du plan ; si le code diverge, on met à jour la spec d'abord.
- `specs/constitution.md` fixe les principes non négociables.
- Livrer par petites tranches : un commit par tâche cochée.

## Livraison des lots (POC)
- Travailler et committer directement sur `main`, sans branche de livraison ni PR. Si plusieurs agents interviennent, un seul intègre et pousse sur `main`.
- À la fin de chaque lot, exécuter `npm run lint`, `npm test` puis `npm run build`. Si les vérifications passent, terminer les commits du lot et lancer `git push origin main`, sans demander de validation supplémentaire pour la livraison.
- Le push déclenche le déploiement Vercel. Vérifier le statut du déploiement pour le commit poussé et l'accès à la production. Signaler tout échec ou blocage sans annoncer un déploiement réussi.

## Conventions
- Les vérifications se font en local, sans pipeline CI distinct. Carte du dépôt : `README.md` ; index des specs : `specs/README.md`.
- Migrations Prisma : jamais lancées automatiquement au déploiement. Les appliquer à la main (`npx prisma migrate deploy`) après relecture.
- Secrets uniquement en variables d'environnement (`.env.example` liste les noms).
- Ne pas ajouter de dépendance sans la justifier dans le `plan.md`.

## Maquette de référence
`maquette/` est la cible (HTML/CSS/JS statique, lecture seule, exclue du lint et de `tsc`). Voir `docs/maquette-vers-production.md` pour la correspondance avec `src/`, `maquette/docs/UX_SPEC.md` pour le comportement attendu et `maquette/tests/engine.test.cjs` comme contrat du moteur de dialogue. `maquette_old/` est une archive locale non versionnée : ne pas s'en inspirer.
