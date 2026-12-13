# Spec serveur — Triangulation R2 + Drive + B2 pour OMEGA AI (Kit1)

Date : 8 déc. 2026. Demande de Steve (chantier C/3) : trianguler le
stockage OMEGA AI — Cloudflare R2 (principal) + Google Drive (repli) +
Backblaze B2 (3e repli) — avec bascule automatique côté client. Même
triangle que XchanGe (`xchange-triangulation.js` v1.0.0), adapté à la
console OMEGA AI. Côté client déjà livré et testé
(`assets/js/omega-triangulation.js` v1.0.0,
`docs/omega-drive/tests/test-omega-triangulation.js` **60/60**) : il
appelle les routes ci-dessous et bascule quand une route tombe. Tant
que les routes répondent 404, elles sont marquées indisponibles et la
bascule va aux routes restantes — rien n'est simulé.

Serveur actuel : `https://fame-server.thastevefame.workers.dev`.
Toutes les routes sont sous `/api/omega/`, authentifiées par la
session FamePin existante (même `authHeaders()` que les autres routes
OMEGA AI), sauf la lecture publique des médias.

## 0. Capacités — ce que le triangle vaut vraiment

| Route | Gratuit | Rôle |
|---|---|---|
| Cloudflare R2 (`omega-media`) | 10 Go, 1 M écritures/mois, 10 M lectures/mois, 0 $ de sortie | Principal, affichage public des créations |
| Google Drive (compte de l'utilisateur) | 15 Go par compte Google | Repli, copies des créations |
| Backblaze B2 (`omega-media-b2`) | 10 Go, 1 Go de téléchargement/jour, 2 500 transactions classe B + 2 500 classe C / jour | 3e repli |
| **Total brut triangulé** | **35 Go** | |

**Objectif « 90 Go effectifs » (Steve) : 35 Go bruts × ratio de
compression moyen ≈ 2,6×.** Le ratio n'est pas mesuré aujourd'hui :
il doit être mesuré sur les fichiers réels et confirmé par Steve.
Sans ce ratio, le chiffre honnête est **35 Go bruts**. Ne jamais
afficher 90 Go comme une capacité acquise.

Tarifs au-delà du gratuit (publics, à confirmer à la création) :
R2 0,015 $ / Go / mois ; B2 ~0,006 $ / Go / mois, sortie 0,01 $ / Go
au-delà du gratuit — **sortie B2 vers Cloudflare gratuite via la
Bandwidth Alliance** (c'est pour cela que la lecture B2 passe par le
Worker, §2, et jamais par une URL B2 publique directe).

## 1. Buckets — création (action Kit1)

### R2 — bucket `omega-media`

```bash
npx wrangler r2 bucket create omega-media
```

Puis dans `wrangler.toml` du Worker fame-server :

```toml
[[r2_buckets]]
binding = "OMEGA_MEDIA"
bucket_name = "omega-media"
```

Aucun secret pour R2 : la liaison suffit. Ne jamais mettre de clé R2
dans le code client ni dans GitHub.

### B2 — bucket `omega-media-b2`

1. Compte Backblaze (compte The Fame Corporation), bucket **privé**
   nommé `omega-media-b2` (jamais public : la lecture passe par le
   Worker, §2).
2. Clé d'application restreinte à ce bucket (lecture + écriture sur
   `omega-media-b2` seulement, pas de clé maîtresse) : `keyID` +
   `applicationKey`. Noter l'**endpoint S3** renvoyé à la création
   du bucket (il dépend de sa région — ne pas inventer d'endpoint).
3. Secrets Worker (jamais en chat, jamais dans GitHub, jamais dans
   une réponse d'API) :
   - `B2_APPLICATION_KEY_ID`
   - `B2_APPLICATION_KEY`
   - `B2_BUCKET_NAME` = `omega-media-b2`
   - `B2_ENDPOINT` (endpoint S3 du bucket)
   (Si les mêmes secrets servent déjà XchanGe, créer des secrets
   séparés par application — `B2_OMEGA_*` — ou partager le même
   compte B2 avec deux buckets : décision Kit1, à documenter ici.)

## 2. Routes R2 et B2 (nouvelles, Kit1)

Même contrat pour R2 et B2, avec `r2` / `b2` comme `storage` dans les
réponses. Les clés suivent le même plan dans les deux buckets (§3).

### GET /api/omega/media/status et GET /api/omega/media/b2/status

Réponse 200 (toujours, même si le bucket est vide) :

```json
{ "enabled": true, "quotaUsedBytes": 123456, "quotaBytes": 10737418240,
  "maxFileBytes": 104857600,
  "publicBase": "https://fame-server.thastevefame.workers.dev/api/omega/media" }
```

(`publicBase` pointe vers `/api/omega/media/b2` pour la route B2.)
`enabled: false` tant que le bucket n'est pas lié / configuré (le
client bascule vers les autres routes). `quotaBytes` = 10 Go gratuits.

### POST /api/omega/media/upload et POST /api/omega/media/b2/upload

- Auth : session FamePin obligatoire (401 sinon). `multipart/form-data` :
  `file`, `kind` (`fichier` | `conversation` | `creation` | `audio` |
  `image` | `video`), `handle`, `key` (proposée par le client, à
  valider côté serveur).
- Validation serveur (obligatoire) : type MIME autorisé
  (`text/plain`, `text/markdown`, `application/json`, `image/jpeg`,
  `image/png`, `image/webp`, `image/gif`, `audio/mpeg`, `audio/webm`,
  `audio/opus`, `video/mp4`, `video/webm`, `application/zip`,
  `application/pdf`, sinon 415) ; taille 100 Mo max, sinon 413 ; clé
  `^(fichier|conversation|creation|audio|image|video)/[A-Za-z0-9_-]{1,64}/[A-Za-z0-9._-]{1,80}$`
  avec `handle` = session, sinon 403 ; quota (413 +
  `{ "error": "quota-depasse" }`).
- Stockage : R2 `OMEGA_MEDIA.put(key, file, …)` ; B2 appel
  S3-compatible `PUT` vers `omega-media-b2` (API S3-compatible
  recommandée : mêmes verbes que R2).
- Réponse 200 : `{ "url": "<publicBase>/<key>", "key": "<key>", "size": 12345, "storage": "r2"|"b2" }`.

### GET /api/omega/media/:key et GET /api/omega/media/b2/:key

- Lecture publique, sans authentification (les créations affichées
  sont publiques ; les fichiers privés ne passent jamais ici).
- Valider la clé avec le même motif qu'à l'envoi, sinon 404.
- R2 : `OMEGA_MEDIA.get(key)` ; B2 : le Worker lit l'objet dans B2
  (API S3 `GET`) et le renvoie — **ne jamais rediriger vers une URL
  B2 publique** (sortie directe facturée au-delà de 1 Go/jour,
  alors que B2 → Cloudflare est gratuite via la Bandwidth Alliance).
- En-têtes : `Content-Type` d'origine,
  `Cache-Control: public, max-age=31536000, immutable`,
  `Access-Control-Allow-Origin: *` (lecture seule).

### DELETE /api/omega/media/:key et DELETE /api/omega/media/b2/:key

- Auth session, clé appartenant au `handle` de la session (ou rôle
  `owner`), sinon 403. 200 `{ "deleted": true }`, 404 si absente.

## 3. Organisation des clés (R2 et B2, même plan)

```
fichier/<handle>/<mediaId>-<nom-nettoye>        fichiers joints
conversation/<handle>/<mediaId>-<nom-nettoye>   exports de conversation
creation/<handle>/<mediaId>-<nom-nettoye>       créations OMEGA AI
audio/<handle>/<mediaId>-<nom-nettoye>          audios
image/<handle>/<mediaId>-<nom-nettoye>          images
video/<handle>/<mediaId>-<nom-nettoye>          vidéos
```

Le client propose la clé ; le serveur la re-valide et peut la
remplacer (il renvoie alors la clé effective — le client utilise la
réponse, pas sa proposition).

## 4. Drive — rappel (déjà spécifié, rien de nouveau sauf /status)

- Compte Google Drive désigné pour OMEGA AI (Steve, 8 déc. 2026) :
  **`famesofware@gmail.com`** — orthographe exacte (« famesofware »,
  sans t après « fame »). Dossier « OMEGA AI ».
- v1 (navigateur, livrée) : `GET /api/omega/drive/config` (clientId
  public), GIS portée `drive.file`, jeton en mémoire seulement —
  spec `docs/omega-drive/SPEC-serveur-omega-drive.md` §1-§2.
- v2 (serveur, Kit1) : `GET /api/omega/drive/auth-url`,
  `GET /api/omega/drive/oauth/callback` (jeton de rafraîchissement
  chiffré AES-256-GCM avec `DRIVE_TOKEN_KEY`, table D1
  `omega_drive_tokens`), `POST /api/omega/drive/upload`,
  `DELETE /api/omega/drive/disconnect`,
  `GET /api/omega/drive/status` → `{ "connected": true|false }`.
  La triangulation appelle `/status` pour savoir si la voie serveur
  est utilisable, sinon elle utilise la voie navigateur quand
  l'utilisateur est connecté — et marque Drive indisponible sinon.
- Secrets Worker (v2) : `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `DRIVE_TOKEN_KEY` (clé 32 octets). Si le même secret
  `GOOGLE_CLIENT_ID` sert déjà XchanGe, créer des identifiants
  séparés par application ou partager le même projet en ajoutant
  l'URI de redirection OMEGA AI — décision Kit1, à documenter.

## 5. Quotas triangulés (proposition — à valider par Steve)

Le quota par badge proposé pour XchanGe s'applique **par route**
(R2 et B2 ; le Drive est celui de l'utilisateur, 15 Go) :

| Badge | Quota proposé par route (R2 / B2) |
|---|---|
| Standard (blanc) | 1 Go |
| Argent | 5 Go |
| Or | 10 Go |
| Bleu (gouvernements / organisations) | 10 Go |
| Vert (historiques décédés) | 0 Go (aucun envoi) |
| Diamant | 25 Go |

Plafond dur : 10 Go gratuits par bucket, tous utilisateurs confondus.
Quand un bucket approche 9 Go, le serveur répond `enabled: false`
avec `reason: "bucket-plein"` sur son `/status` et refuse les envois
(413) : les clients basculent vers les autres routes et Steve est
alerté. Dépasser 10 Go exige le plan payant du bucket concerné —
décision de Steve, jamais automatique. Compteur par utilisateur :
table D1 `omega_media_quota` (`handle`, `bytes_used`, `badge`) et
`omega_media_quota_b2` (même forme pour B2).

## 6. Sécurité — règles à ne jamais lever

- Aucune clé R2/B2, aucun secret Google, aucun jeton dans le code
  client, dans GitHub ou dans les réponses d'API.
- Clé d'application B2 restreinte au bucket `omega-media-b2`
  (jamais la clé maîtresse du compte).
- Envoi R2/B2 : authentification obligatoire, type et taille validés,
  clé validée, handle = session. Lecture : publique, mais seulement
  les 6 préfixes ci-dessus.
- Drive : portée `drive.file` seulement (jamais `drive` complet) ;
  jetons de rafraîchissement chiffrés en D1, jamais en clair ;
  révocation à la déconnexion.
- Médias privés (messages chiffrés E2EE, fichiers personnels) :
  jamais dans R2, B2 ni dans un dossier Drive partagé.
- Journaliser les envois (handle, kind, taille, date, route) sans le
  contenu. Le journal de bascule côté client reste local (jamais
  envoyé au serveur).

## 7. Ce que fait déjà le client (rien à coder côté Kit1 pour ça)

- `assets/js/omega-triangulation.js` v1.0.0 : sonde les 3 routes
  (cache 60 s, latence mesurée), choisit R2 → Drive → B2, saute une
  route lente (> 5 s) quand une plus rapide est disponible, journalise
  chaque bascule en local (`omega-triangulation-log-v1`), lit avec
  sonde HEAD dans l'ordre des emplacements connus, miroir optionnel
  en arrière-plan. Jambes injectables (`configure({ legs })`) pour
  les tests — bascule simulée, jamais de backend simulé.
- Branchement (une ligne, après `omega-drive.js` dans `index.html`) :
  `<script src="assets/js/omega-triangulation.js"></script>` — patch
  prêt en `xchange-stockage/brancher-triangulation.py`, à appliquer
  quand les chantiers parallèles (Ultra-Nano, cache client) auront
  poussé leurs pages, pour ne pas écraser leur travail.
- La console OMEGA AI n'appelle pas encore le module : le branchement
  des exports / pièces jointes sur `OmegaTriangulation.upload()` se
  fera quand la génération réelle sera branchée (routes
  `/api/omega/generate` toujours en 404, chantier séparé).

## 8. Checklist d'acceptation (Kit1 → Kit2)

- [ ] Bucket R2 `omega-media` créé, liaison `wrangler.toml` en place.
- [ ] Bucket B2 `omega-media-b2` créé (privé), clé d'application
  restreinte en place, secrets Worker posés (`B2_APPLICATION_KEY_ID`,
  `B2_APPLICATION_KEY`, `B2_BUCKET_NAME`, `B2_ENDPOINT`).
- [ ] `GET /api/omega/media/status` et `GET /api/omega/media/b2/status`
  → 200 `{ enabled: true, ... }`.
- [ ] `POST /api/omega/media/upload` et `POST /api/omega/media/b2/upload`
  (texte 1 Ko, session valide) → 200 avec URL ; l'URL se charge.
- [ ] Envoi sans session → 401 ; type `.exe` → 415 ; fichier 150 Mo →
  413 ; clé `../x` → 403/400.
- [ ] `GET /api/omega/media/<key>` et `GET /api/omega/media/b2/<key>`
  → 200 avec `Cache-Control` public ; la lecture B2 vient du Worker
  (pas de redirection B2).
- [ ] `DELETE /api/omega/media/<key>` par un autre utilisateur → 403.
- [ ] `GET /api/omega/drive/status` → `{ connected: true|false }`
  selon le jeton D1 (v2) ; `POST /api/omega/drive/upload` → 200
  avec `{ id, link }`.
- [ ] Client : R2 coupé (route en 404) → envoi basculé vers Drive puis
  B2, bascule visible dans le journal local ; R2 + Drive + B2 coupés
  → échec honnête `toutes-routes-indisponibles`, rien de simulé.
- [ ] Client : lecture d'un média R2 injoignable → URL Drive/B2
  utilisée quand l'emplacement existe, bascule journalisée.

## 9. Limites honnêtes

- La lecture B2 passe par le Worker : chaque lecture consomme du CPU
  Worker (contrairement à R2, servi directement). R2 reste la route
  d'affichage normale, B2 n'est que le 3e repli.
- L'egress B2 → Cloudflare gratuite (Bandwidth Alliance) est un
  avantage public de Backblaze au 8 déc. 2026 : à re-vérifier au
  moment de la création du bucket.
- Le total « 90 Go effectifs » dépend du ratio de compression mesuré
  (§0) — à ce jour, seuls 35 Go bruts sont garantis par le triangle.
- Ce module stocke les fichiers qu'OMEGA AI produit ou reçoit ; il
  ne génère rien. La génération réelle MP3/JPG/MP4 et
  l'hyper-mastering restent bloqués côté serveur
  (`/api/omega/generate` et `/api/omega/master` en 404).
