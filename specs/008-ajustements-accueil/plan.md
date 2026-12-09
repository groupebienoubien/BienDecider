# 008 — Plan

## Fichiers touchés
- `src/lib/conversation/web-presentation.mts` : liste `homeStarters` et fonction pure `applyStarter(text, starter)`. Elle retire une amorce déjà présente en tête du texte, puis préfixe la nouvelle amorce au texte restant. Tests unitaires dans `web-presentation.test.mts`.
- `src/app/home-experience.tsx` :
  - les amorces utilisent `applyStarter` ;
  - le brouillon est écrit dans `sessionStorage` (clé `bienaider.home-draft`) à chaque saisie ou amorce, relu au montage si la saisie est vide, puis effacé après un envoi réussi, juste avant la redirection. Tous les accès sont dans un `try/catch`, car le stockage peut être désactivé. Aucune requête réseau n'est ajoutée.
- `src/app/home-demo.tsx` : l'étape active est soulignée (`aria-pressed:underline`). Le soulignement reste visible en mode contraste élevé, où les fonds disparaissent.
- `src/app/layout.tsx` : titre « De votre idée à un projet clair » et description sans promesse de réalisation.
- `tests/e2e/workspace.spec.ts` : scénario « amorce non destructive + brouillon après rechargement ».

## Choix
- `sessionStorage` plutôt que `localStorage` : c'est la décision du porteur. Le brouillon reste limité à l'onglet et disparaît à sa fermeture.
- Le brouillon est relu dans un effet après l'hydratation, et non dans l'état initial. On évite ainsi un écart entre le rendu serveur et le rendu client.

## Dépendances
Aucune.

## Risques
- Un brouillon restauré peut surprendre si la personne avait oublié son texte. C'est acceptable : le texte est visible, modifiable et limité à l'onglet.
