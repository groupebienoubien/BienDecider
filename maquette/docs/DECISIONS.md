# Décisions · BienAIder

Décisions structurantes, alternatives écartées et justification. Les décisions marquées **(arbitrage)** ont été validées par le porteur le 8 décembre 2026.

| # | Décision | Alternatives écartées | Justification |
|---|---|---|---|
| D1 | **Simulation à règles enrichie, étiquetée comme telle, avec adaptateur LLM prêt mais non branché** (arbitrage) | Brancher un LLM maintenant | Pas de clé API, de proxy serveur ni de coût dans une maquette ouverte en `file://`. L'interface `BA.conversation` est asynchrone et documentée pour accueillir un LLM côté serveur. |
| D2 | **Fiche vivante à côté de la conversation** (panneau sur ordinateur, volet sur mobile) (arbitrage) | Page « Mon projet » séparée | La synthèse doit être consultable sans quitter la conversation. |
| D3 | **Monter en gamme l'identité existante** (vert, papier, sérif) (arbitrage) | Nouvelle identité | Base déjà chaleureuse ; il manquait typographie, hiérarchie et finitions. |
| D4 | **Polices libres embarquées** : Fraunces (titres) et Inter (texte), sous-ensemble latin, ~107 Ko, licence OFL jointe (arbitrage) | Polices système | Rendu identique sur tous les systèmes ; fonctionne hors ligne. |
| D5 | **Ancien format local réinitialisé avec message** (arbitrage) | Migration v1 → v2 | Données de démonstration ; le modèle de projet a changé de nature (5 rubriques positionnelles → 10 rubriques avec provenance). |
| D6 | **Plusieurs développeurs simulés** à la première publication (arbitrage) | Un seul intérêt via le rôle local | Permet de démontrer la comparaison, le choix et le refus. |
| D7 | **`package.json` de test** avec `playwright-core` en dépendance de développement, navigateur installé détecté (arbitrage) | Installation ad hoc | Tests reproductibles par `npm test` sans téléchargement de navigateur. L'application elle-même n'a aucune dépendance. |
| D8 | **Documents de pilotage dans `maquette/docs/`** ; `tests/rapport.md` remplacé par `QA_REPORT.md` (arbitrage) | Racine du dépôt | Pas de documentation redondante. |
| D9 | Scripts classiques sous un espace de noms `BA`, un fichier par responsabilité | Modules ES, framework, outil de build | Les modules ES sont bloqués en `file://` ; aucun framework n'est justifié pour une maquette. |
| D10 | Réécriture du moteur et de l'interface plutôt qu'un découpage préalable à comportement constant (écart au lot 0 prévu) | Découper `app.js` puis le réécrire | Le moteur à cases positionnelles était le défaut central ; découper un code destiné à disparaître aurait doublé l'effort. Les fonctions validées de la V2 ont été reportées et retestées une par une. |
| D11 | Dix rubriques avec statut (confirmé, déduit, à confirmer) et lien vers le message d'origine | Cinq rubriques fixes | Traçabilité demandée ; distinguer ce qui est dit de ce qui est déduit. |
| D12 | Maturité en trois niveaux fondée sur le contenu + récapitulatif validé | Nombre de questions posées | Exigence explicite : un projet n'est jamais « prêt » parce qu'on a posé N questions. |
| D13 | Déduction implicitement confirmée au tour suivant si l'entrepreneur ne la contredit pas | Question de confirmation systématique | Évite des questions redondantes ; la déduction reste visible et corrigeable. |
| D14 | Pistes en trois niveaux (sans développement, outil existant, sur mesure) | Proposer d'emblée un développement | BienAIder ne doit pas imposer une solution technique ; un entrepreneur peut repartir sans développeur. |
| D15 | Les corrections faites dans la fiche conservent la validation du récapitulatif | Revalidation systématique | L'entrepreneur qui corrige lui-même valide de fait. Une information apportée en conversation, elle, invalide le récapitulatif. |
| D16 | Navigation par ancre (`#/conversation`, `#/partager`…) | État en mémoire uniquement | Le bouton Retour du navigateur fonctionne ; les écrans sont adressables pour les tests. |
| D17 | Les formulations du porteur sont conservées telles quelles dans le brief, présentées comme « formulations du porteur » ; seul le titre est neutralisé (« mon club » → « le club ») | Réécrire à la troisième personne | Une réécriture automatique partielle produirait des phrases fausses. |

## Décisions ouvertes (hors maquette)

Réseau restreint ou candidatures ouvertes ; qualification déclarée ou vérifiée des développeurs ; anonymisation et visibilité avant accord ; modèle économique ; responsabilités contractuelles et modération ; choix et évaluation d'un LLM (qualité, coût, hébergement des données) ; canal WhatsApp.
