# Spec serveur — Google Drive pour OMEGA AI (Kit1)

Date : 8 déc. 2026. Demande de Steve : connecter OMEGA AI à un compte
Google Drive. Côté client déjà livré (`assets/js/omega-drive.js`
v1.1.0, panneau dans la console) : il appelle la route ci-dessous et
affiche « pas encore activé » tant qu'elle répond 404. Même modèle
que XchanGe (`xchange-drive.js` v1.0.0, spec
`xchange-stockage/docs/SPEC-serveur-stockage-r2-drive.md` §5).

**Compte Google Drive désigné pour OMEGA AI (Steve, 8 déc. 2026 à 22:26 EST) :
`famesoftwaresupport@gmail.com`** — le Drive de Kit2 (« Fame Software »,
100 Go : limite 107 374 182 400 octets, usage ~3,24 Go mesuré le 9 déc. 2026).
Il remplace l'ancien compte prévu `famesofware@gmail.com`, sur ordre de Steve.
C'est le compte avec lequel Steve se connecte
à Google dans la console OMEGA AI, et c'est dans ce Drive-là que le
dossier « OMEGA AI » est créé. Le client le pré-remplit à
l'authentification (`login_hint: "famesoftwaresupport@gmail.com"`) et l'affiche
dans le panneau. Ce n'est pas un secret : une adresse courriel n'est
ni un mot de passe ni un identifiant client OAuth. La connexion OAuth
elle-même doit être faite par Steve, dans le navigateur, avec ce
compte — le client ne peut pas se connecter à sa place.

Serveur actuel : `https://fame-server.thastevefame.workers.dev`.
Routes sous `/api/omega/drive/`, authentifiées par la session FamePin
existante (même `authHeaders()` que les autres routes OMEGA AI).

## 1. v1 — déjà livrée côté client

- `GET /api/omega/drive/config` → 200 :
  `{ "enabled": true, "clientId": "<client ID OAuth public>", "folderName": "OMEGA AI" }`.
  Tant que la route répond 404, le panneau Drive est désactivé.
