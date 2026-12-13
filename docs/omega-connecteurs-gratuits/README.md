# Connecteurs gratuits pour OMEGA AI — registre global (v1.0)

**Date :** 8 décembre 2026 — **Décision de Steve :** « Crée plein de connecteurs gratuits à plein d'applications qui peuvent aider OMEGA AI à être le plus performant possible — exemple Spotify, YouTube, etc. », puis : les plus simples d'abord, sans compte, sans clé, sans OAuth quand c'est possible, via toutes les applications en ligne gratuites possibles, et chaque connecteur rattaché au site spécialiste de l'autogestion OMEGA AI v2.2.

**97 connecteurs uniques** (103 entrées dans les 4 registres de catégorie — 6 doublons inter-catégories comptés une fois : Openverse, iTunes, MusicBrainz, Wikipédia, Hacker News, et un 6e recoupement), **330/330 tests réussis**, zéro compte créé, zéro dépense, zéro clé en clair.

## Classement par simplicité (du plus simple au plus compliqué)

| Niveau | Ce qu'il faut pour activer | Connecteurs |
|---|---|---|
| 0 | Rien à faire — sans compte, sans clé, sans OAuth, navigateur OK | **50** |
| 1 | Rien côté compte — contrainte technique (backend, User-Agent, CORS, HTTP) | **17** |
| 2 | Compte gratuit + clé/jeton gratuit (clé côté serveur uniquement) | **22** |
| 3 | Bloqué / payant — décision de Steve requise | **8** |

**Niveau 0 (50) : rien à faire** — on branche et ça marche, dans le navigateur. **Niveau 1 (17) : rien côté compte**, mais contrainte technique (backend/proxy, User-Agent, CORS, HTTP seulement). **Niveau 2 (22) : compte gratuit + clé/jeton gratuit**, clé côté serveur uniquement. **Niveau 3 (8) : bloqués / payants** — ne pas activer sans décision de Steve.

## Les 97 connecteurs (classés par niveau, puis par nom)

