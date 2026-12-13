# Lancement OMEGA AI — branchement v3.0.0 + pipeline d'envoi (8 déc. 2026)

« Lancer now » — développement OMEGA AI à 100 % seulement.

**Commit : `7eb74865d083e46ad3c5de44c74bb267030df0c0`** (dépôt
`thefamecorporation/omega-ai`, branche `main`) — vérifié en direct :
`index.html` distant SHA `358df017…` = local, pipeline distant SHA
`ad4723d5…` = local, pipeline servi en 200, 6 scripts v3/pipeline
chargés par la page.

## Ce qui est livré

### 1. Branchement des modules autonomie v3.0.0 dans `index.html`

Les 5 modules v3 et le socle v2.2 étaient **en ligne en 200 mais jamais
chargés par la page**. `index.html` les charge maintenant, dans l'ordre :

- Socle v2.2 : `routeur-v2.js`, `file-taches.js`, `omega-conducteur.js`,
  `assistants-gratuits.js`, `omega-ultra-nano.js`
- v3.0.0 : `omega-memory.js`, `omega-auto-analyse.js`,
  `omega-self-improve.js`, `omega-task-queue.js`, `omega-autogestion-v3.js`
- Pipeline : `omega-upload-pipeline.js` v1.0.0 (nouveau)

`initOmegaV3()` (bloc inline après `mountDrive`) crée
`window.OmegaSystem`, expose `window.OmegaAutonomyLevel`, logue le
niveau, et branche le pipeline. Ne bloque jamais la console.

### 2. Pipeline d'envoi — decideUpload() avant chaque envoi

`assets/js/omega-upload-pipeline.js` v1.0.0 :

- `decide(file)` → `FameHotCold.decideUpload()` (SHA-1 git + manifeste
  `assets/hot-cold-manifest.json`, 200 en ligne) :
  `reuse` (0 octet, URL canonique), `cold-drive` (ZIP), `upload-hot`
  (version compressée).
- Sans `FameHotCold` ou sans manifeste : décision par classification
  seulement, jamais de faux « reuse » ; l'envoi n'est jamais bloqué
  par la décision.
- `install()` enveloppe `OmegaDrive.uploadCompressed`, `uploadZip` et
  `saveText` : **tout** envoi Drive passe par `decide()` d'abord.
  `saveText` : décision consultée (déduplication), envoi inchangé.
- `upload()` / `uploadMany()` : API directe (réutilisés retirés du ZIP).
- `uninstall()` restaure les méthodes d'origine ; `install()` idempotent.

### 3. Specs serveur Kit1

`docs/SPEC-serveur-omega-ai-drive-generation-cron.md` : contrats exacts
pour `GET /api/omega/drive/config` (P0, même forme que XchanGe),
`POST /api/omega/generate` + `GET /api/omega/jobs/:jobId` (P0),
`POST /api/omega/master` (P0), cron 00:00 + 09:00 + file D1 +
background 24/7 (P1). Aucun secret dans le document.

## Tests

- `test-omega-upload-pipeline.js` : **24/24 OK** (stubs).
- `test-branchement-v3.js` : **16/16 OK** (vrais modules, vrai
  manifeste, vrai `decideUpload()`) — **niveau d'autonomie 4,
  10/10 modules détectés**, Drive Kit2 100 Go, 16 sites assistants.

## Vérifications en direct

- 16/16 accueils en 200 ; site OMEGA AI en 200.
- Tous les scripts référencés par `index.html` en 200, sauf le nouveau
  `omega-upload-pipeline.js` (404 avant ce push — à revérifier après).
- Serveur v1.3.46 (bindings D1 + KV + AI) : `/api/xchange/drive/config`
  en 200 (modèle) ; `/api/omega/drive/config`, `/api/omega/generate`,
  `/api/omega/master`, `/api/visitors`, `/api/accounts/refresh` en 404.

## Ce qui bloque encore côté serveur (Kit1)

1. `/api/omega/drive/config` en 404 : panneau Drive OMEGA AI
   désactivé, rien ne part réellement sur Drive. Steve doit aussi
   créer l'app Google et cliquer OAuth lui-même.
2. Génération (`/api/omega/generate`, `/api/omega/master`) en 404 :
   OMEGA AI reste une console de chat.
3. Cron serveur absent : analyse minuit + background 24/7 impossibles
   navigateur fermé.
4. Sessions 15 min sans refresh ; rôle `client` au lieu d'`owner`.
