// ============================================================================
// test-musique-video.js — Tests des 21 connecteurs MUSIQUE & VIDÉO (OMEGA AI)
// Exécution : node tests/test-musique-video.js
// ZÉRO réseau, ZÉRO clé : fetch simulé. Vérifie pour chaque client :
//   - les URLs exactes construites,
//   - le blocage quand un paramètre est manquant,
//   - le blocage quand le quota local est atteint,
//   - la gestion des erreurs (401/403/429/503 + erreurs propres à chaque API),
//   - le registre (21 connecteurs, rangs uniques, sites spécialistes valides).
// ============================================================================
'use strict';

const assert = require('node:assert/strict');

const { creerClientItunes } = require('../clients/itunes');
const { creerClientOpenverse } = require('../clients/openverse');
const { creerClientDailymotion } = require('../clients/dailymotion');
const { creerClientPeerTube } = require('../clients/peertube');
const { creerClientArchive } = require('../clients/archive');
const { creerClientLyricsOvh } = require('../clients/lyricsovh');
const { creerClientRadioBrowser } = require('../clients/radiobrowser');
const { creerClientListenBrainz } = require('../clients/listenbrainz');
const { creerClientAudius } = require('../clients/audius');
const { creerClientMusicBrainz } = require('../clients/musicbrainz');
const { creerClientDeezer } = require('../clients/deezer');
const { creerClientDiscogs } = require('../clients/discogs');
const { creerClientTheAudioDB } = require('../clients/theaudiodb');
const { creerClientPiped } = require('../clients/piped');
const { creerClientGenius } = require('../clients/genius');
const { creerClientJamendo } = require('../clients/jamendo');
const { creerClientFreesound } = require('../clients/freesound');
const { creerClientMusixmatch } = require('../clients/musixmatch');
const { creerClientYouTube } = require('../clients/youtube');
const { creerClientSpotify } = require('../clients/spotify');
const { creerClientLastFm } = require('../clients/lastfm');
const {
  CONNECTEURS, getConnecteur, parSite, parNiveau, sansCle, actifs, bloques,
} = require('../connecteurs-musique-video');

// ---------------------------------------------------------------------------
// Helpers de test
// ---------------------------------------------------------------------------
let reussites = 0;
let echecs = [];
const enCours = [];

function test(nom, fn) {
  const p = Promise.resolve()
    .then(fn)
    .then(() => { reussites += 1; console.log(`  OK  ${nom}`); })
    .catch((err) => { echecs.push(nom); console.log(`  ECHEC ${nom}\n        ${err.message}`); });
  enCours.push(p);
}

/** fetch simulé : enregistre les appels, renvoie le corps/HTTP demandé. */
function fetchSimule(reponse = {}) {
  const appels = [];
  const fn = async (url, options = {}) => {
    appels.push({ url: String(url), options });
    const statut = reponse.status || 200;
    return {
      ok: statut >= 200 && statut < 300,
      status: statut,
      headers: { get: (nom) => (reponse.headers || {})[nom] || null },
      json: async () => (
        typeof reponse.body === 'function'
          ? reponse.body(String(url), options)
          : (reponse.body !== undefined ? reponse.body : {})
      ),
    };
  };
  fn.appels = appels;
  return fn;
}

function paramsDe(url) {
  return new URL(url).searchParams;
}

// ---------------------------------------------------------------------------
// 1 — iTunes Search (sans clé)
// ---------------------------------------------------------------------------
test('iTunes : URL exacte de recherche de titres', async () => {
  const f = fetchSimule({ body: { resultCount: 0, results: [] } });
  const c = creerClientItunes({ fetchImpl: f });
  await c.rechercherTitres({ term: 'Daft Punk', limit: 5 });
  assert.equal(f.appels.length, 1);
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://itunes.apple.com/search');
  const p = url.searchParams;
  assert.equal(p.get('term'), 'Daft Punk');
  assert.equal(p.get('media'), 'music');
  assert.equal(p.get('entity'), 'song');
  assert.equal(p.get('limit'), '5');
  assert.equal(p.get('country'), 'CA');
});

test('iTunes : term manquant bloque', async () => {
  const c = creerClientItunes({ fetchImpl: fetchSimule() });
  await assert.rejects(() => c.rechercherTitres({ term: '   ' }), /term/);
});

test('iTunes : limit hors borne bloque', async () => {
  const c = creerClientItunes({ fetchImpl: fetchSimule() });
  await assert.rejects(() => c.rechercherTitres({ term: 'x', limit: 500 }), /limit/);
});

test('iTunes : garde 20/min bloque le 21e appel', async () => {
  const c = creerClientItunes({ fetchImpl: fetchSimule({ body: { resultCount: 0, results: [] } }) });
  for (let i = 0; i < 20; i++) await c.rechercherTitres({ term: 'x' });
  await assert.rejects(() => c.rechercherTitres({ term: 'x' }), /limite locale atteinte/);
});

test('iTunes : lookup par ID', async () => {
  const f = fetchSimule({ body: { resultCount: 1, results: [] } });
  const c = creerClientItunes({ fetchImpl: f });
  await c.lookup('1440833098');
  assert.ok(f.appels[0].url.includes('/lookup?id=1440833098'));
});

