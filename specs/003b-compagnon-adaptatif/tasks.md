# 003b — Tâches

> Statut : livrée ; mise en service acceptée par le porteur.

- [x] Spec, plan et tâches ; index des specs.
- [x] Core : preuve tolérante aux fautes, boutons limités au dernier tour, décisions depuis la fiche, reprise de la question, maturité avec déductions ; tests.
- [x] Core : récapitulatif ordonné en sections, contrôles souples (note recopiée, même formule, récapitulatif incohérent) ; tests.
- [x] Consignes `003b-v1`.
- [x] Web : message immédiat, indicateur animé, défilement doux, séparateurs copiables, sections et bouton « Copier », décisions dans la fiche.
- [x] Consignes `003b-v2` : rubriques universelles toujours remplies, une valeur par activité, ordre des questions, ajout ≠ conflit, pas de récapitulatif sur un conflit, fautes de frappe corrigées ; tests.
- [x] Banc : scénario F « Restaurant et coaching » ajouté ; A, C et F passent en trace ciblée.
- [x] Vérifications `npm run lint`, `npm test`, `npm run build` ; push `main` ; déploiement Vercel vérifié.
- [x] Mise en service acceptée par le porteur le 9 décembre 2026, qui confirme le rétablissement du crédit Anthropic et ne demande pas de nouvelle exécution du banc.
- [x] Corriger la confirmation « Oui, c'est bon », conserver le récapitulatif en attente sans changement, proposer une validation explicite et permettre la reprise des anciens projets bloqués ; tests de non-régression.

Vérifications du correctif de validation : lint et build isolé réussis ; 86 tests réussis, 18 intégrations ignorées faute de base PostgreSQL locale jetable. Les confirmations courantes et le bouton valident sans appel au modèle ; un ancien état perdu représente d'abord une carte et exige sa confirmation. Un ajout, une réserve ou une question ne vaut pas validation.

Aucun rapport complet aux seuils n'a été produit pour 003b. L'acceptation porte sur la mise en service, pas sur une mesure des seuils.
