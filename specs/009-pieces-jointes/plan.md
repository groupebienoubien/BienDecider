# 009 — Plan des pièces jointes

> Statut : validé avec la spec. Stockage confirmé par le porteur : PostgreSQL existant (Prisma), sans nouveau service.

## Vue d'ensemble

```
src/lib/attachments/
  rules.ts               formats, limites, contrôle du contenu réel (pur, testé)
  attachment-service.ts  ajout par blocs, finalisation, liste, téléchargement, suppression, purge
  client.ts              envoi par blocs depuis le navigateur
src/app/api/fichiers/route.ts                     GET liste, POST début d'ajout
src/app/api/fichiers/[id]/route.ts                GET téléchargement, DELETE suppression
src/app/api/fichiers/[id]/blocs/[index]/route.ts  PUT d'un bloc
src/app/api/fichiers/[id]/terminer/route.ts       POST finalisation
src/components/attachments/                       gestionnaire de documents, liste, formulaire de message
```

Les droits sont vérifiés dans le service à chaque appel, avec l'acteur existant (`resolveActor` : compte ou invité). Pas de nouvelle dépendance.

## Données (migration unique, appliquée à la main)

```prisma
enum AttachmentContext { project profile thread }
enum AttachmentStatus  { uploading ready deleted }

model Attachment {
  id String @id ; context ; status
  projectId String?        // document de projet  → Project (cascade)
  userId String?           // document de profil  → User (cascade)
  interestId String?       // pièce jointe d'échange → Interest (cascade)
  author ThreadAuthor?     // auteur dans l'échange
  threadMessageId String?  // null tant que le message n'est pas envoyé → ThreadMessage (cascade)
  sourceId String?         // document de projet copié (sans clé : contextes indépendants)
  name, mimeType, size, createdAt, readyAt?, deletedAt?
}
model AttachmentChunk { attachmentId, index, data Bytes ; @@id([attachmentId, index]) }
ThreadMessage.clientKey String? ; @@unique([interestId, clientKey])
```

- Contrainte `CHECK` SQL : un seul contexte renseigné, cohérent avec `context`.
- Les blocs sont en cascade de `Attachment` ; la suppression d'un projet, d'un compte, d'un intérêt (retrait) ou d'un message retire ses fichiers, sans toucher aux copies d'autres contextes.

## Ajout par blocs

Vercel limite le corps d'une requête à 4,5 Mo : le navigateur envoie le fichier en blocs de 3 000 000 octets.

1. `POST /api/fichiers` `{ context, projectId | interestId, name, size, confirmShared? }` : droits, extension, taille (1 à 10 000 000 octets), limite de 10 vérifiée sous verrou transactionnel (`pg_advisory_xact_lock`) en comptant les fichiers prêts et les ajouts en cours de moins de 24 h. Statut `uploading`.
2. `PUT /api/fichiers/[id]/blocs/[n]` : corps binaire, taille exacte attendue pour ce bloc, écrasement idempotent (nouvelle tentative possible).
3. `POST /api/fichiers/[id]/terminer` : blocs complets, contenu réel contrôlé (signatures PDF, PNG, JPEG ; conteneur OOXML et dossier `word/`, `xl/` ou `ppt/` ; texte UTF-8 sans octet nul), cohérent avec l'extension. Statut `ready` ; sinon le fichier est supprimé et refusé avec une explication.

Le type MIME enregistré est déduit du format reconnu, jamais du navigateur. Le nom est nettoyé (séparateurs, caractères de contrôle, 180 caractères).

## Droits

| Contexte | Ajout / suppression | Lecture |
|---|---|---|
| Projet | propriétaire (invité ou entrepreneur), mêmes règles que l'espace projet | propriétaire uniquement |
| Profil | le développeur, avec confirmation du partage aux entrepreneurs sollicités | le développeur ; propriétaires d'un projet ayant un intérêt existant de ce développeur |
| Échange | participant, échange accepté ou retenu | les deux participants, échange accepté ; brouillon : son auteur seul |

Toute absence de droit répond 404 sans métadonnées. Les fichiers ne sont jamais servis par une adresse publique.

## Téléchargement

`GET /api/fichiers/[id]` : droits revérifiés, `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'`, `Cache-Control: private, no-store`. Aucun rendu dans l'application.

## Messages avec pièces jointes

- Le formulaire d'échange devient un composant client : sélection, liste avec retrait, avertissement sur les données personnelles, puis envoi des fichiers (brouillons) et du message.
- `post(userId, interestId, { text, attachmentIds, projectDocumentIds, clientKey })` : texte de 0 à 2 000 caractères si au moins un fichier, 10 fichiers au plus ; brouillons prêts de cet auteur dans cet échange ; documents de projet (propriétaire seulement) copiés dans la même transaction (`INSERT … SELECT` des blocs). `clientKey` unique par échange : une nouvelle tentative ne crée pas de doublon.
- Notification inchangée (même règle d'une heure), sans fichier ni lien direct.
- Suppression d'une pièce jointe par son auteur : blocs supprimés, statut `deleted`, mention « Pièce jointe supprimée » dans le fil.
- Suppression d'un document de projet : les copies déjà envoyées restent ; l'interface affiche le nombre d'échanges concernés et précise qu'une copie téléchargée ne peut pas être effacée.

## Purge

Le cron quotidien existant (`/api/cron/purge-expired`) supprime aussi les ajouts `uploading` et les brouillons d'échange non envoyés de plus de 24 h.

## Interface

- Espace projet : section « Documents » dans la fiche (liste, ajout, téléchargement, suppression), mention « privés, jamais publiés ».
- Compte développeur : section « Documents du profil » avec case de confirmation de partage.
- « Se manifester » : rappel du nombre de documents du profil qui seront accessibles au porteur.
- Page d'un intéressé (entrepreneur) : documents du profil ; fils des deux côtés : pièces jointes par message.
- Nom, taille et action de téléchargement accessibles au clavier et sur mobile ; noms longs coupés (`overflow-wrap:anywhere`).

## Tests

- Unitaires : `rules.ts` (formats, signatures, extension incohérente, texte binaire, nettoyage du nom).
- Intégration (base jetable) : ajout par blocs, refus de format, limites sous ajouts simultanés, droits par contexte (tiers refusé, retrait coupant l'accès), message avec fichiers seuls, idempotence, copie d'un document de projet indépendante de sa source, suppression signalée, purge.

## Risques

| Risque | Parade |
|---|---|
| Volume de la base | 10 Mo × 10 par contexte, purge des abandons ; stockage objet si la charge augmente |
| Fichier actif servi par l'application | Téléchargement forcé, `nosniff`, `sandbox` |
| CV visible au-delà des entrepreneurs sollicités | Droit calculé à chaque lecture à partir des intérêts existants |
| Doublon après incident | `clientKey` unique, blocs idempotents |
| Données personnelles réelles | Revue DPO/Legal (007) avant ouverture ; essais avec documents fictifs |
