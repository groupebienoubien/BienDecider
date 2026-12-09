# 002 — Socle multicanal

> Statut : validée. Les arbitrages d'architecture, d'identité et de limites du 8 décembre 2026 restent retenus. Aucun connecteur Meta réel ne fait partie de cette tranche.

## Pourquoi

Un porteur de projet doit pouvoir commencer une conversation sur le Web ou sur WhatsApp, puis retrouver le même projet sans devoir recommencer ni perdre le contexte.

Le moteur conversationnel et le cycle de vie du projet ne doivent appartenir à aucun canal. Web et WhatsApp sont deux points d'accès à la même expérience BienDecider.

La première priorité n'est pas de connecter WhatsApp, mais d'empêcher l'application d'être conçue autour du navigateur.

## Utilisateurs

- Porteur invité qui commence une conversation sans compte.
- Tests de canal et équipe produit qui simulent une reprise Web/WhatsApp.

L'entrepreneur authentifié et le développeur sont des consommateurs futurs de ces contrats ; leurs fonctionnalités appartiennent à 004 à 006.

## Principes produit

1. **Un projet, une conversation, plusieurs canaux.** Un changement fait depuis le Web est compris lors de la reprise sur WhatsApp, et inversement.
2. **Le canal ne change pas le sens.** Les faits, les hypothèses, la maturité et les consentements restent identiques ; seule leur présentation est adaptée.
3. **Le canal n'est pas une identité.** Détenir un numéro WhatsApp prouve seulement le contrôle de ce canal. Son rattachement à un compte BienDecider est une action explicite.
4. **Aucun canal n'abaisse le contrôle utilisateur.** Publier, partager, envoyer une fiche ou relier un compte exige une action volontaire.
5. **Un seul état métier de référence.** Les anciennes réponses, rappels ou écrans ne doivent pas créer une deuxième version contradictoire du projet.
6. **Le retour au Web est toujours possible.** Les tâches de relecture longue, de correction fine, de publication et de gestion du compte restent disponibles sur le Web.
7. **La continuité est plus importante que la présence du même message sur chaque écran.** WhatsApp privilégie des réponses courtes, des choix simples et des liens vers les vues Web complexes.
8. **Le projet est extensible, pas opaque.** Les dix rubriques universelles de la maquette forment la base ; des blocs structurés optionnels complètent le projet selon sa nature.

## Périmètre fonctionnel

### Conversation indépendante du canal

- Recevoir un message accompagné d'un identifiant de conversation, d'un projet et d'un canal.
- Produire une réponse et les mêmes faits structurés, quel que soit le canal d'origine.
- Produire une proposition de mise à jour structurée sans appliquer automatiquement une hypothèse à la place d'un fait confirmé.
- Conserver l'origine exacte de chaque fait jusqu'au message source.
- Gérer une réponse reçue deux fois sans poser une deuxième fois la question ni modifier le projet deux fois.
- Refuser sans modifier le projet toute action portant sur une version devenue obsolète.

### Projet partagé entre canaux

- Reprendre un projet exactement là où il a été laissé.
- Afficher dans les écrans de projet quand et par quel canal la dernière interaction a eu lieu.
- Permettre à l'utilisateur de corriger sur le Web une information venue de WhatsApp, puis de continuer la conversation depuis WhatsApp.
- Conserver un historique lisible des messages sans exposer la conversation aux développeurs.
- Isoler plusieurs projets éventuels appartenant à la même session anonyme.
- Conserver des versions immuables et l'audit des changements de périmètre, contrainte, suppression ou arbitrage.

### Identités de session et préparation du rattachement

- Démarrage WhatsApp sans compte afin de ne pas bloquer l'intention initiale.
- Le simple fait de recevoir un message d'un numéro ne crée ni connexion au compte ni accès aux projets.
- Une session anonyme Web n'est jamais fusionnée automatiquement avec une identité de canal.
- Plusieurs conversations WhatsApp non rattachées ne doivent jamais être fusionnées automatiquement entre elles ou avec un compte.
- Le rattachement explicite à un compte, ses liens à usage unique et sa révocation sont des comportements préparés mais bloqués derrière 004.

### Consentements et actions sortantes

- Consentement distinct pour :
  - reprendre une conversation sur WhatsApp ;
  - recevoir des relances ou rappels proactifs ;
  - rattacher le canal au compte ;
  - publier un projet ;
  - partager une identité ou ouvrir un échange avec un développeur.
- Un clic futur « Continuer sur WhatsApp » ne donne pas, à lui seul, le droit d'envoyer des messages ultérieurs.
- Aucun projet n'est publié parce qu'une conversation est « terminée » ou parce que WhatsApp n'attend plus de réponse.
- Les actions sensibles non confortablement réalisables sur WhatsApp renvoient vers une page Web sécurisée avec contexte conservé.

### Expérience visible dans le Web

