# 005 — Partage et publication

> Statut : validée par le porteur.

## Pourquoi
La fiche n'a de valeur que si un développeur peut la lire et y répondre. Mais rien ne doit sortir sans l'accord explicite de l'entrepreneur (constitution, principe 2) : il voit exactement ce qui sera lu, choisit qui peut le lire, et ses coordonnées ne fuient pas par inadvertance. C'est aussi le seul moment où l'on demande un compte (D18).

## Utilisateurs
- Entrepreneur (invité ou connecté) dont le projet est mûr.
- Destinataire d'un lien privé (développeur invité par l'entrepreneur, sans compte requis pour lire).

## User stories
- **US-040 Aperçu exact.** Sur la page de partage, je lis exactement ce que lira le développeur : titre, secteur, rubriques avec leurs libellés « développeur », éléments à préciser signalés. Ni la conversation, ni mon nom, ni mes coordonnées. Une colonne rappelle ce qui est partagé et ce qui reste privé.
- **US-041 Coordonnées repérées.** Si la fiche ou le titre contient un e-mail, un téléphone, un lien ou une adresse postale, la publication est bloquée et l'élément en cause m'est montré avec un accès direct pour le corriger.
- **US-042 Qui peut lire.** Je choisis entre **Privé** (rien n'est publié), **Lien privé** (seules les personnes à qui j'envoie le lien peuvent lire la fiche) et **Public** (la fiche apparaît dans l'espace développeurs). Je coche un consentement explicite avant de publier.
- **US-043 Conditions de publication.** Sans maturité « Prêt à partager », je vois la liste de contrôle des éléments manquants. Sans compte, je crée un compte entrepreneur ou je me connecte **sur la page même**, sans perdre mon projet ni quitter la page.
- **US-044 Après la publication.** Je peux continuer à modifier mon projet : les développeurs voient toujours la version publiée. Quand ma fiche a changé, on me propose de publier la nouvelle version, volontairement. Je peux changer la visibilité, régénérer le lien privé ou retirer la publication.

## Critères d'acceptation
- [ ] La page de partage est accessible à l'invité et à l'entrepreneur propriétaire ; un développeur est redirigé vers « non disponible avec ce compte ».
- [ ] L'aperçu et la version publiée sont produits par la même fonction : ce qui est montré est ce qui est publié.
- [ ] Le brief ne contient jamais le texte de la conversation, le nom, l'e-mail ni les identifiants internes de l'entrepreneur ; les formulations du porteur sont reprises telles quelles et présentées comme telles (D17).
- [ ] Une coordonnée détectée désactive le bouton de publication et un message nomme la rubrique concernée ; la détection couvre le titre, les rubriques et les blocs spécialisés.
- [ ] À la première publication, « Public » est présélectionné, mais la fiche reste privée tant que la publication n'est pas confirmée. Pour une fiche déjà publiée, sa visibilité actuelle reste sélectionnée.
- [ ] Publier exige : maturité « Prêt à partager », compte entrepreneur propriétaire, aucune coordonnée détectée, visibilité « Lien privé » ou « Public », consentement coché. Le serveur revérifie chaque condition.
- [ ] Après une première publication réussie, le porteur voit une page de félicitations. En mode public, elle explique que des développeurs intéressés peuvent se manifester, sans promettre de délai ni de prise de contact. En mode lien privé, elle permet de copier le lien à partager. L’aperçu et les réglages restent accessibles.
- [ ] Le consentement est enregistré avec la version du texte, le projet, la visibilité et la version publiée.
- [ ] Créer un compte ou se connecter depuis la page de partage rattache le projet invité au compte et revient sur la page de partage avec le consentement encore à cocher.
- [ ] Le lien privé est imprévisible, lisible sans compte, exclu des moteurs de recherche ; le régénérer invalide l'ancien immédiatement.
- [ ] Une fiche « Lien privé » n'apparaît jamais dans l'espace développeurs.
- [ ] Après une modification du projet, les lecteurs voient l'ancienne version ; « Votre fiche a changé depuis la publication » propose la republication, soumise aux mêmes conditions et à un nouveau consentement.
- [ ] Retirer la publication rend la fiche illisible par le lien et l'espace développeurs ; le projet redevient « Brouillon privé ».
- [ ] « Mes projets » affiche « Brouillon privé », « Publié · lien privé » ou « Publié · public », et « Modifié depuis la publication » le cas échéant.

## Hors périmètre
Liste publique et manifestation d'intérêt (006), envoi du lien par e-mail depuis BienDecider (l'entrepreneur copie le lien), modération, anonymisation automatique au-delà de la détection de formats.

## Décisions prises
1. **Trois niveaux de visibilité** : privé, lien privé, public.
2. **Anonymisation avant accord** : le prénom de l'entrepreneur n'est révélé qu'après acceptation d'un échange (D26, appliqué en 006). Le secteur est visible.

## Questions ouvertes
- Texte du consentement de publication : version provisoire au POC, relecture Legal (US-061).
- Un destinataire du lien privé peut-il se manifester ? Proposition : oui, avec un compte développeur (006), le lien jouant le rôle d'invitation.
