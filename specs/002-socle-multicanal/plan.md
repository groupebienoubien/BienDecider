# 002 — Plan du socle multicanal

## Périmètre validé

Mettre la conversation, le projet et les consentements derrière une frontière commune, tout en conservant une seule application Next.js/Prisma déployée.

Web reste la référence UX. WhatsApp est un adaptateur de transport. Meta Business Cloud API n'est pas branchée dans ce plan.

Les comptes réels et le rattachement effectif d'un canal à un compte ne sont pas construits par ce plan. Leur contrat est réservé sans référence Prisma à un modèle `User` encore absent.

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

Le contrat TypeScript est défini dans [`src/lib/conversation/contracts.ts`](../../src/lib/conversation/contracts.ts). L'adaptateur résout l'identifiant interne de session côté serveur après vérification du secret ; l'identité WhatsApp identifie le canal, mais ne donne aucun droit. Les états de publication et les consentements hors MVP restent réservés aux tranches qui les introduisent.

L'interface serveur [`src/lib/conversation/maquette-engine.mts`](../../src/lib/conversation/maquette-engine.mts) reprend les modules conversationnels purs de la maquette, sans état navigateur. Elle émet des faits sourcés, les quatre statuts distincts (`inferred`, `to_confirm`, `unknown`, `conflicted`) et des opérations immuables d'ajout, remplacement ou retrait. Une déduction reste provisoire jusqu'à une action explicite ; elle empêche la validation du récapitulatif si elle porte sur un élément essentiel. Les tours ordinaires restent disponibles pendant cette décision.

## Outils de test

- `node:test` reste le runner standard, sans framework supplémentaire.
- Node 24 exécute directement les tests TypeScript du Core avec `node --test`, sans dépendance de transpilation.
- Playwright n'appartient pas à ce socle et reste une tâche de 001b.

Aucune dépendance de test n'est installée avant validation de ce plan.

Exécuter `npm test` (soit `node --test src/lib/conversation/*.test.mts maquette/tests/engine.test.cjs`) avec Node 24. L'adaptateur serveur [maquette-engine.mts](../../src/lib/conversation/maquette-engine.mts) reprend les modules métier purs de la maquette sans charger le DOM, le stockage navigateur ou les comptes.

Les tests d'intégration sont ignorés sans `CONVERSATION_TEST_DATABASE_URL` pointant vers une base locale jetable et migrée. Avec cette variable, après `npm run build`, la [recette HTTP A à E](../../src/lib/conversation/channel-recipes.test.mts) compare les faits sourcés, la version, la maturité et l'historique via les deux adaptateurs. Elle teste le changement de canal et le rejeu sans doublon, sans connexion Meta ni test visuel.

### Adaptateurs de canal

- **Web :** traduit une soumission du formulaire en commande Core, puis affiche la réponse avec les cartes de la maquette.
- **WhatsApp simulé :** traduit texte et réponse rapide en la même commande Core, puis rend une réponse courte compatible avec une conversation mobile.

L'[adaptateur de sortie court](../../src/lib/conversation/short-output.mts) est pur et sans transport. Il garde la dernière question et le contexte qui tient dans la limite (1024 caractères), plafonne les réponses rapides à trois libellés de 20 caractères sans changer leurs identifiants, et signale `continueOnWeb` dès qu'un élément est omis.

