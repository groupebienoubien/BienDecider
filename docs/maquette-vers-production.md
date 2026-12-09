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
| Adaptateur LLM (non présent dans la maquette) | `src/lib/conversation/engine.mts` → `src/lib/companion/` (003) | `COMPANION_ENGINE=rules` par défaut (`llm` activé en production depuis le 9 décembre 2026). Le moteur est fixé par conversation. `llm` exige `ANTHROPIC_API_KEY` côté serveur, sans bascule silencieuse. Activation conditionnée aux [seuils du banc 003](../specs/003-compagnon-llm/plan.md#résultats-du-banc). |
| `js/state/store.js` (localStorage) | `prisma/schema.prisma` + `src/lib/conversation/project-service.mts` | Fait (002) : projet, conversation, messages, faits, versions, session invitée. |
| `js/ui/views-owner.js` (accueil, conversation) | `src/app/home-experience.tsx`, `src/app/projets/[id]/workspace.tsx` | Core, composition papier/forêt, bulles, notes et cartes (002-D). Édition/retrait des rubriques et champs spécialisés, origine, titre automatique/renommage, annulation auditée, reprise et conflit entre onglets livrés en 001b. Comptes en 004, partage en 005, espace développeurs et mise en relation en 006. |
| `js/state/auth.js` (comptes simulés, hash non cryptographique) | Authentification réelle | Solution maison retenue (spec 004) : `scrypt` de Node, sessions en base, relais SMTP existant. Ne jamais reprendre `hash()`. |
| `js/state/matching.js`, `data/demo.js` (profils fictifs) | `src/lib/publication/` + modèles Prisma `Publication` et `PublicationVersion` | 005 implémentée et recettée en local ; migration et livraison de production en attente. Aucun profil fictif. |
| `js/ui/*.js` | `src/app/**` (App Router) + `src/components/` | Navigation par ancre `#/...` → routes réelles. |

## Routes

| Ancre maquette | Route | État |
|---|---|---|
| `#/` | `/` | Livrée ; saisie directe et exemple fictif animé (discussion ouverte, fiche, aide facultative d'un développeur pour prototyper avec l'IA), mis en pause à la demande ou désactivé en mouvement réduit |
| `#/conversation` | `/projets/[id]?conversation=…` (espace de travail) | Livrée (002) |
| `#/partager` | `/projets/[id]/partager` | Livrée (005) : aperçu, compte sur place, contrôle des coordonnées, consentement, visibilité et gestion des versions. |
| lien privé | `/fiches/[jeton]` | Livré (005) : lecture sans compte du brief figé ; `noindex`, `no-referrer`, sans cache partagé. Régénération et retrait rendent le lien invalide. |
| mes projets, compte | `/projets`, `/compte`, `/connexion`, `/inscription`, `/mot-de-passe-oublie`, `/reinitialiser`, `/non-disponible` | 004 : comptes, rattachement invité, « Mes projets », suppression. « Nouveau projet » renvoie à l'accueil (D22). Lot B livré en simulation locale : consentement, code annulable à usage unique, liaison et révocation ; aucun canal Meta réel. |
| espace développeurs | `/developpeurs`, `/developpeurs/echanges`, `/projets/[id]/developpeurs` | Livré (006) |
| `#/a-propos` | `/confidentialite`, `/cgu`, `/mentions-legales` | `/a-propos` redirige vers la politique de confidentialité (008). Les trois pages sont accessibles en pied de page ; leurs textes provisoires ne valent pas validation DPO/Legal. |

API invité (002) : `POST /api/conversations`, `GET /api/conversations/[id]`, `POST /api/conversations/[id]/messages`.

Actions 001b (invité ou propriétaire connecté) : `POST /api/projects/[id]/edits`, `PATCH /api/projects/[id]`, `POST /api/conversations/[id]/undo`. La reprise Web recharge le fil existant sans encart « Bon retour » ni appel à `POST /api/conversations/[id]/resume`. Une correction de fiche conserve la validation du récapitulatif ; le prochain tour relit les faits actifs. Les tours annulés sont exclus de la lecture et du contexte moteur, conservés pour audit. Les titres automatiques viennent du modèle de la maquette ; les titres choisis sont stockés séparément. La session invitée glisse de sept jours, avec au plus une mise à jour par heure.

Partage 005 : les Server Actions revérifient le propriétaire entrepreneur, la maturité, les coordonnées, le consentement et la version de l'aperçu sous verrou du projet. `buildBrief` et `BriefView` sont communs à l'aperçu et à la lecture par lien. Les versions et consentements restent auditables ; modifier le projet ne modifie jamais la version publiée. Changer la visibilité conserve le brief publié. « Mes projets » distingue brouillon privé, lien privé, public et modification non republiée. Les liens de correction ouvrent directement l'éditeur de la rubrique ou du titre, volet mobile compris ; `PATCH /api/projects/[id]` accepte un `blockId` optionnel pour renommer un bloc. Mise en relation 006 : `matchingService` porte les transitions (manifester, retirer, accepter, retenir, décliner), le fil privé ouvert après acceptation, la révélation du prénom seule et les e-mails sans contenu (un par fil et par heure pour les messages).

Notes et cartes : lorsqu'elles accompagnent un message assistant, le Core les expose dans `response.display` (optionnel, `contracts.ts`), enregistré avec le résultat du tour, et `GET /api/conversations/[id]` les rattache aux messages. Le texte reste complet seul (WhatsApp simulé l'utilise sans `display`) ; les tours enregistrés avant cet ajout s'affichent en texte simple. Les libellés des rubriques Web reprennent `FIELDS[].owner` de `js/engine/model.js`.

