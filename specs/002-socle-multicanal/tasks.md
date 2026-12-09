# 002 — Tâches du socle multicanal

> Statut : plan et tâches validés. Aucune case ne vaut autorisation de connecter Meta.

## A. Contrats et données

- [x] Écrire les types de commande/réponse Core, les statuts projet, les canaux et les consentements.
- [x] Documenter la clé d'idempotence et le conflit de version.
- [x] Ajouter les modèles Prisma du MVP anonyme dans une migration unique relue à la main.
- [x] Ajouter les modèles de blocs, champs extensibles et versions sans stocker toute la fiche dans une chaîne unique.
- [x] Ajouter des tests de contrat sur création, reprise, doublon, conflit et expiration.

## B. Core conversationnel

- [x] Porter le banc métier de la maquette derrière une interface sans DOM.
- [x] Conserver la provenance d'un fait vers le message exact.
- [x] Conserver les états `inferred`, `to_confirm`, `unknown` et `conflicted` sans les fusionner.
- [x] Appliquer une hypothèse comme suggestion, puis confirmation, correction ou rejet explicite.
- [x] Créer une version à chaque modification substantielle du projet.
- [x] Rendre la réponse structurée indépendante du rendu Web.
- [x] Ajouter un adaptateur de sortie court pour le texte et les réponses rapides.
- [x] Vérifier les scénarios A à E sur Web et sur le connecteur simulé.

## C. Persistance et sécurité

- [x] Appliquer les droits côté serveur sur la session anonyme, la conversation et le projet.
- [x] Distinguer l'identité de canal, la session anonyme et le propriétaire futur du projet.
- [x] Tester qu'aucune identité de canal ne donne accès sans secret de session.
- [x] Enregistrer les consentements MVP avec version de texte et bloquer les tours non consentis.
- [x] Programmer l'expiration après 7 jours des conversations WhatsApp non rattachées (Vercel Cron quotidien protégé par `CRON_SECRET` ; projets purement Web exclus).
- [x] Interdire les identifiants externes et secrets de canal dans les logs/captures (journaux bornés, captures et traces E2E désactivées).

## D. Adaptateur Web

- [x] Faire utiliser le Core commun au parcours de création de projet.
- [x] Conserver un affichage identique à la maquette pour l'accueil et la conversation du périmètre 002 (recette visuelle exhaustive en 001b).
- [x] Ajouter le statut du canal dans le projet comme information secondaire.
- [x] Exposer le dernier canal comme information secondaire, sans en faire un droit d'accès.
- [x] Bloquer tout contrôle de connexion à un compte jusqu'à la spec 004.

## E. WhatsApp simulé

- [x] Créer un endpoint local protégé de simulation.
- [x] Supporter texte court et sélection d'une réponse rapide.
- [x] Simuler un message dupliqué et vérifier l'idempotence.
- [x] Tester l'isolation de plusieurs projets appartenant à une même session.
- Reporté à 001b ou 003 : tester l'ajout, le retrait et le renommage de blocs spécialisés, quand un producteur de blocs existera.
- [x] Simuler une reprise Web après WhatsApp, puis WhatsApp après correction Web.
- [x] Afficher systématiquement que le canal est simulé.

## F. Recette

- [x] Même état métier sur les deux canaux pour les scénarios A à E.
- [x] Aucun accès aux projets après simple envoi depuis un numéro non rattaché.
- [x] Aucun message proactif au MVP.
- [x] Aucun doublon sur retransmission.
- [x] Conflit de version récupérable depuis les deux canaux.
- [x] Expiration de la conversation non rattachée à 7 jours (tests de purge : ancien, récent, purement Web et rattaché).
- [x] `npm run lint` puis `npm run build`.
- Suivi hors 002 (US-061) : revue DPO/Legal de conservation, rattachement, consentements et visibilité du numéro, bloquante avant tout usage réel.

## G. Travaux explicitement délégués à 004

- [x] Ajouter le modèle utilisateur retenu par la spec comptes (004, lot A).
- [x] Créer, confirmer, expirer, annuler et révoquer un rattachement à usage unique (004-B).
- [x] Ajouter « Connecter mon WhatsApp » en simulation locale ; « Continuer sur WhatsApp » reste explicitement indisponible sans canal réel (004-B).
- [x] Rattacher le projet invité au compte selon les droits validés (004, lot A : entrepreneur uniquement, à l'inscription ou à la connexion).

## H. Chantier Meta ultérieur (bloqué)

- [ ] Nouvelle spec et nouveau plan dédiés avant toute configuration Meta.
- [ ] Vérification de signature webhook.
- [ ] Gestion des modèles de messages, fenêtre d'interaction et erreurs fournisseur.
- [ ] Variables d'environnement Vercel et procédure de rotation.
- [ ] Recette avec compte WhatsApp Business non production.
