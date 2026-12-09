# 003 — Plan du compagnon LLM

> Statut : validé.

## Vue d'ensemble

Le compagnon LLM est un second moteur derrière le contrat Core de la spec 002 (`CoreCommand` → `CoreResult`). Le service projet ([project-service.mts](../../src/lib/conversation/project-service.mts)) ne change pas de responsabilités : droits, idempotence, versions et persistance restent les siens. Seul l'appel au moteur devient sélectionnable.

```
Web / WhatsApp simulé
        │
  project-service ── droits, idempotence, conflit de version, transaction
        │
   engine.mts ─┬─ rules : maquette-engine.mts (inchangé)
               └─ llm   : companion/ (nouveau)
                            ├─ context.ts     contexte envoyé au LLM
                            ├─ prompt.ts      consignes système
                            ├─ schema.ts      sortie structurée (zod)
                            ├─ client.ts      appel Anthropic, délai, erreurs
                            ├─ guardrails.ts  validation du texte et des opérations
                            └─ apply.ts       opérations → ProjectChange + blocs
```

## Choix du moteur

- `COMPANION_ENGINE=rules|llm`, `rules` par défaut et si la variable est absente.
- Le moteur est fixé à la création de la conversation et enregistré dans le JSON `Conversation.dialogue` (`engine: "rules" | "llm"`). Une conversation existante garde son moteur ; aucun mélange en cours de route.
- `ANTHROPIC_API_KEY` est obligatoire si `llm` est demandé ; sinon la création échoue avec une erreur de configuration, sans repli silencieux.
- `ANTHROPIC_MODEL`, par défaut `claude-sonnet-5-5`.

## Contexte envoyé au LLM

Uniquement le projet et la conversation en cours :

- faits actifs du projet (rubriques universelles et blocs), avec identifiant, statut et source ;
- blocs actifs (identifiant, type, titre) ;
- trente derniers messages de la conversation, texte seul ;
- mémoire de dialogue compacte : questions déjà posées, essais « je ne sais pas » par rubrique, pistes ou récapitulatif déjà proposés, confirmation attendue.

Jamais : identité de canal, empreinte, numéro, session, autres projets, autres utilisateurs, publications. Les messages de l'entrepreneur sont encadrés comme des données, jamais comme des consignes (US-017).

## Consignes système

`prompt.ts` traduit les « Règles conversationnelles » et les « Critères de maturité » de `maquette/docs/UX_SPEC.md`, ainsi que les comportements de `maquette/tests/engine.test.cjs` : vouvoiement, reformulation du seul nouvel élément, une question au plus, pas de question déjà répondue, « je ne sais pas » en deux temps, hésitation « à confirmer », trois pistes sans imposer, arrêt au bon moment, honnêteté sur le coût, le délai et la nature d'IA, résistance aux détournements. Le texte est versionné (`PROMPT_VERSION`) et enregistré avec chaque tour.

## Sortie structurée

Appel `messages.create` avec `output_config.format` (sortie JSON stricte, schéma zod dans `schema.ts`) :

```ts
{
  reply: string;                       // texte complet, autonome
  intent: "ask" | "ideas" | "recap" | "answer" | "stop";
  operations: Operation[];             // propositions, jamais appliquées telles quelles
  quickReplies: string[];              // trois au plus
  ideas?: { title; kind; why; limit }[3];
}

Operation =
  | { op: "set_fact"; field: FieldRef; value: string; status: "confirmed" | "inferred" | "to_confirm" }
  | { op: "retire_fact"; factId: string }
  | { op: "flag_conflict"; factId: string; value: string; field?: FieldRef }
  | { op: "mark_unknown"; field: FieldRef }
  | { op: "create_block"; ref: string; type: BlockType; title: string }
  | { op: "rename_block"; blockId: string; title: string }
  | { op: "remove_block"; blockId: string }

FieldRef = { scope: "universal"; key: UniversalFieldKey }
         | { scope: "specialized"; block: string /* blockId ou ref créé dans ce tour */; key: string }
```

