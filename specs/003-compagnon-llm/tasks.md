# 003 — Tâches du compagnon LLM

> Statut : validées, développement en cours.

## A. Sélection du moteur

- [x] Ajouter `engine.mts` : choix `rules` / `llm` par `COMPANION_ENGINE`, moteur fixé dans `dialogue` à la création.
- [x] Ajouter le statut Core `engine_unavailable` et sa traduction Web (503) et WhatsApp simulé.
- [x] Documenter `COMPANION_ENGINE` et `ANTHROPIC_MODEL` dans `.env.example`.

## B. Moteur LLM

- [x] Construire le contexte minimal (faits, blocs, 30 messages, mémoire de dialogue) ; test d'isolement.
- [x] Écrire les consignes système versionnées à partir de `UX_SPEC.md`.
- [x] Définir le schéma de sortie zod et l'appel Anthropic avec délai, `max_tokens` et erreurs typées.
- [x] Écrire les garde-fous du texte et des opérations, avec un nouvel essai.
- [x] Appliquer les opérations en `ProjectChange`, notes, cartes et maturité déterministe.

## C. Blocs spécialisés

- [x] Migration : valeur `other` dans `SpecializedBlockType`.
- [x] Créer, renommer et retirer des blocs, versionnés dans `ProjectVersion.blockChanges` ; tests (reprend la tâche reportée de la 002).
- [x] Afficher les blocs dans la fiche Web.

## D. Web

- [x] Indicateur « Le compagnon écrit… » dans l'espace de conversation.
- [x] Message d'échec et texte conservé dans la saisie de conversation.
- [ ] Étendre ces états à l'envoi du premier message depuis l'accueil.

## E. Banc d'évaluation

- [x] Réécrire les scénarios A à E et les tests portables de la maquette en assertions sur la fiche et le texte.
- [x] Ajouter les jeux détournement, honnêteté et flexibilité.
- [x] Script `npm run eval:companion` et rapport (taux, coût, latence).
- [ ] Exécuter le banc, reporter les résultats dans `plan.md`, itérer sur les consignes jusqu'aux seuils.

## F. Recette et livraison

- [ ] `npm run lint`, `npm test`, `npm run build`.
- [ ] Migration relue et appliquée à la main en production.
- [ ] Seuils atteints : le porteur peut activer `COMPANION_ENGINE=llm` sur Vercel.

## G. Lot ultérieur

- [ ] Streaming Web.

## Checkpoint d'intégration 003

Le socle technique et le banc sont intégrés séparément de 004. Les seuils de la
section E ne sont pas atteints (résultats dans `plan.md`) : aucune activation LLM
ni application de migration en production à ce checkpoint. Le moteur `rules`
reste le choix par défaut. Les vérifications locales sans base PostgreSQL
ignorent explicitement les tests d'intégration ; elles ne valent pas recette
de production.
