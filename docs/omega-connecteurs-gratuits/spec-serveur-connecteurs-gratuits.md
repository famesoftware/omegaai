# Spec serveur — connecteurs gratuits OMEGA AI (v1.0, 8 déc. 2026)

**Pour Kit1 (backend).** Décision de Steve : plein de connecteurs gratuits pour
OMEGA AI, les plus simples d'abord, chaque connecteur rattaché au site
spécialiste de l'autogestion OMEGA AI v2.2. Registre global :
`omega-connecteurs-gratuits/registre-global.json` — **97 connecteurs uniques** :
50 niveau 0 (rien à faire), 17 niveau 1 (backend/proxy), 22 niveau 2
(compte gratuit + clé côté serveur), 8 niveau 3 (bloqués/payants, ne pas activer).

## 1. Principes

- **Aucune clé dans le navigateur, jamais dans GitHub.** Toutes les clés
  gratuites sont des secrets du Worker Cloudflare (`fame-server`).
- **Niveau 0 : rien à faire côté serveur** — appels directs navigateur.
  Le serveur ne fait que servir les clients JS déjà poussés.
- **Niveau 1 : proxy serveur obligatoire** — User-Agent identifiant
  `OMEGA-AI/1.0 (The Fame Corporation; contact à fournir par Steve)`,
  CORS, et HTTP→HTTPS pour les API gratuites en HTTP seulement.
- **Niveau 2 : secrets + routes** — voir §2 et §3.
- **Niveau 3 : ne rien implémenter** sans décision écrite de Steve
  (Last.fm, X/Twitter, Meta Graph/Threads, Pexels, Signal, WhatsApp Cloud,
  Google Agenda/Sheets non vérifiés).

## 2. Secrets Worker à créer (Kit1)

| Secret | Connecteur | Obtenu par |
|---|---|---|
| `YOUTUBE_API_KEY` | YouTube Data API v3 | Steve : projet Google Cloud gratuit |
| `SPOTIFY_CLIENT_ID` + `SPOTIFY_CLIENT_SECRET` | Spotify | Steve : app dev Spotify (compte propriétaire **Premium**) |
| `GENIUS_ACCESS_TOKEN` | Genius | Steve : jeton gratuit |
| `JAMENDO_CLIENT_ID` | Jamendo | Steve : client_id gratuit |
| `FREESOUND_API_KEY` | Freesound | Steve : clé gratuite |
| `MUSIXMATCH_API_KEY` | Musixmatch | Steve : clé gratuite |
| `UNSPLASH_ACCESS_KEY` | Unsplash | Steve : clé gratuite (démo 50 req/h, puis Production) |
| `PIXABAY_API_KEY` | Pixabay | Steve : clé gratuite |
| `GIPHY_API_KEY` | GIPHY | Steve : clé Bêta gratuite |
| `COVERR_API_KEY` | Coverr | Steve : clé démo gratuite |
| `CLOUDFLARE_AI_ACCOUNT_ID` + `CLOUDFLARE_AI_TOKEN` | Workers AI FLUX | Steve : compte Cloudflare gratuit |
| `NASA_API_KEY` | NASA APOD | Steve : clé personnelle gratuite (1 000 req/h) |
| `GOOGLE_BOOKS_API_KEY` | Google Books | Steve : clé gratuite (optionnelle, anti-429) |
| `COINGECKO_DEMO_KEY` | CoinGecko | Steve : clé démo gratuite |
| `DATAMUSE_API_KEY` | Datamuse | Steve : clé gratuite **avant le 1er janv. 2027** |
| `NOTION_API_KEY`, `TRELLO_KEY` + `TRELLO_TOKEN`, `TODOIST_TOKEN`, `ASANA_TOKEN`, `AIRTABLE_TOKEN` | Productivité | Steve : comptes gratuits |
| `DISCORD_WEBHOOK_URL`, `SLACK_WEBHOOK_URL`, `TELEGRAM_BOT_TOKEN` | Messagerie | Steve : webhooks / @BotFather |
| `REDDIT_CLIENT_ID` + `REDDIT_CLIENT_SECRET` | Reddit | Steve : application Reddit (OAuth serveur) |
| `GITHUB_TOKEN` (optionnel) | GitHub | 60 req/h sans clé → 5 000 req/h avec token |
| `STACKEXCHANGE_KEY` (optionnel) | Stack Exchange | 300 req/jour sans clé → 10 000/jour avec clé |

