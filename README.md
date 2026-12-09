# BienDecider (produit BienAIder)

BienAIder aide un porteur de projet à décrire son idée en conversation et en tire une fiche projet structurée, prête pour un premier échange avec un développeur.

- Production : https://bien-decider.vercel.app (déployée depuis `main`)
- Stack : Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind 4 · Prisma 7 + PostgreSQL · Zod · Vercel
- Méthode : Spec-Driven Development, voir [CLAUDE.md](CLAUDE.md) et [specs/](specs/README.md)

## Où trouver quoi

```
.
├── src/
│   ├── app/                      Pages et routes HTTP (App Router)
│   │   ├── page.tsx              Accueil  →  home-experience.tsx (composant client)
│   │   ├── projets/[id]/         Espace de travail : page.tsx + workspace.tsx
│   │   ├── api/conversations/    API invité : créer, lire, envoyer un message
│   │   ├── api/simulators/       WhatsApp simulé, local uniquement
│   │   ├── globals.css           Jetons visuels de la maquette (@theme Tailwind)
│   │   └── layout.tsx, fonts/    Polices Fraunces et Inter
│   └── lib/
│       ├── conversation/         Core conversationnel, indépendant du canal
│       │   ├── contracts.ts          Types commande/réponse, statuts, canaux
│       │   ├── lifecycle.mts         Idempotence, conflit de version, expiration
│       │   ├── maquette-engine.mts   Moteur de la maquette exécuté côté serveur, sans DOM
│       │   ├── storage.mts           (Dé)sérialisation de l'état de dialogue
│       │   ├── project-service.mts   Persistance Prisma transactionnelle et versions
│       │   ├── workspace-service.mts Édition de fiche, titre, annulation et reprise
│       │   ├── purge.mts             Purge quotidienne des projets WhatsApp invités
│       │   ├── web-api.ts            Adaptateur HTTP : cookie invité, origine, validation
│       │   ├── short-output.mts      Sortie courte pour canal mobile
│       │   ├── whatsapp-simulator.ts Simulateur WhatsApp local (désactivé par défaut)
│       │   └── *.test.mts            Tests node:test
│       ├── prisma.ts             Client Prisma paresseux
│       └── database-url.ts       Résolution de l'URL de base
├── prisma/                       schema.prisma + migrations (appliquées à la main)
├── specs/                        Specs SDD : constitution, backlog, NNN-nom/{spec,plan,tasks}.md
├── docs/                         Documentation transverse (correspondance maquette → production)
├── maquette/                     Cible fonctionnelle et visuelle, en lecture seule
└── CLAUDE.md                     Règles de travail
```

Le flux d'une requête : `src/app/api/**/route.ts` (fin) → `web-api.ts` (HTTP, droits) → `project-service.mts` (transaction, versions) → `maquette-engine.mts` (dialogue).

## Démarrer

```powershell
npm install                     # lance aussi prisma generate
Copy-Item .env.example .env     # renseigner DATABASE_URL (jamais commitée)
npm run dev
```

## Livrer un lot depuis `main`

Pour le POC, travailler directement sur `main`, sans branche de livraison ni PR. À la fin de chaque lot, exécuter ces vérifications locales :

```powershell
npm run lint
npm test          # Core + banc moteur de la maquette
npm run build
```

Les tests d'intégration Prisma et la recette HTTP A à E (Web et WhatsApp simulé) sont ignorés par défaut. Pour les exécuter, faire `npm run build`, puis relancer `npm test` avec `CONVERSATION_TEST_DATABASE_URL` pointant vers une base PostgreSQL locale jetable et migrée. La recette démarre son propre serveur Next sur un port local libre. Ne jamais utiliser la base de production.

La recette navigateur utilise Edge déjà installé (ou `E2E_BROWSER_CHANNEL=chrome`), sans télécharger de navigateur :

```powershell
$env:E2E_DATABASE_URL = $env:CONVERSATION_TEST_DATABASE_URL
npm run test:e2e
```

Elle construit puis lance un serveur de production isolé dans `.next-e2e` sur le port 3187, moteur `rules`, pool local d'une connexion. Elle couvre A à E, comptes et suppression, corrections de fiche, annulation, conflit entre onglets, clavier et 320 px ; ordinateur 1366 px et mobile 390 px. Les captures, vidéos et traces sont désactivées.

Sur Windows, le PostgreSQL embarqué de `npx prisma dev` n'est pas fiable avec plusieurs clients concurrents : `npm test` sérialise donc les fichiers de tests et borne chaque test à une minute. Ne pas lancer d'autre suite utilisant cette base en parallèle. `NEXT_DIST_DIR=.next-release` permet aussi d'isoler `npm run build` et la recette HTTP d'un serveur de développement existant ; conserver cette variable pour la commande de tests correspondante.