// ---------------------------------------------------------------------------
// 2 — Openverse (sans clé)
// ---------------------------------------------------------------------------
test('Openverse : URL exacte recherche audio CC0', async () => {
  const f = fetchSimule({ body: { results: [] } });
  const c = creerClientOpenverse({ fetchImpl: f });
  await c.rechercherAudios({ q: 'whoosh', license: 'cc0', pageSize: 20 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://api.openverse.org/v1/audio/');
  assert.equal(url.searchParams.get('q'), 'whoosh');
  assert.equal(url.searchParams.get('license'), 'cc0');
  assert.equal(url.searchParams.get('page_size'), '20');
});

test('Openverse : page_size > 20 bloque en anonyme', async () => {
  const c = creerClientOpenverse({ fetchImpl: fetchSimule() });
  await assert.rejects(() => c.rechercherAudios({ q: 'x', pageSize: 50 }), /20 en mode anonyme/);
});

test('Openverse : garde 20/min bloque le 21e appel', async () => {
  const c = creerClientOpenverse({ fetchImpl: fetchSimule({ body: { results: [] } }) });
  for (let i = 0; i < 20; i++) await c.rechercherAudios({ q: 'x' });
  await assert.rejects(() => c.rechercherAudios({ q: 'x' }), /limite locale atteinte/);
});

test('Openverse : HTTP 429 -> erreur quota en français', async () => {
  const c = creerClientOpenverse({ fetchImpl: fetchSimule({ status: 429, body: {} }) });
  await assert.rejects(() => c.rechercherAudios({ q: 'x' }), /quota/);
});

// ---------------------------------------------------------------------------
// 3 — Dailymotion (sans clé)
// ---------------------------------------------------------------------------
test('Dailymotion : URL exacte + fields par défaut', async () => {
  const f = fetchSimule({ body: { list: [] } });
  const c = creerClientDailymotion({ fetchImpl: f });
  await c.rechercherVideos({ search: 'concert', limit: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://api.dailymotion.com/videos');
  assert.equal(url.searchParams.get('search'), 'concert');
  assert.equal(url.searchParams.get('limit'), '5');
  assert.ok(url.searchParams.get('fields').includes('duration'));
});

test('Dailymotion : getVideo par ID', async () => {
  const f = fetchSimule({ body: { id: 'x3rdtfy' } });
  const c = creerClientDailymotion({ fetchImpl: f });
  await c.getVideo('x3rdtfy');
  assert.ok(f.appels[0].url.startsWith('https://api.dailymotion.com/video/x3rdtfy'));
});

test('Dailymotion : garde 100/10s (plafond test 2) bloque le 3e appel', async () => {
  const c = creerClientDailymotion({ fetchImpl: fetchSimule({ body: { list: [] } }), limiteAppels: 2 });
  await c.rechercherVideos({ search: 'a' });
  await c.rechercherVideos({ search: 'b' });
  await assert.rejects(() => c.rechercherVideos({ search: 'c' }), /limite locale atteinte/);
});

// ---------------------------------------------------------------------------
// 4 — PeerTube / SepiaSearch (sans clé)
// ---------------------------------------------------------------------------
test('PeerTube : URL exacte de recherche vidéo', async () => {
  const f = fetchSimule({ body: { data: [] } });
  const c = creerClientPeerTube({ fetchImpl: f });
  await c.rechercherVideos({ search: 'linux', count: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://sepiasearch.org/api/v1/search/videos');
  assert.equal(url.searchParams.get('search'), 'linux');
  assert.equal(url.searchParams.get('count'), '5');
});

test('PeerTube : search vide bloque', async () => {
  const c = creerClientPeerTube({ fetchImpl: fetchSimule() });
  await assert.rejects(() => c.rechercherVideos({ search: '' }), /search/);
});

test('PeerTube : recherche de chaînes', async () => {
  const f = fetchSimule({ body: { data: [] } });
  const c = creerClientPeerTube({ fetchImpl: f });
  await c.rechercherChaines({ search: 'musique' });
  assert.ok(f.appels[0].url.includes('/search/video-channels?'));
});

// ---------------------------------------------------------------------------
// 5 — Internet Archive (sans clé)
// ---------------------------------------------------------------------------
test('Internet Archive : URL avec output=json et fl[] répétés', async () => {
  const f = fetchSimule({ body: { response: { docs: [] } } });
  const c = creerClientArchive({ fetchImpl: f });
  await c.rechercher({ q: 'mediatype:audio', rows: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://archive.org/advancedsearch.php');
  assert.equal(url.searchParams.get('output'), 'json');
  assert.equal(url.searchParams.get('rows'), '5');
  assert.ok(url.searchParams.getAll('fl[]').includes('identifier'));
  assert.ok(url.searchParams.getAll('fl[]').includes('title'));
});

test('Internet Archive : rechercherAudio ajoute le filtre mediatype', async () => {
  const f = fetchSimule({ body: { response: { docs: [] } } });
  const c = creerClientArchive({ fetchImpl: f });
  await c.rechercherAudio({ q: 'jazz' });
  assert.ok(paramsDe(f.appels[0].url).get('q').includes('mediatype:audio'));
});

test('Internet Archive : URL de téléchargement direct', () => {
  const c = creerClientArchive({ fetchImpl: fetchSimule() });
  assert.equal(
    c.urlTelechargement('etree2024', 'concert.mp3'),
    'https://archive.org/download/etree2024/concert.mp3'
  );
});

test('Internet Archive : métadonnées par identifiant', async () => {
  const f = fetchSimule({ body: { metadata: {} } });
  const c = creerClientArchive({ fetchImpl: f });
  await c.getMetadonnees('prelinger');
  assert.equal(f.appels[0].url, 'https://archive.org/metadata/prelinger');
});

// ---------------------------------------------------------------------------
// 6 — Lyrics.ovh (sans clé)
// ---------------------------------------------------------------------------
test('Lyrics.ovh : URL exacte paroles artiste/titre', async () => {
  const f = fetchSimule({ body: { lyrics: 'Look at the stars...' } });
  const c = creerClientLyricsOvh({ fetchImpl: f });
  const res = await c.getParoles({ artiste: 'Coldplay', titre: 'Yellow' });
  assert.equal(f.appels[0].url, 'https://api.lyrics.ovh/v1/Coldplay/Yellow');
  assert.ok(res.lyrics.includes('stars'));
});

test('Lyrics.ovh : erreur JSON { error } -> rejet en français', async () => {
  const c = creerClientLyricsOvh({ fetchImpl: fetchSimule({ body: { error: 'No lyrics found' } }) });
  await assert.rejects(() => c.getParoles({ artiste: 'X', titre: 'Y' }), /No lyrics found/);
});

test('Lyrics.ovh : suggestion', async () => {
  const f = fetchSimule({ body: { data: [] } });
  const c = creerClientLyricsOvh({ fetchImpl: f });
  await c.suggerer({ terme: 'yellow coldplay' });
  assert.ok(f.appels[0].url.startsWith('https://api.lyrics.ovh/suggest/'));
});

// ---------------------------------------------------------------------------
// 7 — Radio Browser (sans clé)
// ---------------------------------------------------------------------------
test('Radio Browser : URL exacte + hidebroken par défaut', async () => {
  const f = fetchSimule({ body: [] });
  const c = creerClientRadioBrowser({ fetchImpl: f });
  await c.rechercherStations({ tag: 'jazz', limit: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://de1.api.radio-browser.info/json/stations/search');
  assert.equal(url.searchParams.get('tag'), 'jazz');
  assert.equal(url.searchParams.get('hidebroken'), 'true');
  assert.equal(f.appels[0].options.headers['User-Agent'].slice(0, 8), 'OMEGA-AI');
});

test('Radio Browser : aucun critère bloque', async () => {
  const c = creerClientRadioBrowser({ fetchImpl: fetchSimule() });
  await assert.rejects(() => c.rechercherStations({}), /au moins un critère/);
});

test('Radio Browser : top votées', async () => {
  const f = fetchSimule({ body: [] });
  const c = creerClientRadioBrowser({ fetchImpl: f });
  await c.getTopVotees(3);
  assert.ok(f.appels[0].url.endsWith('/stations/topvote/3'));
});

// ---------------------------------------------------------------------------
// 8 — ListenBrainz (sans clé)
// ---------------------------------------------------------------------------
test('ListenBrainz : URL exacte top artistes site', async () => {
  const f = fetchSimule({ body: { payload: { artists: [] } } });
  const c = creerClientListenBrainz({ fetchImpl: f, delaiMinMs: 0 });
  await c.getTopArtistesSite({ range: 'this_week', count: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://api.listenbrainz.org/1/stats/sitewide/artists');
  assert.equal(url.searchParams.get('range'), 'this_week');
  assert.equal(url.searchParams.get('count'), '5');
});

test('ListenBrainz : plage invalide bloque', async () => {
  const c = creerClientListenBrainz({ fetchImpl: fetchSimule(), delaiMinMs: 0 });
  await assert.rejects(() => c.getTopArtistesSite({ range: 'hier' }), /plage invalide/);
});

test('ListenBrainz : garde 1 req/s bloque le 2e appel trop rapide', async () => {
  const c = creerClientListenBrainz({ fetchImpl: fetchSimule({ body: { payload: {} } }) });
  await c.getNombreEcoutes({ utilisateur: 'test' });
  await assert.rejects(() => c.getNombreEcoutes({ utilisateur: 'test' }), /trop rapide/);
});

test('ListenBrainz : titre en cours', async () => {
  const f = fetchSimule({ body: { payload: { playing_now: false } } });
  const c = creerClientListenBrainz({ fetchImpl: f, delaiMinMs: 0 });
  await c.getTitreEnCours({ utilisateur: 'stevefame' });
  assert.ok(f.appels[0].url.endsWith('/user/stevefame/playing-now'));
});

// ---------------------------------------------------------------------------
// 9 — Audius (sans clé, app_name inventé)
// ---------------------------------------------------------------------------
test('Audius : URL exacte tendances avec app_name', async () => {
  const f = fetchSimule({ body: { data: [] } });
  const c = creerClientAudius({ fetchImpl: f });
  await c.getTendances({ time: 'week', limit: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://api.audius.co/v1/tracks/trending');
  assert.equal(url.searchParams.get('app_name'), 'OMEGA-AI');
  assert.equal(url.searchParams.get('time'), 'week');
});

test('Audius : URL de stream intégral', () => {
  const c = creerClientAudius({ fetchImpl: fetchSimule() });
  assert.equal(
    c.urlStream('abc123'),
    'https://api.audius.co/v1/tracks/abc123/stream?app_name=OMEGA-AI'
  );
});

test('Audius : recherche de titres', async () => {
  const f = fetchSimule({ body: { data: [] } });
  const c = creerClientAudius({ fetchImpl: f });
  await c.rechercherTitres({ query: 'lofi' });
  assert.ok(f.appels[0].url.includes('/tracks/search?'));
  assert.equal(paramsDe(f.appels[0].url).get('query'), 'lofi');
});

// ---------------------------------------------------------------------------
// 10 — MusicBrainz (sans clé, User-Agent obligatoire)
// ---------------------------------------------------------------------------
test('MusicBrainz : URL exacte + User-Agent + fmt=json', async () => {
  const f = fetchSimule({ body: { artists: [] } });
  const c = creerClientMusicBrainz({ fetchImpl: f, delaiMinMs: 0 });
  await c.rechercherArtistes({ query: 'artist:"Daft Punk"', limit: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://musicbrainz.org/ws/2/artist/');
  assert.equal(url.searchParams.get('fmt'), 'json');
  assert.ok(f.appels[0].options.headers['User-Agent'].startsWith('OMEGA-AI/1.0'));
  assert.equal(f.appels[0].options.headers.Accept, 'application/json');
});

test('MusicBrainz : garde 1 req/s bloque le 2e appel trop rapide', async () => {
  const c = creerClientMusicBrainz({ fetchImpl: fetchSimule({ body: { artists: [] } }) });
  await c.rechercherArtistes({ query: 'artist:"X"' });
  await assert.rejects(() => c.rechercherArtistes({ query: 'artist:"Y"' }), /trop rapide/);
});

test('MusicBrainz : HTTP 503 -> message de blocage IP en français', async () => {
  const c = creerClientMusicBrainz({ fetchImpl: fetchSimule({ status: 503, body: {} }) });
  await assert.rejects(() => c.rechercherArtistes({ query: 'artist:"X"' }), /503/);
});

test('MusicBrainz : URL pochette Cover Art Archive', () => {
  const c = creerClientMusicBrainz({ fetchImpl: fetchSimule(), delaiMinMs: 0 });
  assert.equal(
    c.urlPochette('12345678-1234-1234-1234-123456789012'),
    'https://coverartarchive.org/release/12345678-1234-1234-1234-123456789012/front'
  );
});

// ---------------------------------------------------------------------------
// 11 — Deezer (sans clé, pas de CORS)
// ---------------------------------------------------------------------------
test('Deezer : URL exacte recherche titres', async () => {
  const f = fetchSimule({ body: { data: [] } });
  const c = creerClientDeezer({ fetchImpl: f });
  await c.rechercherTitres({ q: 'daft punk', limit: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://api.deezer.com/search');
  assert.equal(url.searchParams.get('q'), 'daft punk');
  assert.equal(url.searchParams.get('limit'), '5');
});

test('Deezer : erreur code 4 (quota) -> rejet en français', async () => {
  const c = creerClientDeezer({ fetchImpl: fetchSimule({ body: { error: { type: 'Exception', message: 'Quota limit exceeded', code: 4 } } }) });
  await assert.rejects(() => c.rechercherTitres({ q: 'x' }), /quota dépassé/);
});

test('Deezer : garde 50/5s bloque le 51e appel', async () => {
  const c = creerClientDeezer({ fetchImpl: fetchSimule({ body: { data: [] } }) });
  for (let i = 0; i < 50; i++) await c.rechercherTitres({ q: 'x' });
  await assert.rejects(() => c.rechercherTitres({ q: 'x' }), /limite locale atteinte/);
});

test('Deezer : top artiste', async () => {
  const f = fetchSimule({ body: { data: [] } });
  const c = creerClientDeezer({ fetchImpl: f });
  await c.getTopArtiste('27', { limit: 3 });
  assert.ok(f.appels[0].url.startsWith('https://api.deezer.com/artist/27/top?'));
});

// ---------------------------------------------------------------------------
// 12 — Discogs (lecture sans clé, recherche avec jeton)
// ---------------------------------------------------------------------------
test('Discogs : lecture par ID sans jeton + User-Agent', async () => {
  const f = fetchSimule({ body: { id: 123 } });
  const c = creerClientDiscogs({ fetchImpl: f });
  await c.getSortie('123');
  assert.equal(f.appels[0].url, 'https://api.discogs.com/releases/123');
  assert.ok(f.appels[0].options.headers['User-Agent'].startsWith('OMEGA-AI/1.0'));
  assert.equal(f.appels[0].options.headers.Authorization, undefined);
});

test('Discogs : recherche SANS jeton bloque avant l’appel', async () => {
  const f = fetchSimule({ body: {} });
  const c = creerClientDiscogs({ fetchImpl: f });
  await assert.rejects(() => c.rechercher({ q: 'DAMN' }), /personal access token/);
  assert.equal(f.appels.length, 0);
});

test('Discogs : recherche AVEC jeton envoie Authorization', async () => {
  const f = fetchSimule({ body: { results: [] } });
  const c = creerClientDiscogs({ fetchImpl: f, token: 'JETON-TEST' });
  await c.rechercher({ artist: 'Kendrick Lamar', releaseTitle: 'DAMN', type: 'master' });
  assert.equal(f.appels[0].options.headers.Authorization, 'Discogs token=JETON-TEST');
  assert.ok(f.appels[0].url.includes('/database/search?'));
});

test('Discogs : HTTP 401 -> message jeton requis', async () => {
  const c = creerClientDiscogs({ fetchImpl: fetchSimule({ status: 401, body: {} }), token: 'MAUVAIS' });
  await assert.rejects(() => c.getSortie('1'), /authentification requise/);
});

// ---------------------------------------------------------------------------
// 13 — TheAudioDB (clé de test publique 123)
// ---------------------------------------------------------------------------
test('TheAudioDB : URL exacte avec clé 123', async () => {
  const f = fetchSimule({ body: { artists: [] } });
  const c = creerClientTheAudioDB({ fetchImpl: f });
  await c.rechercherArtiste({ nom: 'Coldplay' });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://www.theaudiodb.com/api/v1/json/123/search.php');
  assert.equal(url.searchParams.get('s'), 'Coldplay');
});

test('TheAudioDB : garde 30/min (plafond test 2) bloque le 3e appel', async () => {
  const c = creerClientTheAudioDB({ fetchImpl: fetchSimule({ body: { artists: [] } }), limiteMin: 2 });
  await c.rechercherArtiste({ nom: 'a' });
  await c.rechercherArtiste({ nom: 'b' });
  await assert.rejects(() => c.rechercherArtiste({ nom: 'c' }), /limite locale atteinte/);
});

test('TheAudioDB : recherche de titre artiste+titre', async () => {
  const f = fetchSimule({ body: { track: [] } });
  const c = creerClientTheAudioDB({ fetchImpl: f });
  await c.rechercherTitre({ artiste: 'Coldplay', titre: 'Yellow' });
  assert.ok(f.appels[0].url.includes('/searchtrack.php?'));
});

// ---------------------------------------------------------------------------
// 14 — Piped (sans clé, instance publique)
// ---------------------------------------------------------------------------
test('Piped : URL exacte de recherche', async () => {
  const f = fetchSimule({ body: { items: [] } });
  const c = creerClientPiped({ fetchImpl: f });
  await c.rechercher({ q: 'concert', filter: 'videos' });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://pipedapi.kavin.rocks/search');
  assert.equal(url.searchParams.get('q'), 'concert');
  assert.equal(url.searchParams.get('filter'), 'videos');
});

test('Piped : filtre invalide bloque', async () => {
  const c = creerClientPiped({ fetchImpl: fetchSimule() });
  await assert.rejects(() => c.rechercher({ q: 'x', filter: 'nimporte' }), /filtre invalide/);
});

test('Piped : videoId pas 11 caractères bloque', async () => {
  const c = creerClientPiped({ fetchImpl: fetchSimule() });
  await assert.rejects(() => c.getVideo('tropcourt'), /11 caractères/);
});

test('Piped : getVideo ID 11 caractères', async () => {
  const f = fetchSimule({ body: { title: 'x' } });
  const c = creerClientPiped({ fetchImpl: f });
  await c.getVideo('dQw4w9WgXcQ');
  assert.equal(f.appels[0].url, 'https://pipedapi.kavin.rocks/streams/dQw4w9WgXcQ');
});

// ---------------------------------------------------------------------------
// 15 — Genius (jeton gratuit)
// ---------------------------------------------------------------------------
test('Genius : URL exacte + Bearer', async () => {
  const f = fetchSimule({ body: { meta: { status: 200 }, response: { hits: [] } } });
  const c = creerClientGenius({ fetchImpl: f, accessToken: 'JETON-TEST' });
  await c.rechercher({ q: 'Kendrick Lamar' });
  assert.ok(f.appels[0].url.startsWith('https://api.genius.com/search?q=Kendrick'));
  assert.equal(f.appels[0].options.headers.Authorization, 'Bearer JETON-TEST');
});

test('Genius : jeton manquant bloque à la création', () => {
  assert.throws(() => creerClientGenius({ fetchImpl: fetchSimule() }), /accessToken/);
});

test('Genius : meta.status != 200 -> rejet', async () => {
  const c = creerClientGenius({ fetchImpl: fetchSimule({ body: { meta: { status: 401, message: 'Unauthorized' } } }), accessToken: 'MAUVAIS' });
  await assert.rejects(() => c.rechercher({ q: 'x' }), /401/);
});

test('Genius : getTitre par ID', async () => {
  const f = fetchSimule({ body: { meta: { status: 200 }, response: { song: {} } } });
  const c = creerClientGenius({ fetchImpl: f, accessToken: 'T' });
  await c.getTitre('123');
  assert.equal(f.appels[0].url, 'https://api.genius.com/songs/123');
});

// ---------------------------------------------------------------------------
// 16 — Jamendo (client_id gratuit)
// ---------------------------------------------------------------------------
test('Jamendo : URL exacte avec client_id + format=json', async () => {
  const f = fetchSimule({ body: { headers: { status: 'success' }, results: [] } });
  const c = creerClientJamendo({ fetchImpl: f, clientId: 'ID-TEST' });
  await c.rechercherTitres({ tags: 'ambient', limit: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://api.jamendo.com/v3.0/tracks/');
  assert.equal(url.searchParams.get('client_id'), 'ID-TEST');
  assert.equal(url.searchParams.get('format'), 'json');
  assert.equal(url.searchParams.get('tags'), 'ambient');
});

test('Jamendo : clientId manquant bloque à la création', () => {
  assert.throws(() => creerClientJamendo({ fetchImpl: fetchSimule() }), /clientId/);
});

test('Jamendo : aucun critère bloque', async () => {
  const c = creerClientJamendo({ fetchImpl: fetchSimule(), clientId: 'X' });
  await assert.rejects(() => c.rechercherTitres({}), /au moins un critère/);
});

test('Jamendo : garde mensuelle (plafond test 2) bloque le 3e appel', async () => {
  const c = creerClientJamendo({ fetchImpl: fetchSimule({ body: { headers: { status: 'success' }, results: [] } }), clientId: 'X', limiteMensuelle: 2 });
  await c.rechercherTitres({ search: 'a' });
  await c.rechercherTitres({ search: 'b' });
  await assert.rejects(() => c.rechercherTitres({ search: 'c' }), /limite locale atteinte/);
});

// ---------------------------------------------------------------------------
// 17 — Freesound (clé gratuite)
// ---------------------------------------------------------------------------
test('Freesound : URL exacte avec token', async () => {
  const f = fetchSimule({ body: { results: [] } });
  const c = creerClientFreesound({ fetchImpl: f, apiKey: 'CLE-TEST' });
  await c.rechercherSons({ query: 'piano', pageSize: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://freesound.org/apiv2/search/text/');
  assert.equal(url.searchParams.get('query'), 'piano');
  assert.equal(url.searchParams.get('token'), 'CLE-TEST');
});

test('Freesound : clé manquante bloque à la création', () => {
  assert.throws(() => creerClientFreesound({ fetchImpl: fetchSimule() }), /apiKey/);
});

test('Freesound : garde 60/min (plafond test 2) bloque le 3e appel', async () => {
  const c = creerClientFreesound({ fetchImpl: fetchSimule({ body: { results: [] } }), apiKey: 'X', limiteMin: 2, limiteJour: 1000 });
  await c.rechercherSons({ query: 'a' });
  await c.rechercherSons({ query: 'b' });
  await assert.rejects(() => c.rechercherSons({ query: 'c' }), /limite locale atteinte/);
});

// ---------------------------------------------------------------------------
// 18 — Musixmatch (clé gratuite, 30 % des paroles)
// ---------------------------------------------------------------------------
test('Musixmatch : URL exacte track.search avec apikey', async () => {
  const f = fetchSimule({ body: { message: { header: { status_code: 200 }, body: { track_list: [] } } } });
  const c = creerClientMusixmatch({ fetchImpl: f, apiKey: 'CLE-TEST' });
  const res = await c.rechercherTitres({ qTrack: 'Yesterday', qArtist: 'The Beatles' });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://api.musixmatch.com/ws/1.1/track.search');
  assert.equal(url.searchParams.get('apikey'), 'CLE-TEST');
  assert.deepEqual(res, { track_list: [] });
});

test('Musixmatch : status_code 402 (limite) -> rejet', async () => {
  const c = creerClientMusixmatch({ fetchImpl: fetchSimule({ body: { message: { header: { status_code: 402 }, body: {} } } }), apiKey: 'X' });
  await assert.rejects(() => c.rechercherTitres({ qTrack: 'x' }), /2 000 appels\/jour/);
});

test('Musixmatch : clé manquante bloque à la création', () => {
  assert.throws(() => creerClientMusixmatch({ fetchImpl: fetchSimule() }), /apiKey/);
});

test('Musixmatch : garde journalière (plafond test 2) bloque le 3e appel', async () => {
  const c = creerClientMusixmatch({ fetchImpl: fetchSimule({ body: { message: { header: { status_code: 200 }, body: {} } } }), apiKey: 'X', limiteJour: 2 });
  await c.rechercherTitres({ qTrack: 'a' });
  await c.rechercherTitres({ qTrack: 'b' });
  await assert.rejects(() => c.rechercherTitres({ qTrack: 'c' }), /limite locale atteinte/);
});

// ---------------------------------------------------------------------------
// 19 — YouTube Data API v3 (clé gratuite)
// ---------------------------------------------------------------------------
test('YouTube : URL exacte search.list avec clé', async () => {
  const f = fetchSimule({ body: { items: [] } });
  const c = creerClientYouTube({ fetchImpl: f, apiKey: 'CLE-TEST' });
  await c.rechercher({ q: 'concert', maxResults: 5 });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://www.googleapis.com/youtube/v3/search');
  assert.equal(url.searchParams.get('part'), 'snippet');
  assert.equal(url.searchParams.get('q'), 'concert');
  assert.equal(url.searchParams.get('type'), 'video');
  assert.equal(url.searchParams.get('key'), 'CLE-TEST');
});

test('YouTube : getVideos par ID (1 unité)', async () => {
  const f = fetchSimule({ body: { items: [] } });
  const c = creerClientYouTube({ fetchImpl: f, apiKey: 'X' });
  await c.getVideos(['dQw4w9WgXcQ']);
  assert.ok(f.appels[0].url.includes('/videos?'));
  assert.equal(paramsDe(f.appels[0].url).get('id'), 'dQw4w9WgXcQ');
  assert.equal(c.etatQuota().unitesAujourdhui, 1);
});

test('YouTube : getChaine exige id OU handle', async () => {
  const c = creerClientYouTube({ fetchImpl: fetchSimule(), apiKey: 'X' });
  await assert.rejects(() => c.getChaine({}), /id.*handle|handle.*id/);
  await assert.rejects(() => c.getChaine({ id: 'a', handle: '@b' }), /pas les deux/);
});

test('YouTube : quota recherches 100/jour bloque la 101e', async () => {
  const c = creerClientYouTube({ fetchImpl: fetchSimule({ body: { items: [] } }), apiKey: 'X' });
  for (let i = 0; i < 100; i++) await c.rechercher({ q: 'x' });
  assert.equal(c.etatQuota().recherchesAujourdhui, 100);
  await assert.rejects(() => c.rechercher({ q: 'x' }), /100 recherches\/jour/);
});

test('YouTube : HTTP 403 -> accès refusé en français', async () => {
  const c = creerClientYouTube({ fetchImpl: fetchSimule({ status: 403, body: {} }), apiKey: 'MAUVAISE' });
  await assert.rejects(() => c.rechercher({ q: 'x' }), /accès refusé/);
});

// ---------------------------------------------------------------------------
// 20 — Spotify (Client Credentials)
// ---------------------------------------------------------------------------
test('Spotify : échange du jeton Basic puis recherche Bearer', async () => {
  const f = fetchSimule({
    body: (url) => (url.includes('accounts.spotify.com')
      ? { access_token: 'JETON-TEST', expires_in: 3600 }
      : { tracks: { items: [] } }),
  });
  const c = creerClientSpotify({ fetchImpl: f, clientId: 'ID', clientSecret: 'SECRET' });
  await c.rechercher({ q: 'Daft Punk', types: ['track'], limit: 5 });
  assert.equal(f.appels.length, 2);
  assert.equal(f.appels[0].url, 'https://accounts.spotify.com/api/token');
  assert.ok(f.appels[0].options.headers.Authorization.startsWith('Basic '));
  assert.equal(f.appels[0].options.body, 'grant_type=client_credentials');
  const url = new URL(f.appels[1].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://api.spotify.com/v1/search');
  assert.equal(url.searchParams.get('q'), 'Daft Punk');
  assert.equal(url.searchParams.get('type'), 'track');
  assert.equal(f.appels[1].options.headers.Authorization, 'Bearer JETON-TEST');
});

test('Spotify : jeton mis en cache (2e recherche sans nouvel échange)', async () => {
  const f = fetchSimule({
    body: (url) => (url.includes('accounts.spotify.com')
      ? { access_token: 'JETON-TEST', expires_in: 3600 }
      : { tracks: { items: [] } }),
  });
  const c = creerClientSpotify({ fetchImpl: f, clientId: 'ID', clientSecret: 'SECRET' });
  await c.rechercher({ q: 'a' });
  await c.rechercher({ q: 'b' });
  assert.equal(f.appels.filter((a) => a.url.includes('accounts.spotify.com')).length, 1);
});

test('Spotify : clientSecret manquant bloque à la création', () => {
  assert.throws(() => creerClientSpotify({ fetchImpl: fetchSimule(), clientId: 'ID' }), /clientSecret/);
});

test('Spotify : type de recherche invalide bloque', async () => {
  const c = creerClientSpotify({ fetchImpl: fetchSimule(), clientId: 'ID', clientSecret: 'S' });
  await assert.rejects(() => c.rechercher({ q: 'x', types: ['nimporte'] }), /type de recherche invalide/);
});

// ---------------------------------------------------------------------------
// 21 — Last.fm (BLOQUÉ : Pro requis)
// ---------------------------------------------------------------------------
test('Last.fm : URL exacte artist.getinfo', async () => {
  const f = fetchSimule({ body: { artist: {} } });
  const c = creerClientLastFm({ fetchImpl: f, apiKey: 'CLE-TEST' });
  await c.getInfoArtiste({ artiste: 'Daft Punk' });
  const url = new URL(f.appels[0].url);
  assert.equal(`${url.origin}${url.pathname}`, 'https://ws.audioscrobbler.com/2.0/');
  assert.equal(url.searchParams.get('method'), 'artist.getinfo');
  assert.equal(url.searchParams.get('artist'), 'Daft Punk');
  assert.equal(url.searchParams.get('format'), 'json');
  assert.equal(c.PRO_REQUIS, true);
});

test('Last.fm : erreur JSON { error: 10 } -> rejet', async () => {
  const c = creerClientLastFm({ fetchImpl: fetchSimule({ body: { error: 10, message: 'Invalid API key' } }), apiKey: 'MAUVAISE' });
  await assert.rejects(() => c.getInfoArtiste({ artiste: 'X' }), /erreur 10/);
});

test('Last.fm : clé manquante bloque à la création', () => {
  assert.throws(() => creerClientLastFm({ fetchImpl: fetchSimule() }), /apiKey/);
});

// ---------------------------------------------------------------------------
// Registre
// ---------------------------------------------------------------------------
test('Registre : 21 connecteurs, rangs 1 à 21 uniques', () => {
  assert.equal(CONNECTEURS.length, 21);
  const rangs = CONNECTEURS.map((c) => c.rang).sort((a, b) => a - b);
  assert.deepEqual(rangs, Array.from({ length: 21 }, (_, i) => i + 1));
  const ids = new Set(CONNECTEURS.map((c) => c.id));
  assert.equal(ids.size, 21);
});

test('Registre : chaque connecteur a un siteSpecialiste valide (16 sites)', () => {
  const slugs16 = ['famesoftware', 'thefamecorporation', 'r3rproduction', 'stevefame', 'relay', 'omega-ai', 'marketpulse', 'business-ultimum', 'bunkers-os-zeta', 'wb1', 'famestyle', 'chikas', 'elpadredelacornus', 'kingcognacbear', 'ftn', 'xchange'];
  for (const c of CONNECTEURS) {
    assert.ok(c.siteSpecialiste, `${c.id} : siteSpecialiste manquant`);
    assert.ok(slugs16.includes(c.siteSpecialiste.slug), `${c.id} : slug invalide ${c.siteSpecialiste.slug}`);
    assert.ok(c.siteSpecialiste.pourquoi && c.siteSpecialiste.pourquoi.length > 10, `${c.id} : justification manquante`);
    assert.ok(c.endpoints && c.endpoints.length > 0, `${c.id} : endpoints manquants`);
    assert.ok(c.sources && c.sources.length > 0, `${c.id} : sources manquantes`);
    assert.ok(typeof c.gratuit === 'boolean', `${c.id} : gratuit manquant`);
  }
});

test('Registre : niveaux — 8 sans rien (0), 6 contrainte technique (1), 6 compte gratuit (2), 1 bloqué (3)', () => {
  assert.equal(parNiveau(0).length, 8);
  assert.equal(parNiveau(1).length, 6);
  assert.equal(parNiveau(2).length, 6);
  assert.equal(parNiveau(3).length, 1);
  assert.equal(sansCle().length, 8);
  assert.equal(actifs().length, 20);
  assert.equal(bloques().length, 1);
  assert.equal(bloques()[0].id, 'lastfm');
});

test('Registre : rattachements par site — R3R 3, XchanGe 3, Relay 3, Steve Fame 2', () => {
  assert.equal(parSite('r3rproduction').length, 3);
  assert.equal(parSite('xchange').length, 3);
  assert.equal(parSite('relay').length, 3);
  assert.equal(parSite('stevefame').length, 2);
  assert.equal(parSite('famestyle').length, 2);
  assert.equal(parSite('chikas').length, 2);
  assert.equal(parSite('elpadredelacornus').length, 2);
  assert.equal(parSite('ftn').length, 2);
  assert.equal(parSite('kingcognacbear').length, 1);
  assert.equal(parSite('bunkers-os-zeta').length, 1);
  assert.equal(parSite('omega-ai').length, 0);
  assert.equal(getConnecteur('spotify').siteSpecialiste.slug, 'stevefame');
  assert.equal(getConnecteur('youtube').siteSpecialiste.slug, 'ftn');
  assert.equal(getConnecteur('archive').siteSpecialiste.slug, 'bunkers-os-zeta');
  assert.equal(getConnecteur('piped').siteSpecialiste.slug, 'elpadredelacornus');
});

// ---------------------------------------------------------------------------
// Bilan
// ---------------------------------------------------------------------------
Promise.all(enCours).then(() => {
  console.log(`\n${reussites} test(s) réussi(s), ${echecs.length} échec(s).`);
  if (echecs.length > 0) {
    console.log('Échecs :');
    for (const nom of echecs) console.log(`  - ${nom}`);
    process.exit(1);
  }
});
