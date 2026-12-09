# 001b — Plan de l'espace de travail

> Statut : validé.

## Vue d'ensemble

Les nouvelles actions de la fiche (modifier, retirer, renommer, annuler) passent par le service projet, comme les tours de conversation : mêmes droits, même contrôle de version, même versionnement immuable. Le moteur n'est pas appelé pour ces actions ; il relit la fiche canonique au tour suivant (`restoreDialogue` reconstruit déjà l'état à partir des `ProjectField` actifs).

```
workspace.tsx ── fiche : éditeur de rubrique, icône d'origine, titre, « Annuler »
      │
/api/projects/[id]/edits         POST  modifier ou vider une rubrique / un champ de bloc
/api/projects/[id]               PATCH renommer
/api/conversations/[id]/undo     POST  annuler le dernier échange
/api/conversations/[id]/resume   POST  message « Bon retour » (non enregistré)
      │
workspace-service.mts ── editField, rename, undoLastTurn, welcomeBack
```

## Données (migration unique, appliquée à la main)

- `ProjectFieldSource` : nouvelle valeur `sheet` (correction faite dans la fiche).
- `ProjectField.sourceMessageId` devient optionnel : un élément `sheet` n'a pas de message d'origine. Le Web affiche alors « Modifié » au lieu de l'icône d'origine.
- `ConversationMessage.undoneAt DateTime?` : message annulé, conservé pour l'audit, exclu de l'affichage et du contexte moteur.
- `Conversation.undo Json?` : de quoi annuler le dernier tour, un seul niveau : `{ turnNumber, projectVersionBefore, projectVersionAfter, maturityBefore, summaryValidatedBefore, dialogueBefore, lastChannelBefore }`. Écrasé à chaque tour, effacé après une annulation ou une action de la fiche.
- `Project.titleSource` n'est pas ajouté : `title` reste `null` pour le titre automatique, renseigné pour un titre choisi.

## Correction directe (US-022, US-023, US-024)

`editField(secret, projectId, { field: FieldRef, lines: string[], expectedProjectVersion })` :

