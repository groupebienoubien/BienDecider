# 010 — Dossier développeur et conformité de la mise en relation

> Périmètre MVP validé par le porteur le 9 décembre 2026, avec blocage dès la manifestation. Revue DPO effectuée selon le porteur ; les textes et conditions d'ouverture aux données réelles doivent être consignés avant activation, conformément à la [spec 007](../007-qualite-transverse/spec.md).
>
> Source produit : « BienAIder — Spécifications V1 : onboarding développeur et contrôles de conformité », 9 décembre 2026.

## Objectif

Un porteur de projet ne peut retenir qu'un développeur dont le dossier professionnel est complet et dont l'activité a été vérifiée. Un développeur peut ouvrir un compte, consulter les fiches auxquelles il a accès et préparer son profil sans statut professionnel. Le parcours de conformité complète le compte existant sans alourdir l'inscription.

Être « retenu » dans BienDecider ne conclut pas un contrat et ne donne pas accès au dossier de travail du client. Le démarrage réel de la mission exige un accord entre les parties et, selon la mission, les documents nécessaires, notamment un accord de sous-traitance lorsque celui-ci est requis.

## Parcours développeur

1. Confirmer son adresse e-mail et accepter explicitement la version requise des CGU. La politique de confidentialité est consultable sans imposer un consentement global.
2. Déclarer son pays d'établissement et sa situation professionnelle. En France, fournir son nom professionnel, sa forme juridique et son SIRET, ou son SIREN avec l'établissement concerné. Hors de France, fournir un identifiant et, si nécessaire, un justificatif adapté, sans demander de SIRET français. Une personne sans statut peut enregistrer son profil mais ne peut pas accéder à une mission. Lorsque pertinent, le développeur déclare son pouvoir de représenter la société ou la compatibilité de l'activité avec ses obligations de salarié.
3. Compléter son profil minimal : nom, présentation et compétences déclarées. Les technologies, l'expérience, les références, les langues, la disponibilité et les types de projets peuvent enrichir ce profil. Aucune certification de compétences n'est déduite des informations fournies.
4. Accepter séparément, sans cases précochées, les engagements obligatoires : exercice autorisé, contrat et facturation, confidentialité et données, propriété intellectuelle, et compréhension du rôle d'intermédiaire. Une acceptation commerciale séparée est requise si des conditions commerciales applicables ont été validées.
5. Consulter le récapitulatif, les éléments manquants et l'état de la vérification, puis soumettre son dossier. Le développeur peut déclarer une RC Pro ; pour une prestation ordinaire, l'absence d'assurance ou d'attestation n'empêche pas de soumettre ni de valider son dossier.

Le parcours est utilisable au clavier et sur mobile. Les étapes de brouillon sont sauvegardées et reprises sans perdre les informations déjà saisies.

## Contrôle et éligibilité

- Un examinateur habilité valide l'existence, l'activité et la cohérence des informations professionnelles à partir d'une source officielle ou d'un justificatif adapté. Un identifiant au bon format ou une déclaration du développeur ne vaut pas vérification. Une source indisponible ou un doute non résolu laisse le dossier en attente.
- Le développeur distingue les états « À compléter », « En cours de vérification », « À corriger », « Éligible » et « Restreint ». Une correction demandée ou une restriction indique un motif compréhensible et une possibilité de réexamen. Les décisions sont datées, justifiées et consultables par les seules personnes habilitées.
- L'éligibilité requiert une adresse e-mail confirmée, un statut autorisant les prestations, une activité vérifiée, les acceptations requises en vigueur, un profil minimal complet et aucune restriction de modération. Un compte existant n'est pas réputé éligible.
- Changer l'identité professionnelle, le pays, la structure ou l'identifiant invalide le contrôle correspondant. Changer l'adresse e-mail exige de confirmer la nouvelle adresse. Une restriction ou une acceptation devenue insuffisante bloque les nouvelles actions sans effacer l'historique.
- **Règle validée :** un dossier non éligible bloque toute nouvelle manifestation, toute nouvelle acceptation d'échange et toute sélection, que la fiche soit publique ou partagée par lien. Un échange déjà ouvert reste consultable par ses participants, mais en lecture seule tant que le développeur n'est plus éligible. Un porteur peut toujours décliner. Le refus indique comment compléter le dossier côté développeur, sans dévoiler son motif de conformité au porteur.

## Confidentialité et mise en service

Les identifiants professionnels saisis, les justificatifs, les motifs de revue et l'historique de conformité ne sont ni publics ni transmis au porteur du projet. Les justificatifs de conformité sont distincts du CV et des pièces du profil partagées avec un porteur. Il n'est pas demandé de pièce d'identité, de coordonnées bancaires ni de justificatif fiscal pour ce parcours.

Les tests utilisent des dossiers fictifs. L'ouverture aux données réelles exige des textes approuvés et des règles de collecte, d'accès, de conservation et d'effacement validées par le DPO et Legal. Aucun contrat, encaissement ni commission n'est introduit par cette spec.

## Critères d'acceptation

- [ ] Un compte sans statut, incomplet, en attente, à corriger ou restreint peut consulter une fiche autorisée, mais ne peut pas franchir les actions bloquées, même en tentant l'action sans passer par le bouton.
- [ ] Un SIRET incorrect donne une erreur utile sans perdre la saisie ; un SIRET bien formé mais non vérifié ne débloque rien. Le parcours étranger ne demande pas de SIRET.
- [ ] Un dossier avec tous les éléments obligatoires et une vérification effective permet la mise en relation, même sans RC Pro pour un développeur classique.
- [ ] Après une modification invalidante, une sélection en cours de demande est refusée ; après nouvelle vérification, les actions autorisées redeviennent disponibles sans perte d'historique.
- [ ] Chaque texte obligatoire est accepté séparément et la version et la date d'acceptation sont retrouvables. Les déclarations ne sont jamais présentées comme des contrôles.
- [ ] Une personne non habilitée, y compris le porteur de projet, ne peut consulter ni les justificatifs de conformité, ni les motifs de décision, ni rendre le dossier éligible.
