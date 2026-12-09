# Backlog · BienDecider (fidèle à la maquette)

Référence : `maquette/` (parcours, `docs/UX_SPEC.md`, `docs/DECISIONS.md`). Chaque spec devient un dossier `specs/NNN-nom/` (spec → plan → tâches).

Principe directeur : **le comportement et l'aspect de la maquette font foi.** Le seul écart voulu côté produit est le compagnon : un **LLM paramétré** remplace le moteur à règles. Les règles de dialogue de la maquette sont son cahier des charges, ses tests et scénarios sont son jeu d'évaluation.

## Numérotation et ordre de déroulé

| Spec | Thème | État | Dépend de |
|---|---|---|---|
| 001 | Fondations et accueil (`specs/001-fondations-accueil/`) | Livrée | — |
| 001b | Espace de travail : conversation et fiche vivante (`specs/001b-espace-de-travail/`) | Livrée et recettée | 002, 003 |
| 002 | Socle multicanal (contrat Core, persistance, canaux) | Simulation livrée ; Meta hors périmètre | — |
| 003 | Compagnon LLM | Livrée ; banc 003 validé | 002 |
| 003b | Compagnon adaptatif et conversation fluide | Livrée ; mise en service acceptée, sans rapport complet du banc 003b | 003, 001b |
| 004 | Comptes et « Mes projets » (`specs/004-comptes/`) | Livrée, rattachement WhatsApp simulé | 002, 001b |
| 005 | Partage et publication (`specs/005-partage-publication/`) | Livrée ; migration appliquée | 001b, 004 |
| 006 | Développeurs et mise en relation (`specs/006-developpeurs-mise-en-relation/`) | Livrée ; recette confirmée par le porteur | 004, 005 |
| 007 | Qualité transverse | À rédiger | toutes |

Séquence proposée :
1. **001** Fondations et accueil (indépendant, premier déploiement visible).
2. **002** Core conversationnel et persistance (le plan 002 prévoit de porter ensuite la première tranche entrepreneur sur ce socle).
3. **003** Compagnon LLM branché derrière le Core, avec son banc d'évaluation.
4. **001b** Espace de travail : conversation et fiche vivante.
5. **004**, puis **005**, puis **006**, puis **007**.

Raison : le compagnon est le risque principal (qualité, coût, RGPD). Le mesurer sur un banc avant de construire l'interface autour de lui évite de redessiner l'écran de conversation.

## User stories

### 001 · Fondations et accueil
- **US-001** Identité visuelle : je retrouve le papier chaud, le vert forêt, Fraunces et Inter de la maquette sur toutes les pages. *(amorcé : tokens et polices déjà portés)*
- **US-002** Navigation : en-tête avec logo et liens selon le rôle, pied de page, lien « Aller au contenu », annonces vocales.
- **US-003** Accueil : promesse, saisie immédiate, trois amorces qui remplissent la saisie sans l'envoyer, mode d'emploi en trois étapes, aperçu de fiche, reprise du projet en cours.
- **US-004** Page « Ce qui est réel » : réécrite pour la production (le compagnon est une IA, ce que deviennent les données).
- **US-005** Responsive et accessibilité de base : pas de débordement à 320, 390 et 1366 px, focus visible, cibles de 44 px, mouvements réduits.

### 001b · Espace de travail : conversation et fiche vivante
- **US-020** Envoyer un message et lire la réponse : indicateur « BienDecider écrit », envoi bloqué pendant la réponse, annonce vocale, erreurs lisibles.
- **US-021** Réponse présentée comme la maquette : encadré « ajouté à votre fiche » séparé du texte, une seule question par réponse.
- **US-022** Fiche vivante : 10 rubriques, acquises d'abord, « Encore à aborder » cliquable ; panneau à droite sur ordinateur, volet « Voir ma fiche » sur mobile (Échap pour fermer).
- **US-023** Statuts et origine : confirmé, déduit, à confirmer ; l'icône d'origine mène au message source.
- **US-024** Correction directe dans la fiche (modifier, retirer) ; la validation du récapitulatif est conservée.
- **US-025** Pistes en trois niveaux en cartes (sans développement, outil existant, sur mesure) avec « Choisir ».
- **US-026** Arbitrage : changement d'avis et contradiction annoncés, rien remplacé en silence.
- **US-027** Maturité en trois niveaux et récapitulatif en carte à valider ; toute nouvelle information apportée en conversation invalide la validation.
- **US-028** Annuler le dernier échange ; reprendre dans le fil Web sans encart supplémentaire ; renommer le projet.
- **US-029** Sauvegarde serveur du projet en invité (session anonyme) et reprise après fermeture du navigateur.