1. Droits (session invitée aujourd'hui, propriétaire en 004) et verrou de version ; sinon `version_conflict`.
2. Lignes nettoyées (vides retirées, 500 caractères au plus par ligne, 20 lignes au plus).
3. Comparaison avec les éléments actifs : une valeur identique garde son élément (statut, origine) ; les éléments absents sont retirés ; les nouvelles valeurs sont créées `confirmed`, source `sheet`.
4. Nouvelle version `cause: "sheet_edit"`, `actorId` = session (propriétaire en 004).
5. Maturité recalculée ; `summaryValidated` inchangé (D15). Un conflit ouvert sur la rubrique est résolu par la correction.
6. `Conversation.undo` effacé (on n'annule pas un échange par-dessus une correction).

Le moteur à règles relit la fiche via `restoreDialogue` ; une rubrique remplie n'est plus questionnée. Le moteur LLM (003) reçoit les faits actifs dans son contexte. Test de non-régression : après correction, le tour suivant ne redemande pas la rubrique.

« Encore à aborder » : chaque puce ouvre l'éditeur de la rubrique dans la fiche (volet ouvert sur mobile), comme la maquette.

## Origine (US-023)

Chaque message rendu porte `id="message-<id>"` et `tabIndex={-1}`. L'icône d'origine ferme le volet mobile, fait défiler (`scrollIntoView`, sans animation si mouvements réduits) et donne le focus au message.

## Accès à la fiche et au récapitulatif

Deux boutons au-dessus de la saisie donnent accès à la fiche et, dès qu'elle existe, à la dernière carte de récapitulatif. Sur ordinateur, la fiche latérale revient en haut et reçoit le focus ; sur mobile, le dialogue existant s'ouvre. Le récapitulatif réutilise le défilement et la mise au focus d'un message ; sa copie reste sur la carte après validation. La colonne de droite gagne jusqu'à 40 px et ses espacements sont resserrés sans réduire les cibles tactiles. Aucun changement de données ni de routes.

## Annulation (US-028)

`undoLastTurn(secret, conversationId, { expectedProjectVersion })` :

- Refusée si `Conversation.undo` est vide ou si la version courante du projet n'est pas `projectVersionAfter`.
- Éléments créés dans `projectVersionAfter` : retirés. Éléments retirés dans `projectVersionAfter` : recréés à l'identique (nouvel identifiant, même source) pour ne jamais rouvrir une version passée.
- Nouvelle version `cause: "undo"` ; maturité, `summaryValidated` et `dialogue` restaurés depuis `undo`.
- Les deux messages du tour reçoivent `undoneAt`. `Conversation.version` n'est pas décrémentée : le tour suivant prend un nouveau numéro, sans collision avec l'index unique `(conversationId, turnNumber, role)`.
- Réponse : texte du message annulé, remis dans la saisie.

## « Bon retour » (US-028)

- Le client garde en `sessionStorage` la liste des conversations déjà accueillies. À l'ouverture d'un projet qui a au moins un échange et qui n'y figure pas, il appelle `POST /api/conversations/[id]/resume`.
- Moteur `rules` : `resumeConversation(state)` déjà exposé par `maquette-engine.mts`. Moteur `llm` : texte déterministe construit par le Core (stade, points essentiels, question en attente), sans appel au LLM.
- Rien n'est enregistré ; la réponse s'affiche comme un message du compagnon, annoncée aux lecteurs d'écran.

## Renommer (US-028)

`PATCH /api/projects/[id]` `{ title: string | null, expectedProjectVersion }` : 90 caractères au plus, espaces normalisés ; `null` ou vide rétablit le titre automatique. Nouvelle version `cause: "rename"`. Le WhatsApp simulé lit le même titre.

Le titre automatique est calculé à la lecture par le modèle existant de la maquette, à partir de la fiche active (et du sujet/secteur pour `rules`). Il n'est jamais stocké dans `Project.title`, réservé au choix explicite. La fiche, la reprise et « Mes projets » utilisent le même calcul.

## Session invitée glissante (US-029)

À chaque accès autorisé (lecture ou écriture), `expiresAt` passe à maintenant + 7 jours (au plus une écriture par heure) et le cookie est renvoyé avec la nouvelle date. La règle de purge WhatsApp à 7 jours (002) est inchangée.

## Erreurs

| Statut | HTTP | Web |
|---|---|---|
| `version_conflict` | 409 | « Votre projet a changé dans un autre onglet. » + rechargement de la fiche, saisie conservée |
| `nothing_to_undo` | 409 | Bouton désactivé (cas de course seulement) |
| `invalid_input` | 400 | Message sous le champ, focus sur le champ |
| `not_found`, `expired` | 404, 410 | Comportement actuel de l'espace de travail |

## Recette navigateur

- Dépendance de développement : `@playwright/test`. Justification : rejouer les scénarios A à E (et plus tard F et G) de la maquette dans un vrai navigateur, ce que `node:test` ne fait pas. Navigateur installé réutilisé (`channel: "msedge"` ou `chrome`, réglable par `E2E_BROWSER_CHANNEL`) pour éviter tout téléchargement, comme la décision D7 de la maquette.
- `npm run test:e2e` (hors `npm test`) : construit puis démarre `next start` dans `.next-e2e`, sur une base locale jetable (`E2E_DATABASE_URL`, migrée), moteur `rules`. Le build isolé évite les collisions avec un serveur de développement existant et teste les mêmes réponses HTTP que la production.
- Couverture : scénarios A à E en 1366 et 390 px, débordement à 320 px sur l'accueil, l'espace de travail et `/a-propos`, parcours clavier, actions de la fiche, conflit entre deux onglets.

## Tests unitaires et d'intégration

`workspace-service.test.mts` et `project-service.test.mts` : correction (éléments conservés, retirés, créés ; validation conservée), conflit de version, annulation (fiche et blocs restaurés, numéro de tour suivant, refus après correction), renommage, reprise sans appel LLM et glissement de session. Les scénarios navigateur vérifient également la validation réelle du récapitulatif après édition puis son invalidation par une information nouvelle.

## Risques

| Risque | Parade |
|---|---|
| Le moteur à règles et la fiche divergent après une correction | La fiche canonique est la source ; test « pas de question redemandée » |
| `sourceMessageId` optionnel casse une hypothèse existante | Recherche de tous les usages ; types `ProjectFact.source` étendus à `{ kind: "sheet" }` |
| Annulation incohérente après correction ou autre onglet | Annulation seulement si la version courante est celle du tour |
| E2E lents ou instables | Hors `npm test`, moteur `rules` déterministe, base jetable |
