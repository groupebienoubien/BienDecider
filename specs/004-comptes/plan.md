# 004 — Plan des comptes et de « Mes projets »

> Statut : validé.

## Vue d'ensemble

```
src/lib/auth/
  password.ts      scrypt (node:crypto), format versionné, comparaison à temps constant
  session.ts       création, lecture, prolongation, révocation ; cookie bienaider_session
  throttle.ts      limite des échecs de connexion
  current.ts       currentUser() pour composants serveur et routes ; requireUser(role, retour)
  return-to.ts     validation des adresses de retour (chemin interne uniquement)
  account-service.ts  inscription, connexion, rattachement, profil, mot de passe, suppression
src/lib/email/
  transport.ts     interface EmailTransport ; relais SMTP existant ; transport de développement
  templates.ts     réinitialisation du mot de passe (texte et HTML simples)
src/app/(compte)/
  connexion/  inscription/  mot-de-passe-oublie/  reinitialiser/  compte/
src/app/projets/page.tsx      « Mes projets »
src/app/non-disponible/page.tsx
```

Formulaires en **Server Actions** (`useActionState` de React 19) : erreurs par champ, saisie conservée, protection d'origine intégrée à Next. Pas de `proxy.ts` : chaque page protégée appelle `requireUser` côté serveur.

## Données (migration unique, appliquée à la main)

```prisma
enum UserRole { entrepreneur developer }

model User {
  id            String   @id @default(uuid())
  role          UserRole
  name          String
  email         String   @unique   // toujours en minuscules
  passwordHash  String
  notifyByEmail Boolean  @default(true)
  headline      String?             // développeur ; profil détaillé en 006
  skills        String[]            // développeur
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  sessions      UserSession[]
  resetTokens   PasswordResetToken[]
  projects      Project[]
  consents      Consent[]
}

model UserSession {
  id String @id @default(uuid())
  userId String
  secretHash String @unique
  createdAt DateTime @default(now())
  lastUsedAt DateTime @default(now())
  expiresAt DateTime
  revokedAt DateTime?
}

model PasswordResetToken {
  id String @id @default(uuid())
  userId String
  tokenHash String @unique
  expiresAt DateTime
  usedAt DateTime?
}

model AuthThrottle {
  keyHash String @id      // empreinte de l'e-mail normalisé
  failures Int
  windowStart DateTime
  blockedUntil DateTime?
}
```

- `Project.ownerId String?` → `User` (`onDelete: Cascade`), index. `anonymousSessionId` devient optionnel : un projet appartient à une session invitée **ou** à un compte.
- `Consent.userId String?` et `ConsentType.terms` (acceptation des conditions, avec `textVersion`).
- Lot B : `ChannelIdentity.userId String?`, `ChannelIdentityStatus.linked`, `ConsentType.channel_link`, modèle `ChannelLinkCode { id, userId, consentId, codeHash, createdAt, expiresAt, usedAt }`.

## Mots de passe

`scrypt` avec sel aléatoire de 16 octets, clé de 64 octets, paramètres `N=2^15, r=8, p=1` ; stockage `scrypt$15$8$1$<sel>$<empreinte>` (base64url) pour pouvoir durcir plus tard. Comparaison par `timingSafeEqual`. Longueur : 8 à 200 caractères.

## Sessions

- Secret aléatoire de 32 octets dans le cookie `bienaider_session` (`httpOnly`, `secure` en production, `sameSite: lax`, `path: /`) ; seule l'empreinte SHA-256 est en base, comme pour la session invitée.
- Durée de 30 jours, glissante (prolongée au plus une fois par heure).
- Déconnexion : `revokedAt` et suppression du cookie. Changement ou réinitialisation du mot de passe : toutes les autres sessions révoquées.

## Limitation des échecs

`AuthThrottle` par empreinte d'e-mail : 5 échecs en 15 minutes → `blockedUntil` à +15 minutes. Réussite : remise à zéro. Message identique que l'adresse existe ou non. Les limites par adresse IP relèvent de US-062.

## Réinitialisation du mot de passe

- Demande : si le compte existe, jeton aléatoire de 32 octets (empreinte en base, 1 heure) et e-mail ; réponse identique dans tous les cas.
- Lien relatif à `APP_BASE_URL` (`/reinitialiser?jeton=…`) ; usage : jeton marqué `usedAt`, mot de passe changé, sessions révoquées, connexion automatique, e-mail prérempli comme la maquette. En production, cette URL HTTPS doit désigner le domaine public de ce déploiement, pas celui d'une autre version du site.

## E-mails (relais SMTP existant)

- Nodemailer utilise `SERVICE_SMTP_URL` (SMTP avec TLS) et `SERVICE_MAIL_FROM`, comme le service d'envoi historique. Une seule tentative, délais de connexion et de lecture bornés ; échec journalisé sans identifiant, adresse ni contenu.
- Sans `SERVICE_SMTP_URL` : en développement, le lien est écrit dans la console du serveur avec la mention « e-mail non envoyé » ; en production, l'interface indique que l'envoi est indisponible. Une configuration invalide rend l'envoi indisponible.
- Interface `EmailTransport` injectée : les tests utilisent un transport en mémoire.

## Rattachement des projets invités (US-032)

Dans la transaction de connexion ou d'inscription d'un **entrepreneur**, si un cookie invité valide est présent :

1. tous les projets de la session sans `ownerId` reçoivent `ownerId` et perdent `anonymousSessionId` ;
2. la session invitée est invalidée (`invalidationReason: "attached_to_account"`) et son cookie supprimé ;
3. version de projet `cause: "attached_to_account"`, `actorId` = utilisateur.

Connexion développeur : rien n'est touché.

## Droits

