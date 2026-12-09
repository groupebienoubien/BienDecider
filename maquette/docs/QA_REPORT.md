# Rapport de recette · BienDecider

Recette du 8 décembre 2026, après l'audit de lisibilité et l'ajout des comptes. Tous les résultats ci-dessous ont été **exécutés** ; ce qui ne l'a pas été figure dans « Non vérifié ».

## Environnement et résultat

- Tests unitaires : Node 24, `node:test`, sans navigateur : `npm run test:engine`. **24/24** (16 moteur, 8 comptes et droits).
- Recette navigateur : Microsoft Edge (Chromium) sans interface, `playwright-core` 1.65, fichier ouvert en `file://` avec `?delai=0` : `npm run test:e2e`. **32/32**.

## Audit de lisibilité : constats et traitement

| Constat | Traitement | Vérifié par |
|---|---|---|
| Réponses du compagnon en pavés : reformulation et question mêlées | Encadré « ajouté à votre fiche » séparé ; texte réduit à une transition et une question | E2E « reformulation séparée » |
| Pistes et récapitulatif en texte brut à puces | Cartes : pistes avec type, intérêt, limite et bouton « Choisir » ; récapitulatif rubrique par rubrique | E2E « pistes en cartes », « récapitulatif en carte » |
| Fiche encombrée : lien texte « voir l'origine » sur chaque ligne, rubriques vides mêlées aux remplies | Rubriques acquises d'abord, « Encore à aborder » cliquable, icône d'origine discrète, crayon de modification | E2E « Traçabilité et correction » ; captures |
| Titres automatiques illisibles (« Calcul automatique du devis selon les règles de… ») | Titre « sujet · secteur » | E2E « Prêt à partager » (titre attendu) |
| Arbitrage confirmé deux fois (« C'est noté… J'ai remplacé… ») | Une seule formulation | Revue des captures |
| Bandeau de simulation en haut de conversation, bouton de fiche masqué par le contenu | Mention discrète sous la saisie ; bas de fiche opaque et séparé | Captures |
| Code d'interface en lignes de plusieurs centaines de caractères | Fonctions courtes, tables d'actions et de formulaires, droits centralisés | Relecture |

## Scénarios

| Scénario | Vérifié | Résultat |
|---|---|---|
| **A** · idée précise | Démarrage sans compte, projet repris sans être redéfini, changement d'avis annoncé, partage refusé avant maturité, récapitulatif en carte puis « Prêt à partager » | PASS |
| **B** · problème flou | Accueil poli, activité comprise, pistes en cartes adaptées, choix par bouton, boutons désactivés ensuite | PASS |
| **C** · solution inconnue | « Je ne sais pas » au moment de la solution → trois pistes comparées | PASS |
| **D** · changement d'avis | Remplacement annoncé, contradiction arbitrée (mobile 390 px) | PASS |
| **E** · interruption et reprise | Message « Bon retour » une seule fois par session ; annulation du dernier échange | PASS |
| **F** · publication | Compte demandé uniquement sur la page de partage, erreurs par champ et saisie conservée, projet rattaché, coordonnée bloquée, consentement obligatoire, trois intéressés, accepter / échanger / retenir / décliner, brouillon modifié invisible côté développeur | PASS |
| **G** · développeur | Compte de démonstration : candidatures et échange ouvert, prénom du porteur visible après acceptation, réponse ; inscription développeur depuis une fiche avec retour à la fiche, intérêt puis retrait ; profil public visible par le porteur | PASS |

## Comptes et droits

