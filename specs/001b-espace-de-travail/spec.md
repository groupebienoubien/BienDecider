# 001b — Espace de travail : conversation et fiche vivante

> Statut : validée par le porteur.

## Pourquoi
L'espace de travail est l'endroit où l'entrepreneur passe l'essentiel de son temps. La conversation doit rester légère (une question à la fois, ce qui est noté mis à part) et la fiche doit être à la fois lisible, traçable et corrigeable sans repasser par le compagnon. La spec 002 a porté l'essentiel de l'affichage ; cette tranche ferme les écarts restants avec la maquette (`maquette/docs/UX_SPEC.md`) et installe la recette navigateur.

## Utilisateurs
Entrepreneur invité ou connecté, sur ordinateur ou mobile, propriétaire du projet.

## Déjà livré (002-D et 003-D)
Bulles, encadré « Ajouté à votre fiche », cartes de pistes avec « Choisir » sur la dernière proposition, carte de récapitulatif, rubriques groupées, fiche latérale et volet mobile « Voir ma fiche » (Échap), indicateur d'écriture, message d'échec avec texte remis dans la saisie. Ces comportements sont repris dans la recette automatisée de cette tranche, pas redéveloppés.

## User stories
- **US-020 Envoyer et lire.** Indicateur « BienDecider écrit », envoi bloqué pendant la réponse, réponse annoncée aux lecteurs d'écran, erreurs lisibles avec texte conservé.
- **US-021 Réponse lisible.** Encadré « Ajouté à votre fiche » séparé du texte ; une seule question par réponse, mise en avant.
- **US-022 Fiche vivante.** 10 rubriques (et blocs spécialisés de 003), acquises d'abord ; « Encore à aborder » regroupe les rubriques vides, chacune cliquable pour la compléter directement.
- **US-023 Statuts et origine.** Chaque élément montre son statut (confirmé, déduit, à confirmer, à préciser, en conflit). Une icône discrète mène au message d'origine dans la conversation ; un élément corrigé dans la fiche porte l'étiquette « Modifié ».
- **US-024 Correction directe.** Je modifie une rubrique (une idée par ligne) ou je la vide pour la retirer. Une correction faite dans la fiche ne retire pas la validation du récapitulatif (D15) et le compagnon en tient compte au tour suivant.
- **US-025 Pistes.** Trois cartes (sans développement, outil existant, sur mesure) avec type, intérêt, limite et « Choisir ».
- **US-026 Arbitrage.** Changement d'avis annoncé en toutes lettres ; contradiction présentée comme une question d'arbitrage, rien remplacé en silence ; la fiche signale l'élément en conflit.
- **US-027 Maturité et récapitulatif.** Jauge en trois niveaux avec ce qui manque pour le niveau suivant ; récapitulatif en carte à valider ; toute information nouvelle apportée en conversation invalide la validation.
- **US-028 Annuler, reprendre, renommer.** « Annuler mon dernier message » défait le dernier échange (message, réponse et effets sur la fiche). Quand je reviens sur un projet Web en cours, je reprends directement dans le fil existant. Je renomme le projet depuis la fiche.
- **US-029 Sauvegarde et reprise.** Le projet est sauvegardé côté serveur à chaque échange et retrouvé après fermeture du navigateur, tant que la session invitée est valide.

## Critères d'acceptation
- [x] Modifier une rubrique dans la fiche crée une nouvelle version du projet ; les éléments inchangés gardent leur statut et leur origine, les nouveaux sont « confirmé » avec l'étiquette « Modifié ».
- [x] Vider une rubrique la retire de la fiche et la remet dans « Encore à aborder ».
- [x] Après une correction dans la fiche, le compagnon ne redemande pas l'information corrigée et ne la contredit pas.
- [x] Une correction dans la fiche conserve la validation du récapitulatif ; un nouveau message qui apporte une information l'invalide.
- [x] Cliquer sur l'icône d'origine fait défiler la conversation jusqu'au message source et lui donne le focus ; sur mobile, le volet se ferme d'abord.
- [x] « Annuler mon dernier message » n'est actif que s'il y a un échange à annuler ; il restaure exactement la fiche et l'état du dialogue d'avant ce message ; le texte annulé est remis dans la saisie. Un seul niveau d'annulation.
- [x] Un message annulé disparaît de la conversation affichée et n'est plus transmis au compagnon, mais reste dans l'historique d'audit.
- [x] À l'ouverture ou à la réouverture d'un projet Web en cours, le fil conserve le dernier message du compagnon. Aucun encart « Bon retour » ne répète une question en dessous du fil.
- [x] Le titre renommé (90 caractères au plus) remplace le titre automatique partout ; le vider rétablit le titre automatique.
- [x] Toute action de la fiche (modifier, retirer, renommer, annuler) échoue proprement en cas de version obsolète : message « Votre projet a changé dans un autre onglet », fiche rechargée, saisie conservée.
- [x] La session invitée est prolongée à chaque usage : un projet utilisé au moins une fois par semaine n'expire pas.
- [x] Recette navigateur automatisée des scénarios A à E de `maquette/docs/QA_REPORT.md` sur ordinateur (1366 px) et mobile (390 px), plus contrôle de débordement à 320 px, exécutable en local.
- [x] Clavier seul : saisie, envoi, choix d'une piste, modification d'une rubrique, ouverture et fermeture du volet, annulation.

## Hors périmètre
Comptes et liste de projets (004), partage (005), streaming (lot ultérieur de 003), annulation sur WhatsApp simulé (le canal garde un comportement texte ; l'annulation est une action Web), suppression d'un projet (004).

## Ajustement validé : retrouver la fiche et le récapitulatif
- [x] « Voir ma fiche » est visible près de la zone de réponse, sans faire défiler la conversation. Sur ordinateur, l'action amène au début de la fiche à droite ; sur mobile, elle ouvre le volet existant.
- [x] Dès qu'un récapitulatif existe, « Voir le récapitulatif » est accessible au même endroit et ramène à la dernière carte de récapitulatif. La copie reste disponible lorsque le récapitulatif est validé. Aucune de ces actions ne publie la fiche.
- [x] Sur ordinateur, la fiche de droite est légèrement plus large et ses rubriques prennent moins de hauteur : libellés d'aide plus courts et espacements réduits, sans tronquer le contenu ni masquer les actions. Sur mobile, le volet reste lisible sans débordement horizontal.

## Questions ouvertes
- Prolongation glissante de la session invitée (7 jours après le dernier usage) : à confirmer avec le DPO (US-061). Proposition retenue pour le POC.
