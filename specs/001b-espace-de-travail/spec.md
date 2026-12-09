# 001b — Espace de travail : conversation et fiche vivante

> Statut : brouillon, à valider. Aucun code applicatif avant validation.

## Pourquoi
L'espace de travail est l'endroit où l'entrepreneur passe l'essentiel de son temps. La conversation doit rester légère (une question à la fois, ce qui est noté mis à part) et la fiche doit être à la fois lisible, traçable et corrigeable sans repasser par le compagnon. La spec 002 a porté l'essentiel de l'affichage ; cette tranche ferme les écarts restants avec la maquette (`maquette/docs/UX_SPEC.md`) et installe la recette navigateur.

## Utilisateurs
Entrepreneur invité ou connecté, sur ordinateur ou mobile, propriétaire du projet.

## Déjà livré (002-D et 003-D)
Bulles, encadré « Ajouté à votre fiche », cartes de pistes avec « Choisir » sur la dernière proposition, carte de récapitulatif, rubriques groupées, fiche latérale et volet mobile « Voir ma fiche » (Échap), indicateur d'écriture, message d'échec avec texte remis dans la saisie. Ces comportements sont repris dans la recette automatisée de cette tranche, pas redéveloppés.

## User stories
- **US-020 Envoyer et lire.** Indicateur « BienAIder écrit », envoi bloqué pendant la réponse, réponse annoncée aux lecteurs d'écran, erreurs lisibles avec texte conservé.
- **US-021 Réponse lisible.** Encadré « Ajouté à votre fiche » séparé du texte ; une seule question par réponse, mise en avant.
- **US-022 Fiche vivante.** 10 rubriques (et blocs spécialisés de 003), acquises d'abord ; « Encore à aborder » regroupe les rubriques vides, chacune cliquable pour la compléter directement.
- **US-023 Statuts et origine.** Chaque élément montre son statut (confirmé, déduit, à confirmer, à préciser, en conflit). Une icône discrète mène au message d'origine dans la conversation ; un élément corrigé dans la fiche porte l'étiquette « Modifié ».
- **US-024 Correction directe.** Je modifie une rubrique (une idée par ligne) ou je la vide pour la retirer. Une correction faite dans la fiche ne retire pas la validation du récapitulatif (D15) et le compagnon en tient compte au tour suivant.
- **US-025 Pistes.** Trois cartes (sans développement, outil existant, sur mesure) avec type, intérêt, limite et « Choisir ».
- **US-026 Arbitrage.** Changement d'avis annoncé en toutes lettres ; contradiction présentée comme une question d'arbitrage, rien remplacé en silence ; la fiche signale l'élément en conflit.
- **US-027 Maturité et récapitulatif.** Jauge en trois niveaux avec ce qui manque pour le niveau suivant ; récapitulatif en carte à valider ; toute information nouvelle apportée en conversation invalide la validation.
- **US-028 Annuler, reprendre, renommer.** « Annuler mon dernier message » défait le dernier échange (message, réponse et effets sur la fiche). « Bon retour » s'affiche une fois par session de navigation quand je reviens sur un projet en cours. Je renomme le projet depuis la fiche.
- **US-029 Sauvegarde et reprise.** Le projet est sauvegardé côté serveur à chaque échange et retrouvé après fermeture du navigateur, tant que la session invitée est valide.

## Critères d'acceptation
- [ ] Modifier une rubrique dans la fiche crée une nouvelle version du projet ; les éléments inchangés gardent leur statut et leur origine, les nouveaux sont « confirmé » avec l'étiquette « Modifié ».
- [ ] Vider une rubrique la retire de la fiche et la remet dans « Encore à aborder ».
- [ ] Après une correction dans la fiche, le compagnon ne redemande pas l'information corrigée et ne la contredit pas.
- [ ] Une correction dans la fiche conserve la validation du récapitulatif ; un nouveau message qui apporte une information l'invalide.
- [ ] Cliquer sur l'icône d'origine fait défiler la conversation jusqu'au message source et lui donne le focus ; sur mobile, le volet se ferme d'abord.
- [ ] « Annuler mon dernier message » n'est actif que s'il y a un échange à annuler ; il restaure exactement la fiche et l'état du dialogue d'avant ce message ; le texte annulé est remis dans la saisie. Un seul niveau d'annulation.
- [ ] Un message annulé disparaît de la conversation affichée et n'est plus transmis au compagnon, mais reste dans l'historique d'audit.
- [ ] « Bon retour » (stade de maturité et question en attente) apparaît au plus une fois par session de navigation et ne compte pas comme un échange.
- [ ] Le titre renommé (90 caractères au plus) remplace le titre automatique partout ; le vider rétablit le titre automatique.
- [ ] Toute action de la fiche (modifier, retirer, renommer, annuler) échoue proprement en cas de version obsolète : message « Votre projet a changé dans un autre onglet », fiche rechargée, saisie conservée.
- [ ] La session invitée est prolongée à chaque usage : un projet utilisé au moins une fois par semaine n'expire pas.
- [ ] Recette navigateur automatisée des scénarios A à E de `maquette/docs/QA_REPORT.md` sur ordinateur (1366 px) et mobile (390 px), plus contrôle de débordement à 320 px, exécutable en local.
- [ ] Clavier seul : saisie, envoi, choix d'une piste, modification d'une rubrique, ouverture et fermeture du volet, annulation.

## Hors périmètre
Comptes et liste de projets (004), partage (005), streaming (lot ultérieur de 003), annulation sur WhatsApp simulé (le canal garde un comportement texte ; l'annulation est une action Web), suppression d'un projet (004).

## Questions ouvertes
- Prolongation glissante de la session invitée (7 jours après le dernier usage) : à confirmer avec le DPO (US-061). Proposition retenue pour le POC.
