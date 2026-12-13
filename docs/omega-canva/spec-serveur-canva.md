# Spécification serveur — Canva → OMEGA AI (Kit1, backend Cloudflare)

**Date :** 8 décembre 2026 — **Version :** 1.0
**Fournisseur :** Canva Connect API (REST, `https://api.canva.com/rest/v1`)
**Sources vérifiées :** https://www.canva.dev/docs/apps/rest-apis/authentication/,
https://www.canva.dev/docs/apps/rest-apis/scopes/,
https://www.canva.dev/docs/apps/rest-apis/reference/,
https://www.canva.dev/docs/apps/quickstart/ (8 déc. 2026)
**Base :** `specs/spec-serveur-complete-2026-12-07.md`, `omega-orshot/spec-serveur-orshot.md`
(route génération : `POST /api/omega/generate`, route jobs : `GET /api/omega/jobs/:id`)

## 1. Pourquoi une app Canva propre (et pas la connexion Canva de Muse)

La connexion Canva de Muse (MCP officiel `https://mcp.canva.com/mcp`, statut
`connected` le 7 déc. 2026) appartient à Muse : ses jetons OAuth vivent chez
Muse, pas chez Canva pour OMEGA AI. Le Worker
`fame-server.thastevefame.workers.dev` ne peut pas les réutiliser — il n'y a
aucun mécanisme pour les transférer, et le faire serait une fuite de jetons.

Il faut donc **une app Canva distincte, propre à OMEGA AI**, créée dans le
Developer Portal de Canva, avec son propre client ID / secret, et une
autorisation OAuth distincte donnée par Steve dans OMEGA AI. C'est le flux
standard Canva Connect : app publique, authorization code + PKCE (S256).

**Ne PAS utiliser une service app** (client credentials) pour le compte
personnel de Steve : une service app agit au nom de l'app elle-même, pas d'un
utilisateur Canva, et ses requêtes consomment un pool de crédits API payants
de l'équipe. Le compte personnel de Steve exige une app publique/privée avec
autorisation utilisateur.

## 2. App Canva à créer (Steve, puis Kit1)

