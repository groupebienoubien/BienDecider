# BienAIder · maquette interactive

BienAIder aide un entrepreneur à transformer une idée ou un problème en **projet clair, prêt à confier à un développeur**, puis à rencontrer ce développeur s'il le décide.

## Essayer

Ouvrez [index.html](./index.html) dans un navigateur récent. Aucune installation, aucun compte, aucun serveur.

1. Décrivez une idée ou un problème. Les amorces de l'accueil remplissent la saisie sans l'envoyer.
2. Répondez au compagnon : la fiche se construit à droite (ou via **Voir ma fiche** sur mobile). Chaque élément peut être corrigé et renvoie au message d'origine.
3. Quand le contenu est complet, validez le récapitulatif : le projet passe à **Prêt à partager**.
4. **Proposer à des développeurs** : relisez exactement ce qui sera partagé, choisissez le public, donnez votre consentement.
5. Comparez les développeurs intéressés, ouvrez un échange, retenez-en un ou déclinez.
6. Dans **Espace développeurs**, jouez le rôle d'un développeur : profil, intérêt, échange après accord.

## Réel, simulé, absent

| | |
|---|---|
| **Fonctionnel** | Conversation, fiche vivante, corrections, traçabilité, maturité, récapitulatif, annulation, reprise, publication avec consentement, décisions, messagerie. Sauvegarde dans ce navigateur. |
| **Simulé** | Le compagnon est un moteur à règles, **pas une IA**. Les trois développeurs intéressés et leurs réponses sont fictifs. Le rôle développeur partage le même navigateur, sans authentification. |
| **Absent** | Comptes, serveur, vraie mise en relation, pièces jointes, WhatsApp, tarifs et contrats. |

La détection de coordonnées repère les formats courants (e-mail, téléphone français, lien) ; ce n'est pas une anonymisation.

## Structure

```
index.html            point d'entrée (scripts classiques, espace de noms BA)
css/                  tokens · base · composants · écrans
js/core/util.js       utilitaires (échappement, repli des accents, typographie)
js/data/              lexique métier (secteurs, difficultés, pistes, questions) · données de démonstration
js/engine/            modèle et maturité · compréhension · politique de dialogue · adaptateur (point d'extension LLM)
js/state/             persistance locale · mise en relation
js/ui/                composants · écrans entrepreneur · écrans développeur · orchestration
assets/fonts/         Fraunces et Inter (licence OFL jointe)
tests/                banc moteur (node:test) · recette navigateur (Playwright) · captures
docs/                 vision, spécification UX, plan, décisions, recette, état du projet
```

Le moteur (`js/engine`) n'accède pas au DOM et ne reçoit ni profils ni publications. Pour brancher un LLM, implémenter un adaptateur respectant le contrat décrit dans [adapter.js](./js/engine/adapter.js), exécuté côté serveur.

## Tests

Depuis `maquette/` :

```
npm install          # une fois : playwright-core, sans téléchargement de navigateur
npm test             # banc moteur puis recette navigateur
npm run test:engine  # moteur seul, Node uniquement
npm run test:e2e     # navigateur : Edge ou Chrome installés, ou CHROMIUM_PATH
```

La recette régénère les captures de [tests/captures](./tests/captures).

## Pilotage

[Vision](./docs/PRODUCT_VISION.md) · [Spécification UX](./docs/UX_SPEC.md) · [Plan de build](./docs/BUILD_PLAN.md) · [Décisions](./docs/DECISIONS.md) · [Recette](./docs/QA_REPORT.md) · [État du projet](./docs/PROJECT_STATUS.md)
