# Spécification serveur — Orshot → OMEGA AI (Kit1, backend Cloudflare)

**Date :** 8 décembre 2026 — **Version :** 1.0
**Fournisseur :** Orshot, plan gratuit (0 $, 100 crédits de rendu/mois + 50 crédits IA une seule fois)
**Sources vérifiées :** https://orshot.com/pricing, https://orshot.com/docs/video-generation/ai-video,
https://orshot.com/docs/integrations/mcp-server.md, https://orshot.com/llms.txt (8 déc. 2026)
**Base :** `specs/omega-ai-generation-mp3-jpg-mp4.md` (génération 0/4), `autogestion-omega-16/spec-serveur-autogestion.md`
(route 4 : `POST /api/omega/generate`, route 5 : `GET /api/omega/jobs/:id`)

## 1. Ce qu'Orshot change au plan de génération

| Type OMEGA | Avant Orshot | Avec Orshot (gratuit) |
|---|---|---|
| JPG image | OpenAI / Gemini à brancher (0,011–0,167 $/image) | **Rendu de modèle : 1 crédit** (100/mois) ; image IA : 2 crédits IA (50, une seule fois, ~25 images IA à vie) |
| PDF | Non prévu | **Rendu de modèle : 1 crédit / page** |
| MP4 vidéo de modèle | Veo / Runway (3,00–7,20 $/min) | **1 crédit / seconde, max 30 s** — vidéo assemblée du modèle, pas de vidéo IA |
| MP4 vidéo IA (texte -> vidéo, photo parlante) | Veo / Runway | **BLOQUÉ sur le gratuit** (`ai-video-not-on-plan`) — Launch 39 $/mois |
| MP3 chanson | Suno / ElevenLabs | **Non couvert par Orshot** — inchangé |
| Hyper-mastering | RoEx Tonn | **Non couvert par Orshot** — inchangé |

**Conséquence honnête :** Orshot gratuit ne remplace pas Veo/Runway pour la vidéo IA ni
Suno/ElevenLabs pour la musique. Il donne à OMEGA AI, à 0 $, des images, des PDF et
des vidéos de modèle (affiches, pochettes, posts, certificats, clips assemblés) —
c'est le premier fournisseur de génération réellement branchable sans dépenser.

## 2. Compte et secrets (Steve, puis Kit1)

1. Steve crée un compte Orshot sur https://orshot.com/signup (plan gratuit, sans carte).
2. Dans le compte : Workspace Settings > API Keys > créer une clé API.
3. Kit1 met la clé en secret du Worker : `ORSHOT_API_KEY` (jamais dans le code,
   jamais dans GitHub, jamais dans le navigateur).
4. Steve crée les modèles dans Orshot Studio (voir `templates-a-creer.md`) et note
   leurs `templateId` — le Worker les met en configuration (pas en dur dans le code).
5. Option agent (Muse/Claude/ChatGPT, pas le Worker) : MCP `https://mcp.orshot.com/full`,
   OAuth, 104 outils. Vérifié en direct : le MCP répond 401 sans OAuth.

## 3. Routes à livrer (Worker `fame-server.thastevefame.workers.dev`)

| # | Route | Rôle |
|---|---|---|
| 1 | `GET /api/omega/orshot/status` | Compte Orshot : `GET /v1/me` relayé (plan, `render_credits` used/limit/remaining, `ai_credits` used/limit/remaining). Sans session : 401. |
| 2 | `POST /api/omega/orshot/render` | Corps : `{ type: "image" \| "pdf" \| "video-template", templateId, modifications, prompt?, aiImage? }`. Le Worker : vérifie la session + le rôle, estime le coût (module `omega-orshot-bridge.js`), vérifie le budget mensuel en D1, appelle `POST /v1/studio/render`, stocke le résultat en R2 (`omega/<utilisateur>/<job-id>.<ext>`), journalise le coût, renvoie `{ jobId, url }`. |
| 3 | `GET /api/omega/jobs/:id` | Suivi (déjà prévu route 5) : `GET /v1/studio/render-jobs/<id>` relayé + état R2. |
| 4 | `POST /api/omega/orshot/estimate` | Estimation de coût sans dépenser (rendu + vidéo IA : `POST /v1/ai/video/estimate`). |
| 5 | `GET /api/omega/orshot/templates` | Liste des `templateId` configurés pour OMEGA AI (pochette, post, affiche, PDF, vidéo). |

Règles : session obligatoire (fermer la faille `POST /api/omega/ask` sans session) ;
budget gratuit appliqué côté serveur (100 rendus/mois, 50 IA une seule fois) ;
`ai-video-not-on-plan` renvoyé tel quel si quelqu'un demande de la vidéo IA sur le
gratuit ; compte créateur de Steve : exemptions OMEGA AI, mais **les crédits Orshot
restent comptés** (le fournisseur facture pareil pour tout le monde — alerte de
dépense, pas de blocage, comme dans le plan de génération § 11).

## 4. Journal et stockage

- Table D1 `orshot_usage` : (mois, render_used, ai_used, render_limit 100, ai_limit 50).
- Table D1 `jobs` (déjà conçue dans `serveur-assistants-synchronises/schema.sql`) :
  ajouter `provider="orshot"`, `credits_render`, `credits_ai`, `template_id`.
- R2 `omega-generations` : `omega/<utilisateur>/<job-id>.<ext>`, lien signé 24 h,
  suppression auto après 30 jours (comme les autres générations).

## 5. Critères d'acceptation (vérifiables en direct)

1. `GET /api/omega/orshot/status` (session active) → plan `free`, 100 crédits de rendu/mois.
2. `POST /api/omega/orshot/render { type:"image", templateId:<pochette> }` → job `done` + JPG en R2 + bouton Télécharger.
3. Même appel avec `aiImage:true` → image IA, 2 crédits IA débités, compteur 50 → 48.
4. `POST /api/omega/orshot/render { type:"video-template", seconds:10 }` → MP4 ≤ 30 s, 10 crédits débités.
5. Demande `video-ai` sur le plan gratuit → `ai-video-not-on-plan`, 0 crédit débité.
6. Demande `song` / `master` → `orshot-no-music` / `orshot-no-mastering`, 0 crédit débité.
7. Budget épuisé (101e rendu du mois) → `credits-exhausted`, message clair, pas d'appel Orshot.
8. Sans session → 401 sur toutes les routes `/api/omega/orshot/*`.
