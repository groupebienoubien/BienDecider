# 002 — Tâches du socle multicanal

> Statut : plan validable. Aucune case ne vaut autorisation de connecter Meta.

## A. Contrats et données

- [ ] Écrire les types de commande/réponse Core, les statuts projet, les canaux et les consentements.
- [ ] Documenter la clé d'idempotence et le conflit de version.
- [ ] Ajouter les modèles Prisma du plan dans une migration unique relue à la main.
- [ ] Ajouter des tests de contrat sur création, reprise, doublon, conflit et expiration.

## B. Core conversationnel

- [ ] Porter le banc métier de la maquette derrière une interface sans DOM.
- [ ] Conserver la provenance d'un fait vers le message exact.
- [ ] Rendre la réponse structurée indépendante du rendu Web.
- [ ] Ajouter un adaptateur de sortie court pour le texte et les réponses rapides.
- [ ] Vérifier les scénarios A à E sur Web et sur le connecteur simulé.

## C. Persistance et sécurité

- [ ] Appliquer les droits côté serveur sur conversation, projet, publication et échange.
- [ ] Distinguer utilisateur, identité de canal, session et propriétaire du projet.
- [ ] Créer, confirmer, expirer, annuler et révoquer un rattachement.
- [ ] Enregistrer les consentements avec version de texte.
- [ ] Programmer l'expiration après 7 jours des conversations WhatsApp non rattachées.
- [ ] Interdire les identifiants externes et secrets dans les logs/captures.

## D. Adaptateur Web

- [ ] Faire utiliser le Core commun au parcours entrepreneur.
- [ ] Conserver un affichage identique à la maquette.
- [ ] Ajouter le statut du canal dans le projet comme information secondaire.
- [ ] Ajouter « Connecter mon WhatsApp » dans Mon compte, avec état explicite.
- [ ] Ajouter « Continuer sur WhatsApp » seulement après rattachement actif.

## E. WhatsApp simulé

- [ ] Créer un endpoint local protégé de simulation.
- [ ] Supporter texte court et sélection d'une réponse rapide.
- [ ] Simuler un message dupliqué et vérifier l'idempotence.
- [ ] Simuler une reprise Web après WhatsApp, puis WhatsApp après correction Web.
- [ ] Afficher systématiquement que le canal est simulé.

## F. Recette

- [ ] Même état métier sur les deux canaux pour les scénarios A à E.
- [ ] Aucun accès aux projets après simple envoi depuis un numéro non rattaché.
- [ ] Aucun message proactif au MVP.
- [ ] Aucun doublon sur retransmission.
- [ ] Conflit de version récupérable depuis les deux canaux.
- [ ] Expiration de la conversation non rattachée à 7 jours.
- [ ] `npm run lint` puis `npm run build`.
- [ ] Revue DPO/Legal de conservation, rattachement, consentements et visibilité du numéro.

## G. Chantier Meta ultérieur (bloqué)

- [ ] Nouvelle spec et nouveau plan dédiés avant toute configuration Meta.
- [ ] Vérification de signature webhook.
- [ ] Gestion des modèles de messages, fenêtre d'interaction et erreurs fournisseur.
- [ ] Variables d'environnement Vercel et procédure de rotation.
- [ ] Recette avec compte WhatsApp Business non production.