| Contrôle | Résultat |
|---|---|
| Inscription : nom, e-mail valide et unique (insensible à la casse), mot de passe de 8 caractères, compétences pour un développeur, conditions acceptées | PASS (unitaire et E2E) |
| Connexion : mauvais mot de passe refusé ; comptes de démonstration en un clic | PASS |
| Page protégée sans session → connexion avec motif → retour à la page demandée | PASS |
| Mauvais rôle (développeur sur « Mes projets ») → page « non disponible avec ce compte » | PASS |
| Un projet n'est accessible qu'à son propriétaire ; la déconnexion le referme ; un autre entrepreneur n'y accède pas | PASS (unitaire) |
| Le projet invité survit à une connexion développeur et se rattache au compte entrepreneur suivant | PASS (unitaire) |
| « Nouveau projet » sans compte : confirmation avant remplacement | PASS |
| Mon compte : nom, e-mail, profil public, notifications, mot de passe (actuel vérifié), déconnexion, suppression | PASS |
| Mot de passe oublié : lien simulé à usage unique, longueur vérifiée, e-mail prérempli à la connexion | PASS |
| Suppression d'un compte développeur : intérêts et échanges retirés ; reconnexion impossible | PASS |
| Plusieurs onglets : les changements d'un onglet sont relus par l'autre | PASS |
| Mes projets : deux projets, statut brouillon ou publié, réponses en attente (pastille) | PASS |

## Contrôles transverses

| Contrôle | Résultat |
|---|---|
| Une seule question par réponse ; vouvoiement sur toutes les réponses et pages parcourues | PASS (contrôle lexical, pas une relecture linguistique) |
| Pas de débordement horizontal : 320 px (accueil, développeurs, fiche, à propos, connexion, inscription, mot de passe, mes projets, compte, contacts), 390 px, 1366 px | PASS |
| Menu du compte utilisable à 320 px ; fiche en volet sur mobile | PASS |
| Clavier seul : saisie, envoi, annonce de la réponse | PASS |
| HTML saisi affiché comme texte ; adresse mal formée tolérée | PASS |
| Réinitialisation de la démonstration | PASS |
| Aucune erreur JavaScript ni console pendant toute la recette | PASS |

## Défauts trouvés et corrigés pendant ce lot

| Origine | Défaut | Correction |
|---|---|---|
| Captures | Icône de cadenas géante, bas de fiche masqué, titres illisibles, cadre de focus parasite, bandeau trop étroit sur mobile | Styles et titres corrigés |
| Recette | En-tête trop large à 390 px avec trois liens | Logo seul sous 480 px, libellés courts |
| Recette | Message d'erreur effacé sur une page de connexion atteinte par redirection | Réinitialisation des formulaires basée sur l'écran demandé |
| Recette | Bandeau d'information masqué juste après une navigation | Délai de protection |
| Recette | Écran affiché un instant en retard après navigation | Affichage immédiat via `history.pushState` |
| Recette | E-mail non prérempli après réinitialisation du mot de passe | Corrigé |
| Relecture indépendante | Projet invité perdu après une connexion développeur ou un « Nouveau projet » | Projet invité mémorisé à part, confirmation avant remplacement |
| Relecture indépendante | Deux onglets s'écrasant mutuellement | Relecture des données à chaque modification venant d'un autre onglet |

## Limites connues

- Comptes simulés : stockage local, empreinte de mot de passe non cryptographique, aucune vérification d'e-mail. **Ne jamais utiliser un vrai mot de passe.**
- Plusieurs onglets : la dernière écriture l'emporte si deux onglets modifient au même instant.
- Le compagnon reste un moteur à règles ; une même phrase peut nourrir deux rubriques ; un message d'un seul mot comme « excel » n'est pas compris.
- Les développeurs de démonstration se manifestent tous à la première publication.

## Non vérifié

Appareils réels iOS et Android, Safari et Firefox, lecteur d'écran réel, utilisateurs réels, notamment l'effet de la demande de compte au moment de publier sur le taux d'abandon.

## Captures

Régénérées par la recette : [accueil](../tests/captures/accueil.png), [accueil mobile](../tests/captures/accueil-mobile.png), [conversation](../tests/captures/conversation.png), [pistes](../tests/captures/pistes.png), [conversation mobile](../tests/captures/conversation-mobile.png), [fiche mobile](../tests/captures/fiche-mobile.png), [compte demandé à la publication](../tests/captures/compte-avant-publication.png), [développeurs intéressés](../tests/captures/developpeurs-interesses.png), [mes projets](../tests/captures/mes-projets.png), [mon compte](../tests/captures/mon-compte.png), [échange côté développeur](../tests/captures/echange-developpeur.png), [menu du compte mobile](../tests/captures/menu-compte-mobile.png).