### 002 · Socle multicanal
Voir `specs/002-socle-multicanal/spec.md` (déjà rédigée). Le compagnon et l'interface Web s'y branchent.

### 003 · Compagnon LLM
Voir `specs/003-compagnon-llm/spec.md` (US-010 à US-019).

### 004 · Comptes et « Mes projets »
- **US-030** Inscription entrepreneur et développeur (champs, erreurs par champ, conditions acceptées).
- **US-031** Connexion, déconnexion, mot de passe oublié par e-mail réel ; page protégée → connexion → retour à la page demandée.
- **US-032** Le projet commencé en invité est rattaché au compte à la connexion ; un projet n'est accessible qu'à son propriétaire.
- **US-033** « Mes projets » : brouillon ou publié, pastille de réponses en attente, nouveau projet avec confirmation.
- **US-034** « Mon compte » : nom, e-mail, profil public, notifications, mot de passe, suppression du compte et de ses données.
- **US-035** Rôles et accès : liens d'en-tête selon le rôle, page « non disponible avec ce compte ».
- **US-036** (lot B) Rattacher WhatsApp (simulé) au compte par code à usage unique, révocable.

### 005 · Partage et publication
- **US-040** Aperçu exact de ce que lira le développeur (brief sans conversation ni identité).
- **US-041** Détection des coordonnées (e-mail, téléphone, lien, adresse) qui bloque la publication.
- **US-042** Choix privé, lien privé ou public ; consentement explicite obligatoire.
- **US-043** Publication refusée sans maturité « Prêt à partager » ni compte ; liste de contrôle des manques.
- **US-044** Modification après publication : brouillon privé, republication volontaire.

### 006 · Développeurs et mise en relation
- **US-050** Espace développeurs : fiches publiées, lecture du brief, inscription depuis une fiche avec retour.
- **US-051** Manifester son intérêt avec un message, le retirer.
- **US-052** Entrepreneur : comparer les intéressés, ouvrir un profil, accepter, échanger, retenir, décliner.
- **US-053** Échange après accord uniquement, dans les deux sens ; prénom du porteur visible après acceptation.
- **US-054** Profil développeur public.
- **US-055** Notifications e-mail selon les préférences.
- Retiré par rapport à la maquette : les trois développeurs fictifs (D6) n'existent pas en production.

### 007 · Qualité transverse
- **US-060** Accessibilité WCAG AA vérifiée (clavier, contrastes, lecteurs d'écran).
- **US-061** RGPD : mentions, durée de conservation des conversations, export et suppression ; relecture DPO et Legal.
- **US-062** Maîtrise du LLM : limites de débit, plafond de coût par session, journalisation sans données personnelles.
- **US-063** Sécurité : revue (authentification, autorisations, injection de prompt, XSS).
- **US-064** Recette de bout en bout reprenant les scénarios A à G de `maquette/docs/QA_REPORT.md`.

### 011 · Administration et monitoring
- **US-070** Compte administrateur par liste d'e-mails, page de monitoring en lecture seule.
- **US-071** Connexions (qui, quand), consommation de tokens par compte, projet et appel, santé du compagnon, activité, sécurité, exploitation.
- Reporté : solde de crédits Anthropic (aucune API ne l'expose ; estimation possible par solde relevé moins coûts de l'Admin API).

## Hors périmètre (comme la maquette)
Paiement, tarifs et contrats, modération. WhatsApp réel (Meta) : chantier séparé après 002.

## Décisions ouvertes
| Sujet | Spec |
|---|---|
| ~~Solution d'authentification~~ Tranché le 9 décembre : maison (e-mail, mot de passe `scrypt`, sessions en base) | 004 |
| ~~Fournisseur d'e-mail transactionnel~~ Réutiliser le relais SMTP déjà configuré, sans ouvrir de second service | 004, 006 |
| ~~Réseau restreint ou candidatures ouvertes~~ Tranché le 9 décembre : inscription ouverte, profil déclaratif signalé comme non vérifié | 006 |
| ~~Visibilité à la publication~~ Tranché le 9 décembre : privé, lien privé, public | 005 |
| Anonymisation : prénom révélé après acceptation (D26), secteur visible ; détection de coordonnées sans anonymisation automatique | 005 |
| Hébergement et conservation des conversations (Legal et DPO) | 002, 003, 007 |