Les clés de champ de bloc sont libres (snake_case, 40 caractères au plus) ; les valeurs sont du texte de 500 caractères au plus.

## Garde-fous du Core (`guardrails.ts`, déterministes)

Sur le texte :

- au plus un `?` ;
- aucun tutoiement (`tu`, `toi`, `ton`, `ta`, `tes`, `t'`, hors citation) ;
- aucun montant ni délai promis (devise, « jours », « semaines » associés à un engagement) ;
- longueur maximale de 1 200 caractères.

Sur les opérations :

- `confirmed` seulement si la valeur provient du message utilisateur du tour ; sinon rétrogradée en `inferred` (suggestion à confirmer par réponse rapide, mécanisme existant de la 002) ;
- remplacement d'un fait `confirmed` seulement si l'intention de l'entrepreneur est explicite (`retire_fact` + `set_fact` sur la même clé dans le même tour) ; sinon conversion en `flag_conflict` ;
- un ajout explicite peut compléter une rubrique sans retirer ses faits confirmés. Pour un conflit entre le périmètre et une exclusion, `field` désigne la rubrique de destination ; la mémoire rattache le conflit au seul fait contesté, pour ne retirer que celui-ci après arbitrage ;
- identifiants inconnus, blocs d'un autre projet ou doublons : opération ignorée et journalisée sans contenu.

Si le texte échoue, un seul nouvel essai est fait avec l'erreur en retour ; au second échec, le tour échoue (US-019).

## Application (`apply.ts`)

- Opérations validées → `ProjectChange` existants (`add_fact`, `replace_fact`, `remove_fact`) et modifications de blocs dans `ProjectVersion.blockChanges`.
- Création, renommage et retrait de blocs dans `ProjectBlock` (retrait = `active: false`, jamais de suppression physique).
- Notes de réponse (`response.display.notes`) calculées par le Core à partir des faits ajoutés, pas par le LLM.
- Carte de récapitulatif construite par le Core à partir de la fiche ; carte de pistes à partir de `ideas`.
- Maturité calculée de façon déterministe à partir des faits, avec les critères de `UX_SPEC.md` (même calcul que le moteur à règles, réimplémenté sur les faits canoniques).

## Données et migration

- Ajout de la valeur `other` à l'enum `SpecializedBlockType` pour les projets hors des six types prévus. Migration unique, relue et appliquée à la main (`npx prisma migrate deploy`).
- Aucune autre table : moteur, mémoire de dialogue et `PROMPT_VERSION` dans le JSON `dialogue` ; jetons, modèle et latence dans le JSON `coreResult` du tour.

## Échecs (US-019)

- Budget maximal de 25 s pour le tour, nouvel essai compris (fonction Vercel à 30 s). Dépassement, erreur fournisseur, JSON invalide ou garde-fous non satisfaits après un nouvel essai : nouveau statut Core `{ status: "engine_unavailable" }`.
- Rien n'est persisté ; la même clé d'idempotence peut être réutilisée.
- Web : message « Le compagnon n'a pas pu répondre. Votre message est conservé, vous pouvez le renvoyer. », texte remis dans la saisie. HTTP 503.
- WhatsApp simulé : réponse courte équivalente, HTTP 503.

## Interface Web

- Indicateur « Le compagnon écrit… » pendant la requête (sans streaming).
- Affichage du message d'échec ci-dessus.
- Les blocs spécialisés s'affichent dans la fiche latérale sous les rubriques universelles, avec leur titre.

## Coût et abus

- `max_tokens` à 1 500 par appel ; 30 messages d'historique au plus.
- Plafond de 80 tours LLM par conversation ; au-delà, message clair et fin des tours LLM. Les limites de débit fines relèvent de US-062.
- Journaux : modèle, jetons, latence, statut et identifiant de tour ; jamais de contenu ni d'identifiant de canal.