- Une seule indication d'accès WhatsApp dans les zones 001/004, uniquement lorsqu'un canal est réellement disponible ou en mode démonstration explicitement signalé.
- Aucun écran de connexion WhatsApp à un compte dans cette tranche ; il appartient à 004.
- Aucun bouton « Continuer sur WhatsApp » actif avant qu'un canal autorisé ne soit livré.
- Le dernier canal utilisé peut être affiché comme information secondaire ; il ne doit pas devenir un indicateur principal de progression.

### Limites de la première tranche WhatsApp

- La première tranche prépare les contrats et le stockage centralisé du parcours.
- Elle peut être testée avec un connecteur simulé, sans compte Meta.
- La connexion réelle à Meta est un chantier séparé.
- Médias, notes vocales, paiements, groupes et support téléphonique sont hors périmètre.

## Critères d'acceptation

- [ ] Le même scénario complet donne le même état projet sur Web et dans un connecteur WhatsApp simulé.
- [ ] Une conversation peut commencer sans compte sur le Web, se poursuivre sur le simulateur et être reprise uniquement avec son secret de session autorisé. Le simulateur ne crée pas de conversation : on démarre toujours sur le Web.
- [ ] Un message dupliqué ou remis après reprise ne crée aucun fait, aucune réponse métier ni action sortante en double.
- [ ] Une correction Web est visible dans la question suivante sur WhatsApp.
- [ ] Une correction WhatsApp est visible dans la fiche Web.
- [ ] Le téléphone WhatsApp ne donne jamais accès automatiquement aux projets d'un compte.
- [ ] Aucun message proactif ne peut être envoyé par cette tranche.
- [ ] Le modèle de données réserve un rattachement ultérieur sans supposer qu'un numéro donne accès à un compte ; le parcours effectif est testé dans 004.
- [ ] Toute conversation ou tentative modifiant le projet reste traçable par projet, version et canal, sans exposer l'historique aux autres utilisateurs.
- [ ] Les dix rubriques universelles et les blocs optionnels partagent le même stockage typé et la même logique de versionnement. Les opérations d'ajout, de retrait et de renommage de blocs spécialisés sont reportées à 001b ou 003, quand un producteur de blocs existera.
- [ ] Un champ proposé, un champ confirmé, une inconnue explicite et un conflit ne sont jamais confondus.
- [ ] Une suggestion IA est appliquée comme suggestion jusqu'à acceptation, correction ou rejet.
- [ ] Une modification substantielle crée une nouvelle version réadressable sans dupliquer la conversation.
- [ ] Deux projets d'une même session anonyme restent isolés et ne partagent ni messages, ni faits, ni versions.
- [ ] Aucun message, profil ou consentement simulé n'est présenté comme une intégration Meta opérationnelle.
- [ ] Aucun service externe ni clé WhatsApp n'est requis pour exécuter les tests unitaires et de contrat.

## Hors périmètre

- Hébergement et inscription Meta WhatsApp Business pour cette tranche.
- Envoi de campagnes marketing.
- Connexion de Teams, Telegram ou d'une application mobile au-delà de leur future compatibilité avec le contrat commun.
- Déploiement en microservices indépendants.
- Refonte graphique de la maquette Web.
- Création et authentification de comptes réels.
- Rattachement effectif d'un canal à un compte.
- Publication et échanges avec des développeurs ; ils consomment les identifiants préparés ici sans être livrés ici.

## Arbitrages validés

1. **Architecture :** monolithe modulaire Next.js/Prisma. Les frontières Core, Web, WhatsApp et persistance restent testables séparément, sans services déployables supplémentaires.
2. **Démarrage WhatsApp :** conversation autorisée sans compte ; rattachement explicite à un compte BienDecider plus tard.
3. **Messages proactifs :** aucun au MVP. Les échanges WhatsApp restent initiés par le porteur, hors réponse directe à son action.
4. **Conservation non rattachée :** 7 jours maximum pour les conversations ayant reçu au moins un message WhatsApp et non rattachées à un compte, purgées par une tâche planifiée quotidienne. Les projets invités purement Web ne sont pas concernés. Règle sous réserve de validation DPO/Legal, suivie hors de cette spec.
5. **Connecteur simulé :** texte court et réponses rapides simples ; aucune intégration Meta nécessaire.

## Dépendances

- 000 pour le socle local et Vercel.
- Les fonctionnalités de compte, de lien de canal et de révocation seront finalisées dans 004.
- Le contenu conversationnel est fourni par 003 ; 002 peut être testé avec un moteur déterministe de contrat.
- La règle de conservation à 7 jours reste soumise à validation DPO/Legal avant usage réel ; cette revue est suivie séparément (US-061 du backlog) et ne bloque pas la clôture du POC 002.

## Recommandation de séquencement

1. Définir le contrat conversationnel et les états de cycle de vie.
2. Centraliser sessions anonymes, projets, conversations, identités de canal et consentements MVP.
3. Porter la première tranche du parcours de création de projet sur ce socle.
4. Ajouter un connecteur WhatsApp simulé.
5. Seulement ensuite configurer Meta, les webhooks et le mode de production.
