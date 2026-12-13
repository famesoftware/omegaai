# Spécification serveur — Génération gratuite OMEGA AI (Kit1, backend Cloudflare)

**Date :** 8 décembre 2026 — **Version :** 1.0
**Fournisseurs gratuits (0 $, vérifiés en direct le 8 déc. 2026) :**
Orshot (images/PDF/vidéo de modèle), MusicOrb (chansons/clips), Jam Jam
(hyper-mastering). Base : `specs/omega-ai-generation-mp3-jpg-mp4.md`
(génération 0/4), `omega-orshot/spec-serveur-orshot.md`,
`autogestion-omega-16/spec-serveur-autogestion.md`.

## 1. Ce que le gratuit couvre — et ce qu'il ne couvre pas

| Type OMEGA | Fournisseur gratuit | Limite | Hors gratuit |
|---|---|---|---|
| JPG image | Orshot (rendu modèle, 1 crédit) | 100 rendus/mois ; image IA 2 crédits IA, 50 une seule fois | — |
| PDF | Orshot (1 crédit/page) | 100 rendus/mois | — |
| MP4 vidéo de modèle | Orshot (1 crédit/s, max 30 s) | 100 rendus/mois | Vidéo IA : Launch 39 $/mois |
| MP3 chanson | MusicOrb | 10 req/min, 100 req/jour | — |
| MP4 clip musical | MusicOrb (3 gratuits) | 3 clips, puis dès 4,99 $/mois | — |
| Hyper-mastering | Jam Jam | 10 min / 200 Mo, résultat 24 h | Stems : Premium requis |
| Image de repli | Workers AI BETA (déjà en direct) | Sans stockage, sans téléchargement | — |

**Conséquence honnête :** le gratuit donne à OMEGA AI des images, des PDF,
des vidéos de modèle, des chansons, des clips (3) et du mastering — à 0 $.
Il ne donne pas la vidéo IA libre (Veo/Runway, 3,00–7,20 $/min), ni les
stems, ni la voix parlée. Ces trois-là restent payants et bloqués proprement.

## 2. Comptes et secrets (Steve, puis Kit1)

1. Steve crée 3 comptes gratuits, sans carte :
   - Orshot : https://orshot.com/signup — clé API (Workspace Settings > API Keys)
   - MusicOrb : https://www.musicorb.ai — clé API (Developer Dashboard)
   - Jam Jam : https://jam-jam.org — clé API `jj_live_*` (Settings > API keys,
     scopes à cocher : `mastering:read`, `mastering:write`)
2. Kit1 met les 3 clés en secrets du Worker : `ORSHOT_API_KEY`,
   `MUSICORB_API_KEY`, `JAMJAM_API_KEY`. Jamais dans le code, jamais dans
   GitHub, jamais dans le navigateur.
3. Steve crée les modèles Orshot (voir `omega-orshot/templates-a-creer.md`)
   et note leurs `templateId` — le Worker les met en configuration.

## 3. Routes à livrer (Worker `fame-server.thastevefame.workers.dev`)

| # | Route | Rôle |
|---|---|---|
| 1 | `GET /api/omega/generation/status` | Les 3 comptes : plan, quotas restants (Orshot `/v1/me`, MusicOrb `/api/v1/usage`, Jam Jam `/me/usage`). Sans session : 401. |
| 2 | `POST /api/omega/generate` | Corps : `{ type: "image" \| "pdf" \| "video" \| "song" \| "master", ... }`. Le Worker : vérifie session + rôle, estime le coût (hub-gratuit.js), vérifie les quotas en D1, appelle le fournisseur, stocke en R2, journalise, renvoie `{ jobId, url }`. |
| 3 | `GET /api/omega/jobs/:id` | Suivi : statut fournisseur relayé + état R2. |
| 4 | `POST /api/omega/master` | Téléversement audio (max 200 Mo / 10 min) -> Jam Jam `POST /mastering/jobs` -> WAV en R2. Preset : Balanced par défaut ; cible : Spotify -14 LUFS par défaut. |
| 5 | `POST /api/omega/generate/estimate` | Estimation de coût sans dépenser (Orshot estimate, MusicOrb usage, Jam Jam capabilities). |
| 6 | `GET /api/omega/generation/templates` | Liste des `templateId` Orshot configurés (pochette, post, affiche, PDF, vidéo). |

Règles : session obligatoire sur toutes les routes ; budgets gratuits
appliqués côté serveur (Orshot 100/mois + réserve créateur 10, MusicOrb
100/jour, Jam Jam 10 min/200 Mo) ; `quota-exhausted` renvoyé tel quel ;
résultats Jam Jam téléchargés dans les 24 h (410 Gone après) ; compte
créateur de Steve : exemptions OMEGA AI, mais les crédits fournisseurs
restent comptés (le fournisseur facture pareil pour tout le monde).

## 4. Journal, stockage, file (D1 + R2)

- Table D1 `generation_usage` : (jour, fournisseur, utilise, limite).
- Table D1 `jobs` : ajouter `provider` (orshot/musicorb/jamjam),
  `credits_render`, `credits_ai`, `template_id`, `preset`, `cible_lufs`.
- R2 `omega-generations` : `omega/<utilisateur>/<job-id>.<ext>`, lien signé
  24 h, suppression auto après 30 jours. Sources mastering : `omega/uploads/<job-id>/`,
  supprimées après 7 jours.
- File serveur : priorité créateur > utilisateur, 1 appel à la fois par
  fournisseur, report au lendemain 09 h si quota épuisé (jamais perdu,
  jamais simulé). Vrai background 24/7 = Worker + D1 (cron) : sans onglet
  ouvert, rien ne tourne côté client.

## 5. Risques vérifiés (à surveiller)

- Jam Jam : `GET /api/v1/mastering/capabilities` depuis curl renvoie une
  page de défi Cloudflare (protection anti-bot). Vérifier l'accès depuis le
  Worker avant de promettre le mastering par API ; le repli navigateur
  (gratuit, sans compte) reste toujours possible.
- MusicOrb : `GET /api/v1/usage` sans clé renvoie 404 ; le compteur n'est
  lisible qu'avec une clé valide.
- Orshot : `GET /v1/me` sans clé renvoie 403 (endpoint réel, auth exigée).

## 6. Critères d'acceptation (vérifiables en direct)

1. `GET /api/omega/generation/status` (session active) -> 3 plans `free`,
   Orshot 100 rendus/mois, MusicOrb 100 req/jour.
2. `POST /api/omega/generate { type:"image" }` -> job `done` + JPG en R2
   + bouton Télécharger.
3. `POST /api/omega/generate { type:"song" }` -> MP3 en R2 + bouton Télécharger.
4. `POST /api/omega/master { preset:"Balanced" }` -> WAV masterisé en R2.
5. Demande `video-ia` -> `video-ia-payante`, 0 crédit débité.
6. Demande `stems` -> `jamjam-stems-premium`, 0 crédit débité.
7. Budget épuisé (101e rendu Orshot du mois) -> `credits-exhausted`, pas d'appel.
8. Sans session -> 401 sur toutes les routes `/api/omega/generation/*` et
   `/api/omega/master`.
