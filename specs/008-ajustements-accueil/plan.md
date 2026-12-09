# 008 — Plan

## Fichiers touchés
- `src/lib/conversation/web-presentation.mts` : liste `homeStarters` et fonction pure `applyStarter(text, starter)`. Elle retire une amorce déjà présente en tête du texte, puis préfixe la nouvelle amorce au texte restant. Tests unitaires dans `web-presentation.test.mts`.
- `src/app/home-experience.tsx` :
  - les amorces utilisent `applyStarter` ;
  - le brouillon est écrit dans `sessionStorage` (clé `bienaider.home-draft`) à chaque saisie ou amorce, lu au rendu tant que la personne n'a rien modifié, puis effacé après un envoi réussi, juste avant la redirection. Tous les accès sont dans un `try/catch`, car le stockage peut être désactivé. Aucune requête réseau n'est ajoutée.
- `src/app/home-demo.tsx` : l'étape active est soulignée (`aria-pressed:underline`). Le soulignement reste visible en mode contraste élevé, où les fonds disparaissent.
- `src/app/layout.tsx` : titre « De votre idée à un projet clair » et description sans promesse de réalisation.
- `tests/e2e/workspace.spec.ts` : scénario « amorce non destructive + brouillon après rechargement ».
- US-085 : retrait de l'eyebrow et des deux paragraphes explicatifs ; le texte validé est affiché sous le champ et les amorces. Le test E2E vérifie le nouveau texte et l'absence des anciens libellés.
- US-086 : déplacer l'accroche révisée sous le titre principal dans `home-experience.tsx`. Remplacer le lien « Ce qui est réel » par un accès à `/developpeurs` dans `SiteHeader`, hors espace de travail et uniquement pour les invités et les développeurs. Conserver la navigation existante de l'espace de travail, hors suppression du lien obsolète, et ne pas modifier l'accès direct à `/developpeurs`.
- US-086 : ajouter `/mentions-legales`, `/confidentialite` et `/cgu` avec une présentation commune et des liens dans `site-footer.tsx`. Rediriger `/a-propos` vers `/confidentialite`. Les textes sont provisoires ; aucune modification du traitement des données ni validation juridique.
- US-086 : tester l'accroche avant le champ et dans le premier écran, la navigation au clavier, l'accès à l'espace développeurs et aux trois pages, la redirection et l'absence de débordement à 320 px.

## Choix
- `sessionStorage` plutôt que `localStorage` : c'est la décision du porteur. Le brouillon reste limité à l'onglet et disparaît à sa fermeture.
- Le brouillon est lu avec `useSyncExternalStore`, qui renvoie une chaîne vide côté serveur. On évite ainsi un écart d'hydratation et un `setState` dans un effet, interdit par la règle `react-hooks/set-state-in-effect`.

## Dépendances
Aucune.

## Risques
- Un brouillon restauré peut surprendre si la personne avait oublié son texte. C'est acceptable : le texte est visible, modifiable et limité à l'onglet.
