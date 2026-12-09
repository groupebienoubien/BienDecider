# 011 — Plan technique

## Accès administrateur

- `ADMIN_EMAILS` : liste d'e-mails séparés par des virgules, comparés sans tenir compte de la casse (`src/lib/admin/access.ts`, `isAdminEmail`). Relue à chaque requête : retirer une adresse coupe l'accès immédiatement.
- Page `src/app/admin/page.tsx` (`/admin`) : `currentAccount()` puis `notFound()` si visiteur absent ou non administrateur. Pas de redirection vers la connexion, pour ne pas révéler l'existence de la page. `robots: noindex`.
- `SiteVisitor` porte `admin: boolean` pour afficher le lien « Administration » dans le menu de compte.

## Données (migration `20261209230000_monitoring`)

```prisma
enum MonitoringEventType { login_success login_failure password_reset_requested purge_run }

model MonitoringEvent {   // connexions, sécurité, exploitation
  id, type, userId? (User, onDelete: Cascade), device?, createdAt
}

model LlmCall {           // une ligne par appel fournisseur, ou par tour sans appel
  id, createdAt, turnId, userId? (User, onDelete: SetNull), guestId?, projectId?, channel,
  engine ("rules" | "llm"), model?, promptVersion?, inputTokens, outputTokens, latencyMs,
  callStatus ("ok" | "invalid_output" | "timeout" | "provider" | "none"), turnStatus ("processed" | code d'erreur)
}
```

- `MonitoringEvent.userId` en cascade : supprimer un compte supprime ses connexions. `LlmCall.userId` en `SetNull` : la ligne reste pour les totaux et s'affiche « Compte supprimé ».
- `projectId` sans clé étrangère : la ligne survit à la suppression du projet (titre affiché « Projet supprimé »).
- `guestId` = 8 premiers caractères hexadécimaux d'un SHA-256 de l'identifiant de session invitée : non réversible, stable pour regrouper.
- Échecs de connexion : sans `userId` ni e-mail. Comptes bloqués : lus en direct dans `AuthThrottle`.
- `device` : « Mobile » ou « Ordinateur » et nom du navigateur, déduits du User-Agent ; ni IP ni User-Agent brut.

## Journalisation

- Connexions : `accountService.login/register` reçoivent `device` dans `SignInOptions` et écrivent `login_success` dans la transaction qui ouvre la session ; `login_failure` à chaque échec ou blocage ; `requestReset` écrit `password_reset_requested` pour toute adresse valide (sans révéler l'existence du compte).
- Tokens : `sendEngineTurn` accepte un `recordCall` optionnel appelé après chaque appel `requestCompanion` (réussi, sortie invalide) ou chaque exception fournisseur (tokens inconnus = 0), et une fois pour un tour à règles. `projectService.submit` collecte ces appels et les écrit **après** la transaction (`finally`), pour conserver les appels d'un tour en échec ; une erreur d'écriture est consignée sans casser le tour. Le statut final du tour est reporté sur toutes les lignes du tour.
- Purge : la route cron supprime `MonitoringEvent` et `LlmCall` de plus de 30 jours et écrit `purge_run`.

## Agrégation et page

- `src/lib/admin/monitoring.ts` : lecture Prisma bornée à la période (7 ou 30 jours, filtres compte et projet) et fonctions pures d'agrégation testées (`summarizeCalls`, `percentile`, `estimateCost`, `deviceFrom`).
- Coût : `LLM_PRICING_EUR_PER_MTOK="modele=entrée/sortie,…"` (euros par million de tokens). Absent : coût affiché « non configuré ». Alerte : `LLM_DAILY_COST_ALERT_EUR`.
- Sections : connexions, consommation (totaux, par jour, par compte, par projet, détail des 100 derniers appels), santé du compagnon, activité produit, sécurité, dossiers développeurs, pièces jointes (dépôts restés en `uploading` plus d'une heure = échecs), exploitation (dernière purge, `VERCEL_ENV`, `VERCEL_GIT_COMMIT_SHA`, moteur et modèle configurés).
- Lecture seule : aucun formulaire hormis les filtres en `GET`.

## Risques

- Volume : agrégation en mémoire sur la période ; acceptable pour le pilote (purge à 30 jours). À remplacer par des agrégats SQL si le volume croît.
- La migration est à appliquer à la main (`npx prisma migrate deploy`) avant le déploiement : sans elle, la connexion échoue (écriture d'événement). Ordre : migration, puis push.

Aucune nouvelle dépendance.
