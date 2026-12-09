# 004 — Tâches des comptes et de « Mes projets »

> Statut : lots A et B simulé livrés et recettés ; migrations appliquées en production, déploiement Vercel vérifié.

## A. Données et primitives

- [x] Migration : `User`, `UserSession`, `PasswordResetToken`, `AuthThrottle`, `Project.ownerId`, `anonymousSessionId` optionnel, `Consent.userId`, `ConsentType.terms` ; relue puis appliquée à la main. Contrainte des sujets de consentement corrigée par migration additionnelle.
- [x] `password.ts` et tests.
- [x] `session.ts` (cookie, prolongation, révocation) et tests.
- [x] `throttle.ts` et tests.
- [x] `return-to.ts` et tests de chemins hostiles.

## B. E-mails

- [x] `EmailTransport`, transport de développement et transport de test.
- [x] Modèle d'e-mail de réinitialisation.
- [x] Réutiliser le relais SMTP existant ; documenter `SERVICE_SMTP_URL`, `SERVICE_MAIL_FROM` et `APP_BASE_URL` dans `.env.example`.

## C. Service de compte

- [x] Inscription (deux rôles, conditions acceptées) et connexion, avec tests.
- [x] Rattachement des projets invités à l'entrepreneur, avec tests (entrepreneur, développeur, session expirée).
- [x] Mot de passe oublié et réinitialisation, avec tests.
- [x] Profil, e-mail, notifications, changement de mot de passe, avec tests.
- [x] Suppression du compte et d'un projet en cascade, avec tests.

## D. Droits

- [x] Acteur invité ou utilisateur dans `project-service` et dans toutes les routes `/api/conversations/*` et `/api/projects/*`.
- [x] Tests d'isolement entre deux comptes et entre compte et session invitée.
- [x] Création de projet par un entrepreneur connecté (au premier message depuis l'accueil, D22 : pas de brouillon vide).

## E. Pages

- [x] `/connexion`, `/inscription`, `/mot-de-passe-oublie`, `/reinitialiser` (Server Actions, erreurs par champ, focus).
- [x] `requireUser`, retour à la page demandée, `/non-disponible`.
- [x] `/projets` (cartes, vide, nouveau, ouvrir, supprimer).
- [x] `/compte` (informations, profil public, notifications, mot de passe, déconnexion, suppression).
- [x] En-tête selon le rôle et menu de compte à 320 px.
- [x] E2E : inscription, connexion, page protégée avec retour, mes projets, suppression (ordinateur et mobile).

## F. Livraison du lot A

- [x] `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
- [x] Migration appliquée à la main ; configuration SMTP et domaine des liens vérifiés sur Vercel ; push sur `main` et vérification du déploiement.
- [x] Mettre à jour `docs/maquette-vers-production.md`, `specs/README.md` et la section G de `specs/002-socle-multicanal/tasks.md`.

## G. Lot B : rattachement WhatsApp simulé

> Tests de service et HTTP exécutés sur base locale jetable ; la simulation reste désactivée sur Vercel.

- [x] Migration : `ChannelIdentity.userId`, statut `linked`, `ConsentType.channel_link`, `ChannelLinkCode`.
- [x] Génération et annulation du code dans `/compte`, commande `LIER <code>` du simulateur, consentements append-only, expiration, limitation et tests.
- [x] Reprise d'un projet du compte depuis le simulateur rattaché ; retransmission sans doublon même sans version explicite ; révocation ; tests d'accès refusé.
- [x] Vérifications, migration à la main, push et déploiement.

Vérification de production du 9 décembre 2026 : pages publiques accessibles, retour de `/projets` vers la connexion, simulateur désactivé (404). Configuration SMTP et domaine public vérifiés ; aucun e-mail réel envoyé pendant cette recette.
