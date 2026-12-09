# 009 — Pièces jointes : idées, profils et échanges

> Statut : proposition à valider par le porteur. Visibilité, formats, limites et absence d'analyse IA confirmés le 9 décembre 2026.

## Pourquoi

Un porteur doit pouvoir conserver les documents qui précisent son idée, un développeur présenter son CV ou ses références, et les deux participants partager des fichiers utiles pendant leur échange, sans publication involontaire.

## Utilisateurs

- Entrepreneur propriétaire d'un projet.
- Développeur disposant d'un profil et se manifestant auprès d'un entrepreneur.
- Entrepreneur et développeur participant à un échange accepté ou retenu.

## Parcours

### Documents de l'idée

Le porteur ajoute et retrouve ses documents dans son espace projet, y compris pendant la préparation de son idée. Ces documents restent privés : ils ne figurent ni dans la fiche publiée, ni dans son aperçu public, ni derrière un lien de publication privé.

Après acceptation d'un échange, il peut sélectionner explicitement un document de son projet pour le joindre à un message. Cette action ne donne pas accès aux autres documents du projet et ne partage pas automatiquement les ajouts ultérieurs.

### Documents du développeur

Le développeur ajoute à son profil un CV ou d'autres documents pertinents. Avant de se manifester, il voit que les documents de son profil seront accessibles à l'entrepreneur sollicité.

Ces documents ne sont pas publics. Seuls le développeur et les entrepreneurs concernés par une manifestation non retirée peuvent les consulter, même avant l'acceptation de l'échange. Ajouter ou remplacer un document du profil demande de confirmer qu'il sera accessible à ces entrepreneurs ; aucune nouvelle notification n'est envoyée pour ce seul changement.

### Pièces jointes dans un échange

Dans un échange accepté ou retenu, chaque participant peut sélectionner des fichiers, vérifier la sélection et envoyer un message avec ou sans texte. Les pièces jointes sont présentées dans le fil avec leur nom, leur taille et une action de téléchargement.

Seuls les deux participants peuvent les consulter. Un échange décliné reste fermé à tout nouvel envoi ; la consultation des fichiers suit les mêmes droits que celle des messages existants. Un intérêt retiré et son fil ne donnent plus accès aux fichiers.

## Règles communes et critères d'acceptation

- [ ] L'ajout aux projets est accessible à leur propriétaire, invité ou connecté, avec les mêmes droits que son espace projet. Le rattachement du projet à un compte conserve ses documents.
- [ ] Les formats acceptés sont PDF, DOCX, XLSX, PPTX, TXT, JPG/JPEG et PNG. Les autres formats sont refusés avec une explication.
- [ ] La taille maximale est de 10 Mo par fichier, soit 10 000 000 octets. Un fichier vide est refusé.
- [ ] Il peut y avoir au maximum 10 documents actifs par projet, 10 par profil et 10 pièces jointes par message. Les limites sont aussi vérifiées lors d'ajouts simultanés.
- [ ] Avant l'envoi ou le partage, l'utilisateur voit les fichiers sélectionnés et peut en retirer. Sélectionner un fichier ne suffit pas à le partager.
- [ ] Avant de partager, un avertissement rappelle qu'un fichier et son nom peuvent contenir des coordonnées ou des informations confidentielles. Les documents ne sont ni anonymisés ni présentés comme contrôlés. Le partage d'un document de projet peut révéler volontairement l'identité du porteur, mais uniquement après acceptation de l'échange.
- [ ] L'ajout, l'envoi et le téléchargement présentent un état d'attente et un message explicite en cas d'échec. Un échec ne doit pas être présenté comme un envoi réussi.
- [ ] Une nouvelle tentative après un incident ne crée pas de doublon dans le fil ; aucun message envoyé ne référence un fichier indisponible dès son envoi.
- [ ] Le nom, la taille et l'action de téléchargement sont accessibles sur mobile et au clavier ; les noms longs ne débordent pas.
- [ ] Aucun fichier n'est accessible publiquement, ni par la connaissance de son adresse seule. Les droits sont revérifiés lors du téléchargement. Un autre utilisateur n'obtient ni le document ni ses métadonnées.
- [ ] Les documents du développeur sont accessibles aux seuls entrepreneurs sollicités et au développeur lui-même. Retirer un intérêt coupe l'accès de l'entrepreneur concerné, sans affecter ses autres mises en relation.
- [ ] Un document de projet partagé dans un fil n'apparaît dans aucun autre fil sans un nouvel envoi explicite.
- [ ] L'auteur peut supprimer ses documents de projet ou de profil et ses propres pièces jointes de conversation ; il ne peut pas supprimer les fichiers de l'autre participant. Une pièce jointe supprimée reste signalée comme indisponible dans le message, sans rendre le fil illisible.
- [ ] Supprimer un document source de projet ne supprime pas implicitement ses pièces jointes déjà envoyées : l'interface l'annonce et permet à l'auteur de supprimer séparément ces partages. Les droits de chaque contexte restent indépendants.
- [ ] Une suppression coupe les nouveaux téléchargements. L'interface précise qu'elle ne peut pas effacer une copie déjà téléchargée par le destinataire.
- [ ] La suppression d'un projet, d'un compte ou d'un fil entraîne le retrait des fichiers associés dans ce contexte, sans casser les documents encore légitimement présents dans un autre contexte.
- [ ] Les fichiers persistent après redémarrage et déploiement. Les fichiers abandonnés lors d'un ajout interrompu ne sont pas conservés indéfiniment.
- [ ] Les fichiers ne s'exécutent pas dans l'application ; leur format réel est contrôlé, pas seulement leur extension. Les fichiers non conformes sont refusés explicitement.
- [ ] Les e-mails de notification ne contiennent ni fichier, ni contenu du document, ni lien de téléchargement direct. Un message composé uniquement de fichiers déclenche la même notification qu'un message texte, avec les limites existantes.
- [ ] Le compagnon IA ne lit ni le contenu des fichiers ni leurs noms ; les documents ne modifient pas automatiquement la fiche projet.
- [ ] Les règles existantes de publication, d'anonymat avant acceptation et de fermeture des échanges restent inchangées en dehors du partage volontaire des documents du développeur décrit ici.

## Conservation et ouverture du pilote

Les pièces jointes, y compris les CV, entrent dans le périmètre de la revue DPO/Legal de la spec 007 : finalités, destinataires, conservation, effacement, sauvegardes et prestataires. Aucune durée légale n'est supposée validée par cette spec. L'ouverture aux documents réels reste soumise à cette revue ; les essais utilisent des documents fictifs.

## Hors périmètre

- Lecture ou analyse des documents par le compagnon IA, extraction de texte et OCR.
- Publication des documents avec la fiche ou accès public aux CV.
- Ajout de fichiers via WhatsApp.
- Prévisualisation intégrée, édition collaborative, recherche dans le contenu et gestion de versions des fichiers.
- Import depuis un service tiers, dossiers et archives ZIP.

## Articulation avec les specs existantes

- Cette spec étend la spec 006, qui excluait les pièces jointes.
- La publication de la spec 005 reste limitée à la fiche : les documents de projet en sont exclus.
- Les contrôles d'accès, la suppression des comptes et les notifications suivent les parcours existants, complétés par les règles ci-dessus.
- Le plan et la checklist de réalisation seront rédigés après validation de cette spec.
