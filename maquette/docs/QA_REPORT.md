# Rapport de recette · BienAIder

Recette du 8 décembre 2026, après refonte. Tous les résultats ci-dessous ont été **exécutés** ; ce qui ne l'a pas été figure dans « Non vérifié ».

## Environnement

- Banc moteur : Node 24, `node:test`, sans navigateur : `npm run test:engine`.
- Recette navigateur : Microsoft Edge (Chromium) sans interface, piloté par `playwright-core` 1.65, fichier ouvert en `file://` avec `?delai=0` pour supprimer le délai de frappe simulé : `npm run test:e2e`.
- Résultat final : **16/16 tests moteur, 24/24 contrôles navigateur**.

## Scénarios demandés

| Scénario | Vérifié | Résultat |
|---|---|---|
| **A** · idée précise | Démarrage depuis l'accueil, projet repris sans être redéfini, « Finalement sans paiement » → remplacement annoncé et ajout en « Hors périmètre », partage refusé avant maturité, récapitulatif puis « Prêt à partager », suggestion « Relire et partager » | PASS |
| **B** · problème flou | « Bonjour » → invitation ; « Je suis kiné, l'administratif me tue » → activité comprise ; vraie difficulté (rendez-vous oubliés) qui réoriente le sujet ; pistes adaptées ; choix d'un outil existant | PASS |
| **C** · solution inconnue | « Je ne sais pas » au moment de la solution → trois pistes comparées (sans développement, outil existant, sur mesure) ; « Aucune ne me convient » → question ouverte | PASS |
| **D** · changement d'avis | « En fait non, plutôt un simple site web » remplace ; « pizzeria » puis « traiteur » → arbitrage, rien n'est remplacé en silence ; exclusion puis demande contraire → arbitrage (sur mobile 390 px) | PASS |
| **E** · interruption et reprise | Nouvelle session : message « Bon retour », stade de maturité et question en attente ; pas de second message dans la même session ; annulation du dernier échange | PASS |
| **F** · publication | Coordonnée → publication désactivée ; consentement obligatoire ; ce qui est partagé ou reste privé est affiché ; 3 profils simulés ; échange, « Retenir », « Décliner » ; brouillon modifié après publication invisible côté développeur | PASS |
| **G** · développeur | Profil fictif, intérêt avec message, acceptation par le porteur, messages dans les deux sens ; fiche d'exemple : intérêt puis retrait ; profil conservé après suppression du projet | PASS |

## Contrôles transverses

| Contrôle | Résultat |
|---|---|
| Bruit (« ok », « oui », « merci », « ? ») : aucune rubrique remplie | PASS (moteur) |
| Une seule question par réponse, sur toutes les réponses générées par le banc (plus de 40) | PASS (moteur) |
| Vouvoiement : aucune forme « tu, toi, ton, ta, tes » dans les réponses ni dans les pages affichées pendant la recette | PASS. Contrôle lexical, pas une relecture linguistique. |
| Traçabilité : « voir l'origine » renvoie au message source | PASS |
| Correction dans la fiche, validation conservée | PASS |
| Brief partagé sans conversation ni identité ; secteur issu du lexique, jamais du texte saisi | PASS (moteur) |
| Pas de débordement horizontal à 320, 390 et 1366 px (accueil, conversation, développeurs, fiche, à propos) | PASS |
| Saisie visible au-dessus du clavier simulé (390×844) ; volet de fiche ouvert puis fermé | PASS |
| Clavier seul : focus sur la saisie, envoi par Entrée, annonce vocale de la réponse | PASS |
| HTML saisi affiché comme texte | PASS |
| Adresse mal formée (`#/%`) : retour à l'accueil, pas de page blanche | PASS |
| Aucune erreur JavaScript ni console pendant toute la recette | PASS |
| Contrastes WCAG calculés : 13,5 / 6,5 / 4,9 / 9,6:1 | PASS (calcul) |

## Défauts trouvés et corrigés pendant le build

| Origine | Défaut | Correction |
|---|---|---|
| Audit | L'ancien moteur rangeait chaque réponse dans la case suivante : « ok, oui, merci, ? » donnaient un projet « prêt » | Moteur refondu, maturité fondée sur le contenu |
| Sondes hors banc | « Les adhérents appellent… » classé comme utilisateurs ; « on s'y perd » isolé ; « temps fou » et « casse-tête » ignorés ; sujet détourné par une solution évoquée tard | Règles corrigées, cas ajoutés aux tests |
| Recette | Débordement à 320 et 390 px (calque décoratif, en-tête, boutons) | Styles corrigés |
| Calcul de contraste | Texte tertiaire à 3,9:1 | Teinte foncée à 4,9:1 |
| Relecture de code indépendante | Suggestion « Relire et partager » menant à l'accueil ; « Oui mais… » validant le récapitulatif ; reste du message perdu lors d'une contradiction ; promesse « sans le nom de l'entreprise » non tenue ; page blanche sur une adresse mal formée | Corrigés, avec un test de non-régression chacun |

## Limites connues (non bloquantes)

- Le compagnon reste un moteur à règles : il comprend les formulations courantes, pas toutes les nuances. Des réponses d'un seul mot comme « excel » donnent « Je ne suis pas certain de bien comprendre ».
- Les valeurs de la fiche reprennent les phrases de l'entrepreneur ; une longue phrase peut nourrir deux rubriques (difficulté et façon de faire actuelle).
- La bibliothèque de pistes couvre neuf types de difficultés ; au-delà, trois pistes génériques sont proposées.
- La détection de coordonnées repère courriels, téléphones français, liens et adresses ; elle ne détecte pas un nom d'entreprise.
- Les profils intéressés sont fictifs et arrivent tous dès la publication.

## Non vérifié

Appareils réels iOS et Android (clavier virtuel), Safari et Firefox, restitution par un lecteur d'écran réel, utilisateurs réels (entrepreneurs et développeurs), performance sur un appareil d'entrée de gamme. Un viewport réduit dans Chromium n'est pas un téléphone.

## Captures

Régénérées par la recette : [accueil](../tests/captures/accueil.png), [accueil mobile](../tests/captures/accueil-mobile.png), [conversation](../tests/captures/conversation.png), [conversation mobile](../tests/captures/conversation-mobile.png), [fiche mobile](../tests/captures/fiche-mobile.png), [partage](../tests/captures/partage.png), [développeurs intéressés](../tests/captures/contacts.png), [espace développeurs](../tests/captures/developpeurs.png).
