// ============================================================================
// connecteurs-musique-video.js — REGISTRE des connecteurs MUSIQUE & VIDÉO
// OMEGA AI — Écosystème Fame Software (Steve Pronovost)
// Vérifié le 8 déc. 2026 — NE POUSSE RIEN, aucune clé en dur.
//
// CLASSEMENT PAR SIMPLICITÉ D'ACTIVATION (décision de Steve, 8 déc. 2026) :
//   Niveau 0 — RIEN À FAIRE : sans compte, sans clé, sans OAuth, appelable
//     depuis le navigateur (CORS *). On branche et ça marche.
//   Niveau 1 — RIEN CÔTÉ COMPTE, mais contrainte technique : User-Agent
//     obligatoire (donc backend), pas de CORS (donc backend/proxy/JSONP),
//     clé publique partagée, ou instance instable.
//   Niveau 2 — COMPTE GRATUIT + clé/jeton gratuit : une inscription gratuite,
//     la clé reste côté serveur (jamais dans le navigateur).
//   Niveau 3 — BLOQUÉ / PAYANT : ne pas activer sans décision de Steve.
//
// RATTACHEMENT AUTOGESTION OMEGA AI v2.2 (décision de Steve, 8 déc. 2026) :
//   Chaque connecteur est rattaché au SITE SPÉCIALISTE dont il aide la tâche
//   propre (registre des 16 sites : ~/workspace/fame-software/
//   autogestion-omega-16/registre-16.json). OMEGA AI reste le CONDUCTEUR :
//   il route la demande vers le site spécialiste, qui exécute avec SON
//   connecteur. Champ : siteSpecialiste { slug, nom, pourquoi }.
//   Sites sans connecteur musique/vidéo : famesoftware, thefamecorporation,
//   marketpulse, business-ultimum, wb1, omega-ai (conducteur — il route,
//   il n'exécute pas avec un connecteur de cette catégorie).
// ============================================================================
'use strict';

// ---------------------------------------------------------------------------
// Niveaux de simplicité
// ---------------------------------------------------------------------------
const NIVEAUX = {
  0: 'Rien à faire — sans compte, sans clé, sans OAuth, navigateur OK',
  1: 'Rien côté compte — contrainte technique (backend, User-Agent, CORS, instance)',
  2: 'Compte gratuit + clé/jeton gratuit (clé côté serveur uniquement)',
  3: 'Bloqué / payant — décision de Steve requise',
};