- `accessConversation` et les nouvelles actions de 001b acceptent un **acteur** : `{ kind: "guest"; secret }` ou `{ kind: "user"; userId }`. Projet avec `ownerId` : seul l'utilisateur propriétaire passe. Projet invité : seule la session invitée passe. Tout le reste répond `not_found`.
- Les routes `/api/conversations/*` et `/api/projects/*` résolvent l'acteur à partir des deux cookies (compte prioritaire).
- Création d'un projet par un entrepreneur connecté : `ownerId` directement, sans session invitée.
- Développeur connecté sur l'accueil ou la conversation : redirection vers `/non-disponible` (tableau d'accès de `UX_SPEC.md`).

## Pages

| Route | Accès | Contenu |
|---|---|---|
| `/connexion` | tous | e-mail, mot de passe, motif si redirection, lien d'inscription et de mot de passe oublié |
| `/inscription` | tous | rôle (radio), nom, e-mail, mot de passe, accroche et compétences si développeur, conditions |
| `/mot-de-passe-oublie`, `/reinitialiser` | tous | demande ; nouveau mot de passe |
| `/projets` | entrepreneur | cartes de projets, nouveau projet, ouvrir, supprimer |
| `/compte` | connecté | informations, profil public (développeur), notifications, mot de passe, déconnexion, suppression |
| `/non-disponible` | connecté | message et « Changer de compte » |

`requireUser({ role, retour })` redirige vers `/connexion?retour=<chemin>&motif=<code>`. `return-to.ts` n'accepte que des chemins commençant par un seul `/`, sans schéma ni `//`.

En-tête (`SiteHeader` de 001) : invité → « Se connecter » (et « Reprendre mon projet » s'il en a un) ; entrepreneur → « Mes projets » seul, sans « Reprendre mon projet », menu « Mon compte » ; développeur → « Projets publiés », « Mes échanges » (rendus actifs en 006), menu « Mon compte ». Menu utilisable à 320 px.

## Suppression

- Projet : suppression physique en cascade (conversation, messages, champs, versions ; publication et échanges avec 005/006). Les clés étrangères `NoAction` internes au projet sont vérifiées pour que la cascade aboutisse ; test d'intégration dédié.
- Compte : mot de passe demandé ; entrepreneur → projets en cascade ; développeur → profil et, en 006, intérêts et fils ; sessions, jetons et consentements supprimés ; cookie effacé.

## Lot B : rattachement WhatsApp simulé

- « Connecter mon WhatsApp » dans `/compte` : code de 6 chiffres (empreinte en base, 10 minutes, usage unique, 5 essais).
- L'interface `/compte` demande un consentement explicite avant d'émettre le code et explique que le numéro qui enverra `LIER <code>` sera associé au compte. Le consentement versionné est enregistré avec le code.
- Une nouvelle génération ou l'annulation invalide les codes précédents du compte. L'allocation des empreintes est sérialisée avec recherche d'un code libre ; les opérations de liaison, annulation et révocation verrouillent le compte.
- Une route de simulation accepte `LIER <code>` sans cookie invité. Le code est vérifié par empreinte HMAC, limité à cinq échecs par numéro et consommé dans la transaction qui relie `ChannelIdentity.userId` et passe son statut à `linked`.
- Un numéro rattaché peut reprendre sur WhatsApp le dernier projet actif du compte ; révocation depuis `/compte` (`revoked`, accès coupé immédiatement).
- Le consentement de confirmation est un nouvel événement, sans modifier celui de génération. La migration corrective `account_consent_subject` autorise les consentements utilisateur, avec identité de canal éventuelle, tout en séparant les consentements invités.
- La version de demande est conservée dans le résultat interne du tour : une retransmission simulée sans version explicite rejoue la même réponse, même après modification de la fiche.
- Aucun bouton « Continuer sur WhatsApp » actif tant que le canal réel n'existe pas (002).

## Variables d'environnement

| Nom | Rôle |
|---|---|
| `SERVICE_SMTP_URL` | URL secrète du relais SMTP déjà configuré |
| `SERVICE_MAIL_FROM` | Expéditeur déjà autorisé par ce relais, par exemple `BienDecider <bonjour@…>` |
| `APP_BASE_URL` | Adresse publique utilisée dans les liens des e-mails |

## Dépendances

`node:crypto` pour `scrypt` et Server Actions de Next. Reprise de `nodemailer` et de ses types depuis le service d'envoi historique pour utiliser le relais SMTP existant sans implémenter le protocole dans l'application.

## Tests

- Unitaires : `password.ts` (vérification, format, rejet d'un format inconnu), `return-to.ts` (chemins hostiles), validation des formulaires.
- Intégration (`CONVERSATION_TEST_DATABASE_URL`) : inscription, unicité insensible à la casse, limitation, réinitialisation (usage unique, expiration, sessions révoquées), rattachement entrepreneur et non-rattachement développeur, isolement entre deux comptes sur toutes les routes, suppressions en cascade.
- E2E (001b) : parcours inscription → mes projets → compte, page protégée avec retour.

## Risques

| Risque | Parade |
|---|---|
| Faille dans une authentification maison | Primitives standard (`scrypt`, `timingSafeEqual`, secrets aléatoires), empreintes en base, revue de sécurité US-063 avant ouverture publique |
| Énumération des comptes à l'inscription | Accepté au POC (comportement de la maquette) ; limitation des échecs ; à revoir avec US-063 |
| Redirection ouverte via `retour` | Liste blanche de chemins internes et tests |
| Projet orphelin après rattachement | Transaction unique, test d'intégration |
| E-mails en indésirables | Domaine expéditeur authentifié (SPF, DKIM) chez le fournisseur SMTP avant usage réel |
| Cascade bloquée par une clé `NoAction` | Ordre de suppression explicite dans le service et test |
