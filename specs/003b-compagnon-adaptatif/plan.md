# 003b — Plan technique

> Découle de [spec.md](spec.md). Aucune migration, aucune nouvelle dépendance.

## Principe
L'adaptation passe par ce qui existe déjà : les **blocs spécialisés** (un bloc par activité ou offre, avec ses champs `public`, `objectif`, `reussite`, ou un bloc `site` avec ce que les visiteurs doivent pouvoir faire) et les **consignes**. Le Core ajoute des contrôles déterministes et un rendu plus souple. Le moteur à règles n'est pas modifié.

## Core (`src/lib/companion`, `src/lib/conversation/engine.mts`)
1. **Preuve tolérante** (`guardrails.ts`) : une valeur `confirmed` reste confirmée si elle figure dans le message, mot à mot ou avec fautes légères (pluriel, accord, distance d'édition ≤ 1 pour 5 lettres, mots de 3 lettres ou moins exacts). Corrige « d'autres resturateur » → suggestion.
2. **Boutons du dernier tour** (`engine.mts`) : `quickActions` ne porte plus que sur les faits ajoutés ou contestés au tour courant. Un conflit donne « Garder / Retenir » ; sinon la première suggestion donne « Confirmer / Rejeter » ; puis les réponses rapides du LLM, au plus 3 boutons au total. Aucun bouton de confirmation quand le récapitulatif est validé.
3. **Décisions sur la fiche** : une décision `confirm|reject|keep|replace:<factId>` reste acceptée pour tout fait actuellement dans le bon statut, même hors boutons affichés. La fiche Web affiche « Confirmer / Retirer » ou « Garder / Retenir » à côté des points en attente, sans encombrer le fil.
4. **Reprise après décision** : la réponse locale nomme la valeur (« J'ai retenu « … ». ») puis reprend la question du dernier message du compagnon, s'il en posait une.
5. **Récapitulatif adaptatif** (`apply.ts`) : rubriques universelles dans un ordre fixe et logique, rubriques vides absentes, puis une section par bloc actif (lignes portant `section`). `ResponseCard.recap.rows[].section?` est optionnel : contrat rétrocompatible.
6. **Contrôles souples** (`guardrails.ts`, `styleViolation`) relancés une fois puis tolérés (jamais d'indisponibilité pour eux) :
   - `repeats_note` : la réponse recopie une valeur de note du tour (≥ 15 caractères normalisés) ;
   - `same_opening` : la réponse commence par les mêmes trois mots que la précédente ;
   - `recap_incoherent` : récapitulatif proposé alors qu'un bloc actif a un objectif sans réussite.
7. **Maturité** : les rubriques essentielles peuvent être confirmées **ou déduites** (l'indicateur de la fiche le faisait déjà) ; seuls les conflits et « à confirmer » bloquent. Cela supprime les questions posées uniquement pour confirmer une déduction.
8. **Consignes** `003b-v1` (`prompt.ts`) : ne jamais demander de confirmer une suggestion (le Core affiche les boutons) ; ne pas redemander ce que l'historique contient, même implicitement ; « on a fini ? » → récapitulatif si possible, sinon le seul point restant ; multi-activités → un bloc par activité avec `public`, `objectif`, `reussite` ; solution générique (« un site ») → demander ce qu'elle doit permettre, bloc typé ; accusés de réception variés, sans recopier la note ; pas de choix binaire forcé ; après validation, renvoyer vers « Copier » et « Voir ma fiche ».
9. **Validation fiable** : les confirmations seules (« Oui, c'est bon », « OK », « Je valide le récapitulatif ») sont traitées par le Core, sans appel au modèle. Une formule avec ajout, réserve ou question ne valide rien. Le récapitulatif reste en attente tant que le contenu ne change pas ; un bouton explicite permet de le valider. Pour un ancien projet dont l'attente a été perdue, une confirmation sur une fiche complète représente d'abord le récapitulatif, sans validation rétroactive ni publication automatique.

## Web (`src/app/projets/[id]/workspace.tsx`, `globals.css`)
- Message utilisateur ajouté immédiatement (id provisoire), retiré en cas d'échec avec le texte rendu à la saisie.
- Indicateur d'écriture en bulle du compagnon avec trois points animés ; texte lisible par les lecteurs d'écran inchangé.
- Apparition douce du dernier message, défilement doux (instantané si « réduire les animations »).
- Séparateurs réels (« · », retours à la ligne) dans les notes et le récapitulatif pour un copier-coller lisible.
- Récapitulatif : sous-titres de section ; bouton « Copier le récapitulatif » sur le dernier récapitulatif une fois validé.

## Banc (`eval/`)
- `Snapshot.quickActions` ; scénario F « Restaurant et coaching » rejouant le test réel, avec assertions : pas de question redemandée, blocs par activité, réussite par objectif, boutons ≤ 3 et liés au dernier tour, « on a fini ? » sans série de questions.

## Risques
- Le LLM peut sur-créer des blocs : consigne limitée aux projets réellement multi-activités, contrôlé par le scénario F et les scénarios A à E inchangés.
- Tolérance aux fautes : bornée (distance ≤ 1 par 5 lettres, fenêtre contiguë) pour ne pas confirmer une paraphrase.
- Coût : jusqu'à un appel supplémentaire par tour en cas de contrôle souple ; mesuré par le banc.
