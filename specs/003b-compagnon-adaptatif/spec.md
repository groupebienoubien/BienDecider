# 003b — Compagnon adaptatif et conversation fluide

> Statut : validée par le porteur.

## Pourquoi
Un test réel (restaurateur qui veut un site pour son restaurant et une activité de coaching de restaurateurs) passe le banc d'évaluation à 100 % mais donne une expérience décevante :

- le compagnon redemande des informations déjà données (« en plus », « d'autres restaurateurs », l'objectif) et continue après « on a fini ? » ;
- des boutons « Confirmer / Rejeter / Garder / Remplacer » portent sur d'anciens points, restent après la validation et produisent des messages hors contexte ; après un clic, la question en cours est perdue ;
- la fiche est rigide : un seul public et une seule réussite pour deux activités, « un site web » rangé en « Pour commencer » sans précision, la réussite du restaurant disparaît ;
- l'affichage manque de fluidité : le message envoyé n'apparaît qu'avec la réponse, l'attente est un simple texte, chaque réponse répète « C'est noté : … » en plus de la note.

**Maître mot : adaptation.** Les questions, la fiche et le récapitulatif suivent le besoin réellement exprimé, au lieu d'un formulaire fixe.

## Utilisateurs
L'entrepreneur qui converse sur le Web. Le canal WhatsApp simulé bénéficie des mêmes règles de dialogue.

## User stories
- **US-070 Conversation fluide.** Mon message s'affiche dès l'envoi, une animation d'écriture apparaît dans le fil, la réponse arrive en douceur et l'écran suit sans saut. Les notes « ajouté à votre fiche » restent discrètes et lisibles, même copiées.
- **US-071 Ne jamais redemander.** Le compagnon ne repose pas une question dont la réponse figure déjà dans l'échange, même implicitement. Quand je demande « on a fini ? », il répond franchement : soit il propose le récapitulatif, soit il nomme le seul point restant.
- **US-072 Décisions au bon moment.** Les boutons de décision ne portent que sur ce que la dernière réponse vient de proposer, au plus trois, et disparaissent quand le sujet est passé ou le récapitulatif validé. Après un clic, le compagnon reprend là où il en était. Ce que j'ai dit moi-même, même avec une faute de frappe, n'est pas présenté comme une suggestion à confirmer.
- **US-073 Fiche adaptée au projet.** Si mon projet porte sur plusieurs activités ou publics (ex. restaurant et coaching), la fiche les distingue : pour chacun, qui est visé, ce que je veux obtenir et comment je saurai que ça marche. Les questions s'adaptent au type de projet (site : ce que les visiteurs doivent pouvoir faire ; automatisation : la tâche répétée ; etc.). Le récapitulatif ne montre que les rubriques utiles, dans un ordre logique (activité, difficulté, publics, objectifs, solution envisagée, contraintes, réussite).
- **US-074 Cohérence avant récapitulatif.** Avant de proposer le récapitulatif, le compagnon vérifie que chaque objectif a sa mesure de réussite et que la solution envisagée (« un site web ») est précisée par ce qu'elle doit permettre. Il ne force pas un choix binaire quand plusieurs réponses sont possibles.
- **US-075 Ton naturel.** Les accusés de réception varient et ne répètent pas la note affichée ; une réponse sans nouveau fait n'a pas de reformulation inutile.
- **US-076 Après validation.** Une fois le récapitulatif validé, le compagnon indique concrètement comment retrouver et copier la fiche (« Voir ma fiche », bouton de copie du récapitulatif), sans promettre d'envoi.

## Critères d'acceptation
- [ ] Le message de l'entrepreneur apparaît immédiatement dans le fil ; une animation d'écriture (respectant « réduire les animations ») s'affiche à la place du texte statique ; en cas d'échec, le message est retiré du fil et rendu dans la zone de saisie.
- [ ] Le texte copié d'une note ou d'un récapitulatif sépare le libellé de la valeur et les valeurs entre elles.
- [ ] Les boutons de décision proposés ne concernent que les faits ajoutés ou contestés au dernier tour ; au plus trois boutons ; aucun bouton de confirmation après un récapitulatif validé.
- [ ] Après une décision par bouton, la réponse rappelle la décision en une phrase puis repose la question en cours, si elle existe.
- [ ] Une information que l'entrepreneur a lui-même écrite (tolérance aux fautes de frappe et aux accords) est enregistrée comme confirmée.
- [ ] « On a fini ? » ou équivalent donne un récapitulatif ou le seul point manquant, jamais une nouvelle série de questions.
- [ ] Un projet multi-activités produit une fiche avec une section par activité (public, objectif, réussite) ; le récapitulatif reprend ces sections.
- [ ] Le récapitulatif n'est pas proposé tant qu'un objectif n'a pas de mesure de réussite (renseignée ou « à préciser »).
- [ ] Les réponses ne commencent pas toutes par la même formule ; aucune réponse ne recopie mot pour mot la valeur d'une note du même tour.
- [ ] Le récapitulatif validé propose un bouton « Copier » ; la réponse de partage renvoie vers ce bouton et « Voir ma fiche ».
- [ ] Le banc d'évaluation gagne un scénario « Restaurant et coaching » rejouant ce test, avec des assertions sur : aucune question redemandée, sections par activité, réussite pour chaque objectif, boutons limités au dernier tour. Seuils inchangés : 100 % règles formelles, au moins 90 % compréhension.

## Hors périmètre
- Affichage mot à mot (streaming) : reste un lot ultérieur (spec 003).
- Lien de partage ou export de la fiche : spec 005.
- Refonte visuelle de la fiche latérale au-delà des sections par activité.

## Questions ouvertes
- Aucune à ce stade.
