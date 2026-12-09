# 005 — Plan du partage et de la publication

> Statut : validé.

## Vue d'ensemble

```
src/lib/publication/
  brief.ts            buildBrief(projet) : aperçu et version publiée, fonction pure
  consent.ts          texte du consentement partagé par l'interface et sa version d'audit
  contacts.ts         détection des coordonnées (formats de la maquette, étendus)
  publication-service.ts  canPublish, publish, republish, changeVisibility, regenerateLink, withdraw
src/app/projets/[id]/partager/page.tsx    aperçu, liste de contrôle, compte sur place, choix, consentement
src/app/fiches/[jeton]/page.tsx           lecture par lien privé (noindex)
```

Les formulaires de compte de 004 sont réutilisés sur la page de partage avec `retour=/projets/[id]/partager`.

## Données (migration unique, appliquée à la main)

```prisma
enum PublicationVisibility { link public }
enum PublicationStatus { published withdrawn }

model Publication {
  id            String   @id @default(uuid())
  projectId     String   @unique
  visibility    PublicationVisibility
  status        PublicationStatus @default(published)
  shareToken    String?  @unique        // lien privé, 32 octets aléatoires en base64url
  currentNumber Int
  firstPublishedAt DateTime @default(now())
  updatedAt     DateTime @updatedAt
  versions      PublicationVersion[]
}

model PublicationVersion {
  publicationId  String
  number         Int
  projectVersion Int        // version de projet figée
  brief          Json       // brief complet, immuable
  consentId      String     @unique
  publishedAt    DateTime @default(now())
  @@id([publicationId, number])
}
```

- `Consent.projectId String?` et `ConsentType.publication` ; `textVersion` du texte de consentement (`PUBLICATION_CONSENT_VERSION`).
- Le consentement conserve aussi `publicationVisibility` et `publicationVersion`. Chaque version de brief référence son consentement unique ; un changement de visibilité ajoute un événement sans modifier le brief figé.
- `Project` → `Publication` en cascade (suppression d'un projet ou d'un compte, 004).
- `shareToken` est stocké en clair : c'est une adresse non listée, réaffichable à l'entrepreneur, pas un mot de passe. Régénérer remplace la valeur.

## Brief (US-040)

`buildBrief(project)` lit les faits actifs (rubriques universelles et blocs actifs) et produit :

```ts
{
  title: string;        // titre choisi, sinon titre automatique neutralisé (D17, même calcul que la fiche)
  sector: string | null;
  approach: string | null;          // piste retenue, si choisie
  maturity: "ready_to_share";
  fields: { key; label /* FIELDS[].dev de model.js */; items: { value; status }[]; toClarify: boolean }[];
  blocks: { title; fields: { key; label; items }[] }[];
}
```