// ---------------------------------------------------------------------------
// Registre — classé du plus simple (rang 1) au plus compliqué (rang 21)
// ---------------------------------------------------------------------------
const CONNECTEURS = [
  {
    rang: 1,
    id: 'itunes',
    nom: 'iTunes Search API',
    fichier: 'clients/itunes.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 0,
    navigateur: true,
    auth: 'Aucune — ni clé, ni compte, ni inscription.',
    activation: ['Rien à faire : appeler directement https://itunes.apple.com/search.'],
    limites: 'Environ 20 appels/minute par IP (doc Apple). limit 1 à 200 par appel. Extraits audio 30 s + pochettes.',
    endpoints: [
      { methode: 'GET', url: 'https://itunes.apple.com/search?term={q}&media=music&entity=song&limit=10&country=CA', cout: 'gratuit' },
      { methode: 'GET', url: 'https://itunes.apple.com/lookup?id={id}&entity=song', cout: 'gratuit' },
    ],
    apporte: 'Recherche titres/albums/artistes/clips + extraits 30 s + pochettes + liens Apple Music, sans rien installer.',
    bloque: 'Lecture complète impossible (extraits 30 s seulement). Métadonnées à utiliser pour promouvoir le contenu du Store. Usage commercial restreint.',
    siteSpecialiste: {
      slug: 'r3rproduction',
      nom: 'R3R Production',
      pourquoi: 'Tient le catalogue MP3 collectif des 6 artistes : recherche titres/albums/artistes + extraits 30 s pour tout le label.',
    },
    sources: ['performance-partners.apple.com/search-api', 'scrapeio.com/blog/is-the-apple-music-api-free (8 nov. 2026)'],
  },
  {
    rang: 2,
    id: 'openverse',
    nom: 'Openverse',
    fichier: 'clients/openverse.js',
    categorie: 'musique-video',
    gratuit: true,
    statut: 'actif',
    niveau: 0,
    navigateur: true,
    auth: 'Aucune en anonyme. Inscription gratuite (OAuth2) optionnelle pour des limites plus élevées.',
    activation: [
      'Rien à faire : appeler directement https://api.openverse.org/v1/audio/ ou /v1/images/.',
      'Optionnel (limites plus élevées) : inscription gratuite sur api.openverse.org, POST /v1/auth_tokens/register/, vérifier l’e-mail.',
    ],
    limites: 'Anonyme : 20 requêtes/min + 200 requêtes/jour, page_size max 20. Au-delà : 429. 5,2 M audios + images Creative Commons / domaine public, licence + attribution par résultat.',
    endpoints: [
      { methode: 'GET', url: 'https://api.openverse.org/v1/audio/?q={q}&license=cc0&page_size=20', cout: 'gratuit (1/200 jour)' },
      { methode: 'GET', url: 'https://api.openverse.org/v1/images/?q={q}&license=cc0&page_size=20', cout: 'gratuit (1/200 jour)' },
      { methode: 'GET', url: 'https://api.openverse.org/v1/audio/{id}/', cout: 'gratuit (1/200 jour)' },
      { methode: 'GET', url: 'https://api.openverse.org/v1/rate_limit/', cout: 'gratuit' },
    ],
    apporte: 'Images et audios libres de droits (Jamendo, Freesound, Flickr, NASA...) avec licence et texte d’attribution, prêts à réutiliser.',
    bloque: '200 recherches/jour en anonyme : mettre en cache. Respecter la licence de chaque résultat.',
    siteSpecialiste: {
      slug: 'relay',
      nom: 'Relay',
      pourquoi: 'Diffuse les publications organiques (Facebook, Instagram, Threads) : images et musiques libres de droits pour illustrer chaque publication.',
    },
    sources: ['api.openverse.org', 'agentapilist.com (vérifié 31 oct. 2026)', 'endtime-instruments.org (vérifié 11 nov. 2026)'],
  },
  {
    rang: 3,
    id: 'dailymotion',
    nom: 'Dailymotion',
    fichier: 'clients/dailymotion.js',
    categorie: 'video',
    gratuit: true,
    statut: 'actif',
    niveau: 0,
    navigateur: true,
    auth: 'Aucune pour les lectures publiques. OAuth 2.0 seulement pour mise en ligne / données utilisateur.',
    activation: ['Rien à faire : appeler directement https://api.dailymotion.com/videos?search={q}&fields=id,title,duration&limit=10.'],
    limites: 'Environ 100 requêtes / 10 secondes par IP en anonyme. Toujours préciser fields= (sinon 4 champs seulement). total plafonné à 1 000.',
    endpoints: [
      { methode: 'GET', url: 'https://api.dailymotion.com/videos?search={q}&fields=id,title,duration,views_total,thumbnail_url&limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.dailymotion.com/video/{id}?fields=id,title,duration,views_total', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.dailymotion.com/playlist/{id}/videos?fields=id,title&limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.dailymotion.com/channels?fields=id,name', cout: 'gratuit' },
    ],
    apporte: 'Recherche vidéo et métadonnées (vues, durée, vignettes, URL d’intégration) sans clé Google ni quota journalier.',
    bloque: 'Mise en ligne et données utilisateur = OAuth. Sans fields=, presque rien n’est renvoyé.',
    siteSpecialiste: {
      slug: 'xchange',
      nom: 'XchanGe',
      pourquoi: 'Réseau social : vidéos publiques à partager dans le fil (posts vidéo, visibilité par badge).',
    },
    sources: ['developers.dailymotion.com/api', 'bytetools.bytevancer.com (20 août 2026)', 'free-web-services.com (vérifié 6 déc. 2026)'],
  },
  {
    rang: 4,
    id: 'peertube',
    nom: 'PeerTube / SepiaSearch',
    fichier: 'clients/peertube.js',
    categorie: 'video',
    gratuit: true,
    statut: 'actif',
    niveau: 0,
    navigateur: true,
    auth: 'Aucune pour les lectures publiques. OAuth2 par instance seulement pour un compte.',
    activation: ['Rien à faire : appeler directement https://sepiasearch.org/api/v1/search/videos?search={q}&count=10.'],
    limites: 'Aucune limite chiffrée publiée. Pagination start/count (max 100). Vidéos de milliers d’instances fédérées, licences indiquées.',
    endpoints: [
      { methode: 'GET', url: 'https://sepiasearch.org/api/v1/search/videos?search={q}&count=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://sepiasearch.org/api/v1/search/video-channels?search={q}&count=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://sepiasearch.org/api/v1/search/video-playlists?search={q}&count=10', cout: 'gratuit' },
    ],
    apporte: 'Recherche vidéo fédérée libre (PeerTube) : alternative décentralisée à YouTube, sans clé ni quota.',
    bloque: 'Catalogue plus petit que YouTube. Mise en ligne / compte = OAuth2 par instance.',
    siteSpecialiste: {
      slug: 'xchange',
      nom: 'XchanGe',
      pourquoi: 'Réseau social : vidéos libres et fédérées à partager dans le fil, sans dépendre de YouTube.',
    },
    sources: ['docs.joinpeertube.org/api-rest-reference.html', 'bytetools.bytevancer.com (20 août 2026)', 'docs.searxng.org (require_api_key: False)'],
  },
  {
    rang: 5,
    id: 'archive',
    nom: 'Internet Archive',
    fichier: 'clients/archive.js',
    categorie: 'musique-video',
    gratuit: true,
    statut: 'actif',
    niveau: 0,
    navigateur: true,
    auth: 'Aucune pour les lectures. Clés IA-S3 seulement pour les mises en ligne.',
    activation: ['Rien à faire : appeler directement https://archive.org/advancedsearch.php?q={q}&output=json (output=json obligatoire, sinon page HTML).'],
    limites: 'Aucun chiffre publié ; usage raisonnable, User-Agent descriptif recommandé, 429 possible sur requêtes lourdes. 40 à 124 M d’items.',
    endpoints: [
      { methode: 'GET', url: 'https://archive.org/advancedsearch.php?q=mediatype:audio AND {q}&fl[]=identifier&fl[]=title&rows=10&output=json', cout: 'gratuit' },
      { methode: 'GET', url: 'https://archive.org/metadata/{identifier}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://archive.org/download/{identifier}/{fichier}', cout: 'gratuit' },
    ],
    apporte: 'Concerts live, disques 78 tours, films du domaine public, archives : le fonds gratuit le plus profond, avec fichiers téléchargeables.',
    bloque: 'Licence par item (à lire dans les métadonnées). Pas de mise en ligne sans compte + clés IA-S3.',
    siteSpecialiste: {
      slug: 'bunkers-os-zeta',
      nom: 'Bunkers OS Zeta',
      pourquoi: 'Spécialité : recherche en ligne sécurisée — Archive.org est nommée dans ses propres outils de recherche, et il vérifie chaque source avant publication.',
    },
    sources: ['archive.org/developers', 'agentapilist.com (vérifié 2 nov. 2026)', 'endtime-instruments.org (vérifié 11 nov. 2026)'],
  },
  {
    rang: 6,
    id: 'lyricsovh',
    nom: 'Lyrics.ovh',
    fichier: 'clients/lyricsovh.js',
    categorie: 'paroles',
    gratuit: true,
    statut: 'actif',
    niveau: 0,
    navigateur: true,
    auth: 'Aucune — ni clé, ni compte.',
    activation: ['Rien à faire : appeler directement https://api.lyrics.ovh/v1/{artiste}/{titre}.'],
    limites: 'Aucune limite publiée, aucun quota. Hôte communautaire fragile (sans SLA) : timeouts / 500 possibles — toujours prévoir un repli.',
    endpoints: [
      { methode: 'GET', url: 'https://api.lyrics.ovh/v1/{artiste}/{titre}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.lyrics.ovh/suggest/{terme}', cout: 'gratuit' },
    ],
    apporte: 'Paroles INTÉGRALES (texte brut) par artiste + titre — ce que Genius refuse de donner via son API.',
    bloque: 'Service bénévole sans SLA (pannes possibles). Paroles protégées par le droit d’auteur : usage personnel/démo ; pour un usage public/commercial, passer par Musixmatch (licencié).',
    siteSpecialiste: {
      slug: 'elpadredelacornus',
      nom: 'El-Padré de la Cornus',
      pourquoi: 'Tient l’album Zone du Gourou (20 titres, rap sans contenu explicite) : les paroles des titres sont sa matière première.',
    },
    sources: ['github.com/NTag/lyrics.ovh', 'bytetools.bytevancer.com (19 août 2026)', 'freeapi.watch (vérifié 7 déc. 2026)'],
  },
  {
    rang: 7,
    id: 'radiobrowser',
    nom: 'Radio Browser',
    fichier: 'clients/radiobrowser.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 0,
    navigateur: true,
    auth: 'Aucune — ni clé, ni compte. User-Agent descriptif demandé.',
    activation: [
      'Rien à faire : appeler directement https://de1.api.radio-browser.info/json/stations/search?name={q}&limit=10.',
      'Si de1 tombe : choisir un miroir via https://all.api.radio-browser.info/json/servers.',
    ],
    limites: 'Aucune limite chiffrée publiée ; usage raisonnable + User-Agent. ~52 000 stations, flux directs jouables (url_resolved).',
    endpoints: [
      { methode: 'GET', url: 'https://de1.api.radio-browser.info/json/stations/search?name={q}&limit=10&hidebroken=true', cout: 'gratuit' },
      { methode: 'GET', url: 'https://de1.api.radio-browser.info/json/stations/bycountrycodeexact/{code}?limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://de1.api.radio-browser.info/json/stations/topvote/{n}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://de1.api.radio-browser.info/json/stations/byuuid/{uuid}', cout: 'gratuit' },
    ],
    apporte: 'Annuaire mondial de radios internet avec flux directs jouables dans <audio> : une radio intégrée sans clé.',
    bloque: 'Données communautaires : certains flux peuvent être périmés (filtrer hidebroken=true). Pas de User-Agent = contact impossible en cas d’abus.',
    siteSpecialiste: {
      slug: 'relay',
      nom: 'Relay',
      pourquoi: 'Diffuse les publications organiques : stations et flux audio à relayer/partager dans les publications.',
    },
    sources: ['docs.radio-browser.info', 'bytetools.bytevancer.com (19 août 2026)', 'endtime-instruments.org (vérifié 11 nov. 2026)'],
  },
  {
    rang: 8,
    id: 'listenbrainz',
    nom: 'ListenBrainz',
    fichier: 'clients/listenbrainz.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 0,
    navigateur: true,
    auth: 'Aucune pour les lectures publiques. Jeton utilisateur gratuit seulement pour soumettre des écoutes.',
    activation: [
      'Rien à faire : appeler directement https://api.listenbrainz.org/1/stats/sitewide/artists?count=10.',
      'Optionnel (scrobbling) : compte gratuit ListenBrainz -> jeton dans les paramètres -> en-tête Authorization: Token <jeton>.',
    ],
    limites: '1 appel/seconde maximum par client + User-Agent sensé. Ne pas paginer tout l’historique d’un utilisateur (utiliser l’export).',
    endpoints: [
      { methode: 'GET', url: 'https://api.listenbrainz.org/1/stats/sitewide/artists?count=10&range=this_week', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.listenbrainz.org/1/user/{nom}/listens?count=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.listenbrainz.org/1/user/{nom}/playing-now', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.listenbrainz.org/1/user/{nom}/listen-count', cout: 'gratuit' },
    ],
    apporte: 'Statistiques d’écoute publiques (top artistes/titres, titre en cours, total) sans clé — le remplaçant gratuit de Last.fm, lié aux MBID MusicBrainz.',
    bloque: 'Soumission d’écoutes = jeton utilisateur. Certains endpoints (popularité...) renvoient 401 sans jeton.',
    siteSpecialiste: {
      slug: 'kingcognacbear',
      nom: 'King Cognac Bear',
      pourquoi: 'Doit clarifier ses auditeurs mensuels Spotify (non mesurables) : ListenBrainz donne des chiffres d’écoute publics vérifiables.',
    },
    sources: ['listenbrainz.readthedocs.io', 'bytetools.bytevancer.com (21 août 2026)', 'portalzine.de (nov. 2026 — migration Last.fm)'],
  },
  {
    rang: 9,
    id: 'audius',
    nom: 'Audius',
    fichier: 'clients/audius.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 1,
    navigateur: true,
    auth: 'Aucune clé. Paramètre app_name = une chaîne inventée (ex. « OMEGA-AI »), pas une inscription. Clé gratuite optionnelle : 10 req/s, 500 000 req/mois.',
    activation: [
      'Rien à inscrire : ajouter app_name=OMEGA-AI à chaque appel sur https://api.audius.co/v1/tracks/trending.',
      'Optionnel : récupérer la liste des nœuds sains via GET https://api.audius.co.',
    ],
    limites: 'Aucune limite publiée sans clé. Avec clé gratuite : 10 req/s, 500 000 req/mois. SEUL connecteur qui diffuse des titres ENTIERS (pas 30 s).',
    endpoints: [
      { methode: 'GET', url: 'https://api.audius.co/v1/tracks/trending?app_name=OMEGA-AI', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.audius.co/v1/tracks/search?query={q}&app_name=OMEGA-AI', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.audius.co/v1/tracks/{id}?app_name=OMEGA-AI', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.audius.co/v1/tracks/{id}/stream?app_name=OMEGA-AI', cout: 'gratuit (titre entier)' },
      { methode: 'GET', url: 'https://api.audius.co/v1/users/search?query={q}&app_name=OMEGA-AI', cout: 'gratuit' },
    ],
    apporte: 'Catalogue décentralisé avec STREAMING INTÉGRAL des titres (is_streamable) + tendances + playlists : le seul vrai lecteur complet gratuit.',
    bloque: 'Catalogue indépendant (pas les majors). Mise en ligne / compte = clé + autorisation utilisateur.',
    siteSpecialiste: {
      slug: 'xchange',
      nom: 'XchanGe',
      pourquoi: 'Réseau social : titres entiers à écouter et partager dans le fil (posts avec musique, visibilité par badge).',
    },
    sources: ['docs.audius.co', 'bytetools.bytevancer.com (21 août 2026)', 'cors.dev (oct. 2026)'],
  },
  {
    rang: 10,
    id: 'musicbrainz',
    nom: 'MusicBrainz',
    fichier: 'clients/musicbrainz.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 1,
    navigateur: false,
    auth: 'Aucune clé, aucun compte. User-Agent DESCRIPTIF OBLIGATOIRE (sinon blocage) — donc appel côté serveur (le navigateur ne peut pas définir User-Agent).',
    activation: [
      'Rien à inscrire : appeler https://musicbrainz.org/ws/2/ avec fmt=json.',
      'OBLIGATOIRE : passer par le backend Kit1 (ou un proxy) pour envoyer le User-Agent « OMEGA-AI/1.0 (contact Fame Software) ».',
    ],
    limites: 'STRICT : 1 appel/seconde maximum, sinon 503 puis BLOCAGE DE L’IP. Le client bloque l’appel trop rapide.',
    endpoints: [
      { methode: 'GET', url: 'https://musicbrainz.org/ws/2/recording/?query=recording:{titre}&fmt=json&limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://musicbrainz.org/ws/2/artist/?query=artist:{nom}&fmt=json&limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://musicbrainz.org/ws/2/release/?query=release:{album}&fmt=json&limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://coverartarchive.org/release/{mbid}/front', cout: 'gratuit (pochettes, sans clé)' },
    ],
    apporte: 'Identité canonique de la musique (MBID) : déduplique artistes/titres/albums et relie Cover Art Archive, ListenBrainz, TheAudioDB.',
    bloque: '1 req/s strict (8 min pour 500 titres : utiliser les endpoints browse + inc). Écriture = OAuth. Navigateur direct déconseillé (User-Agent).',
    siteSpecialiste: {
      slug: 'r3rproduction',
      nom: 'R3R Production',
      pourquoi: 'Tient le catalogue MP3 collectif et les fiches des 6 artistes : les MBID sont la clé d’identité unique du catalogue du label.',
    },
    sources: ['wiki.musicbrainz.org/MusicBrainz_API', 'musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting', 'freeapi.watch/free-music-apis/ (nov. 2026)'],
  },
  {
    rang: 11,
    id: 'deezer',
    nom: 'Deezer (API publique)',
    fichier: 'clients/deezer.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 1,
    navigateur: false,
    auth: 'Aucune clé pour les données publiques. OAuth seulement pour les données d’un utilisateur.',
    activation: [
      'Rien à inscrire : appeler https://api.deezer.com/search?q={q}.',
      'OBLIGATOIRE : passer par le backend Kit1 (ou JSONP &output=jsonp) car api.deezer.com n’envoie PAS d’en-tête CORS — fetch direct navigateur bloqué.',
    ],
    limites: '~50 requêtes / 5 secondes par IP. Dépassement : HTTP 200 avec error code 4. Extraits MP3 30 s + pochettes jusqu’à 1000 px + BPM + ISRC.',
    endpoints: [
      { methode: 'GET', url: 'https://api.deezer.com/search?q={q}&limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.deezer.com/search/artist?q={q}&limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.deezer.com/track/{id}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.deezer.com/artist/{id}/top?limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.deezer.com/chart/0/tracks?limit=10', cout: 'gratuit' },
    ],
    apporte: 'Catalogue de 90 M+ titres avec extraits 30 s, BPM, ISRC, contributeurs, pochettes HD : la recherche la plus riche sans clé.',
    bloque: 'Pas de CORS (backend requis). Lecture complète impossible (extraits 30 s, restriction légale). Données utilisateur = OAuth.',
    siteSpecialiste: {
      slug: 'famestyle',
      nom: 'Fame Style',
      pourquoi: 'Tient 27 chansons (compilations, remixes, covers rock) + ses MP3 : extraits 30 s, BPM et pochettes pour chaque titre.',
    },
    sources: ['developers.deezer.com/api', 'cors.dev/guides/deezer-api-cors (oct. 2026)', 'bytetools.bytevancer.com (19 août 2026)'],
  },
  {
    rang: 12,
    id: 'discogs',
    nom: 'Discogs',
    fichier: 'clients/discogs.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 1,
    navigateur: false,
    auth: 'Lecture par ID : AUCUNE clé. Recherche : personal access token GRATUIT (Settings -> Developers -> Generate Token). User-Agent descriptif OBLIGATOIRE (donc backend).',
    activation: [
      'Lecture par ID : rien à faire (backend pour le User-Agent).',
      'Recherche : créer un compte Discogs gratuit -> Settings -> Developers -> Generate Token -> en-tête Authorization: Discogs token=<jeton>.',
    ],
    limites: '~25 requêtes/min SANS jeton, 60 req/min AVEC jeton (en-têtes X-Discogs-Ratelimit-*). 429 si dépassé.',
    endpoints: [
      { methode: 'GET', url: 'https://api.discogs.com/releases/{id}', cout: 'gratuit (sans jeton)' },
      { methode: 'GET', url: 'https://api.discogs.com/masters/{id}', cout: 'gratuit (sans jeton)' },
      { methode: 'GET', url: 'https://api.discogs.com/artists/{id}', cout: 'gratuit (sans jeton)' },
      { methode: 'GET', url: 'https://api.discogs.com/database/search?q={q}&type=release', cout: 'gratuit (jeton gratuit requis)' },
    ],
    apporte: 'La plus profonde base de sorties physiques (vinyles, pressings, crédits, prix du marché) : discographies et pochettes de pressings.',
    bloque: 'Recherche sans jeton = 401. Modélise des sorties, pas des enregistrements (pas d’ISRC, pas de MBID).',
    siteSpecialiste: {
      slug: 'ftn',
      nom: 'F.T.N.',
      pourquoi: 'Groupe rock/metal, 3 albums, 31 titres : Discogs est la référence des sorties physiques rock/metal et de leurs pressings.',
    },
    sources: ['discogs.com/developers', 'bytetools.bytevancer.com (21 août 2026)', 'sonovault.now (25 sept. 2026)'],
  },
  {
    rang: 13,
    id: 'theaudiodb',
    nom: 'TheAudioDB',
    fichier: 'clients/theaudiodb.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 1,
    navigateur: true,
    auth: 'Aucune inscription : clé de test PUBLIQUE « 123 » écrite dans l’URL. (L’ancienne clé « 2 » renvoie 404.) Clé privée : Patreon 8 $/mois.',
    activation: ['Rien à inscrire : appeler https://www.theaudiodb.com/api/v1/json/123/search.php?s={artiste}.'],
    limites: '30 requêtes/minute sur la clé gratuite (429 ensuite). Clé partagée par tout le monde : bridée par IP en pratique. Certaines méthodes réduites (top 10 -> 1 titre). Recherche par MBID = Premium.',
    endpoints: [
      { methode: 'GET', url: 'https://www.theaudiodb.com/api/v1/json/123/search.php?s={artiste}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://www.theaudiodb.com/api/v1/json/123/searchalbum.php?s={artiste}&a={album}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://www.theaudiodb.com/api/v1/json/123/searchtrack.php?s={artiste}&t={titre}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://www.theaudiodb.com/api/v1/json/123/mvid.php?i={id}', cout: 'gratuit (clips)' },
    ],
    apporte: 'Bios d’artistes, pochettes, fanart, bannières, logos, discographies, clips : l’enrichissement visuel des fiches artistes.',
    bloque: 'Clé partagée = limites imprévisibles sous charge. MBID lookup et v2 = Premium (8 $/mois).',
    siteSpecialiste: {
      slug: 'stevefame',
      nom: 'Steve Fame',
      pourquoi: 'Tient la discographie (13 albums, 504 chansons) : bios, pochettes et fanart pour enrichir chaque fiche.',
    },
    sources: ['theaudiodb.com/free_music_api', 'endtime-instruments.org (vérifié 11 nov. 2026)', 'publicapis.io'],
  },
  {
    rang: 14,
    id: 'piped',
    nom: 'Piped',
    fichier: 'clients/piped.js',
    categorie: 'video',
    gratuit: true,
    statut: 'actif',
    niveau: 1,
    navigateur: true,
    auth: 'Aucune pour les lectures publiques. Jeton d’instance optionnel pour les flux privés.',
    activation: [
      'Rien à faire : appeler https://pipedapi.kavin.rocks/search?q={q}&filter=videos.',
      'Si l’instance tombe : choisir une autre instance publique (liste sur piped.video) — le client accepte baseUrl.',
    ],
    limites: 'Aucune limite chiffrée publiée, aucun quota Google. FIABILITÉ : instances parfois hors ligne ou bloquées par Google — toujours prévoir un repli (API YouTube officielle).',
    endpoints: [
      { methode: 'GET', url: 'https://pipedapi.kavin.rocks/search?q={q}&filter=videos', cout: 'gratuit' },
      { methode: 'GET', url: 'https://pipedapi.kavin.rocks/streams/{videoId}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://pipedapi.kavin.rocks/channel/{channelId}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://pipedapi.kavin.rocks/trending?region=CA', cout: 'gratuit' },
    ],
    apporte: 'Recherche et métadonnées YouTube SANS clé Google et SANS quota de 10 000 unités/jour (via extraction NewPipe).',
    bloque: 'Instances instables (blocages Google). Ne pas en faire la seule source YouTube : repli = API YouTube officielle.',
    siteSpecialiste: {
      slug: 'elpadredelacornus',
      nom: 'El-Padré de la Cornus',
      pourquoi: 'Doit retrouver 16 titres manquants (4 repérés sur YouTube) : recherche YouTube sans quota Google pour les retrouver.',
    },
    sources: ['github.com/TeamPiped/OpenAPI (swagger.yaml)', 'docs.piped.video', 'docs.platypush.tech (fév. 2025)'],
  },
  {
    rang: 15,
    id: 'genius',
    nom: 'Genius',
    fichier: 'clients/genius.js',
    categorie: 'paroles',
    gratuit: true,
    statut: 'actif',
    niveau: 2,
    navigateur: false,
    auth: 'Compte Genius gratuit + Client Access Token gratuit (genius.com/api-clients -> New API Client -> Generate Access Token). En-tête Authorization: Bearer.',
    activation: [
      'Créer un compte Genius gratuit.',
      'Aller sur genius.com/api-clients -> New API Client -> Generate Access Token.',
      'Copier le jeton côté serveur (jamais dans le navigateur).',
    ],
    limites: 'Aucune limite de débit publiée trouvée au 8 déc. 2026 : rester raisonnable, surveiller les 429.',
    endpoints: [
      { methode: 'GET', url: 'https://api.genius.com/search?q={q}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.genius.com/songs/{id}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.genius.com/artists/{id}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.genius.com/artists/{id}/songs', cout: 'gratuit' },
    ],
    apporte: 'Métadonnées de titres + annotations communautaires ligne par ligne + URL de la page paroles : le savoir autour des paroles.',
    bloque: 'L’API NE RENVOIE PAS le texte des paroles (restrictions légales) — seulement les métadonnées et l’URL de la page. Pour le texte : Lyrics.ovh (démo) ou Musixmatch (licencié).',
    siteSpecialiste: {
      slug: 'chikas',
      nom: 'Chikas',
      pourquoi: 'Publie les paroles des 5 titres de l’EP FUSION PURE (traduction incluse) : Genius donne annotations et pages paroles.',
    },
    sources: ['docs.genius.com', 'publicapis.io/genius-api', 'melaniewalsh.github.io (guide Genius API)'],
  },
  {
    rang: 16,
    id: 'jamendo',
    nom: 'Jamendo',
    fichier: 'clients/jamendo.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 2,
    navigateur: false,
    auth: 'Compte développeur gratuit (devportal.jamendo.com) -> client_id gratuit, en paramètre client_id. OAuth2 seulement pour les actions compte.',
    activation: [
      'Créer un compte développeur gratuit sur devportal.jamendo.com.',
      'Créer une application -> copier le client_id côté serveur.',
      'Appeler https://api.jamendo.com/v3.0/tracks/?client_id=...&format=json.',
    ],
    limites: 'Jusqu’à 35 000 requêtes/mois (applications NON COMMERCIALES). Pas de mise en cache ni d’accès hors ligne. Crédit artiste + Jamendo obligatoire.',
    endpoints: [
      { methode: 'GET', url: 'https://api.jamendo.com/v3.0/tracks/?client_id={id}&format=json&limit=10&tags=ambient', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.jamendo.com/v3.0/tracks/similar?id={id}&client_id={id}&format=json', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.jamendo.com/v3.0/artists/?name={nom}&client_id={id}&format=json', cout: 'gratuit' },
    ],
    apporte: '~500 000 titres indépendants sous Creative Commons, en STREAMING INTÉGRAL + téléchargement (si autorisé) : bandes-son libres pour les vidéos du label.',
    bloque: 'Non commercial seulement (sinon devis licensing@jamendo.com). Licence à lire titre par titre. Pas de cache hors ligne.',
    siteSpecialiste: {
      slug: 'r3rproduction',
      nom: 'R3R Production',
      pourquoi: 'Coordonne les sorties multi-artistes : musique CC libre pour les bandes-son des vidéos et teasers du label.',
    },
    sources: ['developer.jamendo.com/v3.0', 'devportal.jamendo.com/api_terms_of_use', 'freeapihub.com/apis/jamendo-api (nov. 2026)'],
  },
  {
    rang: 17,
    id: 'freesound',
    nom: 'Freesound',
    fichier: 'clients/freesound.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 2,
    navigateur: false,
    auth: 'Compte Freesound gratuit -> credential sur freesound.org/apiv2/apply -> clé gratuite en paramètre token. OAuth2 seulement pour la qualité originale / l’écriture.',
    activation: [
      'Créer un compte Freesound gratuit.',
      'Demander une credential sur freesound.org/apiv2/apply.',
      'Copier la clé côté serveur (elle doit rester secrète).',
    ],
    limites: '60 requêtes/min et 2 000 requêtes/jour (standards). Téléchargements/écriture : 30/min et 500/jour. 429 si dépassé.',
    endpoints: [
      { methode: 'GET', url: 'https://freesound.org/apiv2/search/text/?query={q}&token={cle}&page_size=15', cout: 'gratuit' },
      { methode: 'GET', url: 'https://freesound.org/apiv2/sounds/{id}/?token={cle}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://freesound.org/apiv2/sounds/{id}/similar/?token={cle}', cout: 'gratuit' },
    ],
    apporte: 'Millions d’effets sonores, samples et ambiances CC (avec analyse audio et recherche par similarité) pour habiller les vidéos.',
    bloque: 'Qualité originale = OAuth2. Licence par son (attribution selon le son). Non commercial par défaut.',
    siteSpecialiste: {
      slug: 'relay',
      nom: 'Relay',
      pourquoi: 'Diffuse les publications organiques (vidéos comprises) : effets sonores et ambiances libres pour les clips diffusés.',
    },
    sources: ['freesound.org/docs/api/overview.html', 'agentgid.com (oct. 2026)', 'greatapis.com (vérifié juil. 2026)'],
  },
  {
    rang: 18,
    id: 'musixmatch',
    nom: 'Musixmatch',
    fichier: 'clients/musixmatch.js',
    categorie: 'paroles',
    gratuit: true,
    statut: 'actif',
    niveau: 2,
    navigateur: false,
    auth: 'Compte développeur gratuit (developer.musixmatch.com) -> clé API générée instantanément, en paramètre apikey. Clé côté serveur uniquement.',
    activation: [
      'Créer un compte gratuit sur developer.musixmatch.com.',
      'Copier la clé API du tableau de bord, côté serveur.',
      'Appeler https://api.musixmatch.com/ws/1.1/track.search?q_track={titre}&apikey={cle}.',
    ],
    limites: '2 000 appels/jour. Plan gratuit = 30 PREMIERS % de chaque parole seulement (aperçu). Paroles complètes/synchronisées = plans commerciaux licenciés (à partir d’environ 79 $/mois).',
    endpoints: [
      { methode: 'GET', url: 'https://api.musixmatch.com/ws/1.1/track.search?q_track={titre}&apikey={cle}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.musixmatch.com/ws/1.1/track.lyrics.get?track_id={id}&apikey={cle}', cout: 'gratuit (30 %)' },
      { methode: 'GET', url: 'https://api.musixmatch.com/ws/1.1/matcher.lyrics.get?q_track={titre}&q_artist={artiste}&apikey={cle}', cout: 'gratuit (30 %)' },
    ],
    apporte: 'La plus grande base de paroles LICENCIÉE au monde (Spotify, Apple Music l’utilisent) : la seule voie légale pour afficher des paroles en production.',
    bloque: 'Gratuit = 30 % des paroles seulement. Plein texte + usage commercial = plan payant.',
    siteSpecialiste: {
      slug: 'famestyle',
      nom: 'Fame Style',
      pourquoi: 'Tient compilations, remixes et covers rock : aperçus de paroles licenciées pour les covers.',
    },
    sources: ['developer.musixmatch.com/documentation', 'publicapis.io/musixmatch-api', 'freeapi.watch/free-music-apis/ (nov. 2026)'],
  },
  {
    rang: 19,
    id: 'youtube',
    nom: 'YouTube Data API v3',
    fichier: 'clients/youtube.js',
    categorie: 'video',
    gratuit: true,
    statut: 'actif',
    niveau: 2,
    navigateur: false,
    auth: 'Compte Google + projet Google Cloud gratuit + clé API gratuite (activer « YouTube Data API v3 », page Identifiants -> créer une clé API). Pas de carte bancaire.',
    activation: [
      'Créer un projet dans Google Cloud Console.',
      'Activer « YouTube Data API v3 » dans la bibliothèque d’API.',
      'Créer une clé API (Identifiants) et la garder côté serveur.',
    ],
    limites: '10 000 unités/jour par projet (réinitialisé à minuit, heure du Pacifique). search.list : 1 unité/appel MAIS compartiment séparé de 100 appels/jour (depuis le 1er juin 2026 ; avant : 100 unités/appel). videos.list / channels.list / playlistItems.list : 1 unité/appel. Tout appel, même invalide, coûte au moins 1 unité. Plus de quota = audit de conformité YouTube.',
    endpoints: [
      { methode: 'GET', url: 'https://www.googleapis.com/youtube/v3/search?part=snippet&q={q}&type=video&maxResults=10&key={cle}', cout: '1 unité + 1/100 recherches jour' },
      { methode: 'GET', url: 'https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id={id}&key={cle}', cout: '1 unité' },
      { methode: 'GET', url: 'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id={id}&key={cle}', cout: '1 unité' },
      { methode: 'GET', url: 'https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId={id}&maxResults=10&key={cle}', cout: '1 unité' },
    ],
    apporte: 'Recherche vidéo, détails, chaînes, playlists, statistiques officielles YouTube : la source de référence pour les chiffres vidéo.',
    bloque: 'Recherche limitée à 100/jour : ne JAMAIS chercher quand on connaît l’ID (extraire l’ID de l’URL, puis videos.list à 1 unité). Données stockées : rafraîchir ou supprimer sous 30 jours. Mise en ligne = OAuth.',
    siteSpecialiste: {
      slug: 'ftn',
      nom: 'F.T.N.',
      pourquoi: 'Sa tâche propre : tenir les chiffres YouTube (@officialftn) — l’API officielle est la source de ces chiffres.',
    },
    sources: ['developers.google.com/youtube/v3/determine_quota_cost', 'dev.to/handlesapi (nov. 2026)', 'dev.to/pikacho (nov. 2026)'],
  },
  {
    rang: 20,
    id: 'spotify',
    nom: 'Spotify Web API',
    fichier: 'clients/spotify.js',
    categorie: 'musique',
    gratuit: true,
    statut: 'actif',
    niveau: 2,
    navigateur: false,
    auth: 'Compte Spotify PREMIUM du propriétaire de l’application + application sur developer.spotify.com (Client ID + Client Secret, secret côté serveur uniquement). Client Credentials = sans connexion utilisateur.',
    activation: [
      'Le compte propriétaire de l’app DOIT avoir Spotify Premium.',
      'Créer une app sur developer.spotify.com/dashboard, copier Client ID + Client Secret côté serveur.',
      'Mode développement : 5 utilisateurs autorisés maximum (liste blanche). Extended Quota = sur demande (entreprise établie, large base d’utilisateurs).',
    ],
    limites: 'API gratuite, aucun quota journalier publié ; débit en fenêtre glissante (~180 req/min selon les guides), 429 + Retry-After. Jeton 1 h. Endpoints RETIRÉS en mode dev (fév. 2026) : nouveautés, top titres d’un artiste, marchés, recherche par lots, profils d’autres utilisateurs, label d’album, abonnés/popularité d’un artiste. Recommandations et audio-features dépréciés (27 nov. 2024).',
    endpoints: [
      { methode: 'POST', url: 'https://accounts.spotify.com/api/token (grant_type=client_credentials, Basic base64(id:secret))', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.spotify.com/v1/search?q={q}&type=track,artist,album&limit=10', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.spotify.com/v1/tracks/{id}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.spotify.com/v1/artists/{id}', cout: 'gratuit' },
      { methode: 'GET', url: 'https://api.spotify.com/v1/albums/{id}', cout: 'gratuit' },
    ],
    apporte: 'Catalogue Spotify (100 M+ titres) : recherche, métadonnées publiques, extraits 30 s — la référence d’écoute du label.',
    bloque: 'Lecture COMPLÈTE = Premium + SDK Spotify (l’API Web ne donne que l’extrait 30 s). Playlists perso / bibliothèque / contrôle de lecture = Authorization Code + PKCE (compte utilisateur). Propriétaire Premium obligatoire, 5 utilisateurs max en dev.',
    siteSpecialiste: {
      slug: 'stevefame',
      nom: 'Steve Fame',
      pourquoi: 'Tient la discographie (13 albums, 504 chansons) et le Top 25 : Spotify est la source de ses chiffres d’écoute et de ses extraits.',
    },
    sources: ['developer.spotify.com/documentation/web-api', 'dev.to/0012303 (mars 2026)', 'freeapihub.com/apis/spotify-web-api'],
  },
  {
    rang: 21,
    id: 'lastfm',
    nom: 'Last.fm',
    fichier: 'clients/lastfm.js',
    categorie: 'musique',
    gratuit: false,
    statut: 'bloque',
    niveau: 3,
    navigateur: true,
    auth: 'Clé API — création désormais réservée aux comptes PRO.',
    activation: [
      'BLOQUÉ : depuis le 1er déc. 2026, créer une clé exige Last.fm Pro (4,99 €/mois ou 49,99 €/an).',
      'Ne pas activer sans décision de Steve. REMPLAÇANT GRATUIT : ListenBrainz (rang 8).',
    ],
    limites: 'Lectures (artist.getInfo, user.getRecentTracks, charts...) = Pro requis. RESTE GRATUIT avec une clé existante : scrobbling seulement (track.scrobble, track.updateNowPlaying).',
    endpoints: [
      { methode: 'GET', url: 'https://ws.audioscrobbler.com/2.0/?method=artist.getinfo&artist={nom}&api_key={cle}&format=json', cout: 'Pro requis' },
      { methode: 'GET', url: 'https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user={nom}&api_key={cle}&format=json', cout: 'Pro requis' },
      { methode: 'GET', url: 'https://ws.audioscrobbler.com/2.0/?method=chart.gettopartists&api_key={cle}&format=json', cout: 'Pro requis' },
    ],
    apporte: 'Historique d’écoute (scrobbles), stats artistes, artistes similaires, tags communautaires — SI Pro payé.',
    bloque: 'PAYANT depuis le 1er déc. 2026 : nouvelles clés et toutes les lectures exigent Pro (4,99 €/mois). Ne pas construire dessus sans décision de Steve.',
    siteSpecialiste: {
      slug: 'chikas',
      nom: 'Chikas',
      pourquoi: 'Tient les chiffres d’écoute de l’EP FUSION PURE — SI Last.fm Pro était un jour payé (sinon : ListenBrainz, rang 8).',
    },
    sources: ['blog.masoko.net/lastfm-api-pro-required-alternatives/ (nov. 2026)', 'portalzine.de (nov. 2026)', 'freeapihub.com/apis/lastfm-api'],
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function getConnecteur(id) {
  return CONNECTEURS.find((c) => c.id === id) || null;
}

function parSite(slug) {
  return CONNECTEURS.filter((c) => c.siteSpecialiste && c.siteSpecialiste.slug === slug);
}

function parNiveau(niveau) {
  return CONNECTEURS.filter((c) => c.niveau === niveau);
}

function sansCle() {
  return CONNECTEURS.filter((c) => c.niveau === 0);
}

function actifs() {
  return CONNECTEURS.filter((c) => c.statut === 'actif');
}

function bloques() {
  return CONNECTEURS.filter((c) => c.statut !== 'actif');
}

/** Résumé du classement : combien de connecteurs par niveau. */
function resumeNiveaux() {
  const resume = {};
  for (const c of CONNECTEURS) {
    resume[c.niveau] = (resume[c.niveau] || 0) + 1;
  }
  return resume;
}

module.exports = {
  CONNECTEURS,
  NIVEAUX,
  getConnecteur,
  parSite,
  parNiveau,
  sansCle,
  actifs,
  bloques,
  resumeNiveaux,
};