Si les vérifications passent, terminer les commits (un par tâche cochée), pousser avec `git push origin main` et vérifier le déploiement Vercel du commit poussé. Pas de validation supplémentaire avant la livraison d'un lot couvert par une spec validée.

## Tester le WhatsApp simulé (local)

Dans `.env` : `WHATSAPP_SIMULATOR_ENABLED=1` et `CHANNEL_IDENTITY_HASH_KEY` (32 caractères ou plus). Créer un projet depuis l'accueil, puis envoyer avec le même cookie invité :

```
POST /api/simulators/whatsapp/messages
{ "conversationId": "…", "from": "+33600000000", "idempotencyKey": "wamid-1",
  "expectedProjectVersion": 0, "content": { "kind": "text", "text": "…" } }
```

Le premier envoi est refusé avec `428 consent_required` et présente le texte/version à valider. Après affichage explicite de ce texte, enregistrer le choix avec le même cookie invité :

```http
POST /api/simulators/whatsapp/consent
{ "conversationId": "…", "from": "+33600000000",
  "textVersion": "whatsapp-session-v1", "decision": "granted" }
```

`decision` accepte `granted`, `refused` ou `revoked`. Les décisions sont conservées comme événements versionnés sur la session invitée ; un refus ou une révocation bloque les envois WhatsApp suivants de cette session. Le texte actuel est une copie de simulation locale, pas une validation légale : revue DPO/Legal requise avant tout usage réel. Les réponses sont marquées `simulated: true`. Le simulateur est toujours désactivé en production Vercel ; aucun message WhatsApp réel n'est envoyé.

Pour rattacher un numéro à un compte, connectez-vous, ouvrez `/compte`, acceptez le consentement affiché et générez un code. Depuis le numéro fictif, envoyez la commande au simulateur local :

```http
POST /api/simulators/whatsapp/link
{ "from": "+33600000000", "text": "LIER 123456" }
```

Le code est à usage unique, valable dix minutes et limité à cinq échecs par numéro sur quinze minutes. On peut l'annuler dans `/compte` ; en générer un autre invalide le précédent. Une fois le numéro lié, `/api/simulators/whatsapp/messages` peut reprendre le dernier projet actif du compte sans cookie invité, avec `from`, `idempotencyKey` et `content` ; `conversationId` et `expectedProjectVersion` sont facultatifs. Conserver `conversationId` pour les retransmissions si plusieurs projets sont utilisés. La révocation se fait dans `/compte` et coupe immédiatement l'accès. Cette fonction reste locale et simulée.

## Déployer et migrer

1. Un push sur `main` déclenche le déploiement automatique. Les autres branches n'ont pas de déploiement ([vercel.json](vercel.json)).
2. Une nouvelle migration n'est jamais appliquée au déploiement. Après relecture du SQL : `npx prisma migrate status`, puis `npx prisma migrate deploy`.
3. Les secrets vivent dans `.env` en local et dans Vercel en production. La liste des noms est dans [.env.example](.env.example).
4. Vercel appelle `/api/cron/purge-expired` chaque jour à 03:00 UTC avec `Authorization: Bearer <CRON_SECRET>`. La purge supprime au plus 100 projets invités ayant un échange WhatsApp et aucune activité depuis sept jours ; les projets rattachés et purement Web sont exclus. En cas de retard supérieur à un lot, relancer le endpoint authentifié. Ne jamais exposer le secret dans les logs.

## État d'avancement

| Spec | Sujet | État |
|---|---|---|
| 000 | Socle | Terminée |
| 001 | Fondations et accueil | Livrée |
| 001b | Espace de travail : conversation et fiche vivante | Livrée et recettée ; migration appliquée |
| 002 | Socle multicanal | Simulation livrée, cron vérifié ; Meta et revue DPO/Legal hors livraison |
| 003 | Compagnon LLM | Livré, seuils du banc 003 atteints ; LLM activé en production, `rules` conservé |
| 003b | Compagnon adaptatif et conversation fluide | Livrée ; mise en service acceptée, sans rapport complet du banc 003b |
| 004 | Comptes et « Mes projets » | Lots A et B simulé livrés et recettés ; migrations appliquées |
| 005 | Partage et publication | Livrée ; migration appliquée |
| 006 | Développeurs et mise en relation | Livrée ; recette confirmée par le porteur |
| 007 | Qualité transverse | À rédiger |

Livraison du 9 décembre 2026 : le lot 006 (`7fa17ce`) est déployé sur [biendecider.com](https://www.biendecider.com). Les migrations ont été appliquées à la main ; le cron quotidien est actif. Voir la [recette du lot 006](specs/006-developpeurs-mise-en-relation/tasks.md) pour le périmètre des vérifications.

Le détail case par case est dans l'[index des specs](specs/README.md). L'ancien code est conservé dans le tag `archive/pre-reset-2026-12-07`.
