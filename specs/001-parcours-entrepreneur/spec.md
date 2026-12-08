# 001 — Parcours entrepreneur (BROUILLON, à valider)

> Statut : brouillon rédigé à partir de la maquette. Aucun code applicatif avant validation (CLAUDE.md).

## Pourquoi
Un entrepreneur arrive avec une idée ou un problème flou et repart avec une fiche projet qu'un développeur extérieur comprend sans lire la conversation (maquette/docs/PRODUCT_VISION.md).

## Utilisateurs
Entrepreneur (avec ou sans idée précise). Les développeurs sont hors périmètre de cette spec (spec ultérieure).

## Périmètre proposé (première tranche)
1. Accueil : promesse, saisie immédiate, amorces, reprise du projet en cours.
2. Espace de travail : conversation + fiche vivante (10 rubriques, statuts confirmé / déduit / à confirmer, lien vers le message d'origine, édition sur place).
3. Maturité en 3 niveaux et récapitulatif à valider.
4. Sauvegarde du projet côté serveur.
5. Contrat de conversation indépendant du canal, préparé pour une reprise depuis WhatsApp sans coupler le moteur à l'interface Web.

Hors tranche : partage, mise en relation, espace développeurs, comptes complets (le projet est rattaché à une session anonyme tant qu'une spec comptes n'existe pas), webhook Meta et envoi WhatsApp réel.

## Critères d'acceptation
- [ ] Les écrans 1 à 3 correspondent à la maquette (parcours et règles de `UX_SPEC.md`).
- [ ] Le moteur de dialogue passe les assertions de `maquette/tests/engine.test.cjs`.
- [ ] Un projet est retrouvé après fermeture du navigateur.
- [ ] Aucune donnée personnelle de l'entrepreneur dans les logs ; aucun secret dans le dépôt.
- [ ] Navigation clavier, contrastes AA, aucun débordement à 320, 390 et 1366 px.
- [ ] Une conversation est adressée par identifiants de conversation et de projet indépendants de l'interface Web.
- [ ] Le moteur peut être exercé par un second canal simulé sans accéder au DOM.

## Questions ouvertes (à trancher avant `plan.md`)
- ~~Compagnon : moteur à règles ou LLM ?~~ Tranché : LLM paramétré (specs/003-compagnon-llm). Séquence et user stories : specs/BACKLOG.md.
- Identification de l'entrepreneur avant les comptes : cookie de session anonyme ?
- Hébergement et conservation des conversations (RGPD : à relire avec le DPO / Legal).
- Rattachement du futur canal WhatsApp à l'identité : voir `specs/002-socle-multicanal/spec.md`.
