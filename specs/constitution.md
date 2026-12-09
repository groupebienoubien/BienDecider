# Constitution

1. Simplicité d'abord : la solution la plus petite qui satisfait la spec.
2. L'utilisateur garde le dernier mot : aucune action sortante sans validation explicite.
3. Données personnelles minimales ; aucun secret dans le dépôt.
4. Tout changement de comportement passe par une spec.
5. Pour le POC, chaque lot est livré depuis `main` après réussite de `npm run lint`, `npm test` et `npm run build` en local, puis vérification du déploiement Vercel.
