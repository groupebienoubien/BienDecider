# 011 — Compte administrateur et page de monitoring

> Validée par le porteur le 9 décembre 2026 : tous les indicateurs retenus, conservation 30 jours. Le solde de crédits Anthropic est reporté (aucune API ne l'expose) et reste au [backlog](../BACKLOG.md).

## Objectif

Les porteurs de la plateforme doivent pouvoir suivre l'usage réel du pilote : qui se connecte, ce que coûte le compagnon LLM et où, et si le service fonctionne correctement. Cette vue est réservée à une liste fermée d'administrateurs et ne modifie aucune donnée.

## Administrateurs

- Un administrateur est un compte BienDecider ordinaire (inscription habituelle) dont l'adresse e-mail figure dans la liste configurée par l'exploitation. Il n'existe pas de rôle « admin » sélectionnable à l'inscription ni de promotion depuis l'interface.
- La liste initiale comprend remi.jolivalt@gmail.com et samirtazi@gmail.com. Retirer une adresse de la liste retire l'accès dès la requête suivante.
- Un administrateur garde son rôle d'origine (entrepreneur ou développeur) pour le reste du site. Un lien « Administration » apparaît dans son menu de compte.
- Toute autre personne, connectée ou non, reçoit la même réponse qu'une page inexistante, sans indice sur l'existence de l'administration.

## Connexions

- Chaque connexion réussie est journalisée : compte, date et heure, type d'appareil grossier (ordinateur ou mobile, navigateur). WhatsApp n'ouvre pas de session de compte et n'apparaît que dans la consommation. Les échecs de connexion sont comptés par jour, sans conserver le mot de passe saisi.
- La page affiche les dernières connexions (qui, quand), le nombre de connexions et d'utilisateurs distincts par jour, et, pour chaque compte, la date de dernière activité.
- Les invités sans compte n'ont pas de connexion : ils apparaissent comme « Invité » avec un identifiant court non réversible, uniquement dans la consommation.

## Consommation de tokens

- Chaque appel au fournisseur LLM est journalisé, y compris les relances internes et les appels en échec ayant consommé des tokens : date et heure, compte ou invité, projet, canal, modèle, version du prompt, tokens d'entrée et de sortie, durée, résultat (réussi, sortie invalide, délai dépassé, erreur fournisseur).
- La page permet de filtrer par période, compte et projet, et d'afficher les totaux par jour, par compte et par projet, avec le coût estimé selon un tarif par modèle configuré.
- Le détail descend jusqu'à l'appel individuel. Le contenu des messages et du prompt n'est jamais stocké dans ce journal.
- Les tours traités par le moteur à règles apparaissent comme tours sans tokens, pour comparer les deux moteurs.

## Autres indicateurs

1. **Santé du compagnon** : taux d'erreur par type, latence médiane et haute, taux de relance, tours abandonnés.
2. **Activité produit** : inscriptions par rôle, projets créés, répartition par maturité, publications, intérêts manifestés, échanges acceptés, développeurs retenus (entonnoir).
3. **Sécurité** : échecs de connexion, comptes temporairement bloqués, demandes de réinitialisation de mot de passe.
4. **Conformité développeurs** : dossiers en attente de revue et ancienneté de l'attente.
5. **Pièces jointes** : volume déposé, échecs d'analyse.
6. **Exploitation** : dernier passage de la purge planifiée, version déployée.
7. **Alerte de coût** : seuil quotidien au-delà duquel la page signale un dépassement (sans envoi d'e-mail dans cette spec).

## Confidentialité et conservation

- Les journaux ne contiennent ni mot de passe, ni contenu de conversation, ni adresse IP complète.
- Les journaux de connexion et de consommation sont conservés 30 jours, puis purgés automatiquement. Supprimer un compte supprime ses connexions et anonymise ses lignes de consommation (« Compte supprimé ») afin de garder les totaux.
- La notice de confidentialité mentionne ce suivi. Le DPO valide la finalité et la durée avant usage de données réelles, conformément à la [spec 007](../007-qualite-transverse/spec.md).

## Critères d'acceptation

- [ ] Un compte dont l'e-mail est dans la liste voit le lien « Administration » et la page ; un autre compte ou un visiteur obtient une page introuvable, y compris en appelant l'adresse directement.
- [ ] Après une connexion, celle-ci apparaît dans la page avec le compte, la date et l'heure.
- [ ] Après un tour LLM, la page affiche une ligne avec le compte (ou l'invité), le projet, l'heure, le modèle et les tokens ; une relance interne produit une ligne distincte.
- [ ] Les totaux par jour, compte et projet correspondent à la somme des lignes détaillées pour la période filtrée.
- [ ] Aucune donnée de contenu (message, prompt, mot de passe) n'est visible dans la page ni stockée dans les journaux.
- [ ] La page ne propose aucune action de modification.
