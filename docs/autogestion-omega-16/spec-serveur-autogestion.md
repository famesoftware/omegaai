# Spécification serveur — Autogestion OMEGA AI (Kit1, backend Cloudflare)

**Date :** 8 décembre 2026 — **Version :** 2.2
**Serveur :** `https://fame-server.thastevefame.workers.dev` (v1.3.44 constatée le 7 déc. 2026)
**Base :** `specs/spec-serveur-complete-2026-12-07.md` (12 routes demandées en 404),
`specs/omega-ai-generation-mp3-jpg-mp4.md` (génération 0/4),
`serveur-assistants-synchronises/` (file D1 déjà conçue : `src/queue.js`, `src/registry.js`, `src/worker.js`, `schema.sql`).

## 1. Ce qui existe déjà (vérifié)

- `GET /api/health` (200, v1.3.44), `GET /api/apps/status` (6/6 applications — XchanGe absent),
  `POST /api/omega/ask` (200, Workers AI llama-3.3-70b, **sans authentification** — faille à fermer),
  `GET /api/omega/capabilities` (5/7 live : ask, quotes, voice, image BETA, evaluations ; video et songs indisponibles),
  `GET /api/omega/image/generate` (BETA, Workers AI flux-1-schnell, sans stockage ni téléchargement),
  `POST /api/accounts/login` (existe), `GET /api/pin/status` (existe).
- File D1 conçue (non déployée) : `serveur-assistants-synchronises/schema.sql` — tables
  `tasks` (seq globale, dedup_hash, claim avec bail 15 min, heartbeat), `counters`, journal.

## 2. Routes à livrer (ordre : file d'abord, génération ensuite)

| # | Route | Rôle | Priorité |
|---:|---|---|---|
| 1 | `POST /api/tasks` + `GET /api/tasks?site=&status=` + `POST /api/tasks/:id/claim|complete|fail` | File partagée serveur (miroir de `file-taches.js`) : création, prise avec bail, fin, journal | P0 |
| 2 | `GET /api/sites` | Registre des 16 sites (miroir de `registre-16.json`) | P0 |
| 3 | `POST /api/omega/search` | Recherche en ligne côté serveur (agrégation Wikipédia / Wikidata / DuckDuckGo, sans clé) | P1 |
| 4 | `POST /api/omega/generate` | Génération MP3/JPG/MP4 (types `song`, `image`, `video`) — file de jobs, quotas, crédits | P0 (Steve) |
| 5 | `GET /api/omega/jobs/:id` | Suivi d'un job de génération | P0 |
| 6 | `POST /api/omega/master` | Hyper-mastering d'un fichier audio téléversé | P0 (Steve) |
| 7 | `POST /api/accounts/refresh` | Refresh de session (sessions 15 min → 1 h) | P1 |
| 8 | `POST /api/devices/register` + `GET /api/devices` | Registre d'appareils de confiance (hash seulement, jamais IMEI en clair) | P1 |
| 9 | `GET /api/accounts/role` | Rôle du compte (définir celui de Steve comme `owner` en base D1) | P1 |
| 10 | `POST /api/visitors/track` + `GET /api/visitors/summary` | Compteurs visiteurs centralisés des 16 sites | P2 |
| 11 | `GET /api/apps/status` (XchanGe) | Ajouter XchanGe (7e application) | P1 |
| 12 | `POST /api/xchange/*` | Posts, profils, badges, vérifications XchanGe (badge vert, bleu, or) | P1 |
| 13 | `POST /api/omega/credits` | Crédits / quotas de génération par compte | P1 |
| 14 | Cron Worker (toutes les heures + 09 h + 10 h) | Balayage quotidien, publication organique, relance des tâches bloquées — le vrai background 24/7 | P1 |

## 3. Génération : fournisseurs, stockage, prix (décisions de Steve en attente)

- **MP3 :** Suno via agrégateur (~0,06–0,10 $ US/génération) ou ElevenLabs Music
  (0,38–0,75 $ US/chanson). Prix affiché 0,19 $/min (tenable).
- **JPG :** OpenAI ou Canva (app Canva Connect OAuth) — prix à fixer (proposé 0,49 $ / 0,99 $).
- **MP4 :** Veo 3.1 Fast (0,12 $/s = 7,20 $/min) ou vidéo avec son la moins chère
  (~0,05 $/s = 3,00 $/min). **Prix affiché 0,99 $/min = perte de 2 à 6 $/min — à relever
  par Steve avant tout lancement** (proposition : prix par clip 0,99–2,99 $).
- **Hyper-mastering :** RoEx Tonn (ou équivalent) — prix à fixer.
- **Stockage :** bucket R2 `omega-generations` (à vérifier : `r2_mirror_configured: true`
  seulement), fichiers `omega/<utilisateur>/<job-id>.<ext>`, lien signé 24 h,
  suppression auto après 30 jours ; sources mastering supprimées après 7 jours.
- **Clés :** aucun secret dans le navigateur ni dans GitHub — secrets du Worker uniquement.
- **Paiements :** aucun parcours branché nulle part — à décider par Steve avant de facturer.
- **Compte créateur :** exemptions de Steve (aucune restriction sur ses commandes)
  vérifiées côté serveur à chaque requête, jamais depuis le navigateur.

## 4. Sécurité (non négociable)

- `POST /api/omega/ask` doit exiger une session (faille actuelle : 200 sans session).
- Gate serveur : refuser `/api/omega/*` sans session active vérifiée.
- Vétos absolus, jamais levés : retraits NDAX, kill switch, journalisation,
  ouverture WB1 aux clients, KYC/AML, verrouillage PIN, auto-promotion owner.
- Journal des coûts de génération (job, utilisateur, type, coût fournisseur, URL R2).
- Limites de débit par compte, taille max du prompt et du fichier, filtre de contenu.

## 5. Critères d'acceptation (vérifiables en direct)

1. `POST /api/tasks` crée une tâche, `claim` + `complete` fonctionnent, doublon actif → 409.
2. `POST /api/omega/generate {type:"image"}` → job créé, `GET /api/omega/jobs/:id` → `done` + lien R2 signé.
3. `POST /api/omega/generate {type:"song"}` et `{type:"video"}` → jobs `done` avec fichiers MP3/MP4.
4. `POST /api/omega/master` avec un MP3 → MP3 masterisé en retour.
5. `POST /api/accounts/refresh` → nouveau jeton ; session > 15 min.
6. `GET /api/accounts/role` (compte de Steve) → `owner`.
7. `GET /api/apps/status` → 7/7, XchanGe `online: true`.
8. Cron 09 h : balayage des 16 sites exécuté sans onglet ouvert (journal D1 à l'appui).
