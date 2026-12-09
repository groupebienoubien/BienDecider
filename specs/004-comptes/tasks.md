# 004 — Tâches des comptes et de « Mes projets »

> Statut : brouillon, à valider avec la spec et le plan.

## A. Données et primitives

- [ ] Migration : `User`, `UserSession`, `PasswordResetToken`, `AuthThrottle`, `Project.ownerId`, `anonymousSessionId` optionnel, `Consent.userId`, `ConsentType.terms` ; relue puis appliquée à la main.
- [ ] `password.ts` et tests.
- [ ] `session.ts` (cookie, prolongation, révocation) et tests.
- [ ] `throttle.ts` et tests.
- [ ] `return-to.ts` et tests de chemins hostiles.

## B. E-mails

- [ ] `EmailTransport`, transport Brevo, transport de développement, transport de test.
- [ ] Modèle d'e-mail de réinitialisation.
- [ ] Documenter `BREVO_API_KEY`, `EMAIL_FROM`, `APP_URL` dans `.env.example`.

## C. Service de compte

- [ ] Inscription (deux rôles, conditions acceptées) et connexion, avec tests.
- [ ] Rattachement des projets invités à l'entrepreneur, avec tests (entrepreneur, développeur, session expirée).
- [ ] Mot de passe oublié et réinitialisation, avec tests.
- [ ] Profil, e-mail, notifications, changement de mot de passe, avec tests.
- [ ] Suppression du compte et d'un projet en cascade, avec tests.

## D. Droits

- [ ] Acteur invité ou utilisateur dans `project-service` et dans toutes les routes `/api/conversations/*` et `/api/projects/*`.
- [ ] Tests d'isolement entre deux comptes et entre compte et session invitée.
- [ ] Création de projet par un entrepreneur connecté.

## E. Pages

- [ ] `/connexion`, `/inscription`, `/mot-de-passe-oublie`, `/reinitialiser` (Server Actions, erreurs par champ, focus).
- [ ] `requireUser`, retour à la page demandée, `/non-disponible`.
- [ ] `/projets` (cartes, vide, nouveau, ouvrir, supprimer).
- [ ] `/compte` (informations, profil public, notifications, mot de passe, déconnexion, suppression).
- [ ] En-tête selon le rôle et menu de compte à 320 px.
- [ ] E2E : inscription, connexion, page protégée avec retour, mes projets, suppression.

## F. Livraison du lot A

- [ ] `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
- [ ] Migration appliquée à la main ; variables Brevo saisies dans Vercel ; push sur `main` et vérification du déploiement.
- [ ] Mettre à jour `docs/maquette-vers-production.md`, `specs/README.md` et la section G de `specs/002-socle-multicanal/tasks.md`.

## G. Lot B : rattachement WhatsApp simulé

- [ ] Migration : `ChannelIdentity.userId`, statut `linked`, `ConsentType.channel_link`, `ChannelLinkCode`.
- [ ] Génération du code dans `/compte`, commande `LIER <code>` du simulateur, consentement, tests.
- [ ] Reprise d'un projet du compte depuis le simulateur rattaché ; révocation ; tests d'accès refusé.
- [ ] Vérifications, migration à la main, push et déploiement.
