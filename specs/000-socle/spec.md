# 000 — Socle

> Statut : terminée. Le diagnostic a été vérifié en local et sur Vercel pour le déploiement de `main` (`b05b7dd`).

## Pourquoi
Repartir d'un dépôt propre avec la stack conservée et la méthode SDD.

## Utilisateurs
L'équipe produit et l'équipe de développement ; aucun utilisateur final n'est livré par cette tranche.

## Périmètre
- Squelette Next.js 16, React 19, TypeScript strict et Tailwind 4.
- Client Prisma 7 configuré pour PostgreSQL.
- Constitution SDD, backlog et dossiers de spécification.
- Variables d'environnement documentées sans valeur secrète.
- Vérification locale et premier déploiement Vercel sur `main`.

## Hors périmètre
Toute fonctionnalité métier, migration applicative, authentification, appel LLM et connexion WhatsApp.

## Critères d'acceptation
- [x] `npm run lint` et `npm run build` passent.
- [x] Une page de diagnostic minimale s'affiche en local et sur Vercel sans exposer de secret ni de détail d'infrastructure.
- [x] Le déploiement Vercel sur `main` réussit.
- [x] Le projet Vercel est relié au dépôt `groupebienoubien/BienDecider`.
- [x] Aucun fichier secret ni valeur réelle d'environnement n'est versionné.

## Dépendances
Aucune dépendance fonctionnelle. Le déploiement nécessite les autorisations GitHub/Vercel déjà attribuées au porteur.
