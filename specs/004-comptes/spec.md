# 004 — Comptes et « Mes projets »

> Statut : validée par le porteur.

## Pourquoi
Tant qu'il n'y a pas de compte, un projet vit dans une session invitée de 7 jours sur un seul navigateur. Pour publier (005), recevoir des réponses de développeurs (006) et retrouver ses projets partout, l'entrepreneur a besoin d'un compte ; le développeur en a besoin pour se manifester. La maquette fixe l'esprit : **on commence sans compte**, le compte n'est demandé qu'au moment où il devient utile (D18), et un compte a un seul rôle (D19).

## Utilisateurs
- Entrepreneur invité qui crée un compte ou se connecte (en pratique surtout depuis la page de partage, 005).
- Entrepreneur connecté qui gère plusieurs projets.
- Développeur qui crée un compte pour se manifester (006).

## User stories
- **US-030 Inscription.** Je crée un compte entrepreneur ou développeur : nom ou pseudonyme, e-mail, mot de passe d'au moins 8 caractères, conditions acceptées ; compétences en plus pour un développeur. Les erreurs s'affichent sous le champ concerné, le champ est focalisé et ma saisie est conservée (hors mot de passe).
- **US-031 Connexion et mot de passe.** Je me connecte, je me déconnecte. Si j'ai oublié mon mot de passe, je reçois un vrai e-mail avec un lien à usage unique. Une page protégée m'envoie vers la connexion avec le motif, puis me ramène à la page demandée.
- **US-032 Rattachement du projet invité.** Quand je me connecte ou crée un compte entrepreneur, les projets commencés en invité sur ce navigateur deviennent les miens. Un projet n'est ensuite accessible qu'à moi.
- **US-033 Mes projets.** Je vois tous mes projets : titre, stade de maturité, brouillon ou publié, date du dernier échange, pastille de réponses en attente ; je crée un nouveau projet, j'en ouvre un, j'en supprime un après confirmation.
- **US-034 Mon compte.** Je modifie mon nom et mon e-mail, mon profil public (développeur), mes préférences de notification et mon mot de passe ; je me déconnecte ; je supprime mon compte et ses données.
- **US-035 Rôles et accès.** L'en-tête montre les liens de mon rôle. Une page qui n'est pas pour mon rôle affiche « non disponible avec ce compte » avec la possibilité de changer de compte.

## Critères d'acceptation
- [ ] L'e-mail est unique sans tenir compte de la casse ; « Un compte existe déjà avec cette adresse. Connectez-vous plutôt. »
- [ ] Les mots de passe sont hachés avec un algorithme lent et salé ; ils n'apparaissent jamais dans les journaux, les réponses ni les formulaires réaffichés.
- [ ] Après 5 échecs de connexion en 15 minutes pour une même adresse, les tentatives sont refusées pendant 15 minutes avec un message clair.
- [ ] « Mot de passe oublié » répond toujours la même chose, que l'adresse existe ou non ; le lien expire après 1 heure, ne sert qu'une fois, et son usage déconnecte toutes les autres sessions.
- [ ] Changer d'e-mail ou de mot de passe exige le mot de passe actuel.
- [ ] Après connexion ou inscription d'un entrepreneur, les projets non rattachés de la session invitée lui appartiennent ; la session invitée ne donne plus accès à ces projets. Une connexion développeur ne rattache rien et le projet invité reste disponible.
- [ ] Un projet rattaché n'est lisible et modifiable que par son propriétaire connecté, sur toutes les routes (conversation, fiche, actions de 001b) ; un autre compte reçoit « introuvable ».
- [ ] Après une connexion demandée par une page protégée, je reviens sur cette page ; seule une adresse interne au site est acceptée comme retour.
- [ ] « Mes projets » est vide avec une carte d'action quand je n'ai aucun projet ; « Brouillon privé » tant que 005 n'est pas livrée ; la pastille s'alimente avec 006.
- [ ] Supprimer un projet efface sa conversation, sa fiche, ses versions et, plus tard, sa publication et ses échanges ; l'action est définitive et confirmée.
- [ ] Supprimer mon compte (mot de passe demandé) efface mes projets ou mon profil et mes échanges, ferme mes sessions et empêche toute reconnexion.
- [ ] Il n'existe aucun compte de démonstration en production.
- [ ] Les e-mails partent par un fournisseur hébergé dans l'Union européenne ; sans clé configurée, aucun e-mail n'est envoyé et l'environnement de développement l'indique.

## Lot B (séparable) : rattacher WhatsApp à un compte
Travaux délégués par la spec 002 (section G). Livrables seulement avec le WhatsApp simulé tant que Meta n'est pas branché.

- **US-036** Depuis « Mon compte », je génère un code à usage unique (10 minutes) que j'envoie depuis WhatsApp ; mon numéro est alors rattaché à mon compte après un consentement explicite. Je peux révoquer ce rattachement.
- [ ] Un numéro rattaché permet de poursuivre sur WhatsApp un projet du compte ; un numéro non rattaché ne donne accès à rien (règle 002 inchangée).
- [ ] La révocation coupe immédiatement l'accès ; un code expiré ou déjà utilisé est refusé.

## Hors périmètre
Connexion par fournisseur tiers (Google, Microsoft), double authentification, vérification obligatoire de l'e-mail à l'inscription, compte à double rôle (D19), publication (005), profil développeur détaillé et notifications envoyées (006), WhatsApp réel.

## Décisions prises
1. **Authentification maison** : e-mail et mot de passe, hachage `scrypt` de Node, sessions en base, cookie `httpOnly`. Aucune dépendance.
2. **E-mails transactionnels : réutiliser le service d'envoi déjà configuré**. Aucun nouveau fournisseur ni identifiant d'envoi à créer pour la réinitialisation du mot de passe.

## Questions ouvertes
- Vérification de l'adresse e-mail : non exigée au POC (la réinitialisation suffit à prouver l'adresse quand il le faut). À revoir avant ouverture publique.
- Conditions d'utilisation et politique de confidentialité : textes à fournir par Legal (US-061) ; version provisoire signalée au POC.
