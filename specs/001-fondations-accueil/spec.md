# 001 — Fondations et accueil

> Statut : validée par le porteur.
>
> La navigation et la page d'information ont évolué en [008](../008-ajustements-accueil/spec.md) : le lien « Ce qui est réel » a été remplacé, et l'ancienne URL redirige vers la politique de confidentialité.
>
> L'ancienne spec « 001 — Parcours entrepreneur » est découpée en deux : **001** (ce dossier : fondations visuelles, navigation, accueil, page « Ce qui est réel ») et **001b** ([espace de travail](../001b-espace-de-travail/spec.md) : conversation et fiche vivante).

## Pourquoi
Un entrepreneur arrive avec une idée ou un problème flou et repart avec une fiche projet qu'un développeur extérieur comprend sans lire la conversation (`maquette/docs/PRODUCT_VISION.md`). La première impression décide s'il commence : l'accueil doit être aussi clair, chaleureux et rassurant que celui de la maquette, sur tous les écrans, et dire honnêtement ce qui est réel.

## Utilisateurs
- Entrepreneur invité (sans compte), sur ordinateur ou mobile.
- Entrepreneur qui revient avec un projet en cours.
- Plus tard, utilisateurs connectés (004) et développeurs (006) : la navigation est conçue pour les accueillir sans être refaite.

## User stories
- **US-001 Identité visuelle.** Je retrouve le papier chaud, le vert forêt, Fraunces et Inter de la maquette sur toutes les pages.
- **US-002 Navigation.** Un en-tête commun (logo, liens selon mon statut), un pied de page commun, un lien « Aller au contenu » et des annonces vocales des changements importants.
- **US-003 Accueil.** Promesse en une phrase, saisie immédiate, trois amorces qui remplissent la saisie sans l'envoyer, mode d'emploi en trois étapes, aperçu d'une fiche (étiqueté « Exemple fictif »), mention « Sans inscription pour commencer ». Si j'ai un projet en cours sur ce navigateur, il m'est proposé à la reprise.
- **US-004 Page « Ce qui est réel ».** Une page `/a-propos` explique sans jargon : le compagnon est une IA (ou un moteur à règles tant que le LLM n'est pas activé), ce que deviennent mes messages, combien de temps ils sont gardés, ce qui n'existe pas encore (WhatsApp réel, paiement…).
- **US-005 Responsive et accessibilité de base.** Aucun débordement horizontal à 320, 390 et 1366 px ; focus visible ; cibles d'au moins 44 px ; mouvements réduits respectés.

## Critères d'acceptation
- [ ] Accueil, `/a-propos` et l'en-tête de l'espace de travail utilisent les mêmes composants d'en-tête et de pied de page.
- [ ] Le lien « Aller au contenu » est le premier élément atteint au clavier et amène le focus sur le contenu principal.
- [ ] En invité, l'en-tête affiche le logo, « Ce qui est réel » et, s'il existe, « Reprendre mon projet ». Les liens de compte n'apparaissent qu'avec 004.
- [ ] Les trois amorces remplissent la saisie, placent le curseur à la fin et n'envoient rien.
- [ ] Un invité qui a un projet en cours voit sur l'accueil une carte « Reprendre » (titre, stade de maturité, date du dernier échange) ; sans projet, rien ne s'affiche.
- [ ] Commencer un nouveau projet alors qu'un projet est en cours ne l'efface pas : les deux restent dans la même session invitée.
- [ ] La page `/a-propos` décrit le moteur réellement disponible, la durée d'accès des invités et ce qui est connu de la conservation ; elle ne promet pas de suppression non mise en œuvre. Elle distingue le partage de fiche et la mise en relation déjà disponibles (005, 006) de WhatsApp réel et des paiements, non proposés.
- [ ] Le pied de page mentionne en permanence ce qui est simulé (WhatsApp simulé, moteur à règles le cas échéant) avec un lien vers `/a-propos`.
- [ ] Aucun débordement horizontal à 320, 390 et 1366 px sur l'accueil et `/a-propos` ; navigation au clavier complète ; contrastes AA ; `prefers-reduced-motion` respecté.
- [ ] Aucune donnée personnelle dans les journaux ; aucun secret dans le dépôt.

## Hors périmètre
Conversation et fiche (001b), comptes et menu de compte (004), partage (005), espace développeurs (006), recette automatisée navigateur (introduite en 001b), audit WCAG complet (007).

## Questions ouvertes
- Texte final de `/a-propos` (conservation, fournisseur du LLM) : relecture Legal et DPO (US-061) avant tout usage par de vrais entrepreneurs ; une version provisoire, signalée comme telle, est acceptée pour le POC.

## Évolution de l'accroche

> Direction validée par le porteur : démonstration animée, avec pause.

L'accueil montre le résultat à partir d'un même exemple : une personne qui passe ses soirées à préparer ses devis. L'accroche « Une idée en tête ? Faites-en un projet clair. » donne le résultat attendu, sans supposer que la personne a déjà formulé une solution.

- Dès l'accroche, on comprend qu'on peut discuter librement avec BienDecider pour affiner le sujet. La fiche peut ensuite servir de point de départ pour échanger avec un développeur spécialisé qui s'appuie sur l'IA pour prototyper plus vite.
- La saisie réelle reste immédiatement accessible, avant la démonstration sur mobile. Les trois amorces, la reprise d'un projet et la possibilité de commencer sans inscription sont conservées.
- Une démonstration signalée « Exemple fictif », intitulée « Voyez votre idée prendre forme » (libellés révisés en [008](../008-ajustements-accueil/spec.md)), tient lieu de mode d'emploi. En trois étapes, elle montre un échange, un extrait de la fiche obtenue et ce qu'un expert pourrait aider à prototyper. Le partage reste facultatif : si un développeur se manifeste, le porteur choisit d'ouvrir ou non la discussion. Aucun expert fictif ni mise en relation garantie.
- L'échange est visible dès le départ. Les étapes défilent quand la démonstration est à l'écran. Le visiteur peut mettre en pause, reprendre ou choisir directement une étape au clavier ou à la souris. Choisir une étape suspend le défilement. Si les mouvements sont réduits, les étapes ne défilent pas et restent toutes accessibles manuellement.
- Consulter la démonstration ne remplit pas la saisie, ne crée aucun projet et ne partage rien. L'identité papier et vert forêt est conservée, sans débordement aux trois largeurs de référence.
