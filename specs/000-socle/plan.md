# 000 — Plan du socle

## Architecture

- Application App Router sous `src/`.
- TypeScript strict et alias `@/*`.
- Tailwind 4 via les fichiers globaux existants.
- Prisma 7 avec PostgreSQL et URL fournie par l'environnement.
- Déploiement Vercel de la branche `main`, sans migration automatique.

## Structure minimale

- Page de diagnostic temporaire sur la route `/`.
- `prisma/schema.prisma` sans modèle métier tant qu'une spec fonctionnelle validée ne les introduit pas.
- `.env.example` ne contient que les noms des variables.
- Configuration Vercel limitée aux variables requises par le code réellement livré.

## Risques

| Risque | Mesure |
|---|---|
| Envoyer une valeur réelle de configuration dans Git | Variables uniquement dans Vercel et `.env.local` ignoré |
| Déployer une branche autre que `main` | Vérifier la configuration Git de Vercel |
| Laisser le scaffold diverger de la méthode SDD | Aucun modèle ou écran métier avant validation d'une spec |

## Validation

1. Exécuter `npm run lint`.
2. Exécuter `npm run build`.
3. Vérifier `/` en local.
4. Vérifier le lien du dépôt et le déploiement Vercel sur `main`.
