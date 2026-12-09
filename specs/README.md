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
| 001 | Parcours entrepreneur | Brouillon | [spec](001-parcours-entrepreneur/spec.md) |
| 002 | Socle multicanal | En cours | [spec](002-socle-multicanal/spec.md) · [plan](002-socle-multicanal/plan.md) · [tâches](002-socle-multicanal/tasks.md) |
| 003 | Compagnon LLM | Spec, plan et tâches à valider | [spec](003-compagnon-llm/spec.md) · [plan](003-compagnon-llm/plan.md) · [tâches](003-compagnon-llm/tasks.md) |
| 004 à 007 | Comptes, publication, développeurs, qualité | À rédiger | voir [BACKLOG.md](BACKLOG.md) |

Mettre ce tableau à jour quand un statut change.
