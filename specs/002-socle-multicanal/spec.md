# 002 — Socle multicanal (BROUILLON, à valider)

> Statut : validé le 8 décembre 2026. Architecture, identité et limites du MVP arbitrées ; aucun connecteur Meta réel dans cette tranche.

## Pourquoi

Un entrepreneur doit pouvoir commencer une conversation sur le Web ou sur WhatsApp, puis retrouver le même projet sans devoir recommencer ni perdre le contexte.

Le moteur conversationnel et le cycle de vie du projet ne doivent appartenir à aucun canal. Web et WhatsApp sont deux points d'accès à la même expérience BienAIder.

La première priorité n'est pas de connecter WhatsApp, mais d'empêcher l'application d'être conçue autour du navigateur.

## Utilisateurs

- Entrepreneur invité qui commence une conversation sans compte.
- Entrepreneur authentifié qui peut rattacher des conversations Web ou WhatsApp à son compte.
- Développeur qui consulte un projet publié, indépendamment du canal qui a servi à le construire.

## Principes produit

1. **Un projet, une conversation, plusieurs canaux.** Un changement fait depuis le Web est compris lors de la reprise sur WhatsApp, et inversement.
2. **Le canal ne change pas le sens.** Les faits, les hypothèses, la maturité et les consentements restent identiques ; seule leur présentation est adaptée.
3. **Le canal n'est pas une identité.** Détenir un numéro WhatsApp prouve seulement le contrôle de ce canal. Son rattachement à un compte BienAIder est une action explicite.
4. **Aucun canal n'abaisse le contrôle utilisateur.** Publier, partager, envoyer une fiche ou relier un compte exige une action volontaire.
5. **Un seul état métier de référence.** Les anciennes réponses, rappels ou écrans ne doivent pas créer une deuxième version contradictoire du projet.
6. **Le retour au Web est toujours possible.** Les tâches de relecture longue, de correction fine, de publication et de gestion du compte restent disponibles sur le Web.
7. **La continuité est plus importante que la présence du même message sur chaque écran.** WhatsApp privilégie des réponses courtes, des choix simples et des liens vers les vues Web complexes.

## Périmètre fonctionnel

### Conversation indépendante du canal

- Recevoir un message accompagné d'un identifiant de conversation, d'un projet et d'un canal.
- Produire une réponse et les mêmes faits structurés, quel que soit le canal d'origine.
- Conserver l'origine exacte de chaque fait jusqu'au message source.
- Gérer une réponse reçue deux fois sans poser une deuxième fois la question ni modifier le projet deux fois.
- Refuser sans modifier le projet toute action portant sur une version devenue obsolète.

### Projet partagé entre canaux

- Reprendre un projet exactement là où il a été laissé.
- Afficher dans les écrans de projet quand et par quel canal la dernière interaction a eu lieu.
- Permettre à l'utilisateur de corriger sur le Web une information venue de WhatsApp, puis de continuer la conversation depuis WhatsApp.
- Conserver un historique lisible des messages sans exposer la conversation aux développeurs.

### Identités et rattachement WhatsApp

- Démarrage WhatsApp sans compte afin de ne pas bloquer l'intention initiale.
- Rattachement explicite ultérieur entre le numéro WhatsApp et le compte BienAIder.
- Le simple fait de recevoir un message d'un numéro ne crée ni connexion au compte ni accès aux projets.
- Un lien ou code de rattachement est à usage unique, expirable et annulable.
- Le rattachement peut être révoqué depuis « Mon compte ».
- Plusieurs conversations WhatsApp non rattachées ne doivent jamais être fusionnées automatiquement entre elles ou avec un compte.

### Consentements et actions sortantes

- Consentement distinct pour :
  - reprendre une conversation sur WhatsApp ;
  - recevoir des relances ou rappels proactifs ;
  - rattacher le canal au compte ;
  - publier un projet ;
  - partager une identité ou ouvrir un échange avec un développeur.
- Un clic « Continuer sur WhatsApp » ne donne pas, à lui seul, le droit d'envoyer des messages ultérieurs.
- Aucun projet n'est publié parce qu'une conversation est « terminée » ou parce que WhatsApp n'attend plus de réponse.
- Les actions sensibles non confortablement réalisables sur WhatsApp renvoient vers une page Web sécurisée avec contexte conservé.

### Expérience visible dans le Web

- Une seule indication d'accès WhatsApp, uniquement lorsqu'un canal est réellement disponible ou en mode démonstration explicitement signalé.
- « Connecter mon WhatsApp » dans le compte, avec état : non connecté, en attente, connecté, révoqué.
- « Continuer sur WhatsApp » dans une conversation seulement pour un compte ou un projet autorisé, avec le contexte récupéré.
- Le dernier canal utilisé peut être affiché comme information secondaire ; il ne doit pas devenir un indicateur principal de progression.

### Limites de la première tranche WhatsApp

- La première tranche prépare les contrats et le stockage centralisé du parcours.
- Elle peut être testée avec un connecteur simulé, sans compte Meta.
- La connexion réelle à Meta est un chantier séparé.
- Médias, notes vocales, paiements, groupes et support téléphonique sont hors périmètre.

## Critères d'acceptation

- [ ] Le même scénario complet donne le même état projet sur Web et dans un connecteur WhatsApp simulé.
- [ ] Une conversation peut commencer sans compte, être reprise sur le Web, puis être rattachée explicitement à un compte.
- [ ] Un message dupliqué ou remis après reprise ne crée aucun fait, aucune réponse métier et aucune publication en double.
- [ ] Une correction Web est visible dans la question suivante sur WhatsApp.
- [ ] Une correction WhatsApp est visible dans la fiche Web.
- [ ] Le téléphone WhatsApp ne donne jamais accès automatiquement aux projets d'un compte.
- [ ] Le consentement proactif WhatsApp est séparé de la publication du projet.
- [ ] Un utilisateur peut annuler, expirer ou révoquer un rattachement de canal.
- [ ] Une conversation, une publication et un échange développeur restent traçables par projet et par canal.
- [ ] Aucun message, profil ou consentement simulé n'est présenté comme une intégration Meta opérationnelle.
- [ ] Aucun service externe ni clé WhatsApp n'est requis pour exécuter les tests unitaires et de contrat.

## Hors périmètre

- Hébergement et inscription Meta WhatsApp Business pour cette tranche.
- Envoi de campagnes marketing.
- Connexion de Teams, Telegram ou d'une application mobile au-delà de leur future compatibilité avec le contrat commun.
- Déploiement en microservices indépendants.
- Refonte graphique de la maquette Web.

## Arbitrages validés

1. **Architecture :** monolithe modulaire Next.js/Prisma. Les frontières Core, Web, WhatsApp et persistance restent testables séparément, sans services déployables supplémentaires.
2. **Démarrage WhatsApp :** conversation autorisée sans compte ; rattachement explicite à un compte BienAIder plus tard.
3. **Messages proactifs :** aucun au MVP. Les échanges WhatsApp restent initiés par l'entrepreneur, hors réponse directe à son action.
4. **Conservation non rattachée :** 7 jours maximum, sous réserve de validation DPO/Legal.
5. **Connecteur simulé :** texte court et réponses rapides simples ; aucune intégration Meta nécessaire.

## Recommandation de séquencement

1. Définir le contrat conversationnel et les états de cycle de vie.
2. Centraliser utilisateurs, projets, conversations et consentements.
3. Porter la première tranche entrepreneur sur ce socle.
4. Ajouter un connecteur WhatsApp simulé.
5. Seulement ensuite configurer Meta, les webhooks et le mode de production.