Exclus : messages, identifiants de message, source, session, propriétaire, dates fines. Les éléments en conflit ne peuvent pas exister à ce stade (la maturité l'interdit) ; garde-fou : `buildBrief` refuse un projet en conflit.

Composant `BriefView` partagé par l'aperçu, la page de lien privé et l'espace développeurs (006).

Le titre automatique réutilise le calcul existant de la fiche. Le secteur est le libellé de la maquette pour le moteur à règles, sinon la rubrique activité ; la piste reste absente si aucune piste structurée n'est disponible. Les faits et blocs sont lus dans un ordre stable pour comparer les versions.

## Coordonnées (US-041)

`contacts.ts` reprend l'expression de `maquette/js/state/matching.js` (e-mail, téléphone français, lien `http(s)`, adresse postale) et l'étend : `www.` sans schéma, téléphone international `+NN`, identifiants de messagerie (`@pseudo` isolé). Retour : liste `{ fieldKey | "title", blockId?, excerpt }` (extrait de 60 caractères) affichée avec un lien qui ouvre l'éditeur de la rubrique (001b). Ce n'est pas une anonymisation, et l'interface le dit.

Les titres des blocs et les noms des rubriques spécialisées sont également contrôlés. Les liens `corriger`, `bloc` et `titreBloc` ouvrent l'éditeur ciblé dans l'espace de travail (volet ouvert sur mobile). Le renommage existant accepte un `blockId` optionnel pour corriger un titre de bloc, avec les mêmes droits et contrôles de version que le titre du projet. Un nom de rubrique contenant une coordonnée impose de retirer cette rubrique puis de la recréer sous un nom neutre.

## Conditions (US-043)

`canPublish(actor, projectId)` → `{ ok, maturity, missing[], leaks[], needsAccount }`, calculé côté serveur à l'affichage et revérifié dans `publish` sous verrou de version du projet.

Publier, republier et changer de visibilité transmettent la version du projet correspondant à l'aperçu. Une modification concurrente impose de recharger et relire la fiche, sans enregistrer le consentement ni publier une version non prévisualisée.

## Publication et cycle de vie (US-042, US-044)

| Action | Effet |
|---|---|
| `publish(visibility, consent)` | Crée `Publication`, version 1, consentement, `shareToken` si `link` |
| `republish(consent)` | Nouvelle `PublicationVersion` si la version du projet a changé ; conditions revérifiées |
| `changeVisibility(v, consent)` | `link` ↔ `public` ; nouveau consentement ; jeton créé si `link`, conservé sinon (inutilisé) |
| `regenerateLink()` | Nouveau `shareToken` ; l'ancien répond 404 |
| `withdraw()` | `status: withdrawn` ; lien et liste publique répondent 404 ; les versions restent pour l'audit |
| republier après retrait | `status: published`, nouvelle version |

« Modifié depuis la publication » : comparaison de `buildBrief(projet)` avec le `brief` de la version courante (égalité structurelle), pas de la version de projet, pour ignorer les changements sans effet sur le brief.

## Page de partage

- Non mûr : titre « Votre projet n'est pas encore prêt à être partagé » et liste de contrôle (critères de maturité de `UX_SPEC.md`).
- Mûr sans compte : aperçu + formulaires de connexion et d'inscription entrepreneur sur place.
- Mûr avec compte : aperçu, colonne « Partagé / Privé », alerte de coordonnée, choix de visibilité (radios), consentement, bouton « Publier ». Publié : lien privé avec « Copier » et « Régénérer », changement de visibilité, « Retirer la publication ».
- À la première publication, le formulaire initialise les radios sur « Public » et laisse le consentement décoché. Le formulaire de modification conserve la visibilité déjà enregistrée.
- Après une première publication réussie, l’action redirige vers `/projets/[id]/partager/confirmation`. La page réservée au porteur vérifie que la publication est active, adapte le texte à sa visibilité et réutilise le contrôle de copie pour un lien privé. Les changements de visibilité et les republications ne redirigent pas.
- Si le brouillon a changé, l'ancienne version reste consultable dans un détail « Version actuellement lue » ; le changement de visibilité indique explicitement qu'il concerne cette ancienne version, pas le brouillon.
- Libellé de consentement : « J'ai relu cette fiche et j'accepte de la partager avec ce public. »

## Page de lien privé

`/fiches/[jeton]` : composant serveur, `robots: noindex, nofollow`, `Referrer-Policy: no-referrer`. Affiche `BriefView` de la version courante et, en 006, « Se manifester » (compte développeur demandé). Jeton inconnu, régénéré ou publication retirée : page 404 neutre.

## Tests

- Unitaires : `buildBrief` (aucun champ interdit, formulations conservées, blocs), `contacts.ts` (positifs et faux positifs courants : « 2 rue » sans majuscule, montants, dates).
- Intégration : conditions de publication côté serveur (maturité, compte, coordonnée, consentement), versionnement, brief figé après modification, régénération, retrait, cascade à la suppression.
- E2E : scénario F jusqu'à la publication (compte sur place, coordonnée bloquante, consentement), lecture par lien privé, republication.

## Risques

| Risque | Parade |
|---|---|
| Fuite d'identité ou de coordonnées | Brief par liste blanche de champs ; détection bloquante ; aperçu identique |
| Lien privé partagé au-delà du destinataire | Régénération et retrait ; avertissement dans la page |
| Aperçu différent de la version publiée | Une seule fonction `buildBrief` ; test d'égalité |
| Faux positifs de détection | Message expliquant la correction ; jeux de tests de faux positifs |