1. Steve (ou Kit1 avec son compte Canva, jamais un mot de passe en chat) :
   https://www.canva.com/developers/apps → **Create an app**.
   - Nom : `OMEGA AI` (18 caractères max, c'est le nom affiché à Steve au
     moment de l'autorisation).
   - **Who can use your app?** : Public app (le compte personnel de Steve
     l'autorise ; une private app ne servirait qu'à une équipe Canva).
2. **Outside Canva → Start integrating** → activer **Canva REST APIs**.
3. **Outside Canva → Configuration → Credentials** : noter le **Client ID**,
   cliquer **Generate secret** — le secret n'est montré qu'une fois, le
   stocker aussitôt en secret du Worker (jamais dans le code, jamais dans
   GitHub, jamais dans le navigateur, jamais en chat).
4. **Scopes** (à cocher dans le portail — seuls les scopes cochés ici
   peuvent être demandés à l'exécution) :
   `design:content:read`, `design:content:write`, `design:meta:read`,
   `design:meta:write`, `asset:read`, `asset:write`, `folder:read`,
   `folder:write`, `brandtemplate:meta:read`, `brandtemplate:content:read`,
   `profile:read`, `openid`, `profile`.
   Les scopes ne sont pas cumulatifs : `asset:write` seul ne donne pas
   `asset:read` — demander chaque paire explicitement.
5. **Redirect URLs** — URL 1 (à enregistrer telle quelle dans le portail) :
   `https://fame-server.thastevefame.workers.dev/api/omega/canva/oauth/callback`
6. Secrets du Worker (Kit1, `wrangler secret put`) :
   `CANVA_CLIENT_ID`, `CANVA_CLIENT_SECRET`. Aucun autre secret Canva.

## 3. Flux OAuth (PKCE S256, côté serveur uniquement)

1. OMEGA AI (client) : `GET /api/omega/canva/auth/start` (session OMEGA AI
   obligatoire, rôle owner ou client vérifié). Le Worker génère
   `code_verifier` (43–128 caractères, aléatoire) + `code_challenge`
   (SHA-256 + base64url) + `state` (aléatoire), les stocke en D1 liés à la
   session (durée 10 min), et renvoie l'URL d'autorisation :
   `https://www.canva.com/api/oauth/authorize?code_challenge=…&code_challenge_method=S256&scope=…&response_type=code&client_id=…&state=…&redirect_uri=…`
2. Steve se connecte à Canva et autorise l'app OMEGA AI pour les scopes
   listés. Canva redirige vers le callback du Worker avec `code` + `state`.
3. Le Worker vérifie `state`, puis `POST /v1/oauth/token` avec
   `grant_type=authorization_code`, `code`, `code_verifier`, en Basic
   `base64(CANVA_CLIENT_ID:CANVA_CLIENT_SECRET)`.
4. Réponse Canva : `access_token` (courte durée) + `refresh_token` + expiry.
   Le Worker chiffre les jetons (AES-GCM, clé `CANVA_TOKEN_KEY` en secret)
   et les stocke en D1, table `canva_tokens` (user_id, access_token_chiffré,
   refresh_token_chiffré, expires_at, scopes, canva_user_id, created_at).
   **Les jetons ne quittent jamais le serveur.**
5. Rafraîchissement : quand l'access token expire, le Worker fait
   `POST /v1/oauth/token` avec `grant_type=refresh_token`. Chaque refresh
   token ne sert qu'**une seule fois** (docs Canva) : le nouveau refresh
   token renvoyé remplace l'ancien en D1 immédiatement. Si le refresh échoue
   (révoqué), le statut repasse à `not-connected` et OMEGA AI propose de
   reconnecter — jamais de boucle silencieuse.
6. Déconnexion : `POST /api/omega/canva/disconnect` → révocation du token
   (`POST /v1/oauth/revoke`) + suppression des jetons en D1.

## 4. Routes à livrer (Worker `fame-server.thastevefame.workers.dev`)

| # | Route | Rôle |
|---|---|---|
| 1 | `GET /api/omega/canva/status` | `{ connected, canva_user_id?, scopes? }`. Sans session : 401. Sans jeton : `connected:false`. |
| 2 | `GET /api/omega/canva/auth/start` | Génère PKCE + state, renvoie l'URL d'autorisation Canva. Session obligatoire. |
| 3 | `GET /api/omega/canva/oauth/callback?code&state` | Vérifie `state`, échange le code, chiffre et stocke les jetons, redirige vers OMEGA AI avec `?canva=connected` ou `?canva=error`. |
| 4 | `POST /api/omega/canva/disconnect` | Révoque le token, supprime les jetons en D1. Session obligatoire. |
| 5 | `GET /api/omega/canva/designs?query&continuation` | `GET /v1/designs` relayé (jeton du compte de Steve). |
| 6 | `POST /api/omega/canva/designs` | Corps : `{ designType:"preset"\|"custom", designTypeName?, width?, height?, title? }` → `POST /v1/designs`. Renvoie `{ designId, editUrl, viewUrl }`. |
| 7 | `GET /api/omega/canva/designs/:id` | `GET /v1/designs/{designId}` relayé (métadonnées, `edit_url`, `view_url`). |
| 8 | `POST /api/omega/canva/designs/:id/exports` | Corps : `{ format:"pdf"\|"jpg"\|"png"\|"gif"\|"pptx"\|"mp4", pages? }` → `POST /v1/designs/{designId}/exports`. Renvoie `{ exportId }` (job asynchrone). |
| 9 | `GET /api/omega/canva/designs/:id/exports/:exportId` | `GET /v1/designs/{designId}/exports/{exportId}` relayé ; quand `success`, le Worker télécharge le fichier en R2 (`omega-canva/<utilisateur>/<export-id>.<ext>`) et renvoie l'URL signée 24 h + bouton Télécharger. |
| 10 | `POST /api/omega/canva/assets/upload` | Corps : `{ name, url }` (URL publique https uniquement) → `POST /v1/assets/upload` (job asynchrone, à suivre). |
| 11 | `GET /api/omega/canva/brand-templates` | `GET /v1/brand-templates` relayé. Si Canva renvoie 403 (plan non inclus), le Worker renvoie `brand-template-not-included`, 0 appel retenté. |
| 12 | `POST /api/omega/canva/autofills` | Corps : `{ brandTemplateId, data, title? }` → `POST /v1/autofills` (job asynchrone). Même règle 403 que route 11. |

Règles : session obligatoire sur toutes les routes (fermer la faille
`POST /api/omega/ask` sans session) ; le Worker est le seul à voir les
jetons ; les exports sont stockés en R2 (lien signé 24 h, suppression auto
après 30 jours, comme les autres générations) ; journal D1 `canva_usage`
(action, design_id, format, created_at) — sans contenu privé.

## 5. Journal et stockage

- Table D1 `canva_tokens` : (user_id PK, access_token_enc, refresh_token_enc,
  expires_at, scopes, canva_user_id, updated_at). Chiffrement AES-GCM, clé
  `CANVA_TOKEN_KEY` en secret du Worker (générée par Kit1, jamais en chat).
- Table D1 `canva_usage` : (id, user_id, action, design_id, format, created_at).
- R2 `omega-generations` : `omega-canva/<utilisateur>/<export-id>.<ext>`,
  lien signé 24 h, suppression auto après 30 jours.
- Table D1 `jobs` (déjà conçue) : ajouter `provider="canva"`,
  `design_id`, `export_id`, `format`.

## 6. Interface OMEGA AI (Kit2, sur nouvelle consigne de Steve seulement)

Le panneau de création OMEGA AI a été retiré le 7 déc. 2026 à la demande de
Steve — **ne pas le réintroduire sans nouvelle consigne**. Quand Steve le
demandera, ajouter dans la console OMEGA AI (même style, sans panneau
MP3/JPG/MP4) :
- Bouton **« Connecter Canva »** (visible si `status.connected=false`) →
  `GET /api/omega/canva/auth/start` → redirection vers Canva.
- Badge **« Canva connecté »** + bouton **« Déconnecter »** (si connecté).
- Dans la boîte de réponse OMEGA AI : pour un design créé, afficher le nom,
  le lien **« Ouvrir dans Canva »** (`edit_url`) et, après export, le
  bouton **« ↓ Télécharger »** (même module `omega-media.js` que les autres
  médias, déjà en direct).
- Jamais de jeton, jamais de client secret, dans l'interface.

## 7. Limites honnêtes (dites tel quel)

- Canva ne génère pas de chanson MP3 et ne fait pas de hyper-mastering
  audio : ces deux types restent MusicOrb / Suno et Jam Jam.
- La génération d'image IA Canva (Generations API) consomme des crédits IA
  du compte Canva de Steve, selon son plan — OMEGA AI ne la déclenche jamais
  sans l'afficher et sans vérifier le statut du compte d'abord.
- L'autofill de modèles de marque dépend du plan Canva du compte : si le
  plan ne l'inclut pas, Canva renvoie 403 et OMEGA AI l'affiche tel quel
  (`brand-template-not-included`), sans réessayer.
- Les designs créés appartiennent au compte Canva personnel de Steve et
  restent éditables dans Canva — OMEGA AI ne les supprime jamais.
- Un compte Canva gratuit peut créer des designs et exporter ; certaines
  fonctionnalités (éléments Pro, certains modèles) exigent Canva Pro — Canva
  l'indique dans l'éditeur, OMEGA AI ne contourne rien.

## 8. Critères d'acceptation (vérifiables en direct)

1. `GET /api/omega/canva/status` sans session → 401.
2. `GET /api/omega/canva/status` avec session, sans connexion Canva →
   `{ connected:false }`.
3. Parcours complet (Steve autorise sur canva.com) → callback 200 →
   `status` → `{ connected:true, canva_user_id }`, jetons chiffrés en D1,
   rien dans le navigateur.
4. `POST /api/omega/canva/designs { designType:"preset", designTypeName:"post", title:"Test OMEGA" }`
   → `designId` + `editUrl` Canva ouvrable, design visible dans le compte
   Canva de Steve.
5. `POST /api/omega/canva/designs/:id/exports { format:"jpg" }` → job
   `success` + JPG en R2 + bouton Télécharger dans OMEGA AI.
6. `GET /api/omega/canva/designs/:id/exports/:exportId` avec un format
   invalide → `canva-bad-export-format`, 0 appel Canva.
7. Refresh token révoqué côté Canva → prochaine requête → `status`
   `connected:false` + proposition de reconnexion, 0 boucle.
8. `POST /api/omega/canva/disconnect` → jetons supprimés en D1,
   `status` → `connected:false`.
9. Demande `song` / `master` via Canva → `canva-no-music` /
   `canva-no-mastering`, 0 appel Canva.
