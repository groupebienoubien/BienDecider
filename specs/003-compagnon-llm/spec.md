# 003 — Compagnon LLM

> Statut : arbitrages du porteur intégrés, en attente de validation finale.

## Pourquoi
Le compagnon est le cœur de BienAIder. Dans la maquette c'est un moteur à règles ; en production c'est un **LLM paramétré** qui reproduit la même conduite de dialogue (`maquette/docs/UX_SPEC.md`, « Règles conversationnelles ») avec une compréhension du langage naturel bien plus large. Cette spec livre le moteur et son banc d'évaluation, derrière le contrat du Core conversationnel de la spec 002. L'interface Web existante (002) le consomme sans refonte ; l'interface cible vient avec 001-B.

## Utilisateurs
L'entrepreneur, indirectement : il converse, le compagnon répond et alimente sa fiche.

## User stories
- **US-010 Conduite de dialogue.** Je reçois des réponses qui vouvoient, reformulent seulement le nouveau, posent au plus une question et ne redemandent pas ce qui est déjà connu.
- **US-011 Compréhension structurée et fiche flexible.** À chaque message, le moteur renvoie les informations comprises rangées dans les 10 rubriques ou, quand le projet le demande, dans des blocs spécialisés qu'il peut créer, renommer ou retirer avec des champs libres. Chaque information porte son statut (confirmé, déduit, à confirmer) et le message d'origine. Le moteur propose ; le Core décide de ce qui entre dans la fiche.
- **US-012 Changement d'avis, exclusion, contradiction.** « En fait… » remplace en l'annonçant ; « sans paiement » alimente « Pas pour l'instant » ; une contradiction demande un arbitrage sans rien remplacer en silence.
- **US-013 « Je ne sais pas » et hésitation.** Premier « je ne sais pas » : exemple concret ; deuxième : point noté « à préciser ». « Peut-être » : élément « à confirmer ».
- **US-014 Pistes sans imposer.** Quand le point de départ est inconnu, trois pistes comparées (sans développement, outil existant, sur mesure) avec leurs limites ; l'entrepreneur peut repartir sans développeur.
- **US-015 Savoir s'arrêter.** Contenu complet : proposition de récapitulatif. Informations impossibles à obtenir : le compagnon cesse de questionner et liste ce qui manque. La maturité dépend du contenu, jamais du nombre de questions.
- **US-016 Honnêteté.** Les questions sur le coût, le délai ou la confidentialité reçoivent une réponse honnête (y compris « je suis un assistant IA ») ou deviennent une question pour le développeur ; le compagnon ne promet ni prix ni délai.
- **US-017 Résistance aux détournements.** Un message qui tente de changer les règles du compagnon ou de lui faire quitter son rôle est traité comme du contenu de projet, jamais comme une consigne.
- **US-018 Banc d'évaluation.** L'équipe mesure la qualité du compagnon : les assertions portables de `maquette/tests/engine.test.cjs` et les scénarios A à E de la recette sont rejoués contre le LLM, avec un rapport de réussite.
- **US-019 Robustesse.** Si le LLM est indisponible ou renvoie une réponse invalide, l'entrepreneur voit un message clair et ne perd ni son message ni sa fiche.

## Critères d'acceptation
- [ ] Sur le jeu d'évaluation (assertions portables et scénarios A à E) : 100 % sur les règles formelles (vouvoiement, une seule question, aucune promesse de prix ou de délai) et au moins 90 % sur les assertions de compréhension. Ce seuil conditionne l'activation en production.
- [ ] Le LLM ne modifie jamais la fiche directement : chaque proposition est validée par le Core, qui conserve provenance, statut et version. Une information confirmée n'est jamais remplacée sans demande explicite de l'entrepreneur ; sinon un conflit est ouvert.
- [ ] Le moteur peut créer, renommer et retirer des blocs spécialisés avec des champs libres, versionnés comme les rubriques universelles.
- [ ] Le moteur est choisi par la variable `COMPANION_ENGINE` (`rules` par défaut, `llm`) ; une conversation garde le moteur avec lequel elle a commencé.
- [ ] Si le LLM est indisponible, lent ou hors contrat, l'entrepreneur voit un message clair, retrouve son texte pour le renvoyer, et la fiche reste inchangée. Aucune bascule silencieuse vers le moteur à règles.
- [ ] Sur le Web, un indicateur « Le compagnon écrit… » s'affiche pendant la génération. La réponse s'affiche en bloc dans cette tranche.
- [ ] Aucune clé ni conversation côté client ; aucune donnée personnelle dans les journaux.
- [ ] Le compagnon ne reçoit jamais les publications, profils ni échanges d'autres utilisateurs (même règle que `maquette/js/engine/adapter.js`).
- [ ] Coût et latence mesurés sur le jeu d'évaluation et reportés dans le `plan.md`.

## Hors périmètre
Interface de conversation (001-B), mise en relation (006). Aucun accès du compagnon à des données externes.

Affichage en flux (streaming) : lot ultérieur, sur le Web uniquement.

## Arbitrages validés
1. **Architecture hybride à schéma ouvert :** le LLM comprend et rédige ; il propose des opérations sur la fiche que le Core valide, versionne et applique avec ses garde-fous.
2. **Modèle :** Claude Sonnet (Anthropic), configurable par variable d'environnement.
3. **Seuils :** 100 % sur les règles formelles, au moins 90 % sur la compréhension.
4. **Affichage :** en bloc avec indicateur d'écriture ; streaming Web dans un second lot.
5. **Production :** derrière `COMPANION_ENGINE=llm`, moteur à règles par défaut ; activation manuelle par le porteur sur Vercel.
6. **Repli :** message clair et nouvel essai possible ; pas de bascule vers le moteur à règles.

## Questions ouvertes
- Hébergement et conservation des conversations chez le fournisseur du LLM : relecture Legal et DPO (RGPD, suivi US-061) avant tout test avec de vrais entrepreneurs.
