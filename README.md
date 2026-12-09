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

## Déployer et migrer

1. Un push sur `main` déclenche le déploiement automatique. Les autres branches n'ont pas de déploiement ([vercel.json](vercel.json)).
2. Une nouvelle migration n'est jamais appliquée au déploiement. Après relecture du SQL : `npx prisma migrate status`, puis `npx prisma migrate deploy`.
3. Les secrets vivent dans `.env` en local et dans Vercel en production. La liste des noms est dans [.env.example](.env.example).

## État d'avancement

| Spec | Sujet | État |
|---|---|---|
| 000 | Socle | Terminée |
| 001 | Fondations et accueil | Validée, à développer |
| 001b | Espace de travail : conversation et fiche vivante | Validée, à développer |
| 002 | Socle multicanal | En cours : adaptateur Web et consentement MVP simulé versionné intégrés ; restent notamment l'expiration à 7 jours, la recette multicanale et la revue DPO/Legal |
| 003 | Compagnon LLM | Validée, en développement |
| 004 | Comptes et « Mes projets » | Validée, à développer |
| 005 | Partage et publication | Validée, à développer |
| 006 | Développeurs et mise en relation | Validée, à développer |

Le détail case par case est dans [specs/002-socle-multicanal/tasks.md](specs/002-socle-multicanal/tasks.md). L'ancien code est conservé dans le tag `archive/pre-reset-2026-12-07`.
