# Orshot (plan gratuit) → OMEGA AI

**Date :** 8 décembre 2026 — **Version :** 1.0
**Décision de Steve (8 déc. 2026) :** Orshot, plan gratuit.
**Sources vérifiées le 8 déc. 2026 :** https://orshot.com/pricing, https://orshot.com/docs/video-generation/ai-video,
https://orshot.com/docs/integrations/mcp-server.md, https://orshot.com/llms.txt
**Vérifié en direct :** `GET https://api.orshot.com/v1/me` sans clé → 403 `{"error":"Access Forbidden"}`
(endpoint réel, authentification exigée) ; MCP `https://mcp.orshot.com/full` → 401 (OAuth exigé) ;
https://orshot.com/pricing → 200.

## Plan gratuit — limites exactes

| | Plan gratuit |
|---|---|
| Prix | **0 $ pour toujours, sans carte bancaire** |
| Crédits de rendu | **100 / mois** (recharge à la date anniversaire d'inscription) ; 1 crédit = 1 image = 1 page PDF = 1 seconde de vidéo |
| Crédits IA | **50, une seule fois** (pas de recharge mensuelle) : image IA = 2, voix off = 1 / 10 s (2 premium), suppression de fond = 1 |
| Vidéo de modèle | Max **30 s** par vidéo |
| Workspace / équipe | 1 workspace, 1 membre |
| Débit | 100 requêtes / minute |
| Modèles | Illimités, API complète, Studio inclus |
| Publication sociale | Brouillons et aperçus OK ; publication sur un compte connecté = plan payant |

## Ce que le gratuit NE fait PAS — dit tel quel

- **Vidéo IA** (texte → vidéo, image → vidéo, photo parlante) : plan payant uniquement.
  `POST /v1/ai/video` renvoie `ai-video-not-on-plan`. Le client bloque **avant** l'appel.
  Déblocage : plan Launch **39 $/mois** (1 500 crédits de rendu + 300 crédits IA/mois, ~100 s de vidéo IA HD).
- **Voix parlée** : plan payant uniquement (`ai-speech-not-on-plan`).
- **Musique / chanson MP3** : Orshot n'en génère pas — reste Suno / ElevenLabs.
- **Hyper-mastering audio** : Orshot n'en fait pas — reste RoEx Tonn.

## Ce que le gratuit DONNE à OMEGA AI (à 0 $)

- Images JPG/PNG/WebP rendues depuis un modèle (1 crédit) — pochettes, posts, affiches.
- Images IA via `.prompt` sur une couche image (2 crédits IA + 1 rendu) — ~25 images IA à vie.
- PDF rendus depuis un modèle (1 crédit / page).
- Vidéos MP4 assemblées depuis un modèle (1 crédit / seconde, max 30 s).

## Fichiers

| Fichier | Rôle |
|---|---|
| `orshot-client.js` | Client REST : `POST /v1/studio/render`, `GET /v1/studio/render-jobs/<id>`, `POST /v1/ai/video` (+ estimate), `GET /v1/ai/presets`, `GET /v1/me`. Clé via options / `ORSHOT_API_KEY`, jamais en dur. Garde budget gratuit + mapping d'erreurs FR/EN. |
| `omega-orshot-bridge.js` | Pont OMEGA AI → Orshot : estime le coût, vérifie le budget, construit le rendu, bloque chanson / mastering / vidéo IA (gratuit). Statuts `fait` / `bloque`, jamais de simulation. |
| `spec-serveur-orshot.md` | Spécification backend pour Kit1 : routes `/api/omega/orshot/*`, secrets, journal D1, R2, critères d'acceptation. |
| `templates-a-creer.md` | Les 5 modèles à créer dans Orshot Studio (pochette, post, affiche, PDF, clip vidéo) + champs dynamiques. Aucun `templateId` inventé. |
| `patch-autogestion-orshot.json` | Proposition d'ajout à l'autogestion (6 options, 4 couvertes + vidéo IA bloquée + budget) — à fusionner, puis relancer la calibration. |
| `tests/test-orshot-connector.js` | **28/28 tests** (fetch simulé, zéro réseau, zéro clé). |

## Utilisation

```bash
cd ~/workspace/fame-software/omega-orshot
node tests/test-orshot-connector.js   # 28/28
```

```js
const Orshot = require("./orshot-client.js");
const Bridge = require("./omega-orshot-bridge.js");
Bridge.estimer({ type: "image", aiImage: true });
// -> { renderCredits: 1, aiCredits: 2, couvertGratuit: true, ... }
Bridge.estimer({ type: "song" });
// -> { bloque: true, code: "orshot-no-music", ... }
const budget = new Orshot.FreeBudget(); // 100 rendus/mois + 50 IA une seule fois
```

## Ce qu'il reste à faire pour activer la génération réelle

1. **Steve — compte Orshot :** créer un compte gratuit sur https://orshot.com/signup (sans carte),
   puis Workspace Settings > API Keys > créer une clé. **Ne pas envoyer la clé en chat.**
2. **Steve — modèles :** créer les 5 modèles dans Orshot Studio (voir `templates-a-creer.md`),
   noter leurs `templateId`.
3. **Kit1 — backend :** mettre `ORSHOT_API_KEY` en secret du Worker, livrer les routes
   de `spec-serveur-orshot.md` (`/api/omega/orshot/status`, `/render`, `/estimate`, `/templates`),
   journal D1 + R2 `omega-generations`.
4. **Kit2 — interface :** réintroduire le panneau de création OMEGA AI (retiré le 7 déc. 2026
   à la demande de Steve) **uniquement sur nouvelle consigne de Steve**, avec le bouton
   Téléchargement entre Copier et FR.
5. **Paiements / prix :** aucun paiement branché ; prix client des images Orshot à fixer
   (proposition du plan de génération : 0,49 $ standard / 0,99 $ HD — à valider par Steve).

## Poussé / bloqué

- **Poussé :** `thefamecorporation/omega-ai`, branche `main`, commit `55a121ca2052e0a0b18c57798c3017f07f4f6f65`
  (8 déc. 2026) : `docs/omega-orshot/` (README, `orshot-client.js`, `omega-orshot-bridge.js`,
  `spec-serveur-orshot.md`, `templates-a-creer.md`, `patch-autogestion-orshot.json`,
  `tests/test-orshot-connector.js`). Tête vérifiée avant le push (`fcef8cd0`, autogestion v2.2) ;
  contenu distant revérifié après le push (`orshot-client.js` présent, SHA `075fd0d4…`).
- **Bloqué 403 (`r3rproduction`) :** rien à pousser là — OMEGA AI vit sur `thefamecorporation`.
- **Backend (Kit1) :** voir `spec-serveur-orshot.md`.
