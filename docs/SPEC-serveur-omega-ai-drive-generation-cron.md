# SPEC serveur — OMEGA AI : Drive, génération, cron minuit, background 24/7

**Pour Kit1 — Worker Cloudflare `fame-server.thastevefame.workers.dev`
(v1.3.46, 9 déc. 2026, bindings D1 + KV + AI : true).**
**État vérifié le 9 déc. 2026 à 03:49 UTC :** `/api/xchange/drive/config`
est en 200 (modèle à suivre) ; `/api/omega/drive/config`,
`/api/omega/generate`, `/api/omega/master`, `/api/visitors`,
`/api/accounts/refresh` sont en 404.

Côté client, tout est prêt et poussé : autogestion v3.0.0 branchée dans
`index.html`, pipeline d'envoi (`decideUpload()` avant chaque envoi,
compression maximale + ZIP strict, Drive 100 Go
`famesoftwaresupport@gmail.com`, dossier « OMEGA AI »), tests 24/24 +
16/16. **Aucun secret dans ce document ni dans le code :** le `client_id`
Google et les clés des fournisseurs gratuits sont des secrets Worker,
jamais dans GitHub ni dans la page.

## 1. GET /api/omega/drive/config — P0 (débloque le panneau Drive)

Même forme que `/api/xchange/drive/config` (200, vérifié) :

```json
GET /api/omega/drive/config
-> 200
{
  "enabled": true,
  "clientId": "<client_id OAuth Google, secret Worker>",
  "folderName": "OMEGA AI",
  "account": "famesoftwaresupport@gmail.com",
  "scope": "https://www.googleapis.com/auth/drive.file",
  "quotaBytes": 107374182400
}
```

- `enabled: false` tant que l'app Google n'est pas créée (Steve crée
  l'app « OMEGA AI » depuis `famesoftwaresupport@gmail.com`, origine
  `https://thefamecorporation.github.io`, API Drive activée).
- Le client n'envoie que des fichiers **compressés + ZIP** (pipeline
  strict) ; le serveur ne reçoit jamais l'original.
- Acceptation : `curl` en 200 ; le panneau Drive d'OMEGA AI s'active ;
  Steve clique OAuth, autorise `drive.file`, un export de conversation
  arrive dans le dossier « OMEGA AI » du Drive.

## 2. POST /api/omega/generate — P0 (génération réelle MP3 / JPG / MP4)

OMEGA AI ne génère rien aujourd'hui : console de chat seulement
(0,19 $/min chanson, 0,99 $/min vidéo — tarifs affichés, non branchés).

```json
POST /api/omega/generate   (session vérifiée, rôle owner/client)
{ "kind": "mp3" | "jpg" | "mp4", "prompt": "...", "dureeSecondes": 60,
  "style": "…" }
-> 202 { "jobId": "…", "status": "queued", "estimationSecondes": 90 }

GET /api/omega/jobs/:jobId
-> 200 { "jobId": "…", "status": "running" | "done" | "failed",
         "resultUrl": "https://…/omega-media/<id>.mp3", "erreur": null }
```

- Génération gratuite d'abord (Orshot / MusicOrb / Jam Jam — clés en
  secrets Worker, jamais en clair) ; file D1 `omega_jobs`
  (id, kind, prompt, status, created_at, result_r2_key).
- Résultat stocké en R2, bucket `omega-media` (à créer, comme
  `xchange-media`) ; le fichier servi est ensuite compressé + ZIP
  avant archivage Drive (pipeline client).
- Limites : un job à la fois par utilisateur ; refus 429 au-delà ;
  jamais de génération sans session ; prompts journalisés sans données
  personnelles.
- Acceptation : un MP3, un JPG et un MP4 générés de bout en bout depuis
  la console OMEGA AI, avec bouton Télécharger ; routes en 200.

## 3. POST /api/omega/master — P0 (hyper-mastering)

```json
POST /api/omega/master   (session vérifiée)
{ "audioId": "…", "preset": "streaming" | "club" | "radio" }
-> 202 { "jobId": "…", "status": "queued" }
GET /api/omega/jobs/:jobId   (même forme que §2, resultUrl .mp3 masterisé)
```

- Même file `omega_jobs` (`kind: "master"`), même bucket R2.
- Acceptation : un MP3 re-téléversé revient masterisé, téléchargeable.

## 4. Cron minuit + balayage 09 h + background 24/7 — P1

Le plan quotidien d'OMEGA AI (conducteur v3, `planifierQuotidien()`)
ne tourne aujourd'hui que navigateur ouvert :

| Heure (America/Toronto) | Tâche | Déclencheur serveur |
|---|---|---|
| 00:00 | Auto-analyse quotidienne des 16 sites, résultats sur Drive | Cron Worker `scheduled`, D1 `omega_analyses` |
| 09:00 | Balayage quotidien (sécurité et argent d'abord) | Cron Worker `scheduled`, D1 `omega_analyses` |
| En continu | File de tâches (routage 16 sites, escalade après 3 échecs) | Worker + file D1 `omega_tasks` + KV |

- Tables D1 : `omega_tasks` (id, type, site, priorite, statut,
  tentatives, created_at, updated_at), `omega_analyses` (date, site,
  statut_http, taille, resume, alertes), `omega_memory_index`
  (cle, resume_chiffre, updated_at — résumés seulement, jamais le
  texte brut ; chiffrement AES-256-GCM, clés jamais sur le serveur).
- Le Worker appelle les 16 sites en HTTP, compare avec le jour
  précédent (deltas, alertes), écrit le rapport sur le Drive OMEGA AI
  (compte de service ou OAuth délégué — jamais de jeton utilisateur
  en clair), et met en file les tâches P0.
- Acceptation : à 00:00, un rapport d'analyse daté du jour apparaît
  sur le Drive ; la file avance navigateur fermé ; escalade vers
  Kit2 puis Steve après 3 échecs (voir autogestion v2.2).

## 5. Ce qui reste aussi à Kit1 (rappel, hors de cette spec)

- `GET /api/accounts/refresh` (sessions 15 min aujourd'hui, sans
  refresh) ; rôle `owner` pour le compte de Steve (renvoie `client`) ;
  gate serveur (refuser `/api/*` sans session) ; double PIN serveur ;
  vie privée serveur (refus d'accès aux données personnelles, même
  `owner`) ; `/api/visitors` + `/api/listens/total` (comptage
  centralisé des 16 sites).

## 6. Ordre suggéré

1. `GET /api/omega/drive/config` (débloque le panneau, 1 route).
2. `POST /api/omega/generate` + `GET /api/omega/jobs/:jobId` + bucket
   `omega-media` (débloque la génération).
3. `POST /api/omega/master` (même file, même bucket).
4. Cron 00:00 + 09:00 + file D1 (débloque le background 24/7).
