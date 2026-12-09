# Spécification UX · BienDecider

## Parcours cibles

1. **Accueil** : promesse en une phrase, saisie immédiate, trois amorces éditables, mode d'emploi en trois étapes, aperçu d'une fiche obtenue, mention « Sans inscription pour commencer ». Si un projet est en cours, il est proposé à la reprise ; un développeur connecté voit ses raccourcis.
2. **Espace de travail** : la conversation au centre, la fiche vivante à droite (ordinateur) ou en volet (mobile, bouton « Voir ma fiche »).
3. **Récapitulatif** proposé par le compagnon quand le contenu est complet ; l'entrepreneur le valide ou le corrige.
4. **Partage** : aperçu exact de ce que lit le développeur, ce qui est partagé ou reste privé. **Si l'entrepreneur n'a pas de compte, c'est ici et seulement ici qu'il en crée un** (nom, e-mail, mot de passe) ou se connecte, sans quitter la page ; son projet est rattaché au compte. Puis choix du public et consentement.
5. **Mise en relation** : liste des développeurs intéressés, profil public détaillé, « Accepter l'échange », « Retenir pour mon projet », « Décliner », messagerie.
6. **Mes projets** (entrepreneur connecté) : tous ses projets, stade, brouillon ou publié, réponses en attente (pastille), nouveau projet.
7. **Espace développeurs** : fiches consultables sans compte ; compte développeur requis pour se manifester ; « Mes échanges » regroupe candidatures et conversations ouvertes.
8. **Compte** : connexion (avec comptes de démonstration en un clic), inscription avec choix du rôle, mot de passe oublié (lien simulé affiché à l'écran), « Mon compte » (informations, profil public développeur, notifications, mot de passe, déconnexion, suppression).

## Accès

| Écran | Invité | Entrepreneur | Développeur |
|---|---|---|---|
| Accueil, conversation, fiche, partage (aperçu) | Oui | Oui (ses projets) | Non (redirigé) |
| Publier | Compte demandé sur place | Oui | Non |
| Mes projets, développeurs intéressés, échange porteur | Connexion demandée | Oui | Page « non disponible avec ce compte » |
| Projets publiés, fiche | Oui | Oui (lecture) | Oui |
| Se manifester, Mes échanges, échange développeur | Compte demandé | Non | Oui |
| Mon compte | Connexion demandée | Oui | Oui |

Après une connexion demandée par une page protégée, l'utilisateur revient sur cette page.

## Règles de lisibilité

- Une réponse du compagnon = au plus une question, mise en avant. Ce qui a été noté s'affiche au-dessus, dans un encadré « ajouté à votre fiche » (rubrique · valeur), et n'est pas répété dans le texte.
- Seules les modifications (remplacement, retrait, arbitrage) sont dites en toutes lettres.
- Pistes : trois cartes (type, titre, intérêt, limite) avec un bouton « Choisir » actif uniquement sur la dernière proposition.
- Récapitulatif : carte rubrique par rubrique, suivie de la question de validation.
- Fiche : rubriques acquises d'abord ; les rubriques manquantes regroupées dans « Encore à aborder », chacune cliquable pour la compléter. Le lien vers le message d'origine est une icône discrète.
- Titre automatique du projet : « sujet · secteur » (ex. « Préparer les devis plus vite · Artisanat du bâtiment »), renommable.

## Règles conversationnelles

| Règle | Comportement |
|---|---|
| Une question à la fois | Au plus un « ? » par réponse (vérifié par les tests). |
| Reformuler sans répéter | Seuls les éléments nouveaux sont notés, dans l'encadré « ajouté à votre fiche » ; le texte se limite à une courte transition et à la question. |
| Ne pas redemander | Une rubrique déjà remplie (même par déduction) n'est plus questionnée. |
| Ne pas insister | Une question restée sans réponse deux fois passe en fin de file. |
| « Je ne sais pas » | 1ʳᵉ fois : un exemple concret et la question reformulée. 2ᵉ fois : point noté « à préciser » dans « À vérifier ensemble ». Pour le point de départ : proposition de pistes. |
| Accusés et bruit | « ok », « merci », « ? » ne remplissent rien ; premier message de politesse → invitation à raconter. |
| Changement d'avis explicite | « En fait / finalement / plutôt » : remplacement annoncé (« J'ai remplacé A par B »). |
| Exclusion | « sans paiement », « pas besoin de… » : retiré du périmètre, ajouté à « Pas pour l'instant ». |
| Contradiction implicite | Activité différente, contrainte opposée, demande d'un élément exclu : arbitrage demandé, rien n'est remplacé en silence. |
| Hésitation | « peut-être… » : élément « À confirmer », confirmation demandée avant maturité. |
| Questions de l'entrepreneur | Réponse honnête (coût, délai, confidentialité, nature simulée) ou ajout aux questions pour le développeur. |
| Pistes | Trois options par type de difficulté : sans développement, outil existant, sur mesure, avec leurs limites. |
| Savoir s'arrêter | Contenu complet → récapitulatif. Informations impossibles à obtenir → le compagnon cesse de questionner et liste ce qui manque. |
| Reprise | Nouvelle session avec un projet en cours : message « Bon retour », stade de maturité et question en attente. |

## Critères de maturité

| Niveau | Condition |
|---|---|
| Exploration | Par défaut. |
| Besoin clarifié | Activité, difficulté, personnes concernées et objectif confirmés ; aucune contradiction en attente. |
| Prêt à partager | Niveau précédent + point de départ confirmé + façon de faire actuelle, contraintes et critères de réussite renseignés ou explicitement « à préciser » + récapitulatif validé après la dernière information apportée en conversation. |

Une correction faite par l'entrepreneur dans la fiche ne retire pas la validation. Une nouvelle information apportée en conversation l'invalide et déclenche un nouveau récapitulatif.

## États d'interface

| État | Traitement |
|---|---|
| Vide | Accueil avec saisie ; fiche « Votre fiche se remplira… » ; « Mes projets » et « Mes échanges » vides : carte avec action ; aucun intérêt : carte explicative. |
| Chargement | Indicateur « BienDecider écrit » ; envoi bloqué pendant la réponse. |
| Erreur | Formulaires : message sous le champ concerné, champ signalé et focalisé, saisie conservée (hors mot de passe). Ailleurs : bandeau d'information (saisie vide, consentement manquant, sauvegarde impossible). |
| Accès refusé | Page protégée sans session : connexion avec motif, puis retour à la page demandée. Mauvais rôle : page « non disponible avec ce compte » avec changement de compte. |
| Partage impossible | Liste de contrôle des éléments manquants ; coordonnée détectée → publication désactivée. |
| Simulation | Étiquettes « Conversation simulée », « Compte de démonstration », « Exemple fictif », « réponse simulée », pied de page permanent, page « Ce qui est réel, ce qui est simulé » avec réinitialisation de la démonstration. |

## Accessibilité

Navigation clavier complète, focus visible, cibles de 44 px, annonces vocales des réponses (`aria-live`), volet mobile fermable par Échap, mouvements réduits respectés. Contrastes calculés (WCAG) : texte principal 13,5:1, secondaire 6,5:1, tertiaire 4,9:1, bouton principal 9,6:1.