Compagnon 003 : le Core contrôle et versionne les informations proposées, y compris les blocs spécialisés. Une indisponibilité donne `engine_unavailable` (HTTP 503), sans enregistrer le tour. L'accueil et la conversation montrent « Le compagnon écrit… » et conservent le texte en cas d'échec ; l'accueil conserve aussi le projet et la clé de retransmission. Migrations appliquées à la main. Le banc fictif v5 atteint 57/57 règles formelles et 44/44 critères de compréhension ; l'activation LLM reste manuelle, `rules` est conservé.

L'espace Web sépare la maturité du projet des métadonnées de session : version, statut descriptif du canal, dernier canal et date du dernier message conservé. « WhatsApp (simulé) » ne signifie pas connexion Meta. La liaison de compte est explicite et locale ; le bouton de continuation réelle reste indisponible. Sur mobile, « Voir ma fiche » ouvre un dialogue natif, fermable par le bouton de fermeture ou Échap, avec retour du focus au déclencheur.

## Pas pour la première livraison
Selon `maquette/docs/PROJECT_STATUS.md` : WhatsApp réel, pièces jointes, paiement, modération. Comptes, autorisations et LLM sont des lots à part entière : une spec chacun. 002 prépare le contrat multicanal avec un WhatsApp simulé, sans connecter Meta.

## Tests
`npm test` exécute avec `node:test` (Node 24) les tests du Core, comptes, e-mails et le banc de la maquette. Les fichiers sont sérialisés pour le serveur local `prisma dev`, chaque test borné à une minute. Les intégrations Prisma et HTTP demandent `CONVERSATION_TEST_DATABASE_URL` vers une base locale jetable migrée et un build préalable. `npm run test:e2e` utilise Playwright et Edge installé (`E2E_BROWSER_CHANNEL` réglable), construit dans `.next-e2e`, puis démarre `next start` sur `E2E_DATABASE_URL`, sans toucher au serveur de développement. Recette : A à E, comptes/suppression, clavier et 320 px ; ordinateur 1366 px et mobile 390 px. Pas de capture, vidéo ni trace de données.

Validation du 9 décembre 2026 : lint et build réussis, 86 tests unitaires/intégration/HTTP réussis sans aucun ignoré, 14 tests navigateur réussis. Base de production alignée sur les six migrations, vérifiée par `prisma migrate status` et `prisma migrate diff`.

## Vercel
Projet : `groupe-bienou-bien/bien-decider`, branche de production `main` (`vercel.json`). Les déploiements ne se déclenchent que sur `main`.
1. Vérifier dans Vercel > Settings > Git que le dépôt connecté est `groupebienoubien/BienDecider`.
2. Variables d'environnement (Production et Preview) : `DATABASE_URL` (ou `DATABASE_PRISMA_DATABASE_URL`), `ANTHROPIC_API_KEY` (quand le lot LLM démarre). Valeurs saisies dans Vercel, jamais dans le dépôt.
3. Réinitialisation du mot de passe : réutiliser `SERVICE_SMTP_URL` et `SERVICE_MAIL_FROM`. `APP_BASE_URL` doit être l'adresse HTTPS publique qui sert ce déploiement et sa route `/reinitialiser`.
4. Migrations Prisma appliquées à la main (`npx prisma migrate deploy`), jamais au déploiement.
5. Purge quotidienne à 03:00 UTC : `GET /api/cron/purge-expired`, authentifié par `CRON_SECRET` déjà configuré sur Vercel. Au plus 100 projets invités avec historique WhatsApp et inactifs depuis sept jours ; projets rattachés et purement Web exclus. Relancer le endpoint authentifié pour rattraper un retard.
