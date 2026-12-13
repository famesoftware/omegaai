# OMEGA AI — Pipeline d'envoi v1.0.0 + branchement v3.0.0 (8 déc. 2026)

« Lancer now » — développement OMEGA AI à 100 % seulement.

## Ce qui est branché dans `index.html`

Ordre de chargement (après `omega-drive.js`) :

1. **Socle v2.2** — `fame-autogestion/routeur-v2.js`, `file-taches.js`,
   `omega-conducteur.js`, `assistants-gratuits.js`, `omega-ultra-nano.js`
   (déjà en ligne en 200, jamais chargés par la page avant ce lot).
2. **Autonomie v3.0.0** — `omega-memory.js`, `omega-auto-analyse.js`,
   `omega-self-improve.js`, `omega-task-queue.js`, `omega-autogestion-v3.js`
   (déjà en ligne en 200, jamais chargés par la page avant ce lot).
3. **Pipeline d'envoi** — `assets/js/omega-upload-pipeline.js` v1.0.0 (nouveau).

Initialisation (`initOmegaV3`, dans le bloc inline après `mountDrive`) :
crée `window.OmegaSystem = OmegaAutogestionV3.creerSysteme()`, expose
`window.OmegaAutonomyLevel`, logue le niveau dans la console, et branche
le pipeline (`OmegaUploadPipeline.install()`). Ne bloque jamais la console :
toute erreur est avalée, OMEGA AI reste utilisable.

Vérifié en Node (tests d'intégration, vrais modules) : **niveau 4
(Autonome), 10/10 modules détectés**, Drive Kit2 100 Go, 16 sites
assistants, plan quotidien 4 tâches.

## Pipeline d'envoi — decideUpload() avant chaque envoi

`OmegaUploadPipeline` (voir `assets/js/omega-upload-pipeline.js`) :

- `decide(file)` → `FameHotCold.decideUpload()` avec le SHA-1 git du
  contenu et le manifeste `assets/hot-cold-manifest.json` (200 en ligne).
  - `reuse` : contenu déjà en ligne → URL canonique, 0 octet envoyé.
  - `cold-drive` : original/archive → regroupé en ZIP (analyse +
    compression maximale + ZIP strict, jamais l'original tel quel).
  - `upload-hot` : nouveau contenu chaud → `uploadCompressed`
    (analyse + compression maximale).
- Sans `FameHotCold` ou sans manifeste : décision par classification
  seulement, jamais de faux « reuse » ; l'envoi n'est jamais bloqué
  par la décision.
- `install()` enveloppe `OmegaDrive.uploadCompressed`, `uploadZip` et
  `saveText` : **tout** envoi Drive passe par `decide()` d'abord.
  `saveText` (exports textuels) : décision consultée pour la
  déduplication, envoi inchangé ensuite (texte d'export, déjà minimal).
- `upload(file, meta)` / `uploadMany(files, meta)` : API directe du
  pipeline (réutilisés retirés du ZIP, gain affiché).
- `uninstall()` restaure les méthodes d'origine ; `install()` est
  idempotent.

## Tests

- `tests/test-omega-upload-pipeline.js` : **24/24 OK** (stubs).
- `tests/test-branchement-v3.js` : **16/16 OK** (vrais modules, vrai
  manifeste, vrai `decideUpload()`).

```
node docs/omega-upload-pipeline/tests/test-omega-upload-pipeline.js
node docs/omega-upload-pipeline/tests/test-branchement-v3.js
```

## Limites honnêtes

- La route serveur `/api/omega/drive/config` est en 404 (v1.3.46) :
  sans elle, le panneau Drive OMEGA AI reste désactivé et rien ne part
  réellement sur Drive — le pipeline est vérifié hors ligne et en
  intégration Node, pas de bout en bout. Steve doit aussi créer l'app
  Google et cliquer OAuth lui-même.
- Le vrai background 24/7, navigateur fermé, exige Worker + file +
  cron côté serveur (Kit1) — voir
  `docs/SPEC-serveur-omega-ai-drive-generation-cron.md`.
- L'auto-analyse quotidienne démarre seule à l'ouverture de la page
  (une fois par jour, résultats sur Drive si connecté) : c'est le
  comportement documenté du module v3, pas un effet de bord du
  branchement.
