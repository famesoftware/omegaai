# SPEC backend (Kit1) — Routes et clés requises (build écosystème complet)

**Date : 8 déc. 2026. Rien de simulé :** chaque route ci-dessous est aujourd'hui
en 404 (ou renvoie un rôle incorrect) ; le client ne fait que créer la tâche et
la BLOQUER avec sa raison, jamais simuler une réussite. Aucune clé en clair
dans ce fichier ni dans le code : les clés vivent côté serveur uniquement
(variables d'environnement).

## 1. Routes serveur OMEGA AI (génération réelle)

Spécifications détaillées : `../omega-generation-gratuite/spec-serveur-generation-gratuite.md`,
`../omega-orshot/spec-serveur-orshot.md`, `../autogestion-omega-16/spec-serveur-autogestion.md`.

| Route | Méthode | Objet | État actuel |
|---|---|---|---|
| `/api/omega/generate` | POST | Génération image (JPG), chanson (MP3), vidéo (MP4) — type=image/song/video, et les 3 en même temps | 404 |
| `/api/omega/master` | POST | Hyper-mastering d'un fichier audio existant | 404 |
| `/api/omega/image/generate` | POST | Aperçu BETA image (en direct, sans stockage ni téléchargement) | partiel (aperçu seulement) |
| `/api/omega/*` | — | Toutes les routes OMEGA AI exigent une session active vérifiée côté serveur (le gate client ne suffit pas) | gate client seulement |

## 2. Routes comptes / sessions / appareils

| Route | Méthode | Objet | État actuel |
|---|---|---|---|
| `/api/kit2/tasks` | GET/POST | File de tâches Kit2 (assistant gratuit d'OMEGA AI) — spec : `../kit2-omega-bridge/spec-serveur-kit2.md` | 404 |
| `/api/accounts/refresh` | POST | Refresh de session (sessions serveur 15 min -> 1 h sans utilisation) | 404 |
| `/api/devices/register` | POST | Appareils de confiance (cellulaire de Steve) | 404 |
| `/api/accounts/role` | GET | Rôle du compte : le serveur renvoie `client` pour Steve, attendu `owner` | renvoie `client` |
| `/api/pin/status` | GET | Double PIN, re-vérification 60 s | en place (vérification client) |
| `/api/visitors/*` | — | Comptage centralisé des visiteurs des 16 sites (les compteurs locaux ne comptent qu'une origine) | spec prête, Kit1 |

## 3. Clés API à créer côté serveur (comptes gratuits, jamais en dur)

Spécifications détaillées : `../omega-canva/spec-serveur-canva.md`,
`../omega-orshot/spec-serveur-orshot.md`,
`../omega-generation-gratuite/spec-serveur-generation-gratuite.md`.

| Service | Clé / autorisation | Objet | État |
|---|---|---|---|
| Orshot | Clé API Orshot | Génération image/vidéo/audio (budget créateur) | à créer |
| MusicOrb | Clé API MusicOrb | Génération musicale gratuite optimisée | à créer |
| Jam Jam | Clé API Jam Jam | Génération musicale gratuite optimisée | à créer |
| Canva | Autorisation **Canva Connect côté serveur** (compte Canva personnel de Steve) | Export MP4/JPG depuis OMEGA AI | à faire — la connexion Canva de Muse n'est PAS réutilisable par OMEGA AI |
| Spotify | Client ID + Client Secret (dashboard developer.spotify.com) | Recherche catalogue, extraits 30 s | à créer — le compte propriétaire doit avoir Spotify Premium (règle fév. 2026) |
| YouTube | Clé API YouTube Data v3 (Google Cloud, gratuite, quota 10 000 unités/jour) | Recherche vidéos, détails chaînes | à créer |
| Genius | Access token (gratuit) | Recherche titres, annotations | à créer |
| Jamendo | Client ID (gratuit) | Recherche titres/artistes | à créer |
| Freesound | Clé API (gratuite) | Recherche sons | à créer |
| Musixmatch | Clé API (gratuite, limitée/jour) | Paroles | à créer |
| Pixabay | Clé API (gratuite) | Photos/vidéos | à créer |
| Unsplash | Access Key (gratuite, 50 req/h en démo) | Photos | à créer |
| Giphy | Clé API (gratuite) | GIFs | à créer |
| Coverr | Clé API (gratuite) | Vidéos libres | à créer |
| Cloudflare Workers AI | Account ID + API Token (compte Cloudflare gratuit, 10 000 Neurons/jour) | Génération d'images FLUX | à créer |
| Discogs | Token personnel (optionnel, gratuit) | Discographie, sorties | optionnel |

## 4. Bloqués définitivement (ne pas contourner)

- **Last.fm** : création de clé réservée aux comptes Pro (4,99 €/mois) depuis le
  1er déc. 2026. Remplaçant gratuit déjà intégré : **ListenBrainz** (sans clé).
- **Pexels** : nouvelles clés en pause. Utilisable avec une clé existante
  seulement. Remplaçants gratuits déjà intégrés : Unsplash, Pixabay, Openverse,
  Wikimedia Commons, Picsum.
- **Meta Graph API (Facebook/Instagram)** : publication directe exige App Review
  (publication-organique passe par les connecteurs Muse déjà connectés, avec
  validation de Steve — ne pas promettre la publication directe).
- **Reddit** : lecture `.json` sans authentification fermée depuis le 28 mai 2026
  (OAuth client_credentials requis, gratuit).
