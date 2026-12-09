# 012 — Mon compte par onglets

## Objectif

Permettre à chaque utilisateur de trouver le bon réglage sans parcourir une longue page. Dans un compte développeur, distinguer les informations du profil des formalités de vérification professionnelle.

## Parcours

- **Profil** (ouvert par défaut) : nom et e-mail du compte ; pour les développeurs, profil de présentation et documents du profil.
- **Notifications** : préférences e-mail. Le rattachement WhatsApp simulé y reste accessible lorsque le simulateur est disponible ou qu’un rattachement existant doit pouvoir être révoqué.
- **Sécurité** : changement du mot de passe, déconnexion et suppression du compte ; la suppression est visuellement séparée des actions courantes.
- **Dossier professionnel** : réservé aux développeurs lorsque les dépôts sont ouverts. Il permet de compléter les formalités et de suivre la vérification de l’activité avant une mise en relation. Ce n’est ni le profil de présentation ni une certification des compétences.

L’accès à la revue des dossiers reste réservé aux personnes habilitées. La réorganisation n’ouvre pas le dépôt et ne modifie aucune règle d’éligibilité.

## Critères d’acceptation

- [ ] Un seul onglet est affiché à la fois. L’onglet courant est identifiable au clavier et sur mobile ; un lien vers un onglet permet de le retrouver après rechargement.
- [ ] Les réglages existants restent utilisables. Le lien depuis un échange vers les documents ouvre directement le bon emplacement.
- [ ] Quand les dépôts sont fermés, aucun onglet de dossier n’est proposé. Un ancien lien direct explique que la vérification n’est pas encore ouverte et permet de revenir au profil.
- [ ] Quand les dépôts sont ouverts, un développeur retrouve le dossier et son état dans le même espace Compte, y compris après une action ou un retour depuis un e-mail. Un entrepreneur n’y a pas accès.