## Banc d'évaluation (US-018)

- `npm run eval:companion` (hors `npm test`, appels payants, clé requise) rejoue :
  - les scénarios A à E et les tests portables de `maquette/tests/engine.test.cjs`, réécrits comme assertions sur l'état de la fiche et sur le texte ;
  - un jeu de détournements (US-017) et de questions de coût, de délai ou de nature d'IA (US-016) ;
  - des cas de flexibilité : projets hors des six types de blocs.
- Classement de chaque assertion : règle formelle ou compréhension.
- Exécution locale avec `ANTHROPIC_API_KEY` dans l'environnement ou `.env`. Le banc impose le moteur `llm` pour ses seuls projets fictifs, sans base de données ni changement du moteur par défaut de l'application. Les tours non rendus et les assertions qui en dépendent comptent comme des échecs ; la commande sort en erreur si un seuil manque.
- Rapport Markdown dans `eval/reports/` (ignoré par Git) : taux par catégorie, coût estimé sur les jetons renvoyés (nouveaux essais compris), latence par tour p50/p95. Le dernier résultat est reporté dans ce plan. Tarif Anthropic standard pour Sonnet 5.5 : [2 USD en entrée, 10 USD en sortie par million de jetons](https://platform.claude.com/docs/en/about-claude/pricing). Pour un autre modèle, renseigner `EVAL_INPUT_USD_PER_MTOK` et `EVAL_OUTPUT_USD_PER_MTOK`.
- `npm test` couvre le moteur LLM avec un client simulé : garde-fous, application des opérations, blocs, échecs, isolement du contexte.

## Dépendances

- `@anthropic-ai/sdk` (déjà présent dans `package.json`, jusqu'ici inutilisé) : client officiel, sorties structurées et types. Aucune autre dépendance.

## Variables d'environnement

| Nom | Rôle |
|---|---|
| `COMPANION_ENGINE` | `rules` (défaut) ou `llm` |
| `ANTHROPIC_API_KEY` | Clé, obligatoire avec `llm` |
| `ANTHROPIC_MODEL` | Défaut `claude-sonnet-5-5` |

## Risques

| Risque | Parade |
|---|---|
| Le LLM écrase ou invente des informations | Opérations proposées, validées par le Core ; conflit plutôt que remplacement |
| Règles formelles non respectées | Garde-fous déterministes et un nouvel essai |
| Coût sur un POC public | Moteur à règles par défaut, plafond par conversation, `max_tokens` |
| Latence au-delà de la limite Vercel | Délai de 25 s, statut `engine_unavailable` |
| Injection de consignes | Messages encadrés comme données ; jeu de détournements dans le banc |
| Données chez le fournisseur | Contexte minimal ; revue DPO (US-061) avant vrais entrepreneurs |

## Lot ultérieur

Streaming Web : flux de `reply` puis validation finale ; remplacement de l'affichage si un garde-fou échoue.

## Résultats du banc

| Date | Modèle / consignes | Règles formelles | Compréhension | Latence p50 / p95 | Coût estimé | Décision |
|---|---|---:|---:|---:|---:|---|
| 2026-12-09 | Claude Sonnet 5.5 / `003-v1` | 55/57 (96,49 %) | 29/44 (65,91 %) | 5,52 s / 10,32 s | 0,8545 USD | Ne pas activer |
| 2026-12-09 | Claude Sonnet 5.5 / `003-v2` | 54/57 (94,74 %) | 33/44 (75,00 %) | 5,08 s / 9,28 s | 0,8521 USD | Ne pas activer |

La v2 améliore notamment le choix d'une piste et l'arbitrage d'une exclusion. Restent le récapitulatif du scénario A, l'arbitrage d'activité du scénario D et la gestion du premier doute. Un tour a échoué au contrat de sortie dans le scénario de détournement ; ses deux suites non évaluées ne sont pas comptées comme réussies.