| # | Connecteur | Catégories | Niveau | Site spécialiste | Limite gratuite (vérifiée 8 déc. 2026) |
|---|---|---|---|---|---|
| 1 | Art Institute of Chicago | images-design | 0 | r3rproduction | 60 requêtes/minute par IP. Données CC0, sauf le champ description (CC BY 4.0). |
| 2 | Bluesky / AT Protocol | social-productivite | 0 | xchange | Aucune limite « requêtes/mois » publiée ; respecter les 429. Publication : 300 caractères max. |
| 3 | Cleveland Museum of Art | images-design | 0 | r3rproduction | Aucune limite publiée. Recherche plafonnée à 1 000 résultats. Images CC0 seulement si share_license_status = CC0. |
| 4 | Crossref | savoir-utilitaires | 0 | bunkers-os-zeta | 50 req/s en pool public ; polite pool plus rapide avec mailto. 150M+ travaux. Résumés parfois absents (métadonnées DOI seulement). |
| 5 | Dailymotion | musique-video | 0 | xchange | Environ 100 requêtes / 10 secondes par IP en anonyme. Toujours préciser fields= (sinon 4 champs seulement). total plafonné à 1 000. |
| 6 | DEV.to (Forem) | social-productivite | 0 | bunkers-os-zeta | ~10 req/s par IP (docs) ; rafales de ~6 appels rapides → 429 avec Retry-After: 1 s. |
| 7 | DiceBear | images-design | 0 | xchange | API hébergée gratuite pour usage NON commercial ; débit limité par seconde (chiffre non publié). |
| 8 | Dictionnaire (Free Dictionary API + Wiktionary) | savoir-utilitaires | 0 | bunkers-os-zeta | Free Dictionary API : 450 req / 5 min par IP (code source officiel ; certaines sources indiquent 1 000/h — retenir 450/5 min). Anglais seule |
| 9 | DummyImage | images-design | 0 | famesoftware | Aucune limite publiée (usage raisonnable). PNG/JPG/GIF. |
| 10 | Frankfurter | savoir-utilitaires | 0 | marketpulse | Aucun quota journalier ou mensuel ; limitation anti-abus non chiffrée — mettre en cache (les taux ne changent qu’1 fois par jour ouvré, ~16  |
| 11 | GitHub REST API publique | social-productivite | 0 | famesoftware | Sans clé : 60 req/h par IP. Avec token : 5 000 req/h. GITHUB_TOKEN (Actions) : 1 000 req/h par dépôt. Search API : limite distincte, plus ba |
| 12 | GitLab API v4 publique | social-productivite | 0 | famesoftware | Depuis le 19 oct. 2026 : sans auth, 60 req/h par IP sur GitLab.com (429 ensuite). Avec token Free : 5 000 req/h. |
| 13 | Google Fonts (CSS2) | images-design | 0 | famesoftware | Aucune limite publiée pour le CSS2. Polices libres (SIL OFL / Apache selon la famille). |
| 14 | Hacker News | savoir-utilitaires, social-productivite | 0 | bunkers-os-zeta | Aucune limite officielle publiée. Rester raisonnable (~1 req/s). /topstories.json = jusqu’à 500 ID, puis 1 appel /item/{id}.json par article |
| 15 | Internet Archive | musique-video | 0 | bunkers-os-zeta | Aucun chiffre publié ; usage raisonnable, User-Agent descriptif recommandé, 429 possible sur requêtes lourdes. 40 à 124 M d’items. |
| 16 | Internet Archive | images-design | 0 | bunkers-os-zeta | Aucune limite officielle — soyez poli (environ 1 requête/seconde). rows : 100 maximum utile. |
| 17 | iTunes Search API | musique-video, savoir-utilitaires | 0 | r3rproduction | Environ 20 appels/minute par IP (doc Apple). limit 1 à 200 par appel. Extraits audio 30 s + pochettes. |
| 18 | Lemmy (fédéré, type Reddit libre) | social-productivite | 0 | xchange | Limites publiées par chaque instance dans /site ; lemmy.world : 50 posts max par appel (limit=100 = erreur). |
| 19 | ListenBrainz | musique-video | 0 | kingcognacbear | 1 appel/seconde maximum par client + User-Agent sensé. Ne pas paginer tout l’historique d’un utilisateur (utiliser l’export). |
| 20 | Lorem Picsum | images-design | 0 | xchange | Aucune limite publiée (usage raisonnable). Catalogue /v2/list : 30 par page par défaut. |
| 21 | LoremFlickr | images-design | 0 | xchange | Aucune limite publiée. Fiabilité douteuse (voir « bloque »). |
| 22 | Lyrics.ovh | musique-video | 0 | elpadredelacornus | Aucune limite publiée, aucun quota. Hôte communautaire fragile (sans SLA) : timeouts / 500 possibles — toujours prévoir un repli. |
| 23 | Mastodon (fédéré) | social-productivite | 0 | xchange | Défaut par instance : 300 req / 5 min, par compte ET par IP (chaque instance peut changer les chiffres — lire X-RateLimit-*). Médias : 30 en |
| 24 | MyMemory | savoir-utilitaires | 0 | xchange | Anonyme : 5 000 caractères / jour par IP ; avec courriel : 50 000 / jour. 500 octets max par requête (découper). Quota épuisé = HTTP 200 ave |
| 25 | Nager.Date | savoir-utilitaires | 0 | business-ultimum | Aucune limite publiée (usage équitable ; mettre en cache — données annuelles). 100+ pays, années ~1900-2099. |
| 26 | NASA Image and Video Library | images-design, savoir-utilitaires | 0 | bunkers-os-zeta | Aucune limite publiée (usage raisonnable). |
| 27 | Open Library | savoir-utilitaires | 0 | bunkers-os-zeta | 1 req/s sans User-Agent identifiant, 3 req/s avec User-Agent (nom de l’appli + contact). Ne pas utiliser comme backend de service tiers à fo |
| 28 | Open Trivia DB | savoir-utilitaires | 0 | relay | 1 requête / 5 s par IP (HTTP 429 + response_code 5 sinon). Maximum 50 questions par appel. Données CC BY-SA 4.0 (attribution requise). |
| 29 | Open-Meteo | savoir-utilitaires | 0 | business-ultimum | Usage non commercial gratuit, ~10 000 req/jour (usage équitable). Données CC BY 4.0 (crédit requis). Prévisions 16 jours max. |
| 30 | OpenAlex | savoir-utilitaires | 0 | bunkers-os-zeta | 100 000 req/jour, 10 req/s (docs officielles). Note : une source tierce (déc. 2026) signale un budget journalier compté en dollars pour les  |
| 31 | Openverse | musique-video, images-design | 0 | relay | Anonyme : 20 requêtes/min + 200 requêtes/jour, page_size max 20. Au-delà : 429. 5,2 M audios + images Creative Commons / domaine public, lic |
| 32 | PeerTube / SepiaSearch | musique-video | 0 | xchange | Aucune limite chiffrée publiée. Pagination start/count (max 100). Vidéos de milliers d’instances fédérées, licences indiquées. |
| 33 | Placehold.co | images-design | 0 | famesoftware | Aucune limite publiée (usage raisonnable). Réponse SVG par défaut. |
| 34 | Pollinations (Classic API) | images-design | 0 | r3rproduction | Anonyme (par IP) : 1 image à la fois, au moins 45 s entre deux appels ; au-delà : HTTP 402 + Retry-After. JPEG, max 768×768, petit logo Poll |
| 35 | Publication organique (via Muse) | social-productivite | 0 | relay | Instagram : légende 2 200 caractères max, 30 hashtags max, 20 mentions max. Organique seulement (décision de Steve, 6 déc. 2026 : aucune pub |
| 36 | Radio Browser | musique-video | 0 | relay | Aucune limite chiffrée publiée ; usage raisonnable + User-Agent. ~52 000 stations, flux directs jouables (url_resolved). |
| 37 | REST Countries | savoir-utilitaires | 0 | bunkers-os-zeta | Aucune limite publiée. /all exige un filtre ?fields= (imposé par le client). Le service n’envoie pas toujours les en-têtes CORS : prévoir le |
| 38 | RSS / Atom générique | social-productivite | 0 | bunkers-os-zeta | Aucun quota d'API — seule limite : celle du site qui publie le flux. Espacer les lectures (15-60 min), respecter robots.txt. |
| 39 | SMK (National Gallery of Denmark) | images-design | 0 | r3rproduction | Aucune limite publiée. rows : 10 par défaut, 2 000 maximum. |
| 40 | Spaceflight News | savoir-utilitaires | 0 | bunkers-os-zeta | Aucune limite publiée. Projet communautaire sur dons : mettre en cache, usage raisonnable. 36 000+ articles. |
| 41 | Stack Exchange (Stack Overflow) | social-productivite | 0 | bunkers-os-zeta | Sans clé : 300 req/jour par IP. Avec clé gratuite : 10 000 req/jour. Respecter le champ « backoff » ; >30 req/s = bannissement temporaire. C |
| 42 | The Color API | images-design | 0 | famesoftware | Aucune limite publiée (usage raisonnable). Service communautaire, disponibilité « best effort » : mettez en cache. |
| 43 | The Met | images-design | 0 | r3rproduction | 80 requêtes/seconde (doc officielle). La recherche renvoie des IDs seulement (objectIDs, null si rien) : une requête /objects/{id} par œuvre |
| 44 | TheMealDB | savoir-utilitaires | 0 | relay | Aucune limite publiée pour la clé de test ; clé partagée = peut être limitée sans prévenir. Recherche sans résultat = HTTP 200 avec {"meals" |
| 45 | TVMaze | savoir-utilitaires | 0 | relay | Au moins 20 requêtes / 10 s par IP (HTTP 429 au-delà). Réponses en cache 60 min côté serveur. Données CC BY-SA (crédit + lien requis). |
| 46 | UI Avatars | images-design | 0 | xchange | Aucune limite annoncée (no limiting, no login). Taille 16 à 512 px, SVG ou PNG. |
| 47 | V&A (Victoria and Albert Museum) | images-design | 0 | thefamecorporation | 1 requête/seconde, 3 000 requêtes/jour ; page_size max 100. Ne pas mettre en cache plus de 4 semaines. |
| 48 | Wikimedia Commons | images-design | 0 | bunkers-os-zeta | Aucune limite dure publiée pour la lecture ; requêtes en série, environ 1/s, soyez poli. |
| 49 | Wikipédia + Wikidata SPARQL | savoir-utilitaires, social-productivite | 0 | bunkers-os-zeta | REST : ~200 req/min avec User-Agent conforme, 10 req/min sans. SPARQL (WDQS) : 60 s max par requête, 5 requêtes parallèles max par IP. Conte |
| 50 | WorldTimeAPI | savoir-utilitaires | 0 | business-ultimum | 1 requête / seconde. Fuseaux IANA uniquement (villes → fuseau à résoudre avant). |
| 51 | arXiv | savoir-utilitaires | 1 | bunkers-os-zeta | Au plus 1 requête / 3 s, une seule connexion à la fois (le client applique 3,1 s). Tranches de max 2 000, plafond 30 000 par requête. Répons |
| 52 | Audius | musique-video | 1 | xchange | Aucune limite publiée sans clé. Avec clé gratuite : 10 req/s, 500 000 req/mois. SEUL connecteur qui diffuse des titres ENTIERS (pas 30 s). |
| 53 | CoinGecko | savoir-utilitaires | 1 | marketpulse | Sans clé : ~5 appels / minute par IP partagée (429 au 6e appel) — tests seulement, PAS de production. Clé démo gratuite : 100 appels/min + 1 |
| 54 | Datamuse | savoir-utilitaires | 1 | bunkers-os-zeta | 100 000 req/jour sans clé (puis par clé gratuite dès 2027). Anglais surtout (espagnol limité). Listes de mots, pas de définitions complètes. |
| 55 | Deezer (API publique) | musique-video | 1 | famestyle | ~50 requêtes / 5 secondes par IP. Dépassement : HTTP 200 avec error code 4. Extraits MP3 30 s + pochettes jusqu’à 1000 px + BPM + ISRC. |
| 56 | Discogs | musique-video | 1 | ftn | ~25 requêtes/min SANS jeton, 60 req/min AVEC jeton (en-têtes X-Discogs-Ratelimit-*). 429 si dépassé. |
| 57 | GDELT DOC 2.0 | savoir-utilitaires | 1 | bunkers-os-zeta | Au plus 1 requête / 5 s (le client applique 5,1 s). Au-delà : 429 ou texte brut. maxrecords 1-250 (défaut 75). ~3 derniers mois d’articles,  |
| 58 | Google Books | savoir-utilitaires | 1 | bunkers-os-zeta | Sans clé : ~1 000 req/jour par IP partagée (429 fréquents sur IP mutualisée). Avec clé gratuite : 1 000 req / 100 s par utilisateur, défaut  |
| 59 | ip-api.com | savoir-utilitaires | 1 | bunkers-os-zeta | 45 requêtes / minute par IP (dépassement répété = bannissement 1 h) ; 15 req/min pour les lots. Usage NON COMMERCIAL sur le gratuit. HTTP se |
| 60 | MusicBrainz | musique-video, savoir-utilitaires | 1 | r3rproduction | STRICT : 1 appel/seconde maximum, sinon 503 puis BLOCAGE DE L’IP. Le client bloque l’appel trop rapide. |
| 61 | Numbers API | savoir-utilitaires | 1 | relay | Aucune limite publiée (usage équitable). HTTP seulement : une page HTTPS ne peut pas l’appeler directement (contenu mixte bloqué). |
| 62 | Open Notify (ISS) | savoir-utilitaires | 1 | bunkers-os-zeta | Aucune limite publiée ; position recalculée 1 fois/s — interroger au plus toutes les 5 s. HTTP seulement : page HTTPS bloquée. Projet commun |
| 63 | OpenStreetMap Nominatim | savoir-utilitaires | 1 | bunkers-os-zeta | Maximum absolu : 1 requête / seconde, tous utilisateurs confondus (le client applique 1,1 s + cache mémoire). Pas d’autocomplétion (1 requêt |
| 64 | Piped | musique-video | 1 | elpadredelacornus | Aucune limite chiffrée publiée, aucun quota Google. FIABILITÉ : instances parfois hors ligne ou bloquées par Google — toujours prévoir un re |
| 65 | Sunrise-Sunset | savoir-utilitaires | 1 | business-ultimum | Aucune limite chiffrée publiée (usage raisonnable). Horaires en UTC par défaut : formatted=0 (ISO 8601) + conversion locale, ou tzid. v1 sup |
| 66 | TheAudioDB | musique-video | 1 | stevefame | 30 requêtes/minute sur la clé gratuite (429 ensuite). Clé partagée par tout le monde : bridée par IP en pratique. Certaines méthodes réduite |
| 67 | Wayback Machine | savoir-utilitaires | 1 | bunkers-os-zeta | Aucune clé. Politesse demandée : 1-2 req/s ; CDX renvoie 429 en cas d’abus. 800+ milliards de pages depuis 1996. |
| 68 | Airtable Web API | social-productivite | 2 | business-ultimum | Plan Free : 1 000 appels API / MOIS par workspace (après une seule grâce de 30 jours, blocage jusqu'au 1er du mois). Débit : 5 req/s par bas |
| 69 | Asana REST API v1 | social-productivite | 2 | business-ultimum | API sur tous les plans, Free compris. Par token, fenêtres d'1 min : 150 req/min (domaine Free), 1 500 (domaine payant) ; recherche 60 req/mi |
| 70 | Cloudflare Workers AI (FLUX) | images-design | 2 | r3rproduction | 10 000 Neurons/jour (reset 00:00 UTC) : environ 173 images FLUX 1024×1024 à 4 steps/jour (104 à 8 steps). Sur le plan gratuit, les appels éc |
| 71 | Coverr | images-design | 2 | xchange | Clé Démo : 50 appels/heure (doc). Production : 2 000 appels/heure. ⚠️ À confirmer : la page d’accueil mentionne aussi « 1 000 appels gratuit |
| 72 | Discord (webhook entrant) | social-productivite | 2 | relay | Contenu 2 000 caractères max. Un webhook = un canal. Envoi seulement. |
| 73 | Freesound | musique-video | 2 | relay | 60 requêtes/min et 2 000 requêtes/jour (standards). Téléchargements/écriture : 30/min et 500/jour. 429 si dépassé. |
| 74 | Genius | musique-video | 2 | chikas | Aucune limite de débit publiée trouvée au 8 déc. 2026 : rester raisonnable, surveiller les 429. |
| 75 | GIPHY | images-design | 2 | relay | Clé Bêta gratuite : 100 appels/heure ; limit : défaut 25, max 50. Clé Production : sur demande (revue de l’application). |
| 76 | Jamendo | musique-video | 2 | r3rproduction | Jusqu’à 35 000 requêtes/mois (applications NON COMMERCIALES). Pas de mise en cache ni d’accès hors ligne. Crédit artiste + Jamendo obligatoi |
| 77 | Matrix (Client-Server API) | social-productivite | 2 | relay | Protocole ouvert, gratuit, sans clé centrale. Aucune limite publiée ici : chaque homeserver fixe les siennes. Messages chiffrés : ce client  |
| 78 | Musixmatch | musique-video | 2 | famestyle | 2 000 appels/jour. Plan gratuit = 30 PREMIERS % de chaque parole seulement (aperçu). Paroles complètes/synchronisées = plans commerciaux lic |
| 79 | Nostr (relais publics, WebSocket) | social-productivite | 2 | relay | Pas d'API HTTP : WebSocket (wss://) uniquement — ce module construit les messages REQ, il ne se connecte pas. Chaque relais fixe ses règles  |
| 80 | Notion API | social-productivite | 2 | business-ultimum | API incluse dans tous les plans, Free compris. Depuis le 9 sept. 2026 : 180 req/min par connexion (Free/Plus), 600 (Business/Enterprise) ; d |
| 81 | Pixabay | images-design | 2 | xchange | 100 requêtes/minute et 5 000 requêtes/heure par clé (429 au-delà). per_page : 3 à 200 (1-2 = HTTP 400). Max 500 résultats par recherche. Rép |
| 82 | Reddit Data API (OAuth UNIQUEMENT) | social-productivite | 2 | xchange | 100 req/min par client ID (en-têtes X-Ratelimit-*). ⚠️ Le JSON public SANS auth est FERMÉ depuis le 28 mai 2026 (403 en général) — il n'y a  |
| 83 | Slack (incoming webhook) | social-productivite | 2 | relay | ~1 message/s par canal (usage constaté) ; 50 blocs max par message ; 3 000 caractères par section. Réponse 200 + « ok ». Envoi seulement. |
| 84 | Spotify Web API | musique-video | 2 | stevefame | API gratuite, aucun quota journalier publié ; débit en fenêtre glissante (~180 req/min selon les guides), 429 + Retry-After. Jeton 1 h. Endp |
| 85 | Telegram Bot API | social-productivite | 2 | relay | Gratuit, sans frais par message. ~30 messages/s par bot au total ; ~1 message/s vers un même chat ; 20 messages/min vers un même groupe. 429 |
| 86 | Todoist API v1 | social-productivite | 2 | business-ultimum | Gratuite, sans frais par appel. 1 000 req / 15 min par utilisateur. (API v1 unifiée ; REST v2 + Sync v9 fermées en fév. 2026.) |
| 87 | Trello REST API | social-productivite | 2 | business-ultimum | Gratuit, tous plans, sans frais par appel. 300 req / 10 s par clé ; 100 req / 10 s par token ; /1/members : 100 req / 900 s. 429 avec Retry- |
| 88 | Unsplash | images-design | 2 | r3rproduction | Mode DÉMO (nouvelle appli) : 50 requêtes/heure. Après approbation production : 1 000 requêtes/heure (la doc actuelle dit 1 000 ; d’anciennes |
| 89 | YouTube Data API v3 | musique-video | 2 | ftn | 10 000 unités/jour par projet (réinitialisé à minuit, heure du Pacifique). search.list : 1 unité/appel MAIS compartiment séparé de 100 appel |
| 90 | Google Agenda + Google Sheets (OAuth) | social-productivite | 3 | business-ultimum | Non vérifiées le 8 déc. 2026 — ne pas citer de chiffres. |
| 91 | Last.fm | musique-video | 3 | chikas | Lectures (artist.getInfo, user.getRecentTracks, charts...) = Pro requis. RESTE GRATUIT avec une clé existante : scrobbling seulement (track. |
| 92 | Meta Graph API (Facebook + Instagram) | social-productivite | 3 | relay | Lecture possible une fois connecté ; PUBLICATION = App Review obligatoire. Instagram : légende 2 200 caractères, 30 hashtags, 20 mentions. |
| 93 | Pexels | images-design | 3 | xchange | Clés EXISTANTES : 200 requêtes/heure et 20 000 requêtes/mois ; illimité gratuit possible si l’appli respecte les conditions. per_page : défa |
| 94 | Signal | social-productivite | 3 | relay | Signal ne publie pas d'API bot / webhook officielle. Les passerelles tierces (signal-cli, etc.) ne sont pas vérifiées ici. |
| 95 | Threads API (Meta) | social-productivite | 3 | relay | Publication et gestion des réponses via l'API Threads ; révision requise. Limites exactes non vérifiées ici — à re-vérifier avant toute prom |
| 96 | WhatsApp Cloud API (Meta) | social-productivite | 3 | relay | Non vérifiées le 8 déc. 2026 — ne pas citer de chiffres. |
| 97 | X / Twitter API v2 | social-productivite | 3 | xchange | Pay-per-use depuis fév. 2026 (Basic migré après le 1er juin 2026) : lecture 0,005 $/post, création 0,015 $/post (0,20 $ avec lien) ; plafond |

## Répartition par site spécialiste (autogestion OMEGA AI v2.2)

OMEGA AI reste le conducteur : il route la demande vers le site spécialiste, qui exécute avec SON connecteur. Chaque connecteur porte `siteSpecialiste` dans son registre de catégorie.

| Site | Connecteurs |
|---|---|
| bunkers-os-zeta | 23 |
| relay | 18 |
| xchange | 16 |
| r3rproduction | 10 |
| business-ultimum | 10 |
| famesoftware | 6 |
| marketpulse | 2 |
| elpadredelacornus | 2 |
| famestyle | 2 |
| ftn | 2 |
| stevefame | 2 |
| chikas | 2 |
| kingcognacbear | 1 |
| thefamecorporation | 1 |
| omega-ai (conducteur) | 0 — il route, il n'exécute pas |
| wb1 | 0 — hors spécialité des connecteurs gratuits trouvés |

## Ce qui est BLOQUÉ — à ne pas promettre

- **Last.fm** : payant depuis le 1er déc. 2026 (Pro 4,99 €/mois) — remplacé par ListenBrainz.
- **X / Twitter** : payant (0,005 $/lecture, 0,015 $/post) — aucun plan gratuit depuis fév. 2026.
- **Reddit JSON public sans clé** : fermé le 28 mai 2026 (403) — OAuth seulement ; alternative libre : Lemmy.
- **Meta Graph (Facebook/Instagram) et Threads** : publication = App Review.
- **Pexels** : nouvelles clés en pause depuis oct. 2026 — inactivable sans clé existante ; Pixabay couvre photos + vidéos en attendant.
- **Hugging Face Inference** : plus gratuit depuis l'automne 2026 (402 tant qu'on n'achète pas) — non construit.
- **Signal** : aucune API officielle. **WhatsApp Cloud / Google Agenda-Sheets** : non vérifiés en détail.
- **Spotify** : lecture complète = Premium + SDK ; compte propriétaire Premium obligatoire en dev (5 utilisateurs max).
- **YouTube Data API v3** : clé gratuite, 10 000 unités/jour, recherche limitée à 100/jour depuis le 1er juin 2026.
- **Genius** : ne renvoie PAS le texte des paroles (métadonnées + URL). **Musixmatch gratuit** : 30 % des paroles seulement.
- **Datamuse** : clé API gratuite exigée dès le 1er janv. 2027 (100 000 req/jour sans clé jusqu'au 31 déc. 2026).

## Fichiers

| Dossier / fichier | Contenu | Tests |
|---|---|---|
| `musique-video/` | 21 connecteurs, 21 clients + registre | 82/82 |
| `images-design/` | 24 connecteurs, 24 clients + registre | 93/93 |
| `savoir-utilitaires/` | 30 connecteurs, 30 clients + registre | 76/76 |
| `social-productivite/` | 28 entrées, 22 clients + registre | 79/79 |
| `registre-global.json` | Les 97 connecteurs uniques, dédupliqués, classés | — |
| `spec-serveur-connecteurs-gratuits.md` | Spec backend pour Kit1 (secrets, routes, proxy) | — |
| `README.md` (ce fichier) | Vue d'ensemble, classement, activation | — |

## Tests

```bash
cd ~/workspace/fame-software/omega-connecteurs-gratuits
node musique-video/tests/test-musique-video.js        # 82/82
node images-design/tests/test-images-design.js        # 93/93
node savoir-utilitaires/tests/test-savoir.js          # 76/76
node social-productivite/tests/test-social.js         # 79/79
# Total : 330/330 — fetch simulé, zéro réseau, zéro clé
```

## Ce qu'il reste à faire pour activer

1. **Niveau 0 (50) : rien.** Branchables immédiatement, navigateur ou serveur.
2. **Niveau 1 (17) : backend Kit1** — proxy serveur (User-Agent OMEGA AI, CORS, HTTP→HTTPS).
3. **Niveau 2 (22) : Steve crée les comptes gratuits** (YouTube, Spotify, Genius, Jamendo, Freesound, Musixmatch, Unsplash, Pixabay, GIPHY, Coverr, NASA, Google Books, CoinGecko démo, Notion, Trello, Todoist, Asana, Airtable, Discord/Slack webhooks, Telegram bot, Reddit app) et transmet les clés à Kit1 — jamais en clair dans GitHub, jamais dans le navigateur.
4. **Kit1 (backend)** : secrets Worker + routes + proxy, voir `spec-serveur-connecteurs-gratuits.md`. Le vrai background 24/7 exige le Worker + D1 (comme l'autogestion v2.2).
5. **Niveau 3 (8) : décision de Steve** avant toute activation.