Le [simulateur WhatsApp](../../src/lib/conversation/whatsapp-simulator.ts) répond 404 sauf si `WHATSAPP_SIMULATOR_ENABLED=1`, hors `VERCEL_ENV=production`, avec une clé `CHANNEL_IDENTITY_HASH_KEY` d'au moins 32 caractères. Il exige le même cookie invité et la même origine que le Web : le numéro fictif saisi ne donne aucun droit. Le numéro n'est ni stocké ni journalisé ; seule son empreinte HMAC alimente `ChannelIdentity`, référencée par le message utilisateur. Avant tout tour, le simulateur exige la dernière décision `granted` de type `whatsapp_session`. `POST /api/simulators/whatsapp/consent` enregistre de façon append-only les choix `granted`, `refused` ou `revoked`, avec version de texte et horodatage, sur la session anonyme (jamais sur l'identité de canal). Sans accord, un tour retourne `428 consent_required` sans être persisté. Le texte `whatsapp-session-v1` est réservé à la simulation locale ; il ne constitue pas un consentement légal approuvé. Une revue DPO/Legal reste bloquante avant tout usage réel. Chaque réponse porte `simulated: true` et un avis de simulation ; l'espace Web affiche « WhatsApp (simulé) ».
- **Meta WhatsApp :** futur adaptateur séparé dans le chantier de connexion réelle ; absent de cette tranche.

### Persistance et droits

Prisma/PostgreSQL est la source de vérité. Les contrôles d'accès vivent dans le Core et sont vérifiés côté serveur. Les routes Web utilisent un cookie invité `HttpOnly`, `SameSite=Lax`, `Secure` en production, valable sept jours. Seule l'empreinte du secret est stockée. La session doit posséder le projet avant de lire, écrire ou rejouer un tour ; les réponses HTTP ne sont pas mises en cache.

## Modèles Prisma envisagés

> Noms et exactitude des champs à confirmer lors de l'implémentation, à partir de migrations relues à la main.

La [migration initiale](../../prisma/migrations/20261208203600_multichannel_mvp/migration.sql) est générée hors ligne depuis un schéma vide. Elle ne reprend aucune migration de l'ancienne application. Avant `prisma migrate deploy`, vérifier que l'URL cible un schéma PostgreSQL vide dédié à BienDecider, sans tables ni historique `_prisma_migrations` de l'ancienne application. Si la base actuelle sert encore à l'ancienne application, conserver ses données et provisionner une cible distincte ; ne pas réinitialiser ni baseliner son schéma pour cette migration.

### `Conversation`

- id ;
- `projectId` ;
- session anonyme obtenue via le projet, sans second propriétaire à synchroniser ;
- statut (`active`, `abandoned`, `closed`) ;
- horodatage de création, dernière activité et expiration ;
- compteur de tours et état de contrôle du dialogue ; les messages et les valeurs des faits restent dans leurs tables.

### `ConversationMessage`

- conversation, rôle (`user`, `assistant`, `system`) ;
- contenu texte normalisé ;
- canal ;
- identifiant externe du fournisseur nullable ;
- clé d'idempotence unique par conversation et par canal ;
- corrélation vers les faits source ;
- numéro de tour, unique avec la conversation et le rôle ;
- version de réponse appliquée ;
- horodatages reçu, traité et envoyé.

### `AnonymousSession`

- identifiant interne opaque ;
- empreinte du secret de session, jamais le secret en clair ;
- horodatage de création, dernière utilisation et expiration ;
- raison d'invalidation.

### `Project`

- `anonymousSessionId` jusqu'à l'arrivée de la spec comptes ;
- titre, stade de maturité ;
- validation du récapitulatif ;
- catégorie de projet ; l'indicateur de préparation est calculé à la lecture, jamais saisi par le client ;
- le statut de publication n'est pas stocké avant les specs publication/mise en relation ;
- version optimiste ;
- conversation courante unique, portée par `Conversation.projectId`.

### `ProjectBlock`

- projet, identifiant stable, type optionnel et titre modifiable ;
- bloc universel ou spécialisé (`application`, `automation`, `ai`, `site`, `integration`, `business_tool`) ;
- état actif/inactif ;
- ordre d'affichage ;
- version du schéma de bloc.

Un projet peut combiner plusieurs blocs spécialisés. L'absence d'un bloc ne constitue pas un manque métier.
`ProjectBlock.type` est nul pour un bloc universel ; les rubriques universelles peuvent aussi être stockées directement sans bloc.

### `ProjectField`

- projet et bloc optionnel ;
- clé stable de rubrique ou de champ personnalisé ;
- valeur structurée ;
- statut (`confirmed`, `inferred`, `to_confirm`, `unknown`, `conflicted`) ;
- source MVP (`user`, `ai`) et message source du même projet ; les sources document et développeur viendront avec leurs fonctionnalités ;
- version d'introduction, version de retrait facultative et date de création. Une correction retire l'ancien fait et en crée un nouveau dans la même version, sans écraser la valeur précédente.

Les statuts positifs reprennent la maquette ; `unknown` représente une lacune acceptée et `conflicted` bloque l'écrasement silencieux.

### `ProjectVersion`

- projet, numéro séquentiel et cause ;
- relations vers les faits introduits et retirés ; modifications structurées des blocs conservées séparément dans la version ;
- version précédente ;
- auteur interne de l'opération et horodatage.

Les clés étrangères composites isolent les blocs, versions et messages sources par projet. Un retrait doit appartenir à une version strictement postérieure à l'introduction du fait ; une version précédente doit être strictement plus ancienne.

### `ChannelIdentity`

- fournisseur (`whatsapp`) ;
- empreinte à clé de l'identifiant externe du canal, calculée côté serveur sans numéro en clair ;
- état anonyme (`unlinked`, `revoked`) dans cette tranche ;
- première et dernière vue.

Le rattachement à un utilisateur, le token à usage unique et les états `link_pending`/`linked` sont ajoutés par 004.

### `Consent`

- un seul sujet (`AnonymousSession` ou identité de canal), imposé par la migration ;
- type MVP (`whatsapp_session`) ;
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
| `POST /api/simulators/whatsapp/messages` | Exercices locaux/E2E du canal WhatsApp, protégé du trafic public |
| `POST /api/simulators/whatsapp/consent` | Décision explicite versionnée de consentement pour le simulateur local |
| `POST /api/webhooks/whatsapp` | Absent de cette tranche ; ajouté avec une nouvelle spec Meta |

Les endpoints de rattachement seront ajoutés avec 004, après le choix de la solution d'authentification.

Les trois routes de conversation sont disponibles pour le Web, et le simulateur WhatsApp en local. Les routes de fiche projet ne sont pas encore raccordées.

### Fermeture du socle avec 001b et 004

001b raccorde les actions de fiche (`POST /api/projects/[id]/edits`, `PATCH /api/projects/[id]`, annulation et reprise) ; la lecture de la fiche reste incluse dans `GET /api/conversations/[id]`. 004 ajoute les comptes et le rattachement simulé : le cookie invité n'est plus requis après une liaison explicite, mais le Core revérifie l'identité rattachée sous verrou avant chaque tour.

`GET /api/cron/purge-expired` est appelé quotidiennement à 03:00 UTC par Vercel, protégé par `CRON_SECRET` comparé en temps constant. Il supprime en transaction au plus 100 projets sans propriétaire, ayant un message WhatsApp et sans activité depuis sept jours. Les projets purement Web et rattachés sont exclus. Les projets verrouillés sont laissés à un passage suivant ; le endpoint peut être relancé avec la même authentification pour rattraper un retard. Les journaux du simulateur ne contiennent ni numéro, ni code, ni secret ; les captures et traces E2E sont désactivées.

## Comportement transactionnel

1. Vérifier la session, son droit d'accès au projet et à la conversation, ainsi que l'expiration, avant toute recherche de doublon.
2. Chercher la clé d'idempotence dans le périmètre `(conversationId, channel, idempotencyKey)`. La même soumission, identifiée par son contenu normalisé et sa version attendue, retourne le résultat déjà enregistré, même si le projet a avancé depuis. La même clé avec une soumission différente retourne `idempotency_conflict`, sans appliquer de changement.
3. Pour une nouvelle soumission, comparer `expectedProjectVersion` à la version courante. Si elles diffèrent, retourner `version_conflict` et `currentProjectVersion` sans modifier l'état métier. L'adaptateur recharge l'état autorisé avant de proposer une nouvelle soumission avec une nouvelle clé.
4. Exécuter le Core sur une copie de l'état puis, en une seule transaction, enregistrer la clé, le message, les changements et la réponse ; mettre à jour la maturité, la version et le dernier canal. La contrainte d'unicité empêche deux validations de la même clé et le contrôle de version conditionne l'écriture pour éviter un écrasement concurrent.
5. Rendre la réponse adaptée au canal. En cas de retransmission, ne pas créer de second message métier ni rejouer d'action sortante.

`prepareSubmission` distingue une réponse rejouée d'un nouveau tour à enregistrer. Le [service Prisma](../../src/lib/conversation/project-service.mts) verrouille la conversation et son projet pendant la soumission, puis écrit les deux messages, les faits, l'état du dialogue et, si nécessaire, la version du projet dans la même transaction. Un tour qui ne change ni les faits, ni la maturité, ni la validation du récapitulatif avance seulement le compteur de tours, pas la version du projet.

## Expérience Web

- L'accueil lance une session invitée et envoie le premier message au Core ; il n'exige aucun compte.
- L'espace `/projets/[id]` reprend les messages autorisés, affiche les faits structurés, les statuts, les réponses rapides et la version du projet.
- Le résultat d'un tour peut inclure dans `response.display` des notes de fiche et une carte (pistes ou récapitulatif). Ces données sont conservées avec le résultat existant, sans migration, et rattachées au message lors de la reprise. Le texte reste autonome pour le canal court et pour les tours enregistrés avant cet ajout.
- Le statut descriptif et le dernier canal apparaissent comme métadonnées secondaires, sans indiquer de consentement ni attribuer de droits.
- La conversation est explicitement signalée comme démonstration tant qu'aucun moteur externe n'est raccordé.
- Cette tranche ne livre ni publication, ni compte, ni raccordement WhatsApp réel. Les écrans de partage restent bloqués jusqu'à leurs specs respectives.
- Les contrôles « Connecter mon WhatsApp » et « Continuer sur WhatsApp » sont bloqués jusqu'à 004.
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
- Distinguer contrôle du canal, session BienDecider et consentements.
- Rattachement à usage unique, expirable et révocable.
- Suppression planifiée, après 7 jours, des conversations ayant reçu un message WhatsApp et non rattachées : route `GET /api/cron/purge-expired` appelée chaque jour par Vercel Cron (`vercel.json`), refusée sans `Authorization: Bearer $CRON_SECRET`. Les projets invités purement Web ne sont pas purgés par ce mécanisme.
- Aucun endpoint de webhook public dans cette tranche.
- Webhooks à signature vérifiée uniquement dans le chantier Meta futur.
- Migration et politique de conservation à relire avec DPO/Legal (suivi hors 002, US-061).

## Risques

| Risque | Réponse |
|---|---|
| Copier le moteur local de la maquette dans un endpoint Web | Porter les règles derrière le contrat Core commun, puis tester indépendamment des écrans |
| Considérer le téléphone comme authentification | Aucune fusion automatique ; rattachement effectif délégué à 004 |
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
- comptes, authentification et rattachement effectif à un utilisateur.

## Validation

Le plan peut commencer après validation des modèles et routes. Toute connexion Meta crée une nouvelle spec ou un amendement explicite.
