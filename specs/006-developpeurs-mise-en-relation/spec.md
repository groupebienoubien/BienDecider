# 006 — Développeurs et mise en relation

> Statut : validée par le porteur.
>
> Pour l'ouverture du MVP, la [spec 010](../010-conformite-developpeurs/spec.md) ajoute un dossier professionnel éligible dès la manifestation. Le profil de compétences reste déclaratif.

## Pourquoi
Une fiche publiée doit pouvoir rencontrer un développeur. L'entrepreneur garde la main à chaque étape : il compare les intéressés, choisit avec qui échanger, et son identité reste protégée tant qu'il n'a pas accepté (D26). Côté développeur, l'accès doit être simple : lire sans compte, se manifester avec un compte.

## Utilisateurs
- Développeur (indépendant ou studio), avec ou sans compte.
- Entrepreneur propriétaire d'une fiche publiée.

## User stories
- **US-050 Espace développeurs.** Sans compte, je consulte la liste des fiches publiques (les plus récentes d'abord) et je lis un brief. Pour me manifester, on me demande un compte développeur, puis je reviens sur la fiche.
- **US-051 Se manifester.** J'envoie un message de présentation (obligatoire) ; tant que le porteur n'a pas décidé, je peux retirer mon intérêt. « Mes échanges » regroupe mes manifestations, leur statut et les échanges ouverts.
- **US-052 Comparer et décider.** En tant qu'entrepreneur, je vois la liste des développeurs intéressés (accroche, compétences, message, statut), j'ouvre un profil, j'accepte l'échange, je retiens un développeur pour mon projet ou je décline.
- **US-053 Échanger.** Après acceptation seulement, un fil privé s'ouvre dans les deux sens. Le développeur voit alors mon prénom ; jamais avant.
- **US-054 Profil développeur.** Je renseigne accroche, compétences, localisation, expérience, disponibilité et approche. Mon profil est visible par les entrepreneurs à qui je me manifeste, avec la mention « Profil déclaratif, non vérifié ».
- **US-055 Notifications.** Selon mes préférences (004), je reçois un e-mail quand un développeur se manifeste (entrepreneur), quand un porteur accepte un échange (développeur), et quand un nouveau message m'attend.

## Critères d'acceptation
- [ ] La liste publique ne contient que les publications « Public » en cours ; jamais les fiches « Lien privé », retirées ou en brouillon.
- [ ] Un développeur lit toujours la dernière version publiée, jamais le brouillon modifié.
- [ ] Un développeur qui lit une fiche par lien privé peut se manifester avec un compte développeur.
- [ ] Un seul intérêt par développeur et par publication ; message de 1 à 2 000 caractères ; au plus 20 manifestations par développeur et par jour.
- [ ] Retirer son intérêt n'est possible que tant qu'il est en attente ou accepté sans être retenu ; il disparaît alors côté entrepreneur avec son fil.
- [ ] Transitions autorisées : en attente → accepté ou décliné ; accepté → décliné ou retenu ; retenu → décliné. Un seul développeur retenu par projet ; en retenir un autre retire la mention du précédent sans le décliner.
- [ ] Un intérêt décliné ferme le fil pour les deux parties ; le développeur voit « Le porteur a choisi de ne pas donner suite ».
- [ ] Le fil n'accepte des messages que pour un intérêt accepté ou retenu, et seulement de ses deux participants ; tout autre compte reçoit « introuvable ».
- [ ] Le prénom du porteur n'apparaît dans aucune page, réponse ni e-mail destinés au développeur avant l'acceptation.
- [ ] « Mes projets » affiche la pastille du nombre d'intérêts en attente.
- [ ] Les e-mails ne contiennent ni le message, ni le brief : seulement le titre du projet et un lien vers la page concernée. Au plus un e-mail de nouveau message par fil et par heure. Aucun e-mail si la préférence est désactivée.
- [ ] Supprimer un compte développeur supprime ses intérêts et ses fils ; supprimer un projet ou retirer sa publication est sans effet sur les autres projets. Après retrait de la publication, aucune nouvelle manifestation n'est possible ; les échanges ouverts continuent.
- [ ] Aucun développeur fictif ni exemple de démonstration en production (retrait de D6).

## Hors périmètre
Vérification des compétences, notation, recherche et filtres avancés, pièces jointes, paiement, contrats, modération, messagerie en temps réel (le fil se recharge à l'ouverture et après envoi).

## Décisions prises
1. **Inscription ouverte** des développeurs, sans code d'invitation.
2. **Profil déclaratif** non vérifié, signalé comme tel.
3. **Notifications via le service d'envoi existant**, comme 004.

## Questions ouvertes
- Signalement d'un abus (message ou profil) : simple lien « Signaler » vers une adresse de contact au POC ? Modération hors périmètre.
- Conservation des fils après retrait de la publication ou inactivité : à fixer avec le DPO (US-061).
