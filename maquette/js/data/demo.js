'use strict';
// Données de démonstration : comptes, profils et projets fictifs, signalés comme tels dans l'interface.
BA.demo = (() => {
  const PASSWORD = 'demo1234';

  const DEVELOPERS = [
    {id:'dev-ines', name:'Inès Bernard', email:'ines@demo.fr', headline:'Développeuse indépendante · outils métier pour TPE',
      location:'À distance · Lyon', experience:'8 ans', availability:'Disponible',
      skills:['Applications web', 'Réservation et agendas', 'Paiement en ligne'],
      approach:'Je commence par un prototype testé avec vous en conditions réelles, puis j’ajuste avant de développer le reste.',
      message:t => `Bonjour, votre projet « ${t} » ressemble à plusieurs outils que j’ai réalisés pour des indépendants. J’aimerais comprendre comment vous travaillez aujourd’hui avant de proposer quoi que ce soit.`,
      reply:'Merci pour votre message. Pourriez-vous me montrer un exemple réel, même sur papier ? Cela m’aidera à proposer une première version réaliste.'},
    {id:'dev-studio', name:'Atelier Numérique', email:'studio@demo.fr', headline:'Studio de deux personnes · sites et outils sur mesure',
      location:'Nantes · déplacement possible', experience:'5 ans', availability:'Disponible dans un mois',
      skills:['Sites sur mesure', 'Espaces clients', 'Intégration avec vos outils'],
      approach:'Un atelier d’une demi-journée pour cadrer, puis des livraisons toutes les deux semaines.',
      message:t => `Bonjour, nous avons lu votre fiche « ${t} ». Le périmètre de départ est clair ; nous aurions deux ou trois questions sur vos contraintes.`,
      reply:'Merci ! Nous vous proposons un premier échange de trente minutes pour valider les priorités.'},
    {id:'dev-theo', name:'Théo Robin', email:'theo@demo.fr', headline:'Automatisation et outils sans code',
      location:'À distance', experience:'4 ans', availability:'Disponible',
      skills:['Automatisations', 'Outils existants', 'Tableaux de suivi'],
      approach:'Si un outil existant suffit, je vous le dirai : je préfère une solution simple que vous maîtrisez.',
      message:t => `Bonjour, pour « ${t} », il est possible qu’une partie du besoin soit couverte par des outils existants. Je peux vous aider à le vérifier avant d’engager un développement.`,
      reply:'Avec plaisir. Je vous prépare une comparaison de deux options, avec leurs limites.'}
  ];

  // seedOwner : projet rattaché à un compte de démonstration ; sinon, fiche d'exemple au porteur fictif.
  const PROJECTS = [
    {id:'demo-fleuriste', seedOwner:'usr-camille', publishedAt:'2026-12-01T09:00:00.000Z', title:'Registre partagé des commandes d’une fleuriste', facts:{
      activite:['Commerce'], probleme:['Les commandes téléphoniques sont notées sur plusieurs carnets et certaines sont oubliées'],
      utilisateurs:['L’équipe de la boutique (3 personnes)'], objectif:['Retrouver chaque matin toutes les commandes à préparer'],
      actuel:['Carnets papier et messages sur le téléphone de la boutique'], perimetre:['Registre partagé des commandes du jour', 'Consultation sur la tablette de la boutique'],
      contraintes:['Doit rester utilisable pendant le rush, en quelques secondes'], reussite:['Plus aucune commande oubliée sur un mois'],
      exclusions:['Paiement en ligne'], hypotheses:['Qui valide un changement de commande : à préciser']}},
    {id:'demo-kine', publishedAt:'2026-12-04T14:30:00.000Z', title:'Rappels automatiques de rendez-vous pour un cabinet de kinésithérapie', facts:{
      activite:['Santé (cabinet de soins)'], probleme:['Trois à cinq rendez-vous manqués par semaine'],
      utilisateurs:['Le secrétariat', 'Les patients'], objectif:['Réduire les rendez-vous manqués'],
      actuel:['Agenda papier et rappels téléphoniques quand le temps le permet'], perimetre:['Rappel des rendez-vous la veille par SMS', 'Annulation en un clic depuis le rappel'],
      contraintes:['Données de santé : hébergement adapté obligatoire'], reussite:['Moins d’un rendez-vous manqué par semaine'],
      exclusions:['Prise de rendez-vous en ligne'], hypotheses:['Compatibilité avec le logiciel du cabinet : à vérifier']}}
  ];

  // Brief d'une fiche d'exemple, au format de BA.model.brief.
  function brief(x) {
    const M = BA.model;
    return {id:x.id, demo:true, title:x.title, sector:x.facts.activite[0], approach:'', level:2, levelLabel:M.LEVELS[2],
      publishedAt:x.publishedAt, visibility:'Réseau de démonstration',
      fields:M.FIELDS.map(f => ({key:f.key, label:f.dev, items:(x.facts[f.key] || []).map(value => ({value, status:'confirmé'})), unknown:false}))};
  }
  const showcase = () => PROJECTS.filter(x => !x.seedOwner).map(brief);

  // Jeu de données initial : un compte entrepreneur avec un projet publié, trois comptes développeurs.
  function seed(hash) {
    const M = BA.model, at = '2026-11-28T10:00:00.000Z';
    const users = [
      {id:'usr-camille', role:'entrepreneur', name:'Camille Martin', email:'camille@demo.fr', pass:hash(PASSWORD), createdAt:at, demo:true, prefs:{notify:true}},
      ...DEVELOPERS.map(d => ({id:d.id, role:'dev', name:d.name, email:d.email, pass:hash(PASSWORD), createdAt:at, demo:true, prefs:{notify:true},
        profile:{headline:d.headline, skills:d.skills.join(', '), location:d.location, experience:d.experience, approach:d.approach, availability:d.availability}}))
    ];
    const src = PROJECTS[0], p = M.project();
    Object.assign(p, {id:src.id, ownerId:src.seedOwner, title:src.title, createdAt:'2026-11-30T09:00:00.000Z', updatedAt:src.publishedAt,
      path:'problème', sector:'commerce', topic:'commandes', recapAt:'2026-12-01T08:59:00.000Z'});
    p.conversation = [
      {id:'seed-m1', who:'user', at:'2026-11-30T09:00:00.000Z', text:'Je tiens une boutique de fleurs. Les commandes téléphoniques sont notées sur plusieurs carnets et certaines sont oubliées.'},
      {id:'seed-m2', who:'assistant', at:'2026-12-01T08:59:00.000Z', text:'Merci. Votre projet est prêt à être partagé. Rien n’est publié sans votre accord.'}
    ];
    for (const f of M.FIELDS) p.facts[f.key] = (src.facts[f.key] || []).map(v => M.item(v, 'confirmé', 'seed-m1'));
    p.publication = {brief:M.brief(p), visibility:'Réseau de démonstration', publishedAt:src.publishedAt, version:1};
    p.interests = [
      {id:'seed-i1', devId:'dev-theo', simulated:true, status:'accepted', message:DEVELOPERS[2].message(src.title), at:'2026-12-01T11:00:00.000Z', decidedAt:'2026-12-01T18:00:00.000Z'},
      {id:'seed-i2', devId:'dev-ines', simulated:true, status:'pending', message:DEVELOPERS[0].message(src.title), at:'2026-12-02T08:30:00.000Z'}
    ];
    p.threads = {'seed-i1':[
      {id:'seed-t1', from:'owner', at:'2026-12-01T18:05:00.000Z', text:'Bonjour Théo, un outil existant me conviendrait très bien s’il est simple. Que proposeriez-vous ?'},
      {id:'seed-t2', from:'dev', at:'2026-12-02T09:10:00.000Z', text:DEVELOPERS[2].reply, simulated:true}
    ]};
    return {users, projects:[p]};
  }

  const examples = ['Je perds trop de temps à préparer mes devis.', 'J’aimerais explorer une idée pour mon activité.', 'Je veux une application de réservation pour mon club de padel.'];
  const ACCOUNTS = [
    {email:'camille@demo.fr', label:'Camille', role:'Entrepreneuse · un projet publié'},
    {email:'ines@demo.fr', label:'Inès', role:'Développeuse'},
    {email:'theo@demo.fr', label:'Théo', role:'Développeur · échange en cours'}
  ];

  return {DEVELOPERS, PROJECTS, PASSWORD, ACCOUNTS, brief, showcase, seed, examples, developer:id => DEVELOPERS.find(d => d.id === id)};
})();
