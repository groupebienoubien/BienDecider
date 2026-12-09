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
| Adaptateur LLM (non présent dans la maquette) | `src/lib/conversation/engine.mts` → `src/lib/companion/` (003) | `COMPANION_ENGINE=rules` par défaut. Le moteur est fixé par conversation. `llm` exige `ANTHROPIC_API_KEY` côté serveur, sans bascule silencieuse. Activation conditionnée aux [seuils du banc 003](../specs/003-compagnon-llm/plan.md#résultats-du-banc). |
| `js/state/store.js` (localStorage) | `prisma/schema.prisma` + `src/lib/conversation/project-service.mts` | Fait (002) : projet, conversation, messages, faits, versions, session invitée. |
| `js/ui/views-owner.js` (accueil, conversation) | `src/app/home-experience.tsx`, `src/app/projets/[id]/workspace.tsx` | Parcours branché sur le Core ; composition papier/forêt, bulles, notes « Ajouté à votre fiche », cartes de pistes (bouton « Choisir » sur la dernière réponse) et de récapitulatif, rubriques groupées, fiche latérale et volet mobile repris (002-D). Écarts assumés : comptes, « Mon projet », partage et espace développeurs (004–006) ; édition directe de la fiche et recette visuelle automatisée (001b). |
| `js/state/auth.js` (comptes simulés, hash non cryptographique) | Authentification réelle | Solution maison retenue (spec 004) : `scrypt` de Node, sessions en base, relais SMTP existant. Ne jamais reprendre `hash()`. |
| `js/state/matching.js`, `data/demo.js` (profils fictifs) | Modèles Prisma + vraies publications | Les profils fictifs ne vont pas en production. |
| `js/ui/*.js` | `src/app/**` (App Router) + `src/components/` | Navigation par ancre `#/...` → routes réelles. |

## Routes

| Ancre maquette | Route | État |
|---|---|---|
| `#/` | `/` | Livrée |
| `#/conversation` | `/projets/[id]?conversation=…` (espace de travail) | Livrée (002) |
| `#/partager` | `/projets/[id]/partager` | Spécifiée (005), à développer |
| mes projets, compte | `/projets`, `/compte`, `/connexion`, `/inscription`, `/mot-de-passe-oublie`, `/reinitialiser`, `/non-disponible` | Livrée (004, lot A) : comptes entrepreneur et développeur, rattachement du projet invité, « Mes projets », suppression. « Nouveau projet » renvoie à l'accueil : le projet n'est créé qu'au premier message (D22). Rattachement WhatsApp : lot B. |
| espace développeurs | `/developpeurs` | Spécifiée (006), à développer |
| `#/a-propos` | `/a-propos` | Livrée (001) : moteur à règles, accès invité de sept jours, limites du POC. L'expiration de l'accès ne supprime pas les données. |

API invité (002) : `POST /api/conversations`, `GET /api/conversations/[id]`, `POST /api/conversations/[id]/messages`.

Notes et cartes : lorsqu'elles accompagnent un message assistant, le Core les expose dans `response.display` (optionnel, `contracts.ts`), enregistré avec le résultat du tour, et `GET /api/conversations/[id]` les rattache aux messages. Le texte reste complet seul (WhatsApp simulé l'utilise sans `display`) ; les tours enregistrés avant cet ajout s'affichent en texte simple. Les libellés des rubriques Web reprennent `FIELDS[].owner` de `js/engine/model.js`.

Compagnon 003 : le Core contrôle et versionne les informations proposées, y compris les blocs spécialisés affichés sous les rubriques universelles. Une indisponibilité du moteur donne `engine_unavailable` (HTTP 503), sans enregistrer le tour. Dans l'espace de conversation, l'indicateur « Le compagnon écrit… » précède la réponse et le texte reste dans la saisie en cas d'échec. La migration ajoutant `other` doit être appliquée manuellement avant l'activation.

L'espace Web sépare la maturité du projet des métadonnées de session : version, statut descriptif du canal, dernier canal et date du dernier message conservé. « WhatsApp (simulé) » ne signifie ni connexion Meta, ni consentement, ni rattachement à un compte. Aucun contrôle de connexion, création de compte, rattachement ou continuation WhatsApp n'est rendu avant 004 ; les accès développeurs et publication de la maquette ne sont pas portés dans cette tranche. Sur mobile, « Voir ma fiche » ouvre un dialogue natif, fermable par le bouton de fermeture ou Échap, avec retour du focus au déclencheur.

## Pas pour la première livraison
Selon `maquette/docs/PROJECT_STATUS.md` : WhatsApp réel, pièces jointes, paiement, modération. Comptes, autorisations et LLM sont des lots à part entière : une spec chacun. 002 prépare le contrat multicanal avec un WhatsApp simulé, sans connecter Meta.

## Tests
`npm test` exécute avec `node:test` (Node 24, sans dépendance) les tests du Core `src/lib/conversation/*.test.mts` et le banc `maquette/tests/engine.test.cjs`. Le test d'intégration Prisma demande `CONVERSATION_TEST_DATABASE_URL` vers une base locale jetable et migrée. Playwright pour reprendre `e2e.cjs` reste à décider (001b).

## Vercel
Projet : `groupe-bienou-bien/bien-decider`, branche de production `main` (`vercel.json`). Les déploiements ne se déclenchent que sur `main`.
1. Vérifier dans Vercel > Settings > Git que le dépôt connecté est `groupebienoubien/BienDecider`.
2. Variables d'environnement (Production et Preview) : `DATABASE_URL` (ou `DATABASE_PRISMA_DATABASE_URL`), `ANTHROPIC_API_KEY` (quand le lot LLM démarre). Valeurs saisies dans Vercel, jamais dans le dépôt.
3. Réinitialisation du mot de passe : réutiliser `SERVICE_SMTP_URL` et `SERVICE_MAIL_FROM`. `APP_BASE_URL` doit être l'adresse HTTPS publique qui sert ce déploiement et sa route `/reinitialiser`.
4. Migrations Prisma appliquées à la main (`npx prisma migrate deploy`), jamais au déploiement.
