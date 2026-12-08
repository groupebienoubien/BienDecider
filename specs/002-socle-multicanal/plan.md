# 002 — Plan du socle multicanal

## Périmètre validé

Mettre la conversation, le projet et les consentements derrière une frontière commune, tout en conservant une seule application Next.js/Prisma déployée.

Web reste la référence UX. WhatsApp est un adaptateur de transport. Meta Business Cloud API n'est pas branchée dans ce plan.

## Frontières de l'application

### Core conversationnel

Une opération canonique reçoit :

- l'identifiant d'une conversation et d'un projet ;
- l'identité interne de l'utilisateur ou du canal, sans confondre les deux ;
- le canal (`web` puis `whatsapp`) ;
- le contenu normalisé ;
- une clé d'idempotence ;
- la version attendue du projet.

Elle rend :

- une réponse structurée indépendante du canal ;
- les faits et modifications du projet ;
- la version suivante ;
- les éventuelles actions rapides ;
- les événements de consentement ou de validation.

Cette frontière ne dépend ni de React, ni du DOM, ni du format WhatsApp.

### Adaptateurs de canal

- **Web :** traduit une soumission du formulaire en commande Core, puis affiche la réponse avec les cartes de la maquette.
- **WhatsApp simulé :** traduit texte et réponse rapide en la même commande Core, puis rend une réponse courte compatible avec une conversation mobile.
- **Meta WhatsApp :** futur adaptateur séparé dans le chantier de connexion réelle ; absent de cette tranche.

### Persistance et droits

Prisma/PostgreSQL est la source de vérité. Les contrôles d'accès vivent dans le Core et sont vérifiés côté serveur.

## Modèles Prisma envisagés

> Noms et exactitude des champs à confirmer lors de l'implémentation, à partir de migrations relues à la main.

### `Conversation`

- id ;
- `projectId` ;
- `ownerUserId` nullable pour une conversation anonyme ;
- statut (`active`, `abandoned`, `closed`) ;
- horodatage de création, dernière activité et expiration ;
- version optimiste.

### `ConversationMessage`

- conversation, rôle (`user`, `assistant`, `system`) ;
- contenu texte normalisé ;
- canal ;
- identifiant externe du fournisseur nullable ;
- clé d'idempotence unique par canal ;
- corrélation vers les faits source ;
- horodatages reçu, traité et envoyé.

### `Project`

- propriétaire utilisateur nullable ;
- titre, stade de maturité ;
- statut de publication ;
- version optimiste ;
- conversation courante.

### `ProjectFact`

- projet, rubrique ;
- valeur, statut (`confirmed`, `inferred`, `to_confirm`) ;
- source message ;
- identifiant de la version de remplacement ;
- horodatages.

### `ChannelIdentity`

- fournisseur (`whatsapp`) ;
- identifiant externe du canal, stocké selon les exigences de sécurité ;
- utilisateur rattaché nullable ;
- état (`unlinked`, `link_pending`, `linked`, `revoked`) ;
- première vue, dernière vue, rattachement et révocation.

### `ChannelLink`

- token à usage unique ;
- expiration courte ;
- identité de canal et utilisateur ciblés ;
- état et dates d'utilisation ou d'annulation.

### `Consent`

- sujet (utilisateur ou identité de canal) ;
- type (`channel_link`, `whatsapp_session`, `publish_project`, `open_contact`) ;
- version du texte ;
- accord, refus, révocation, horodatages.

### `InboundEvent`

- fournisseur ;
- identifiant d'événement externe unique ;
- état de traitement ;
- empreinte de demande ou référence au message ;
- horodatage et nombre de tentatives.

`InboundEvent` garantit qu'un webhook remis plusieurs fois n'applique pas deux fois une commande.

## Routes applicatives

| Route | Rôle |
|---|---|
| `POST /api/conversations` | Commencer un parcours Web ou de canal simulé |
| `POST /api/conversations/:id/messages` | Envoyer une commande au Core |
| `GET /api/conversations/:id` | Reprendre une conversation autorisée |
| `GET /api/projects/:id` | Lire une fiche autorisée |
| `PATCH /api/projects/:id` | Corriger la fiche avec contrôle de version |
| `POST /api/channel-links` | Créer un rattachement à usage unique |
| `POST /api/channel-links/:token/confirm` | Confirmer le rattachement |
| `DELETE /api/channel-links/:id` | Révoquer le rattachement |
| `POST /api/simulators/whatsapp/messages` | Exercices locaux/E2E du canal WhatsApp, protégé du trafic public |
| `POST /api/webhooks/whatsapp` | Placeholder inactif ; ajouté uniquement avec la configuration Meta |

## Comportement transactionnel

1. Enregistrer l'événement entrant et sa clé d'idempotence.
2. Charger la conversation et la version attendue du projet.
3. Exécuter le Core sur une copie de l'état.
4. En une transaction :
   - enregistrer le message entrant ;
   - appliquer les faits ;
   - enregistrer la réponse ;
   - mettre à jour maturité, version et dernier canal ;
   - finaliser l'événement entrant.
5. Rendre la réponse adaptée au canal.

En cas de doublon, rendre le résultat déjà enregistré. En cas de conflit de version, renvoyer une reprise explicite de l'état courant.

## Expérience Web

- Aucun nouveau grand écran WhatsApp dans la maquette.
- Ajouter seulement :
  - « Connecter mon WhatsApp » dans Mon compte ;
  - l'état du lien de canal ;
  - « Continuer sur WhatsApp » lorsqu'un lien actif autorise ce parcours ;
  - le dernier canal comme métadonnée secondaire.
- Publication, consentements et relecture longue restent sur le Web.

## Expérience WhatsApp simulée

- Réponses courtes.
- Au plus une question principale.
- Réponses rapides pour confirmer une interprétation, choisir une piste ou corriger une rubrique.
- Lien Web signé quand une tâche dépasse la bande conversationnelle.
- Message de simulation visible dans l'outil de test.

## Sécurité et confidentialité

- Aucune clé Meta dans le dépôt.
- Aucun numéro WhatsApp en clair dans les logs, captures ou rapports.
- Distinguer contrôle du canal, session BienAIder et consentements.
- Rattachement à usage unique, expirable et révocable.
- Suppression planifiée des conversations non rattachées après 7 jours.
- Webhooks à signature vérifiée uniquement dans le chantier Meta.
- Migration et politique de conservation à relire avec DPO/Legal.

## Risques

| Risque | Réponse |
|---|---|
| Copier le moteur local de la maquette dans un endpoint Web | Porter les règles derrière le contrat Core commun, puis tester indépendamment des écrans |
| Considérer le téléphone comme authentification | Rattachement explicite vers un compte BienAIder |
| Couplage React/LLM/WhatsApp | Adaptateurs séparés, format de commande/réponse commun |
| Doublons webhook Meta | `InboundEvent` + transaction + idempotence |
| Conflits Web/WhatsApp simultanés | Version du projet et reprise explicite |
| Promesse visuelle WhatsApp avant intégration | Aucun bouton actif tant qu'aucun canal n'est disponible |
| Microservices prématurés | Un monolithe modulaire sur cette tranche |
| Suppression tardive des données | Expiration enregistrée dès la création d'une conversation non rattachée |

## Hors construction

- Modèles de messages Meta approuvés ;
- envoi proactif ;
- webhook Meta réel ;
- médias, audio, groupes ;
- facturation WhatsApp ;
- multi-région ou services indépendants.

## Validation

Le plan peut commencer après validation des modèles et routes. Toute connexion Meta crée une nouvelle spec ou un amendement explicite.
