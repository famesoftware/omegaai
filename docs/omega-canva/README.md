# Canva (compte personnel de Steve) → OMEGA AI

**Date :** 8 décembre 2026 — **Version :** 1.0
**Décision de Steve (8 déc. 2026) :** connecter OMEGA AI à son compte Canva personnel.
**Sources vérifiées le 8 déc. 2026 :** https://www.canva.dev/docs/apps/rest-apis/authentication/,
https://www.canva.dev/docs/apps/rest-apis/scopes/,
https://www.canva.dev/docs/apps/rest-apis/reference/,
https://www.canva.dev/docs/apps/quickstart/
**Vérifié en direct :** `GET https://api.canva.com/rest/v1/users/me` sans jeton → 401
(endpoint réel, authentification exigée) ; connexion Canva de Muse (MCP officiel) :
status `connected` — connexion DISTINCTE, propre à Muse, NON réutilisable par le Worker.

## Pourquoi une app Canva propre

La connexion Canva de Muse appartient à Muse : ses jetons vivent chez Muse.
Le Worker ne peut pas les réutiliser. Il faut une app Canva distincte, propre à
OMEGA AI (Developer Portal, client ID / secret propres), et une autorisation
OAuth distincte donnée par Steve dans OMEGA AI. Flux : app publique,
authorization code + PKCE (S256). Ne PAS utiliser une service app (client
credentials) : elle agit au nom de l'app, pas du compte personnel de Steve, et
consomme un pool de crédits API payants.

## Fichiers

| Fichier | Rôle |
|---|---|
| `canva-client.js` | Client REST Connect API : URL d'autorisation PKCE, échange de code, refresh (usage unique), designs (liste/création/lecture/pages/formats), exports (création/suivi), assets (upload), brand templates, autofill, profil. Aucune clé en dur. |
| `omega-canva-bridge.js` | Pont OMEGA AI → Canva : statut, préparation création/export/autofill, limites (chanson et mastering bloqués, 0 appel Canva). Jamais de simulation : sans compte connecté → `canva-not-connected`. |
| `spec-serveur-canva.md` | Spécification backend pour Kit1 : app Canva, secrets, flux OAuth, 12 routes `/api/omega/canva/*`, D1 chiffré, R2, critères d'acceptation. |
| `etapes-steve.md` | Étapes exactes que Steve doit faire : créer l'app, scopes, redirect URL, autoriser son compte, vérifier. Aucun mot de passe ni clé en chat. |
| `patch-autogestion-canva.json` | Proposition d'ajout à l'autogestion (à fusionner, puis recalibrer). |
| `tests/test-canva-connector.js` | **28/28 tests** (fetch simulé, zéro réseau, zéro clé). |

## Utilisation

```bash
cd ~/workspace/fame-software/omega-canva
node tests/test-canva-connector.js   # 28/28
```

```js
const Canva = require("./canva-client.js");
Canva.buildAuthUrl({ clientId: "…", redirectUri: "https://fame-server.thastevefame.workers.dev/api/omega/canva/oauth/callback", codeChallenge: "…" });
// -> { url: "https://www.canva.com/api/oauth/authorize?code_challenge=…&code_challenge_method=S256&scope=…&response_type=code&client_id=…", scopes: [...] }
const Bridge = require("./omega-canva-bridge.js");
Bridge.preparerCreation(true, { type: "post", title: "Test OMEGA" });
// -> { action: "create-design", designTypeName: "post", … }
Bridge.preparerCreation(false, { type: "post" });
// -> { bloque: true, code: "canva-not-connected", … }
```

## Ce qu'il reste à faire pour activer la connexion réelle

1. **Steve — app Canva :** créer l'app `OMEGA AI` sur https://www.canva.com/developers/apps
   (voir `etapes-steve.md`), noter le client ID, générer le secret **une seule fois**.
   Ne pas envoyer le secret en chat — il va en secret du Worker (Kit1).
2. **Kit1 — backend :** `CANVA_CLIENT_ID` + `CANVA_CLIENT_SECRET` en secrets du
   Worker, livrer les 12 routes de `spec-serveur-canva.md`, D1 `canva_tokens`
   (chiffré) + `canva_usage`, R2 `omega-generations`.
3. **Steve — autorisation :** bouton « Connecter Canva » dans OMEGA AI, autoriser
   sur canva.com, badge « Canva connecté ».
4. **Kit2 — interface :** ajouter le bouton Canva + le badge **uniquement sur
   nouvelle consigne de Steve** (le panneau de création OMEGA AI a été retiré
   le 7 déc. 2026 à sa demande — ce connecteur ne réintroduit aucune interface).
5. **Paiements / prix :** aucun paiement branché ; Canva ne génère pas de chanson
   MP3 et ne fait pas de hyper-mastering (restent MusicOrb / Suno et Jam Jam) ;
   la génération d'image IA Canva consomme les crédits IA du compte de Steve.

## Poussé / bloqué

- **Poussé :** `thefamecorporation/omega-ai`, branche `main`, commit `288f6d5fabd2c24d1e5bfe460c018ecf6b152c29`
  (8 déc. 2026) : `docs/omega-canva/` (README, `canva-client.js`,
  `omega-canva-bridge.js`, `spec-serveur-canva.md`, `etapes-steve.md`,
  `patch-autogestion-canva.json`, `tests/test-canva-connector.js`). Tête vérifiée
  avant le push (`303fd3e`, dossier `docs/omega-canva` inexistant — aucune
  divergence) ; contenu distant revérifié après le push (7 fichiers présents,
  `canva-client.js` SHA `7128eb0e…`). Site OMEGA AI en ligne en 200.
- **Bloqué 403 (`r3rproduction`) :** rien à pousser là — OMEGA AI vit sur `thefamecorporation`.
- **Backend (Kit1) :** voir `spec-serveur-canva.md`.
