# Décisions · BienDecider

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
| D14 | Pistes en trois niveaux (sans développement, outil existant, sur mesure) | Proposer d'emblée un développement | BienDecider ne doit pas imposer une solution technique ; un entrepreneur peut repartir sans développeur. |
| D15 | Les corrections faites dans la fiche conservent la validation du récapitulatif | Revalidation systématique | L'entrepreneur qui corrige lui-même valide de fait. Une information apportée en conversation, elle, invalide le récapitulatif. |
| D16 | Navigation par ancre (`#/conversation`, `#/partager`…) | État en mémoire uniquement | Le bouton Retour du navigateur fonctionne ; les écrans sont adressables pour les tests. |
| D17 | Les formulations du porteur sont conservées telles quelles dans le brief, présentées comme « formulations du porteur » ; seul le titre est neutralisé (« mon club » → « le club ») | Réécrire à la troisième personne | Une réécriture automatique partielle produirait des phrases fausses. |
| D18 | **Compte entrepreneur demandé uniquement à la publication**, sur la page de partage, sans la quitter ; le projet invité est rattaché au compte | Inscription en entrée de parcours | Demande explicite du porteur : ne pas décourager avant que le projet existe. Le compte devient utile au moment où il faut recevoir des réponses. |
| D19 | **Un compte = un rôle** (entrepreneur ou développeur) | Compte unique à double casquette | Parcours, navigation et droits plus simples à comprendre ; un double rôle reste possible plus tard avec deux comptes. |
| D20 | Comptes de démonstration (Camille, Inès, Théo, studio) en un clic sur la page de connexion, mot de passe commun affiché | Démonstration sans comptes préremplis | Permet de jouer les deux côtés d'une mise en relation en quelques secondes ; signalé « Compte de démonstration » partout. |
| D21 | Stockage local en guise de serveur (comptes, sessions, projets) ; empreinte de mot de passe non cryptographique ; lien de réinitialisation affiché à l'écran | Chiffrement côté navigateur, faux envoi d'e-mail | Une démonstration ne doit pas donner l'illusion de sécurité ; tout est explicitement signalé comme non sécurisé. Production : backend, hachage robuste, e-mails réels. |
| D22 | Plusieurs projets par entrepreneur (« Mes projets ») ; un brouillon vide n'est enregistré qu'au premier message | Un seul projet par navigateur | Indispensable dès qu'il y a des comptes ; évite les projets fantômes. |
| D23 | Ce qui a été compris s'affiche dans un encadré séparé de la question ; pistes et récapitulatif en cartes | Reformulation intégrée au texte | Audit de lisibilité : les réponses mêlaient constat et question et devenaient des pavés. |
| D24 | Titre automatique « sujet · secteur » issu du lexique | Première phrase du périmètre | Les titres dérivés des phrases de l'utilisateur étaient longs et peu parlants. |
| D25 | Navigation par `history.pushState` avec affichage immédiat ; le bouton Précédent reste géré | Changement d'ancre asynchrone | Pas d'écran intermédiaire, comportement déterministe. |
| D26 | Le prénom du porteur n'est révélé au développeur qu'après acceptation de l'échange | Identité visible dès la publication | Protège l'entrepreneur tant qu'il n'a pas choisi d'échanger. |
| D27 | Le socle WhatsApp sera préparé comme **frontière de canal d'un monolithe modulaire**, pas comme quatrième service déployable | Quatre services dès le MVP | La spec 002 exige l'indépendance du Core, de l'adaptateur Web et de la persistance sans multiplier les déploiements et la complexité opérationnelle. |
| D28 | Le moteur conversationnel devient une API de domaine ; le code d'interface n'est plus l'autorité métier | Porter directement l'objet mutable de la maquette dans WhatsApp | Les faits, versions, consentements et droits doivent rester identiques sur tous les canaux. |
| D29 | Le numéro WhatsApp est une identité de canal, jamais un accès implicite à un compte | Fusion automatique par numéro | Un rattachement explicite, expirant et révocable protège les propriétaires et évite les rapprochements accidentels. |
| D30 | Conversation WhatsApp invitée possible ; messages proactifs interdits au MVP ; conservation de 7 jours si non rattachée | Forcer un compte à la première phrase ou envoyer des relances | Les frictions sont repoussées au moment où le lien de compte est utile, tout en limitant l'usage de données. Retention à revoir avec DPO/Legal. |
| D31 | Connecteur simulé texte + réponses rapides avant toute configuration Meta | Webhook Meta dès le premier lot | La continuité multicanale et l'idempotence peuvent être testées sans dépendance, secret ni compte opérateur. |

## Décisions ouvertes (hors maquette)

Réseau restreint ou candidatures ouvertes ; qualification déclarée ou vérifiée des développeurs ; anonymisation et visibilité avant accord ; modèle économique ; responsabilités contractuelles et modération ; choix et évaluation d'un LLM (qualité, coût, hébergement des données) ; canal WhatsApp.
