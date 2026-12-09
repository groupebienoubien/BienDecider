# Specs

Une fonctionnalité = un dossier `NNN-nom/` contenant, dans l'ordre :

1. `spec.md` : le quoi et le pourquoi, critères d'acceptation, sans technique.
2. `plan.md` : le comment (modèles, routes, composants, risques, dépendances justifiées).
3. `tasks.md` : checklist ordonnée, une case cochée = une vérification locale + un commit.

Pas de code sans `spec.md` validée. Si le code diverge, la spec est mise à jour d'abord.

## Documents transverses

- [constitution.md](constitution.md) : principes non négociables.
- [BACKLOG.md](BACKLOG.md) : user stories, numérotation et ordre de déroulé.

## Index

| Spec | Sujet | Statut | Fichiers |
|---|---|---|---|
| 000 | Socle | Terminée | [spec](000-socle/spec.md) · [plan](000-socle/plan.md) · [tâches](000-socle/tasks.md) |
| 001 | Fondations et accueil | Livrée | [spec](001-fondations-accueil/spec.md) · [plan](001-fondations-accueil/plan.md) · [tâches](001-fondations-accueil/tasks.md) |
| 001b | Espace de travail : conversation et fiche vivante | Livrée et recettée ; migration appliquée | [spec](001b-espace-de-travail/spec.md) · [plan](001b-espace-de-travail/plan.md) · [tâches](001b-espace-de-travail/tasks.md) |
| 002 | Socle multicanal | Simulation livrée, cron vérifié ; Meta hors périmètre | [spec](002-socle-multicanal/spec.md) · [plan](002-socle-multicanal/plan.md) · [tâches](002-socle-multicanal/tasks.md) |
| 003 | Compagnon LLM | Livré, banc validé ; activation LLM manuelle | [spec](003-compagnon-llm/spec.md) · [plan](003-compagnon-llm/plan.md) · [tâches](003-compagnon-llm/tasks.md) |
| 003b | Compagnon adaptatif et conversation fluide | Livrée ; mise en service acceptée, sans rapport complet du banc 003b | [spec](003b-compagnon-adaptatif/spec.md) · [plan](003b-compagnon-adaptatif/plan.md) · [tâches](003b-compagnon-adaptatif/tasks.md) |
| 004 | Comptes et « Mes projets » | Lots A et B simulé livrés et recettés ; migrations appliquées | [spec](004-comptes/spec.md) · [plan](004-comptes/plan.md) · [tâches](004-comptes/tasks.md) |
| 005 | Partage et publication | Livrée ; migration appliquée | [spec](005-partage-publication/spec.md) · [plan](005-partage-publication/plan.md) · [tâches](005-partage-publication/tasks.md) |
| 006 | Développeurs et mise en relation | Livrée ; recette confirmée par le porteur | [spec](006-developpeurs-mise-en-relation/spec.md) · [plan](006-developpeurs-mise-en-relation/plan.md) · [tâches](006-developpeurs-mise-en-relation/tasks.md) |
| 007 | Qualité transverse — ouverture du pilote Web | Spec validée par le porteur ; DPO/Legal en attente avant tout cas réel | [spec](007-qualite-transverse/spec.md) · [plan](007-qualite-transverse/plan.md) · [tâches](007-qualite-transverse/tasks.md) |
| 008 | Ajustements de l'accueil (suite du cahier de rework V2) | Livrée ; E2E accueil verts (ordinateur et mobile) | [spec](008-ajustements-accueil/spec.md) · [plan](008-ajustements-accueil/plan.md) · [tâches](008-ajustements-accueil/tasks.md) |
| 009 | Pièces jointes : idées, profils et échanges | Livrée ; migration à appliquer à la main | [spec](009-pieces-jointes/spec.md) · [plan](009-pieces-jointes/plan.md) · [tâches](009-pieces-jointes/tasks.md) |
| 010 | Dossier développeur et conformité de la mise en relation | Implémentée et vérifiée en local ; ouverture MVP à préparer | [spec](010-conformite-developpeurs/spec.md) · [plan](010-conformite-developpeurs/plan.md) · [tâches](010-conformite-developpeurs/tasks.md) |
| 011 | Compte administrateur et monitoring | Livrée ; migration appliquée en production | [spec](011-monitoring-admin/spec.md) · [plan](011-monitoring-admin/plan.md) · [tâches](011-monitoring-admin/tasks.md) |
| 012 | Mon compte par onglets | Implémentée et vérifiée en local | [spec](012-compte-onglets/spec.md) · [plan](012-compte-onglets/plan.md) · [tâches](012-compte-onglets/tasks.md) |

Mettre ce tableau à jour quand un statut change.
