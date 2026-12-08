# De la maquette à la production

La cible fonctionnelle et visuelle est `maquette/` (HTML/CSS/JS sans build, données dans le navigateur). Le produit se construit dans `src/` (Next.js 16, Prisma, Vercel). Ce document fixe la correspondance ; la maquette reste la référence tant qu'une spec ne dit pas le contraire.

## Règles
- La maquette est en lecture seule. Elle ne se déploie pas ; on s'y réfère pour le comportement (`maquette/docs/UX_SPEC.md`, `DECISIONS.md`) et l'aspect (`maquette/css/`).
- Le banc moteur `maquette/tests/engine.test.cjs` (23 tests) est le contrat du moteur de dialogue : le port TypeScript doit passer les mêmes assertions (voir « Tests » ci-dessous).
- Toute divergence avec la maquette passe par une spec (constitution, principe 4).

## Correspondance des modules

| Maquette | Cible dans `src/` | Remarque |
|---|---|---|
| `css/tokens.css` | `src/app/globals.css` (`@theme` Tailwind 4) | Fait : couleurs, rayons, ombres, polices. |
| `assets/fonts/` | `src/app/fonts/` + `next/font/local` dans `layout.tsx` | Fait : Fraunces, Inter (licences OFL jointes). |
| `css/base.css`, `components.css`, `views.css` | Composants React + classes Tailwind | À porter écran par écran, avec les specs. |
| `js/core/util.js` | `src/lib/text.ts` | Échappement inutile avec React ; garder repli des accents et typographie. |
| `js/data/lexicon.js` | `src/lib/engine/lexicon.ts` | Données pures. |
| `js/engine/model.js` | `src/lib/engine/model.ts` (types + maturité) | Types stricts, sans DOM. |
| `js/engine/understand.js`, `companion.js` | `src/lib/engine/` | Sans DOM ; testé par Vitest/`node:test`. |
| `js/engine/adapter.js` | `src/lib/engine/adapter.ts` + route `src/app/api/conversation/route.ts` | Adaptateur LLM exécuté côté serveur (SDK `@anthropic-ai/sdk` déjà présent). Clé dans `ANTHROPIC_API_KEY`, jamais côté client. |
| `js/state/store.js` (localStorage) | Prisma + Vercel Postgres | Remplacé par des modèles à définir dans `plan.md`. |
| `js/state/auth.js` (comptes simulés, hash non cryptographique) | Authentification réelle | Choix de la solution à décider en spec (hors maquette : décision ouverte D-10). Ne jamais reprendre `hash()`. |
| `js/state/matching.js`, `data/demo.js` (profils fictifs) | Modèles Prisma + vraies publications | Les profils fictifs ne vont pas en production. |
| `js/ui/*.js` | `src/app/**` (App Router) + `src/components/` | Navigation par ancre `#/...` → routes réelles. |

## Routes cibles (à confirmer en spec)

| Ancre maquette | Route |
|---|---|
| `#/` | `/` |
| `#/conversation` | `/projets/[id]` (espace de travail) |
| `#/partager` | `/projets/[id]/partager` |
| mes projets, compte | `/projets`, `/compte` |
| espace développeurs | `/developpeurs` |
| `#/a-propos` | `/a-propos` |

## Pas pour la première livraison
Selon `maquette/docs/PROJECT_STATUS.md` : WhatsApp, pièces jointes, paiement, modération. Comptes, persistance, autorisations et LLM sont des lots à part entière (lots 9 et 10 du plan) : une spec chacun.

## Tests
Le dépôt n'a pas encore de runner de tests. Proposition à valider dans `specs/002-*/plan.md` : `node:test` + `tsx` (zéro dépendance lourde) pour porter `engine.test.cjs`, et Playwright pour reprendre `e2e.cjs`. Aucune dépendance n'est ajoutée avant cette validation (CLAUDE.md).

## Vercel
Projet : `groupe-bienou-bien/bien-decider`, branche de production `main` (`vercel.json`). Les déploiements ne se déclenchent que sur `main`.
1. Vérifier dans Vercel > Settings > Git que le dépôt connecté est `groupebienoubien/BienDecider`.
2. Variables d'environnement (Production et Preview) : `DATABASE_URL` (ou `DATABASE_PRISMA_DATABASE_URL`), `ANTHROPIC_API_KEY` (quand le lot LLM démarre). Valeurs saisies dans Vercel, jamais dans le dépôt.
3. Migrations Prisma appliquées à la main (`npx prisma migrate deploy`), jamais au déploiement.
