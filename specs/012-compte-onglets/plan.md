# Plan — Mon compte par onglets

- Conserver `/compte` pour le profil et ses liens vers les documents, et `/compte/dossier-developpeur` pour les accès directs, les confirmations e-mail et les retours de formulaire.
- Ajouter des vues adressables de notifications et de sécurité sous `/compte`. Partager l’en-tête et la navigation ; le lien actif est indiqué comme page courante.
- N’afficher le dossier que pour un développeur lorsque la politique de dépôt est active. Conserver un message explicatif à l’adresse directe si le dépôt est fermé et préserver le contrôle d’accès existant.
- Ne charger les rattachements WhatsApp que dans la vue Notifications ; préserver la révocation d’un rattachement existant même si le simulateur est désactivé.
- Pas de changement de schéma, de dépendance ou de configuration de production. Vérifier les parcours desktop et mobile avec Playwright ; pour le scénario de dépôt fermé, lancer `npm run test:e2e -- accounts.spec.ts --grep "Dossier fermé"` avec `E2E_DEVELOPER_ONBOARDING_ENABLED=0`.
