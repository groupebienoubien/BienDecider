# 001 — Plan des fondations et de l'accueil

> Statut : validé.

## Vue d'ensemble

Le gros de l'identité est déjà porté (tokens dans `src/app/globals.css`, polices locales dans `layout.tsx`, accueil dans `home-experience.tsx`). Cette tranche factorise l'en-tête et le pied de page, ajoute la reprise du projet en cours et la page `/a-propos`, puis vérifie le responsive. Aucune migration, aucune dépendance.

```
src/app/layout.tsx            lien d'évitement et région d'annonces ; chaque page choisit sa variante d'en-tête
src/components/site/
  skip-link.tsx               « Aller au contenu » → #contenu
  site-header.tsx             logo, liens selon le visiteur (invité seulement dans ce lot)
  site-footer.tsx             mentions de simulation + lien /a-propos
  live-region.tsx             région aria-live partagée (annonces vocales)
src/app/page.tsx              composant serveur : lit le projet en cours, passe `resume` à l'accueil
src/app/home-experience.tsx   carte « Reprendre », amorces (curseur en fin de saisie)
src/app/a-propos/page.tsx     « Ce qui est réel »
src/lib/site/visitor.ts       statut du visiteur (invité, plus tard compte) et projet en cours
```

## Navigation (US-002)

- `SiteHeader` reçoit un `visitor` calculé côté serveur : `{ kind: "guest"; currentProject?: ProjectSummary }`. Le type prévoit `entrepreneur` et `developer` pour 004/006 sans les rendre.
- Deux variantes : `home` (accueil, pages éditoriales) et `workspace` (barre compacte de l'espace de travail, reprise de l'actuelle `web-topbar`).
- Sous 480 px : logo seul et libellés courts, comme la maquette (défaut corrigé en recette maquette).
- `SkipLink` est le premier élément du `body` ; chaque page pose `id="contenu"` et `tabIndex={-1}` sur son `<main>`.
- `LiveRegion` : un seul `aria-live="polite"` monté dans le layout, alimenté par un petit contexte React (`announce(text)`), réutilisé par 001b.

## Reprise du projet en cours (US-003)

- `src/lib/site/visitor.ts` lit le cookie `bienaider_guest` via `cookies()` et appelle une nouvelle méthode `projectService.latestForSession(secret)` : projet actif le plus récemment modifié de la session, sans contenu de conversation (titre, maturité, `lastActivityAt`, `conversationId`).
- Session absente, expirée ou invalidée : aucun projet, aucune erreur visible.
- `page.tsx` devient dynamique (lecture de cookie) ; `HomeExperience` reçoit `resume` et affiche la carte au-dessus de la saisie.
- « Commencer » crée toujours un nouveau projet dans la même session (comportement actuel de `POST /api/conversations` avec secret existant) : rien n'est remplacé.

## Page « Ce qui est réel » (US-004)

Composant serveur qui affiche notamment deux valeurs issues de la configuration :

- moteur des nouveaux projets : lu via `configuredEngine()` (`COMPANION_ENGINE`) pour la page et le pied de page ; l'espace de travail affiche le moteur fixé sur chaque conversation (« Conversation simulée » ou « Réponses générées par IA ») ;
- accès : durée de la session invitée (7 jours, constante exportée de `web-api.ts`). La page distingue la fin d'accès de la suppression des données.

La page présente aussi le partage volontaire de la fiche (005) et l'ouverture d'un échange sur accord du porteur (006), sans promettre de rencontre. WhatsApp reste simulé et le paiement n'est pas proposé. Mention « Texte provisoire, en cours de relecture » tant que US-061 n'est pas close.

## Responsive et accessibilité (US-005)

- Revue manuelle à 320, 390, 1366 px avec les outils du navigateur ; correction des débordements (`min-w-0`, `overflow-wrap:anywhere` sur les titres de projet).
- `@media (prefers-reduced-motion: reduce)` dans `globals.css` neutralise transitions et animations.
- Cibles interactives : classe utilitaire `min-h-11` (44 px) vérifiée sur boutons et liens de navigation.
- La recette automatisée (Playwright) arrive en 001b et couvrira rétroactivement ces écrans.

## Tests

- `latestForSession` : test d'intégration dans `project-service.test.mts` (session vide, deux projets, session expirée, session d'un autre).
- `visitor.ts` : test unitaire du choix du libellé moteur et de l'absence de projet sans cookie valide.

## Évolution de l'accroche (US-003)

- `home-experience.tsx` garde la saisie et la reprise ; la démonstration remplace la fiche statique et les cartes de mode d'emploi. Sur mobile, la saisie précède la démonstration.
- `home-demo.tsx` est un composant de présentation client, sans accès aux données, avec trois étapes et des boutons natifs. Chaque étape reste affichée huit secondes en lecture automatique. La lecture n'avance que lorsque la carte est visible, hors survol, et s'arrête dès une sélection ou à l'entrée du focus clavier. Aucun défilement automatique avec `prefers-reduced-motion`.
- Le texte d'accueil explique la discussion ouverte puis l'aide d'un développeur spécialisé. La dernière étape de la démonstration prolonge l'exemple des devis avec une piste de prototype, sans profil fictif ni modification du parcours de mise en relation.
- Réutiliser les jetons visuels et la transition d'entrée existante ; garder la hauteur de la carte stable entre les étapes. Aucune dépendance ni migration.
- Recette Playwright : lecture, pause et reprise, navigation clavier et mouvement réduit, pas d'effet sur la saisie. Vérifier à 320, 390 et 1366 px.

## Risques

| Risque | Parade |
|---|---|
| `page.tsx` dynamique ralentit l'accueil | Requête unique indexée (`anonymousSessionId`), aucun appel au moteur |
| Texte `/a-propos` en décalage avec la réalité | Valeurs lues à l'exécution ; relecture à chaque changement de moteur |
| Fuite d'informations du projet sur l'accueil | La carte n'expose que titre, maturité et date, et seulement au détenteur du cookie |
