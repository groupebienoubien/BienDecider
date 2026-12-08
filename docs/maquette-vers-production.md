# De la maquette à la production

La cible fonctionnelle et visuelle est `maquette/` (HTML/CSS/JS sans build, données dans le navigateur). Le produit se construit dans `src/` (Next.js 16, Prisma, Vercel). Ce document fixe la correspondance ; la maquette reste la référence tant qu'une spec ne dit pas le contraire.

## Règles
- La maquette est en lecture seule. Elle ne se déploie pas ; on s'y réfère pour le comportement (`maquette/docs/UX_SPEC.md`, `DECISIONS.md`) et l'aspect (`maquette/css/`).
- Le banc moteur `maquette/tests/engine.test.cjs` est le contrat du moteur de dialogue ; il tourne avec `npm test` (voir « Tests » ci-dessous).
- Les modules purs du moteur (`js/core/util.js`, `js/data/lexicon.js`, `js/engine/*.js`) ne sont pas recopiés : `src/lib/conversation/maquette-runtime.cjs` les charge tels quels côté serveur. Modifier ces fichiers change donc le comportement de production.
- Toute divergence avec la maquette passe par une spec (constitution, principe 4).

## Correspondance des modules

| Maquette | Cible dans `src/` | Remarque |
|---|---|---|
| `css/tokens.css` | `src/app/globals.css` (`@theme` Tailwind 4) | Fait : couleurs, rayons, ombres, polices. |
| `assets/fonts/` | `src/app/fonts/` + `next/font/local` dans `layout.tsx` | Fait : Fraunces, Inter (licences OFL jointes). |
| `css/base.css`, `components.css`, `views.css` | Composants React + classes Tailwind | À porter écran par écran, avec les specs. |
| `js/core/util.js`, `js/data/lexicon.js`, `js/engine/model.js`, `understand.js`, `companion.js`, `adapter.js` | `src/lib/conversation/maquette-runtime.cjs` → `maquette-engine.mts` | Fait (002) : chargés sans DOM ni stockage navigateur, enveloppés dans le contrat Core (`contracts.ts`). |
| Adaptateur LLM (non présent dans la maquette) | Derrière le Core, spec 003 | À faire. Clé dans `ANTHROPIC_API_KEY`, jamais côté client. |
| `js/state/store.js` (localStorage) | `prisma/schema.prisma` + `src/lib/conversation/project-service.mts` | Fait (002) : projet, conversation, messages, faits, versions, session invitée. |
| `js/ui/views-owner.js` (accueil, conversation) | `src/app/home-experience.tsx`, `src/app/projets/[id]/workspace.tsx` | Parcours branché sur le Core ; fidélité visuelle complète à finir (002-D, 001-B). |
| `js/state/auth.js` (comptes simulés, hash non cryptographique) | Authentification réelle | Choix de la solution à décider en spec (hors maquette : décision ouverte D-10). Ne jamais reprendre `hash()`. |
| `js/state/matching.js`, `data/demo.js` (profils fictifs) | Modèles Prisma + vraies publications | Les profils fictifs ne vont pas en production. |
| `js/ui/*.js` | `src/app/**` (App Router) + `src/components/` | Navigation par ancre `#/...` → routes réelles. |

## Routes

| Ancre maquette | Route | État |
|---|---|---|
| `#/` | `/` | Livrée |
| `#/conversation` | `/projets/[id]?conversation=…` (espace de travail) | Livrée (002) |
| `#/partager` | `/projets/[id]/partager` | À spécifier (005) |
| mes projets, compte | `/projets`, `/compte` | À spécifier (004) |
| espace développeurs | `/developpeurs` | À spécifier (006) |
| `#/a-propos` | `/a-propos` | À spécifier (001) |

API invité (002) : `POST /api/conversations`, `GET /api/conversations/[id]`, `POST /api/conversations/[id]/messages`.

## Pas pour la première livraison
Selon `maquette/docs/PROJECT_STATUS.md` : WhatsApp réel, pièces jointes, paiement, modération. Comptes, autorisations et LLM sont des lots à part entière : une spec chacun. 002 prépare le contrat multicanal avec un WhatsApp simulé, sans connecter Meta.

## Tests
`npm test` exécute avec `node:test` (Node 24, sans dépendance) les tests du Core `src/lib/conversation/*.test.mts` et le banc `maquette/tests/engine.test.cjs`. Le test d'intégration Prisma demande `CONVERSATION_TEST_DATABASE_URL` vers une base locale jetable et migrée. Playwright pour reprendre `e2e.cjs` reste à décider (001-B).

## Vercel
Projet : `groupe-bienou-bien/bien-decider`, branche de production `main` (`vercel.json`). Les déploiements ne se déclenchent que sur `main`.
1. Vérifier dans Vercel > Settings > Git que le dépôt connecté est `groupebienoubien/BienDecider`.
2. Variables d'environnement (Production et Preview) : `DATABASE_URL` (ou `DATABASE_PRISMA_DATABASE_URL`), `ANTHROPIC_API_KEY` (quand le lot LLM démarre). Valeurs saisies dans Vercel, jamais dans le dépôt.
3. Migrations Prisma appliquées à la main (`npx prisma migrate deploy`), jamais au déploiement.