- Le client utilise Google Identity Services (GIS) avec la portée
  `https://www.googleapis.com/auth/drive.file` (fichiers créés par
  l'application seulement). Le jeton d'accès vit en mémoire seulement.
  L'authentification pré-remplit le compte désigné
  `famesoftwaresupport@gmail.com` (`login_hint`) : Steve n'a qu'à confirmer
  ce compte et autoriser OMEGA AI.
- Le `clientId` est public par nature (il apparaît dans la page) ; le
  `GOOGLE_CLIENT_SECRET` ne sort jamais du Worker.
- Le dossier « OMEGA AI » est créé dans le Drive de l'utilisateur à la
  première sauvegarde ; ses créations (textes, exports de conversation,
  fichiers) y sont enregistrées, et il peut les relire (`listFiles`,
  `downloadText`).

## 2. Création de l'app Google (action Steve + Kit1, une fois)

1. Se connecter à Google avec le compte **`famesoftwaresupport@gmail.com`**,
   puis https://console.cloud.google.com/apis/credentials → créer un
   projet « OMEGA AI » → identifiants OAuth 2.0 (application Web).
   Le projet Google appartient donc à ce compte ; c'est aussi ce
   compte qui se connectera ensuite dans la console OMEGA AI.
2. Origines JavaScript autorisées : `https://thefamecorporation.github.io`.
   URI de redirection (v2) : `https://fame-server.thastevefame.workers.dev/api/omega/drive/oauth/callback`.
3. Activer l'API Google Drive dans le projet.
4. Secrets Worker (jamais en chat, jamais dans GitHub) :
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DRIVE_TOKEN_KEY`
   (clé 32 octets, pour chiffrer les jetons de rafraîchissement en D1).
   Attention : si le même secret `GOOGLE_CLIENT_ID` sert déjà XchanGe,
   créer des identifiants séparés par application (un projet Google par
   application) ou partager le même projet en ajoutant l'URI de
   redirection OMEGA AI — décision Kit1, à documenter ici.

## 3. v2 — routes serveur (Kit1, après v1)

- `GET /api/omega/drive/auth-url` → 302 vers Google (`access_type=offline`,
  `prompt=consent`, `scope=drive.file`, `state` signé).
- `GET /api/omega/drive/oauth/callback` → échange le code contre
  `access_token` + `refresh_token` ; chiffre le `refresh_token` avec
  `DRIVE_TOKEN_KEY` (AES-256-GCM) et le stocke en D1
  (`omega_drive_tokens` : `handle`, `refresh_token_chiffre`, `created_at`).
  Ne jamais stocker de jeton en clair.
- `POST /api/omega/drive/upload` (auth session, `multipart/form-data`
  `file` + `kind`) → rafraîchit le jeton, envoie le fichier dans le
  dossier « OMEGA AI » du Drive de l'utilisateur, répond
  `{ "id": "<driveId>", "link": "https://drive.google.com/file/d/<id>/view" }`.
  Permet la sauvegarde serveur (navigateur fermé, file OMEGA AI).
- `DELETE /api/omega/drive/disconnect` → supprime le jeton D1 et révoque
  côté Google (`https://oauth2.googleapis.com/revoke`).
- `GET /api/omega/drive/status` → `{ "connected": true|false }`.

## 4. Sécurité — règles à ne jamais lever

- Aucun secret Google, aucun jeton dans le code client, dans GitHub ou
  dans les réponses d'API. Le clientId seul est public.
- Drive : portée `drive.file` seulement (jamais `drive` complet) ;
  jetons de rafraîchissement chiffrés en D1, jamais en clair ;
  révocation à la déconnexion.
- Médias privés (messages chiffrés E2EE) : jamais dans Drive.
- Journaliser les envois (handle, kind, taille, date) sans le contenu.

## 5. Checklist d'acceptation (Kit1 → Kit2)

- [ ] `GET /api/omega/drive/config` → 200 avec `clientId` (après création de l'app Google par Steve).
- [ ] Client : connecter Google Drive depuis la console OMEGA AI → compte pré-rempli `famesoftwaresupport@gmail.com` (`login_hint`), dossier « OMEGA AI » créé dans ce Drive, conversation exportée, lien gardé ; déconnexion → jeton révoqué.
- [ ] Client sans config (route en 404) → panneau désactivé, message clair, rien de simulé.
- [ ] Envoi sans session (v2) → 401 ; type non autorisé → 415.
- [ ] `GET /api/omega/drive/status` → `{ "connected": true|false }` selon le jeton D1.

## 6. Étapes pour Steve (une fois l'app Google + la route config en place)

La connexion OAuth doit être faite par Steve lui-même, dans le
navigateur, avec le compte `famesoftwaresupport@gmail.com` — le client ne
peut pas se connecter à sa place, et le compte n'est **pas** déjà
connecté aujourd'hui.

1. Ouvrir https://thefamecorporation.github.io/omega-ai/ et se connecter.
2. Dans la console, section « Google Drive — mes créations OMEGA AI »,
   cliquer « Connecter Google Drive ».
3. Google propose le compte **`famesoftwaresupport@gmail.com`** (pré-rempli) :
   cliquer dessus — ou « Utiliser un autre compte » seulement si ce
   n'est pas le bon, puis saisir `famesoftwaresupport@gmail.com`.
4. Autoriser OMEGA AI (accès limité aux fichiers créés par OMEGA AI
   seulement, portée `drive.file`).
5. Le dossier « OMEGA AI » apparaît dans le Drive de
   `famesoftwaresupport@gmail.com` ; le bouton « Exporter la conversation sur
   Drive » y enregistre la conversation.
6. « Déconnecter Google Drive » révoque l'accès.
