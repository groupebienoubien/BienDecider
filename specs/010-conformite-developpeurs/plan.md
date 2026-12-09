# 010 — Plan du dossier développeur

## Données et règles

- Un dossier privé par compte développeur, séparé du profil de présentation et de ses documents. Une migration additive crée le dossier, ses acceptations versionnées, le lien temporaire de confirmation d'e-mail et le journal des décisions de revue.
- Réutiliser les conditions acceptées et le profil existant ; une version de CGU et une version des engagements sont exigées pour l'ouverture. Les engagements ont chacun leur propre preuve. Un nouveau texte ne rend pas une ancienne preuve équivalente.
- Le service détermine l'éligibilité à la lecture, sans réutiliser un badge calculé au moment de l'approbation. Le contrôle professionnel, l'adresse confirmée, la complétude et les textes applicables sont évalués séparément.
- Les changements, décisions et vérifications d'éligibilité lors d'une action sont sérialisés sur le compte développeur. La revue confirme la révision précise qui a été examinée.

## Parcours et revue

- Depuis « Mon compte » et une fiche publiée, lien vers le dossier. L'activité et les acceptations sont enregistrées indépendamment ; la soumission indique ce qui manque. La confirmation d'e-mail réutilise le transport existant avec un jeton court, haché, à usage unique, lié à la session du bon compte et à son adresse.
- Revue manuelle en première tranche : un opérateur explicitement habilité contrôle sur la source officielle et consigne sa référence. En cas de justificatif non public, la voie de réception dédiée doit être approuvée avant utilisation ; ne pas détourner les pièces de profil. L'accès et les mutations de revue sont vérifiés côté serveur. Pas d'autoapprobation.
- La réception de justificatifs dans l'application et l'automatisation des appels aux registres ne sont pas nécessaires pour appliquer le verrou. Aucune dépendance ajoutée.

## Mise en relation et déploiement

- Contrôler dans `matchingService` avant `express`, `accept`, `select` et l'envoi dans un fil. La consultation, le retrait lorsqu'il est possible et le refus restent disponibles. Le participant peut lire les messages déjà reçus ; aucune donnée du dossier professionnel n'est ajoutée au profil présenté au porteur.
- L'ouverture du dossier nécessite une configuration explicite. Une configuration absente ne doit jamais rendre un compte éligible. L'ouverture réelle exige de relire la migration, de la lancer manuellement, de disposer d'un contact et de textes en vigueur validés ainsi que de configurer les personnes habilitées et le transport e-mail.
- Publication du MVP : mettre les textes en vigueur sur les pages consultées avant de définir `DEVELOPER_TERMS_VERSION` et `DEVELOPER_COMMITMENTS_VERSION`. Renseigner `DEVELOPER_REVIEWER_IDS` pour les comptes de revue désignés, configurer le relais d'envoi et `APP_BASE_URL`, appliquer manuellement la migration, puis activer `DEVELOPER_ONBOARDING_ENABLED`. Tester réception, approbation et restrictions avec un dossier de recette avant l'ouverture. Tant que le dépôt est fermé, les nouvelles mises en relation le sont également, sans effacer les échanges.
- Tester sur base jetable : avant/après validation, identifiant invalide, adresse et activité modifiées, rejet d'une revue obsolète, conservation du fil et visibilité des éléments de revue. Recette mobile et ordinateur.
