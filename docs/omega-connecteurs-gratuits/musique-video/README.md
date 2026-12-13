# Connecteurs MUSIQUE & VIDÉO gratuits — OMEGA AI

Écosystème Fame Software — Steve Pronovost — **vérifié le 8 déc. 2026**.
Dossier : `~/workspace/fame-software/omega-connecteurs-gratuits/musique-video/`

**Règle de Steve : les plus simples d'abord.** Aucune clé en dur, rien poussé
sur GitHub, aucun compte créé, rien dépensé. Chaque connecteur a été vérifié
par recherche web avant d'écrire une ligne — aucun endpoint, aucune limite
inventée. Les sources sont citées dans chaque fiche et dans le registre.

## Classement par simplicité d'activation

| Rang | Connecteur | Ce qu'il faut pour l'activer | Limite gratuite vérifiée | Navigateur |
| ---: | --- | --- | --- | ---: |
| 1 | iTunes Search | **Rien** | ~20 appels/min | ✅ direct |
| 2 | Openverse | **Rien** (+ inscription gratuite optionnelle) | 20/min + 200/jour (anonyme) | ✅ direct |
| 3 | Dailymotion | **Rien** | ~100 req / 10 s | ✅ direct |
| 4 | PeerTube / SepiaSearch | **Rien** | Non publiée | ✅ direct |
| 5 | Internet Archive | **Rien** | Non publiée | ✅ direct |
| 6 | Lyrics.ovh | **Rien** | Non publiée (hôte fragile) | ✅ direct |
| 7 | Radio Browser | **Rien** (User-Agent demandé) | Non publiée | ✅ direct |
| 8 | ListenBrainz | **Rien** | 1 req/s | ✅ direct |
| 9 | Audius | **Rien** (app_name inventé) | Non publiée sans clé ; 10 req/s, 500 000/mois avec clé gratuite | ✅ direct |
| 10 | MusicBrainz | **Rien**, mais User-Agent obligatoire → **backend** | 1 req/s strict (IP bloquée sinon) | ❌ backend |
| 11 | Deezer (publique) | **Rien**, mais pas de CORS → **backend / JSONP** | ~50 req / 5 s | ❌ backend |
| 12 | Discogs | **Rien** (lecture par ID) ; recherche = jeton gratuit | 25/min sans jeton, 60/min avec | ❌ backend (User-Agent) |
| 13 | TheAudioDB | **Rien** (clé de test publique `123`) | 30 req/min | ✅ direct |
| 14 | Piped | **Rien** (instance publique, instable) | Non publiée, sans quota Google | ✅ direct |
| 15 | Genius | Compte gratuit + jeton gratuit | Non publiée | ❌ serveur (jeton secret) |
| 16 | Jamendo | Compte dev gratuit + client_id gratuit | 35 000 req/mois (non commercial) | ❌ serveur |
| 17 | Freesound | Compte gratuit + clé gratuite | 60/min, 2 000/jour | ❌ serveur |
| 18 | Musixmatch | Compte dev gratuit + clé gratuite | 2 000/jour, paroles 30 % seulement | ❌ serveur |
| 19 | YouTube Data API v3 | Compte Google + projet Cloud + clé gratuite | 10 000 unités/jour ; recherche 100/jour | ❌ serveur |
| 20 | Spotify Web API | Compte **Premium** du propriétaire + app dev | ~180 req/min ; 5 utilisateurs max (dev) | ❌ serveur |
| 21 | Last.fm | ⛔ **BLOQUÉ — Pro 4,99 €/mois requis depuis le 1er déc. 2026** | Lectures = Pro ; scrobbling gratuit seulement | — |

**À retenir : les rangs 1 à 9 s'activent sans rien** (pas de compte, pas de
clé, pas d'OAuth). Les rangs 10 à 14 n'exigent rien côté compte, seulement un
passage par le backend (User-Agent, CORS ou instance). Les rangs 15 à 20
demandent une inscription gratuite. Le rang 21 est payant : ne pas activer
sans décision de Steve — son remplaçant gratuit est ListenBrainz (rang 8).

