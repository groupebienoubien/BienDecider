# 006 — Plan des développeurs et de la mise en relation

> Statut : validé.

## Vue d'ensemble

```
src/lib/matching/
  matching-service.ts   feed, express, withdraw, decide, select, post, listForOwner, applications
  transitions.ts        machine d'états des intérêts (pure, testée)
  notifications.ts      règles d'envoi (préférences, limitation) sur EmailTransport (004)
src/app/developpeurs/page.tsx                      fiches publiques
src/app/developpeurs/projets/[publicationId]/page.tsx   brief + « Se manifester »
src/app/developpeurs/echanges/page.tsx             « Mes échanges » (développeur)
src/app/developpeurs/echanges/[interestId]/page.tsx fil côté développeur
src/app/projets/[id]/developpeurs/page.tsx          intéressés (entrepreneur)
src/app/projets/[id]/developpeurs/[interestId]/page.tsx profil, décisions, fil
```

Formulaires en Server Actions, droits vérifiés dans le service avec l'acteur de 004.

## Données (migration unique, appliquée à la main)

```prisma
enum InterestStatus { pending accepted declined }
enum ThreadAuthor { owner developer }

model Interest {
  id            String   @id @default(uuid())
  publicationId String
  developerId   String
  status        InterestStatus @default(pending)
  selected      Boolean  @default(false)
  message       String
  createdAt     DateTime @default(now())
  decidedAt     DateTime?
  lastNotifiedAt DateTime?        // limitation des e-mails de message
  messages      ThreadMessage[]
  @@unique([publicationId, developerId])
  @@index([developerId, createdAt])
}

model ThreadMessage {
  id         String   @id @default(uuid())
  interestId String
  author     ThreadAuthor
  text       String
  createdAt  DateTime @default(now())
  @@index([interestId, createdAt])
}
```

- `Interest` → `Publication` et `User` en cascade ; `ThreadMessage` → `Interest` en cascade.
- Unicité du développeur retenu : index unique partiel SQL `(publicationId) WHERE selected` écrit à la main dans la migration (Prisma ne le génère pas), plus contrôle dans le service.
- Profil : `User.location`, `experience`, `availability`, `approach` (texte court, 200 caractères au plus) en plus de `headline` et `skills` (004).

## Liste et lecture (US-050)

- `feed()` : publications `public` et `published`, version courante, triées par `updatedAt` décroissant, 20 par page (pagination par curseur). Rendu serveur, pas de compte requis.
- Page de fiche : `BriefView` (005) de la version courante, date de publication, statut de l'intérêt du développeur connecté.
- « Se manifester » sans compte : `/inscription?role=developer&retour=…` (004) ; avec un compte entrepreneur : « non disponible avec ce compte ».
- Lien privé : `/fiches/[jeton]` (005) affiche le même bouton ; l'intérêt est rattaché à la publication, puis consultable depuis « Mes échanges » sans le jeton.

## Machine d'états (US-051, US-052)

| Action | Acteur | De | Vers |
|---|---|---|---|
| `express` | développeur | — | `pending` |
| `withdraw` | développeur | `pending`, `accepted` non retenu | supprimé (avec le fil) |
| `accept` | propriétaire | `pending` | `accepted` |
| `decline` | propriétaire | `pending`, `accepted` | `declined`, `selected = false` |
| `select` | propriétaire | `accepted` | `accepted`, `selected = true` ; les autres perdent `selected` |

Toute autre transition : `invalid_transition` (409). Chaque transition est faite dans une transaction avec verrou sur l'intérêt.

`express` est refusé si la publication est retirée, si l'acteur n'est pas développeur, ou au-delà de 20 manifestations sur 24 h glissantes.

## Fil (US-053)

- `post(actor, interestId, text)` : 1 à 2 000 caractères ; intérêt `accepted` ; auteur déduit de l'acteur (propriétaire du projet ou développeur de l'intérêt).
- Rendu en texte (échappement React), sans liens actifs.
- Prénom du porteur : premier mot de `User.name`, fourni à la vue développeur seulement si `status = accepted` ; test dédié sur chaque page et e-mail développeur.

## « Mes projets » et pastilles

`listForOwner` compte les intérêts `pending` par projet ; consommé par `/projets` (004) et par la fiche (« Développeurs intéressés (n) »).

## Notifications (US-055)

| Événement | Destinataire | Condition |
|---|---|---|
| Nouvel intérêt | propriétaire | `notifyByEmail` |
| Intérêt accepté | développeur | `notifyByEmail` |
| Nouveau message | l'autre participant | `notifyByEmail` et `lastNotifiedAt` plus vieux qu'une heure pour ce destinataire |

Envoi via le relais SMTP déjà utilisé en 004, après validation de la transaction, sans bloquer la réponse en cas d'échec (journal sans adresse ni contenu). Contenu : titre du projet et lien relatif à `APP_BASE_URL` ; jamais le message ni le brief. Le prénom du porteur n'est jamais inclus.

## Tests

- Unitaires : `transitions.ts` (toutes les transitions, autorisées et refusées), règles de notification.
- Intégration : flux public filtré (lien privé, retiré, brouillon exclus), unicité de l'intérêt, limite quotidienne, droits du fil (tiers refusé), retenu unique, révélation du prénom, cascades (compte développeur, projet, publication retirée).
- E2E : scénario G de la maquette (inscription développeur depuis une fiche avec retour, intérêt, retrait, acceptation, échange dans les deux sens, prénom visible après acceptation) et fin du scénario F (comparer, accepter, retenir, décliner).

## Risques

| Risque | Parade |
|---|---|
| Spam de manifestations | Message obligatoire, une par fiche, 20 par jour |
| Révélation prématurée de l'identité | Prénom injecté seulement après acceptation ; tests sur pages et e-mails |
| Profils trompeurs | Mention « Profil déclaratif, non vérifié » ; qualification hors périmètre |
| Fuite de contenu par e-mail | E-mails sans contenu, lien vers la page authentifiée |
| Développeur retenu en double | Index unique partiel + transaction |
