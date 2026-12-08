# Spécification UX · BienAIder

## Parcours cibles

1. **Accueil** : promesse en une phrase, saisie immédiate, trois amorces éditables, mode d'emploi en trois étapes, aperçu d'une fiche obtenue. Si un projet existe, il est proposé à la reprise.
2. **Espace de travail** : la conversation au centre, la fiche vivante à droite (ordinateur) ou en volet (mobile, bouton « Voir ma fiche »).
3. **Récapitulatif** proposé par le compagnon quand le contenu est complet ; l'entrepreneur le valide ou le corrige.
4. **Partage** : aperçu exact de ce que lit le développeur, ce qui est partagé ou reste privé, choix du public, consentement explicite.
5. **Mise en relation** : liste des développeurs intéressés, profil détaillé, « Échanger », « Retenir pour mon projet », « Décliner », messagerie.
6. **Espace développeurs** (rôle simulé) : fiches publiées, brief, manifestation d'intérêt avec message, retrait, échange après accord.

## Règles conversationnelles

| Règle | Comportement |
|---|---|
| Une question à la fois | Au plus un « ? » par réponse (vérifié par les tests). |
| Reformuler sans répéter | Seuls les éléments nouveaux sont reformulés ; au-delà de trois rubriques, une phrase de synthèse. |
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
| Vide | Accueil avec saisie ; fiche « Pas encore abordé » ; aucun intérêt : carte explicative. |
| Chargement | Indicateur « BienAIder écrit » ; envoi bloqué pendant la réponse. |
| Erreur | Bandeau d'information (saisie vide, consentement manquant, sauvegarde impossible, ancien format réinitialisé). |
| Partage impossible | Liste de contrôle des éléments manquants ; coordonnée détectée → publication désactivée. |
| Simulation | Étiquettes « Simulation », « Profil fictif », « Exemple fictif », pied de page permanent. |

## Accessibilité

Navigation clavier complète, focus visible, cibles de 44 px, annonces vocales des réponses (`aria-live`), volet mobile fermable par Échap, mouvements réduits respectés. Contrastes calculés (WCAG) : texte principal 13,5:1, secondaire 6,5:1, tertiaire 4,9:1, bouton principal 9,6:1.
