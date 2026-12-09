# BienDecider · maquette interactive

BienDecider aide un entrepreneur à transformer une idée ou un problème en **projet clair, prêt à confier à un développeur**, puis à rencontrer ce développeur s'il le décide.

## Essayer

Ouvrez [index.html](./index.html) dans un navigateur récent. Aucune installation, aucun serveur.

**Côté entrepreneur, sans compte au départ**
1. Décrivez une idée ou un problème. La fiche se construit à droite (ou via **Voir ma fiche** sur mobile) ; chaque élément noté s'affiche aussi dans la conversation.
2. Validez le récapitulatif : le projet passe à **Prêt à partager**.
3. **Proposer à des développeurs** : c'est seulement ici qu'un compte est demandé. Le projet y est rattaché, puis vous publiez.
4. Comparez les développeurs intéressés, acceptez un échange, retenez-en un ou déclinez. Retrouvez tout dans **Mes projets** et **Mon compte**.

**Côté développeur**
- Consultez les projets sans compte ; créez un compte développeur pour vous manifester, puis suivez vos échanges dans **Mes échanges**.

**Comptes de démonstration** (page de connexion, un clic, mot de passe `demo1234`) : Camille (entrepreneuse, un projet publié), Inès et Théo (développeurs). La page « Ce qui est réel, ce qui est simulé » permet de réinitialiser la démonstration.

## Réel, simulé, absent

| | |
|---|---|
| **Fonctionnel** | Conversation, fiche vivante, corrections, traçabilité, maturité, récapitulatif, annulation, reprise, plusieurs projets, inscription, connexion, déconnexion, mot de passe oublié, réglages du compte, profil public développeur, publication avec consentement, décisions, messagerie, droits d'accès par rôle. |
| **Simulé** | Le compagnon est un moteur à règles, **pas une IA**. Comptes et projets sont stockés dans ce navigateur, **sans serveur ni sécurité réelle** (empreinte de mot de passe non cryptographique). Le lien de réinitialisation s'affiche à l'écran au lieu d'un e-mail. Les comptes de démonstration répondent une fois automatiquement. |
| **Absent** | Serveur, vraie mise en relation, e-mails, pièces jointes, paiement, contrats, WhatsApp. |

## Structure

```
index.html            point d'entrée (scripts classiques, espace de noms BA)
css/                  tokens · base · composants · écrans
js/core/util.js       utilitaires (échappement, repli des accents, typographie)
js/data/              lexique métier · données et comptes de démonstration
js/engine/            modèle et maturité · compréhension · politique de dialogue · adaptateur (point d'extension LLM)
js/state/             store (stockage local faisant office de serveur) · auth (comptes, sessions) · matching (mise en relation)
js/ui/                composants · écrans entrepreneur · écrans développeur · écrans de compte · orchestration (routes, droits, formulaires)
assets/fonts/         Fraunces et Inter (licence OFL jointe)
tests/                tests unitaires moteur et comptes (node:test) · recette navigateur (Playwright) · captures
docs/                 vision, spécification UX, plan, décisions, recette, état du projet
```

Le moteur (`js/engine`) n'accède ni au DOM ni aux comptes. Les droits d'accès sont centralisés dans `BA.store.canAccess` et dans la table `ACCESS` de [app.js](./js/ui/app.js) ; en production, ils devront être appliqués côté serveur.

## Tests

Depuis `maquette/` :

```
npm install          # une fois : playwright-core, sans téléchargement de navigateur
npm test             # tests unitaires puis recette navigateur
npm run test:engine  # moteur et comptes, Node uniquement
npm run test:e2e     # navigateur : Edge ou Chrome installés, ou CHROMIUM_PATH
```

La recette régénère les captures de [tests/captures](./tests/captures).

## Pilotage

[Vision](./docs/PRODUCT_VISION.md) · [Spécification UX](./docs/UX_SPEC.md) · [Plan de build](./docs/BUILD_PLAN.md) · [Décisions](./docs/DECISIONS.md) · [Recette](./docs/QA_REPORT.md) · [État du projet](./docs/PROJECT_STATUS.md)
