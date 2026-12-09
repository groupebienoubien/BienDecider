# 003 — Tâches du compagnon LLM

> Statut : en attente de validation, avec la spec et le plan.

## A. Sélection du moteur

- [ ] Ajouter `engine.mts` : choix `rules` / `llm` par `COMPANION_ENGINE`, moteur fixé dans `dialogue` à la création.
- [ ] Ajouter le statut Core `engine_unavailable` et sa traduction Web (503) et WhatsApp simulé.
- [ ] Documenter `COMPANION_ENGINE` et `ANTHROPIC_MODEL` dans `.env.example`.

## B. Moteur LLM

- [ ] Construire le contexte minimal (faits, blocs, 30 messages, mémoire de dialogue) ; test d'isolement.
- [ ] Écrire les consignes système versionnées à partir de `UX_SPEC.md`.
- [ ] Définir le schéma de sortie zod et l'appel Anthropic avec délai, `max_tokens` et erreurs typées.
- [ ] Écrire les garde-fous du texte et des opérations, avec un nouvel essai.
- [ ] Appliquer les opérations en `ProjectChange`, notes, cartes et maturité déterministe.

## C. Blocs spécialisés

- [ ] Migration : valeur `other` dans `SpecializedBlockType`.
- [ ] Créer, renommer et retirer des blocs, versionnés dans `ProjectVersion.blockChanges` ; tests (reprend la tâche reportée de la 002).
- [ ] Afficher les blocs dans la fiche Web.

## D. Web

- [ ] Indicateur « Le compagnon écrit… ».
- [ ] Message d'échec et texte remis dans la saisie.

## E. Banc d'évaluation

- [ ] Réécrire les scénarios A à E et les tests portables de la maquette en assertions sur la fiche et le texte.
- [ ] Ajouter les jeux détournement, honnêteté et flexibilité.
- [ ] Script `npm run eval:companion` et rapport (taux, coût, latence).
- [ ] Exécuter le banc, reporter les résultats dans `plan.md`, itérer sur les consignes jusqu'aux seuils.

## F. Recette et livraison

- [ ] `npm run lint`, `npm test`, `npm run build`.
- [ ] Migration relue et appliquée à la main en production.
- [ ] Seuils atteints : le porteur peut activer `COMPANION_ENGINE=llm` sur Vercel.

## G. Lot ultérieur

- [ ] Streaming Web.
