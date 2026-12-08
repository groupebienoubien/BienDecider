'use strict';
// Connaissances métier de la simulation. Les motifs portent sur le texte replié (minuscules, sans accents).
BA.lexicon = (() => {
  const SECTORS = [
    {id:'sante', re:/\b(kine|kinesi|osteo|medecin|cabinet medical|infirmi|dentist|psycholog|orthophon|sage-femme|podolog|patients?)\b/, label:'Santé (cabinet de soins)', sensitive:true,
      users:'Qui serait concerné au quotidien : vous, votre secrétariat, vos patients ?'},
    {id:'batiment', re:/\b(plomb\w*|electricien|menuis\w*|macon\w*|carrel\w*|chauffagiste|couvreur|charpent\w*|serrurier|artisan|renovation|btp|peintre)\b/, label:'Artisanat du bâtiment',
      users:'Qui serait concerné : vous seul, vos compagnons ou apprentis, vos clients ?'},
    {id:'restauration', re:/\b(restaurant|resto|brasserie|traiteur|food ?truck|boulang\w*|patisser\w*|creperie|pizzeria)\b/, label:'Restauration',
      users:'Qui serait concerné : la salle, la cuisine, vos clients ?'},
    {id:'beaute', re:/\b(coiff\w*|salon de beaute|esthetic\w*|barbier|onglerie|institut de beaute)\b/, label:'Coiffure et beauté',
      users:'Qui serait concerné : vous, votre équipe, vos clientes et clients ?'},
    {id:'commerce', re:/\b(boutique|magasin|commerce|fleuriste|epicerie|librairie|caviste|vente en ligne|e-commerce|ecommerce)\b/, label:'Commerce',
      users:'Qui serait concerné : l’équipe de la boutique, vos clients, vos fournisseurs ?'},
    {id:'sport', re:/\b(padel|tennis|salle de sport|fitness|coach sportif|yoga|club de \w+|club sportif)\b/, label:'Club sportif',
      users:'Qui serait concerné : les adhérents, l’équipe du club, les deux ?'},
    {id:'conseil', re:/\b(cabinet comptable|expert-comptable|expert comptable|avocat|notaire|consultant|cabinet de conseil|agence)\b/, label:'Cabinet de conseil ou d’expertise',
      users:'Qui serait concerné : vos collaborateurs, vos clients, les deux ?'},
    {id:'hebergement', re:/\b(immobili\w*|syndic|location saisonniere|gite|chambres? d'hotes?|hotel)\b/, label:'Immobilier et hébergement',
      users:'Qui serait concerné : vous, vos voyageurs ou locataires, des prestataires ?'},
    {id:'formation', re:/\b(formation|ecole|auto-ecole|cours particuliers|formateur|creche)\b/, label:'Formation et enseignement',
      users:'Qui serait concerné : les formateurs, les élèves, les familles ?'},
    {id:'transport', re:/\b(transport|livreurs?|logistique|demenag\w*|taxi|vtc)\b/, label:'Transport et livraison',
      users:'Qui serait concerné : les chauffeurs, le bureau, vos clients ?'},
    {id:'agriculture', re:/\b(ferme|agricult\w*|maraich\w*|viticult\w*|vigneron|eleveur)\b/, label:'Agriculture',
      users:'Qui serait concerné : vous, vos salariés, vos acheteurs ?'},
    {id:'association', re:/\b(association|benevoles?)\b/, label:'Association',
      users:'Qui serait concerné : les bénévoles, les adhérents, le bureau ?'}
  ];

  const T = (title, kind, why, tradeoff, features) => ({title, kind, why, tradeoff, features});
  const KIND = {organisation:'Sans développement', outil:'Outil existant', mesure:'Développement sur mesure'};
  const TOPICS = [
    {id:'admin', title:'Simplifier la gestion des justificatifs', re:/justificatif|notes? de frais|tickets? de caisse|factures? fournisseurs|saisie comptable/,
      q:{actuel:'Aujourd’hui, comment les justificatifs arrivent-ils jusqu’à vous, puis jusqu’au comptable ?'},
      ideas:[T('Une routine de collecte hebdomadaire','organisation','Un dossier unique et un créneau fixe chaque semaine.','Ne supprime pas la saisie.',['Dossier unique de collecte des justificatifs']),
        T('Une application de collecte des justificatifs','outil','Photo du ticket, lecture automatique, envoi au comptable.','Abonnement ; compatibilité à vérifier avec votre comptable.',['Photo et lecture automatique des justificatifs','Export vers le comptable']),
        T('Un circuit de validation des dépenses','mesure','Dépôt, validation et export selon vos règles internes.','Rarement nécessaire pour une petite structure.',['Dépôt des justificatifs par les collaborateurs','Validation des dépenses','Export comptable'])]},
    {id:'relances', title:'Relancer les impayés sans y passer du temps', re:/impaye|paiements? en retard|retards? de paiement|recouvr|relances? (?:de |des )?(?:factures?|paiements?)|clients? qui ne paient/,
      q:{actuel:'Comment suivez-vous aujourd’hui les factures en attente de paiement ?'},
      ideas:[T('Un calendrier de relance avec messages types','organisation','J+7, J+15, J+30 : vous savez quoi envoyer et quand.','Reste à faire à la main.',['Messages types de relance par échéance']),
        T('Les relances automatiques d’un outil de facturation','outil','Beaucoup d’outils relancent seuls les factures impayées.','Suppose d’utiliser un outil de facturation compatible.',['Relances automatiques des factures impayées']),
        T('Un tableau de suivi des impayés','mesure','Une vision claire de qui doit quoi, avec relances programmées.','Utile si vos règles de relance sont particulières.',['Tableau des factures impayées','Relances programmées','Historique des échanges par client'])]},
    {id:'devis', title:'Préparer les devis plus vite', re:/devis|chiffrage|chiffrer|factur|tarifs?\b|grille de prix/,
      q:{probleme:'Sur votre dernier devis, qu’est-ce qui vous a pris le plus de temps ?', actuel:'Comment préparez-vous un devis aujourd’hui : à partir de quoi, et avec quel outil ?',
        reussite:'Combien de temps vous prend un devis aujourd’hui, et combien vous paraîtrait raisonnable ?'},
      ideas:[T('Un modèle de devis avec votre grille de tarifs','organisation','Vous ne recopiez plus les prix : ils sont déjà dans le modèle.','Les cas particuliers restent à ajuster à la main.',['Modèle de devis pré-rempli avec la grille de tarifs']),
        T('Un logiciel de devis existant','outil','Catalogue de prestations, devis en quelques clics, suivi des acceptations.','Abonnement mensuel ; c’est à vous de vous adapter à l’outil.',['Catalogue de prestations et de prix','Devis générés à partir du catalogue','Suivi des devis acceptés']),
        T('Un outil de devis sur mesure','mesure','Adapté exactement à vos calculs : métrés, options, remises.','Plus long et plus coûteux ; utile si vos calculs sont vraiment spécifiques.',['Calcul automatique du devis selon les règles de chiffrage de l’entreprise','Devis PDF à l’en-tête de l’entreprise','Historique des devis par client'])]},
    {id:'rdv', title:'Mieux gérer rendez-vous et réservations', re:/rendez-vous|\brdv\b|reserv|creneau|agenda|annul|lapin/,
      q:{probleme:'Qu’est-ce qui pose le plus problème : les oublis, les annulations de dernière minute, le temps passé au téléphone ?',
        actuel:'Aujourd’hui, comment se prennent les rendez-vous ou les réservations : téléphone, messages, agenda papier ?',
        reussite:'Combien de rendez-vous manqués ou d’appels avez-vous par semaine, et quel niveau vous satisferait ?'},
      ideas:[T('Des rappels systématiques la veille','organisation','Un message type envoyé chaque soir pour les rendez-vous du lendemain.','Reste manuel : quelques minutes par jour.',['Rappel des rendez-vous la veille']),
        T('Un agenda de réservation en ligne existant','outil','Vos clients réservent seuls, avec rappels automatiques.','Moins de souplesse sur vos règles : annulation, acompte.',['Réservation en ligne des créneaux','Rappels automatiques par SMS ou e-mail']),
        T('Un module de réservation adapté à vos règles','mesure','Règles d’annulation, acompte, liste d’attente, intégration à votre site.','À réserver au cas où les outils existants ne gèrent pas vos règles.',['Réservation en ligne selon les règles de l’entreprise','Gestion des annulations et de la liste d’attente','Rappels automatiques'])]},
    {id:'commandes', title:'Ne plus perdre de commandes', re:/commandes?|stocks?\b|inventaire|approvisionn|fournisseurs?/,
      q:{actuel:'Comment une commande est-elle notée aujourd’hui, de la prise à la préparation ?'},
      ideas:[T('Un registre de commandes unique','organisation','Toutes les commandes au même endroit, consultable par l’équipe.','La saisie reste manuelle.',['Registre partagé des commandes du jour']),
        T('Un outil de prise de commande en ligne','outil','Vos clients commandent seuls ; vous recevez une liste claire.','Commission ou abonnement selon les outils.',['Prise de commande en ligne','Liste des commandes à préparer']),
        T('Un suivi de commandes et de stock adapté','mesure','De la commande à la préparation, avec alertes de stock.','À envisager si vos volumes le justifient.',['Saisie des commandes (téléphone, boutique, en ligne)','Liste de préparation par jour','Alertes de stock bas'])]},
    {id:'planning', title:'Fiabiliser le planning de l’équipe', re:/planning|emploi du temps|horaires|tournees?|interventions?|astreinte/,
      q:{actuel:'Où se trouve le planning aujourd’hui, et comment les changements sont-ils communiqués ?'},
      ideas:[T('Un planning partagé avec une règle de validation','organisation','Une seule personne confirme les changements ; tout le monde voit la même version.','Demande un peu de discipline au début.',['Planning partagé unique','Validation des changements par une personne désignée']),
        T('Une application de planning d’équipe','outil','Chacun consulte son planning sur téléphone, avec notifications.','Abonnement par utilisateur.',['Planning consultable sur téléphone','Notification des changements']),
        T('Un planning relié à vos interventions','mesure','Le planning se construit à partir des demandes et des disponibilités.','Projet plus conséquent ; pertinent au-delà de quelques personnes.',['Affectation des interventions selon les disponibilités','Planning individuel sur mobile','Historique des interventions'])]},
    {id:'demandes', title:'Mieux traiter les demandes clients', re:/\b(e-?mails?|mails?|courriels?|messages?|appels?|standard|demandes?)\b/,
      q:{actuel:'Par où arrivent ces demandes aujourd’hui, et qui les traite ?', reussite:'En combien de temps aimeriez-vous répondre à une demande ?'},
      ideas:[T('Des réponses types et un tri par étiquettes','organisation','Vous répondez plus vite aux questions fréquentes.','Le tri reste manuel.',['Réponses types aux demandes fréquentes','Classement des messages par étiquette']),
        T('Une boîte de réception partagée','outil','Chaque demande a un responsable et un statut : rien ne se perd.','Abonnement, et toute l’équipe doit l’adopter.',['Boîte de réception commune','Attribution et suivi des demandes']),
        T('Un formulaire de demande et un tri automatique','mesure','Les demandes arrivent structurées et sont orientées vers la bonne personne.','Demande de bien définir les catégories de demandes.',['Formulaire de demande structuré','Tri automatique par type de demande','Tableau de suivi des demandes'])]},
    {id:'clients', title:'Mieux suivre les clients', re:/fichier client|suivi (des |de mes |de nos )?clients|fidelis|prospect|\bcrm\b|carte de fidelite/,
      q:{},
      ideas:[T('Un fichier client tenu à jour','organisation','Un tableau simple avec l’historique et la prochaine action.','Demande de la rigueur de saisie.',['Fichier client avec historique']),
        T('Un CRM simple pour petites entreprises','outil','Suivi des clients, rappels, relances.','Abonnement et temps de prise en main.',['Fiche client','Rappels de suivi']),
        T('Un espace client adapté à votre métier','mesure','Vos clients retrouvent leurs commandes, documents ou rendez-vous.','Projet plus ambitieux.',['Espace client sécurisé','Historique des échanges et documents'])]},
    {id:'communication', title:'Gagner en visibilité', re:/reseaux sociaux|instagram|facebook|communication|visibilite|newsletter|site vitrine/,
      q:{},
      ideas:[T('Un calendrier éditorial simple','organisation','Quelques publications planifiées par mois.','Demande du temps régulier.',['Calendrier de publications']),
        T('Un créateur de site clés en main','outil','Un site vitrine rapide à mettre en ligne et à modifier vous-même.','Personnalisation limitée.',['Site vitrine modifiable']),
        T('Un site sur mesure relié à votre activité','mesure','Prise de contact, catalogue ou réservation intégrés.','Plus coûteux ; à justifier par un besoin précis.',['Site sur mesure','Formulaire de contact qualifié'])]},
    {id:'ia', re:/\bia\b|intelligence artificielle|chatgpt|automatis/,
      q:{probleme:'L’IA est un moyen, pas une fin. Quelle tâche de votre semaine aimeriez-vous voir allégée ?'}, ideas:null}
  ];
  const GENERIC_IDEAS = goal => [
    T('Simplifier l’organisation d’abord','organisation','Une règle claire ou un document partagé règle parfois l’essentiel.','Ne supprime pas les tâches répétitives.',['Règle de fonctionnement partagée par l’équipe']),
    T('Un outil existant du marché','outil','Rapide à tester, souvent peu coûteux.','C’est à vous de vous adapter à l’outil.',['Outil existant couvrant : ' + goal]),
    T('Un outil sur mesure, limité à l’essentiel','mesure','Conçu pour votre façon de travailler.','Plus long et plus coûteux ; mérite un périmètre réduit au départ.',['Outil sur mesure couvrant : ' + goal])
  ];

  // Questions génériques : deux variantes pour ne jamais reposer la même phrase, et une aide si l'entrepreneur sèche.
  const QUESTIONS = {
    activite:{q:['Pour bien vous suivre : quelle est votre activité ?','Dans quel métier ou quel secteur travaillez-vous ?'],
      help:'Une phrase suffit, par exemple : « je suis plombier, seul avec un apprenti » ou « nous tenons une boutique de fleurs à deux ».'},
    probleme:{q:['Qu’est-ce qui vous prend le plus de temps ou d’énergie aujourd’hui ?','Si vous pouviez supprimer une seule corvée de votre semaine, laquelle serait-ce ?'],
      help:'Pensez à la dernière fois où vous vous êtes dit « encore ça ! » : une ressaisie, une relance, un oubli, un client qui attend…'},
    actuel:{q:['Comment cela se passe-t-il aujourd’hui, concrètement : papier, Excel, téléphone, un logiciel ?','Racontez-moi la dernière fois que c’est arrivé : qui a fait quoi, avec quel outil ?'],
      help:'Même « tout est dans ma tête » ou « sur des post-it » est une réponse utile.'},
    utilisateurs:{q:['Qui serait concerné au quotidien : vous seul, votre équipe, vos clients ?','Qui utiliserait la solution en premier ?'],
      help:'Par exemple : « moi et ma secrétaire », « mes trois techniciens », « mes clients, depuis leur téléphone ».'},
    objectif:{q:['Si tout allait mieux dans trois mois, qu’est-ce qui aurait changé pour vous ?','Quel résultat attendez-vous en priorité ?'],
      help:'Par exemple : « ne plus y passer mes soirées », « zéro rendez-vous oublié », « répondre aux clients dans la journée ».'},
    perimetre:{q:['Si l’on ne faisait qu’une seule chose pour commencer, laquelle vous soulagerait le plus ?','Qu’est-ce qui doit absolument fonctionner dans une première version ?'],
      help:'Je peux aussi vous proposer des pistes.'},
    contraintes:{q:['Y a-t-il des contraintes à connaître : budget, délai, outil à conserver, données sensibles ? « Aucune » est aussi une réponse.','Une contrainte à signaler au développeur : un outil à garder, une date, un budget ?'],
      help:'Par exemple : « je dois garder mon logiciel de comptabilité », « avant la saison », « mes équipes n’ont qu’un téléphone ».'},
    reussite:{q:['Dans quelques mois, à quoi verrez-vous que c’est réussi ? Un chiffre, même approximatif, aide beaucoup.','Comment saurez-vous que la solution fonctionne vraiment ?'],
      help:'Par exemple : « deux heures gagnées chaque semaine » ou « moins de deux oublis par mois ».'}
  };

  const FAQ = [
    {re:/combien (ca|cela) (coute|va couter)|\b(prix|cout|couter|coute|tarifs?)\b.*\?|quel budget/, a:'Dans cette maquette, aucun tarif n’est proposé. À terme, les développeurs chiffreront votre projet à partir de la fiche : plus le besoin est clair, plus leur estimation sera fiable.'},
    {re:/combien de temps|quel delai|\bdelais?\b.*\?|quand (est-ce que )?(ce sera|ca sera|pourrai)/, a:'Le délai dépend du périmètre retenu. C’est justement pour cela que nous cherchons une première version réduite : c’est elle qui permet une estimation réaliste.'},
    {re:/(vous etes|etes-vous|c'est) (une |un )?(ia|robot|humain|chatgpt|vraie? personne|intelligence artificielle)|\bun bot\b/, a:'Dans cette maquette, je suis une simulation à base de règles, pas une véritable IA. Mes questions et mes pistes sont préparées à l’avance.'},
    {re:/confidenti|mes donnees|qui (voit|verra|peut voir)|partage|securi/, a:'Votre conversation reste privée. Seule la fiche que vous relisez et validez peut être partagée, sans votre nom ni vos coordonnées. Dans cette maquette, tout reste dans votre navigateur.'},
    {re:/comment (ca|cela) (marche|fonctionne)|a quoi (ca|vous) ser|que faites-vous|vous pouvez m'aider|tu peux m'aider|pouvez-vous m'aider/, a:'Je vous pose quelques questions, je construis la fiche de votre projet au fil de l’eau, et vous décidez ensuite si vous la proposez à des développeurs.'}
  ];

  const sector = text => SECTORS.find(s => s.re.test(text)) || null;
  const topic = text => TOPICS.find(t => t.re.test(text)) || null;
  return {SECTORS, TOPICS, KIND, QUESTIONS, FAQ, GENERIC_IDEAS, sector, topic};
})();