## 3. Routes serveur à livrer (Kit1)

| Route | Rôle |
|---|---|
| `GET /api/omega/connecteurs` | Liste les 97 connecteurs + niveau + site spécialiste + statut (sert `registre-global.json`) |
| `GET /api/omega/connecteurs/:id` | Détail d'un connecteur (limites, activation, site spécialiste) |
| `POST /api/omega/connecteurs/:id/appel` | Appel proxifié côté serveur (niveau 1 : User-Agent, CORS, HTTP→HTTPS ; niveau 2 : clé injectée depuis le secret, jamais renvoyée au client) |
| `GET /api/omega/connecteurs/:id/quota` | Quota restant estimé (compteurs D1 par connecteur, par jour/mois) |
| `POST /api/omega/connecteurs/:id/cache` | Lecture/écriture du cache D1 (même demande = 0 appel de plus, comme le hub gratuit v1.0) |

## 4. Proxy niveau 1 — cas par cas

- **MusicBrainz** : 1 req/s strict, User-Agent descriptif obligatoire (403
  sans lui, navigateur incapable de le définir). File serveur 1 100 ms.
- **Nominatim (OpenStreetMap)** : 1 req/s absolu, User-Agent/Referer
  identifiant obligatoire, pas d'autocomplétion ni de masse. Violation =
  429/403 puis blocage IP.
- **Deezer publique** : pas de CORS → appel serveur uniquement.
- **Nombres API, Open Notify (ISS), ip-api** : HTTP seulement en gratuit —
  le proxy serveur fait HTTP→HTTPS (page HTTPS bloquerait l'appel direct).
- **GDELT, Wayback, arXiv, Sunrise-Sunset, MyMemory** : fonctionnent dans
  le navigateur, proxy recommandé (User-Agent conforme, fiabilité CORS,
  courriel de contact MyMemory = quota ×10).
- **Mastodon public** : 300 req/5 min par instance, pas de CORS → serveur.
- **Piped** : choisir une instance saine, repli YouTube officielle.

## 5. Tables D1

- `connecteurs_quota` : `connecteur_id, periode (jour/mois), utilises, limite, maj_le`.
- `connecteurs_cache` : `cle_hachage, connecteur_id, reponse, cree_le, expire_le`.
- `connecteurs_journal` : `connecteur_id, site_specialiste, statut, erreur, cree_le`
  (pour le rapport de calibration de l'autogestion v2.2).

## 6. Critères d'acceptation (vérifiables)

1. `GET /api/omega/connecteurs` renvoie 97 connecteurs, 50/17/22/8 par niveau.
2. Un appel niveau 0 ne passe jamais par le serveur (navigateur direct).
3. Un appel MusicBrainz/Nominatim sans User-Agent serveur est impossible
   (le proxy l'ajoute toujours).
4. Aucune clé gratuite n'apparaît dans une réponse, un journal ou GitHub.
5. Un connecteur niveau 3 renvoie `bloque` avec la raison exacte, jamais
   un appel fournisseur.
6. Le quota D1 bloque avant l'appel quand la limite est atteinte (comme le
   hub gratuit : YouTube 101e recherche/jour, Openverse 21e appel/min).

## 7. Hors périmètre

Génération réelle MP3/JPG/MP4, hyper-mastering, paiements, comptes,
rôle `owner` — routes déjà spécifiées ailleurs (specs génération gratuite
et autogestion v2.2, Kit1). Interface OMEGA AI : panneau de création retiré
le 7 déc. 2026 à la demande de Steve — réintroduction uniquement sur sa
nouvelle consigne.