## Rattachement aux sites spécialistes (autogestion OMEGA AI v2.2)

Chaque connecteur aide la tâche propre d'un site spécialiste (registre des
16 sites : `~/workspace/fame-software/autogestion-omega-16/registre-16.json`).
OMEGA AI reste le **conducteur** : il route la demande vers le site
spécialiste, qui exécute avec SON connecteur.

| Site spécialiste | Connecteurs | Ce qu'ils font pour ce site |
| --- | --- | --- |
| **R3R Production** (label) | iTunes (1), MusicBrainz (10), Jamendo (16) | Catalogue MP3 collectif des 6 artistes, MBID canoniques, bandes-son CC des sorties |
| **Steve Fame** (fondateur) | TheAudioDB (13), Spotify (20) | Discographie 504 chansons (bios, pochettes), Top 25, chiffres d'écoute |
| **Fame Style** | Deezer (11), Musixmatch (18) | Extraits 30 s + BPM + pochettes des 27 chansons, aperçus de paroles des covers |
| **Chikas** | Genius (15), Last.fm (21 ⛔) | Paroles des 5 titres de l'EP FUSION PURE, chiffres d'écoute (si Pro un jour) |
| **El-Padré de la Cornus** | Lyrics.ovh (6), Piped (14) | Paroles des 20 titres de Zone du Gourou, retrouver les 16 titres manquants sur YouTube |
| **King Cognac Bear** | ListenBrainz (8) | Chiffres d'écoute publics (auditeurs mensuels Spotify non mesurables) |
| **F.T.N.** | Discogs (12), YouTube (19) | Discographie rock/metal et pressings, chiffres YouTube officiels |
| **XchanGe** (réseau social) | Dailymotion (3), PeerTube (4), Audius (9) | Vidéos et titres entiers à partager dans le fil social |
| **Relay** (communication) | Openverse (2), Radio Browser (7), Freesound (17) | Images, musiques libres et effets sonores pour les publications organiques |
| **Bunkers OS Zeta** (recherche) | Internet Archive (5) | Recherche en ligne + vérification des sources (Archive.org est dans ses outils) |
| Fame Software, The Fame Corporation, MarketPulse, Business Ultimum, WB1, OMEGA AI (conducteur) | — | Aucun connecteur musique/vidéo (hors de leur spécialité ; OMEGA AI route, il n'exécute pas) |

## Fichiers

```
musique-video/
├── connecteurs-musique-video.js   # Registre : 21 connecteurs classés, avec siteSpecialiste
├── README.md                      # Ce fichier
├── clients/
│   ├── _commun.js                 # Validation, erreurs FR, garde-fous de quota
│   ├── itunes.js                  # 1 — sans clé
│   ├── openverse.js               # 2 — sans clé
│   ├── dailymotion.js             # 3 — sans clé
│   ├── peertube.js                # 4 — sans clé
│   ├── archive.js                 # 5 — sans clé (Internet Archive)
│   ├── lyricsovh.js               # 6 — sans clé
│   ├── radiobrowser.js            # 7 — sans clé
│   ├── listenbrainz.js            # 8 — sans clé
│   ├── audius.js                  # 9 — sans clé (app_name inventé)
│   ├── musicbrainz.js             # 10 — sans clé, User-Agent obligatoire
│   ├── deezer.js                  # 11 — sans clé, pas de CORS
│   ├── discogs.js                 # 12 — sans clé (lecture) / jeton gratuit (recherche)
│   ├── theaudiodb.js              # 13 — clé de test publique 123
│   ├── piped.js                   # 14 — sans clé (instance publique)
│   ├── genius.js                  # 15 — jeton gratuit
│   ├── jamendo.js                 # 16 — client_id gratuit
│   ├── freesound.js               # 17 — clé gratuite
│   ├── musixmatch.js              # 18 — clé gratuite
│   ├── youtube.js                 # 19 — clé API Google gratuite
│   ├── spotify.js                 # 20 — Client Credentials (Premium propriétaire)
│   └── lastfm.js                  # 21 — BLOQUÉ (Pro requis depuis le 1er déc. 2026)
└── tests/
    └── test-musique-video.js      # Tests Node, fetch simulé, zéro réseau, zéro clé
```

Chaque client : `fetch` injectable (tests Node), zéro clé en dur, validation
des entrées, messages d'erreur en français, garde-fou de quota côté client
(bloque avant de gaspiller le quota gratuit).

## Tests

```bash
node tests/test-musique-video.js
```

Zéro réseau, zéro clé : `fetch` simulé. Vérifie pour chaque client les URLs
exactes construites, le blocage quand un paramètre est manquant, le blocage
quand le quota local est atteint, et la gestion des erreurs (401/403/429/503,
erreurs propres à chaque API : Discogs 401 sans jeton, Deezer code 4,
Musixmatch status_code, Last.fm error JSON...).

## Ce qui reste à faire pour activer chacun

### Rien à faire (rangs 1–9) — brancher directement
iTunes, Openverse, Dailymotion, PeerTube, Internet Archive, Lyrics.ovh,
Radio Browser, ListenBrainz, Audius : aucun compte, aucune clé. OMEGA AI peut
les appeler dès maintenant (navigateur ou serveur).

### Backend Kit1 (rangs 10–14) — passage serveur uniquement
- **MusicBrainz** : le backend doit envoyer le User-Agent
  `OMEGA-AI/1.0 (contact Fame Software)` + respecter 1 req/s.
- **Deezer** : pas de CORS — appel serveur (ou JSONP `&output=jsonp`).
- **Discogs** : backend pour le User-Agent ; recherche = créer un compte
  Discogs gratuit → jeton personnel (Settings → Developers).
- **TheAudioDB** : rien à inscrire (clé `123` publique) — surveiller le
  bridage par IP sous charge.
- **Piped** : choisir une instance saine (défaut `pipedapi.kavin.rocks`) +
  prévoir le repli YouTube officielle.

### Comptes gratuits à créer (rangs 15–20) — par Steve ou Kit1, clés côté serveur
- **Genius** : compte gratuit → genius.com/api-clients → Generate Access Token.
- **Jamendo** : compte dev gratuit → devportal.jamendo.com → client_id.
- **Freesound** : compte gratuit → freesound.org/apiv2/apply → clé.
- **Musixmatch** : compte gratuit → developer.musixmatch.com → clé.
- **YouTube** : compte Google → projet Cloud → activer YouTube Data API v3
  → clé API. Surveiller le quota (100 recherches/jour !).
- **Spotify** : le compte propriétaire de l'app **doit être Premium** →
  developer.spotify.com → app → Client ID + Secret (serveur uniquement),
  5 utilisateurs max en mode dev.

### Bloqué (rang 21)
- **Last.fm** : ne pas activer. Depuis le 1er déc. 2026, les lectures
  exigent Pro (4,99 €/mois). Utiliser **ListenBrainz** (rang 8) à la place.

## Non inclus (vérification non utilisable dans cette passe)

SoundCloud et Vimeo n'ont **pas** été ajoutés : la vérification web les
concernant a été signalée par un contrôle de sécurité et n'a pas été
utilisée. Aucun endpoint ni limite les concernant n'est donc affirmé ici.
À revérifier séparément avant de les intégrer.

## Sources (vérifiées le 8 déc. 2026)

Voir le champ `sources` de chaque entrée du registre
(`connecteurs-musique-video.js`) et l'en-tête de chaque client. Docs
officielles en premier (developer.spotify.com, developers.google.com/youtube,
wiki.musicbrainz.org, docs.genius.com, developer.jamendo.com,
freesound.org/docs, developer.musixmatch.com, docs.audius.co,
docs.radio-browser.info, archive.org/developers, docs.joinpeertube.org, theaudiodb.com), complétées par des vérifications indépendantes datées
(bytetools.bytevancer.com, endtime-instruments.org, cors.dev, freeapi.watch,
agentapilist.com, greatapis.com, dev.to, blog.masoko.net, portalzine.de).
