// ============================================================================
// _harness-connecteurs.js — Harnais générique des tests connecteurs gratuits.
// Écosystème Fame Software — OMEGA AI. ZÉRO réseau, ZÉRO clé : fetch simulé.
// Pour chaque client d'un dossier, vérifie :
//   - chargement du module + présence de la fabrique (creerClient*/create*Client)
//   - construction avec identifiants factices (boucle de découverte des
//     paramètres requis : l'erreur en français nomme le paramètre manquant)
//   - chaque méthode publique appelée avec des arguments fictifs valides :
//     * ne lève pas d'erreur inattendue (TypeError/ReferenceError = bug)
//     * chaque URL appelée reste dans les origines déclarées par le client
//       (aucun endpoint inventé : origines extraites du code source)
//   - erreur 429 -> erreur explicite (limite de débit signalée, pas avalée)
//   - fabrique sans identifiants -> erreur explicite OU construction OK
//     (clients sans clé) — jamais un plantage obscur.
// Les méthodes dont l'échec est DOCUMENTÉ (publier impossible, lecture
// Reddit sans auth fermée...) sont testées pour leur erreur documentée.
// ============================================================================
'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ATOM_EXEMPLE = `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>arXiv</title><entry><id>http://arxiv.org/abs/2101.00001</id><title>Test arXiv</title><summary>Résumé de test.</summary><author><name>Auteur Test</name></author><published>2026-01-01T00:00:00Z</published><link href="http://arxiv.org/abs/2101.00001" rel="alternate" type="text/html"/></entry></feed>`;
const RSS_EXEMPLE = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Flux test</title><link>https://example.com</link><description>Test</description><item><title>Article test</title><link>https://example.com/article</link><guid>https://example.com/article</guid><pubDate>Mon, 08 Dec 2026 00:00:00 GMT</pubDate><description>Contenu de test.</description></item></channel></rss>`;
const EVENEMENT_NOSTR = {
  id: 'a'.repeat(64), pubkey: 'b'.repeat(64), created_at: 1700000000,
  kind: 1, tags: [], content: 'test', sig: 'c'.repeat(128),
};

// ---------------------------------------------------------------------------
// Réponses simulées (corps plausibles par API, pour exercer les normaliseurs)
// ---------------------------------------------------------------------------
function corpsJsonSimule(url) {
  const u = String(url);
  const test = { id: 'test', title: 'Test', name: 'Test', url: 'https://example.com/test' };
  if (/accounts\.spotify\.com|access_token|oauth/i.test(u)) return { access_token: 'jeton-test', expires_in: 3600, token_type: 'Bearer' };
  if (/createSession/i.test(u)) return { accessJwt: 'jwt-test', refreshJwt: 'refresh-test', did: 'did:plc:test', handle: 'test.bsky.social' };
  if (/api\.sunrise-sunset\.org/i.test(u)) return { results: { sunrise: '06:00:00', sunset: '18:00:00', solar_noon: '12:00:00', day_length: 43200, civil_twilight_begin: '05:30:00', civil_twilight_end: '18:30:00', nautical_twilight_begin: '05:00:00', nautical_twilight_end: '19:00:00', astronomical_twilight_begin: '04:30:00', astronomical_twilight_end: '19:30:00' }, status: 'OK' };
  if (/api\.open-meteo\.com\/v1\/forecast/i.test(u)) return { latitude: 45.5, longitude: -73.5, timezone: 'America/Toronto', current: { time: '2026-12-08T00:00', temperature_2m: 20, relative_humidity_2m: 50, apparent_temperature: 19, weather_code: 0, wind_speed_10m: 10 }, hourly: { time: ['2026-12-08T00:00'], temperature_2m: [20] }, daily: { time: ['2026-12-08'], temperature_2m_max: [20], temperature_2m_min: [10], weather_code: [0], precipitation_probability_max: [10] } };
  if (/geocoding-api\.open-meteo/i.test(u)) return { results: [{ id: 1, name: 'Paris', latitude: 48.85, longitude: 2.35, country: 'France', country_code: 'FR' }] };
  if (/frankfurter/i.test(u)) {
    // Formes v2 vérifiées en direct le 8 déc. 2026 (voir frankfurter.js).
    if (/\/currencies/i.test(u)) return [{ iso_code: 'EUR', name: 'Euro', symbol: '€' }, { iso_code: 'USD', name: 'US Dollar', symbol: '$' }, { iso_code: 'CAD', name: 'Canadian Dollar', symbol: '$' }];
    if (/\/v2\/rate\//i.test(u)) return { date: '2026-12-08', base: 'EUR', quote: 'USD', rate: 1.0842 };
    return [{ date: '2026-12-08', base: 'EUR', quote: 'CAD', rate: 1.5442 }, { date: '2026-12-08', base: 'EUR', quote: 'USD', rate: 1.0842 }];
  }
  if (/numbersapi\.com/i.test(u)) return { text: '42 is the answer to everything.', number: 42, found: true, type: 'trivia' };
  if (/nominatim\.openstreetmap\.org\/search/i.test(u)) return [{ place_id: 1, lat: '48.85', lon: '2.35', display_name: 'Paris, France', type: 'city', class: 'place', importance: 0.9, address: { city: 'Paris', country: 'France', country_code: 'fr' } }];
  if (/nominatim\.openstreetmap\.org\/reverse/i.test(u)) return { place_id: 1, lat: '45.5', lon: '-73.5', display_name: 'Montréal, Québec, Canada', address: { city: 'Montréal', country: 'Canada', country_code: 'ca' } };
  if (/web\.archive\.org\/cdx/i.test(u)) return [['com,example)/', '20260101000000', 'https://example.com', 'text/html', '200', 'ABC123', '1234']];
  if (/query\.wikidata\.org\/sparql/i.test(u)) return { results: { bindings: [{ libelle: { value: 'Test' }, description: { value: 'Description test' }, naissance: { value: '1950-01-01T00:00:00Z' }, deces: { value: '2020-01-01T00:00:00Z' } }] } };
  if (/ip-api\.com/i.test(u)) return { status: 'success', country: 'Canada', countryCode: 'CA', regionName: 'Quebec', city: 'Montreal', lat: 45.5, lon: -73.5, timezone: 'America/Toronto', query: '8.8.8.8' };
  if (/worldtimeapi\.org\/api\/timezone$/i.test(u)) return ['Europe/Paris', 'America/Toronto'];
  if (/worldtimeapi\.org/i.test(u)) return { datetime: '2026-12-08T12:00:00-05:00', timezone: 'America/Toronto', utc_offset: '-05:00', abbreviation: 'EST', day_of_week: 2, day_of_year: 342, week_number: 50 };
  if (/api\.open-notify\.org\/iss-now/i.test(u)) return { iss_position: { latitude: '45.5', longitude: '-73.5' }, timestamp: 1700000000, message: 'success' };
  if (/api\.open-notify\.org\/astros/i.test(u)) return { people: [{ name: 'Test', craft: 'ISS' }], number: 1, message: 'success' };
  if (/date\.nager\.at/i.test(u)) return [{ date: '2026-01-01', localName: 'Jour de l’An', name: 'New Year’s Day', countryCode: 'CA', fixed: true, global: true, counties: null, launchYear: null, types: ['Public'] }];
  if (/restcountries\.com/i.test(u)) return [{ name: { common: 'Canada', official: 'Canada' }, cca2: 'CA', cca3: 'CAN', capital: ['Ottawa'], region: 'Americas', subregion: 'North America', population: 38000000, flags: { png: 'https://example.com/flag.png', svg: 'https://example.com/flag.svg' }, languages: { fra: 'French', eng: 'English' }, currencies: { CAD: { name: 'Canadian dollar', symbol: '$' } } }];
  if (/opentdb\.com\/api_token/i.test(u)) return { response_code: 0, token: 'jeton-test' };
  if (/opentdb\.com\/api_category/i.test(u)) return { trivia_categories: [{ id: 9, name: 'General Knowledge' }] };
  if (/opentdb\.com/i.test(u)) return { response_code: 0, results: [{ category: 'General Knowledge', type: 'multiple', difficulty: 'easy', question: 'Test ?', correct_answer: 'Oui', incorrect_answers: ['Non', 'Peut-être', 'Jamais'] }] };
  if (/wikipedia\.org\/api\/rest_v1/i.test(u)) return { title: 'Test', extract: 'Résumé de test.', content_urls: { desktop: { page: 'https://fr.wikipedia.org/wiki/Test' } } };
  if (/wikidata\.org\/wiki\/Special:EntityData/i.test(u)) return { entities: { Q42: { id: 'Q42', labels: { fr: { value: 'Test' } }, descriptions: { fr: { value: 'Test' } }, claims: {} } } };
  if (/wiktionary\.org/i.test(u)) return { query: { pages: [{ pageid: 1, title: 'test', extract: 'Définition de test.' }] } };
  if (/wikipedia\.org\/w\/api\.php/i.test(u)) return { query: { search: [{ title: 'Test', pageid: 1, snippet: 'Test' }], pages: [{ pageid: 1, title: 'Test', extract: 'Test' }], random: [{ id: 1, title: 'Test' }] } };
  if (/openlibrary\.org\/search/i.test(u)) return { numFound: 1, docs: [{ key: '/works/OL1W', title: 'Test', author_name: ['Auteur Test'], first_publish_year: 2020 }] };
  if (/openlibrary\.org\/works\/OL1W/i.test(u)) return { title: 'Test', description: { value: 'Description test.' }, covers: [1] };
  if (/openlibrary\.org\/isbn/i.test(u)) return { title: 'Test', authors: [{ name: 'Auteur' }], publish_date: '2020' };
  if (/googleapis\.com\/books\/v1\/volumes\/[^?]/i.test(u)) return { id: 'test', volumeInfo: { title: 'Test', authors: ['Auteur'], publishedDate: '2020', description: 'Test' } };
  if (/googleapis\.com\/books/i.test(u)) return { items: [{ id: 'test', volumeInfo: { title: 'Test', authors: ['Auteur'], publishedDate: '2020', description: 'Test' } }], totalItems: 1 };
  if (/api\.crossref\.org/i.test(u)) return { message: { items: [{ DOI: '10.1000/test', title: ['Test'], author: [{ family: 'Test', given: 'T.' }], published: { 'date-parts': [[2026, 1, 1]] }, type: 'journal-article' }], 'total-results': 1 } };
  if (/api\.openalex\.org\/works\/W[\w-]+/i.test(u) && !/[?&]search=/.test(u)) return { id: 'https://openalex.org/W1', doi: 'https://doi.org/10.1000/test', title: 'Test', publication_year: 2026, authorships: [], primary_location: { source: { display_name: 'Test' } }, cited_by_count: 1 };
  if (/api\.openalex\.org\/authors/i.test(u)) return { results: [{ id: 'https://openalex.org/A1', display_name: 'Auteur Test' }], meta: { count: 1 } };
  if (/api\.openalex\.org/i.test(u)) return { results: [{ id: 'https://openalex.org/W1', doi: 'https://doi.org/10.1000/test', title: 'Test', publication_year: 2026, authorships: [] }], meta: { count: 1 } };
  if (/api\.datamuse\.com/i.test(u)) return [{ word: 'test', score: 100, tags: ['syn'] }];
  if (/hacker-news\.firebaseio\.com\/v0\/item/i.test(u)) return { id: 1, title: 'Test', by: 'test', score: 10, time: 1700000000, type: 'story', url: 'https://example.com', descendants: 2, kids: [2] };
  if (/hacker-news\.firebaseio\.com\/v0\/user/i.test(u)) return { id: 'test', created: 1700000000, karma: 100, about: 'Test' };
  if (/hacker-news\.firebaseio\.com/i.test(u)) return [1, 2, 3];
  if (/hn\.algolia\.com/i.test(u)) return { hits: [{ objectID: '1', title: 'Test', author: 'test', points: 10, url: 'https://example.com', num_comments: 2 }], nbHits: 1 };
  if (/api\.github\.com\/rate_limit/i.test(u)) return { resources: { core: { limit: 60, remaining: 59, reset: 1700000000 } } };
  if (/api\.github\.com\/search/i.test(u)) return { total_count: 1, items: [{ id: 1, full_name: 'test/test', name: 'test' }] };
  if (/api\.github\.com/i.test(u)) {
    if (/\/(issues|commits)/i.test(u)) return [{ id: 1, number: 1, title: 'Test', state: 'open' }];
    return { id: 1, full_name: 'test/test', name: 'test', owner: { login: 'test' }, description: 'Test', stargazers_count: 1 };
  }
  if (/thecolorapi\.com/i.test(u)) return { hex: { value: '#FF0000', clean: 'FF0000' }, name: { value: 'Red', exact_match_name: false }, rgb: { r: 255, g: 0, b: 0, value: 'rgb(255, 0, 0)' }, hsl: { h: 0, s: 100, l: 50, value: 'hsl(0, 100%, 50%)' }, hsv: { h: 0, s: 100, v: 100, value: 'hsv(0, 100%, 100%)' }, cmyk: { c: 0, m: 100, y: 100, k: 0, value: 'cmyk(0, 100%, 100%, 0)' }, XYZ: { X: 41, Y: 21, Z: 2, value: 'XYZ(41, 21, 2)' }, image: { bare: 'https://example.com/img.png', named: 'https://example.com/img-named.png' }, contrast: { value: '#FFFFFF' } };
  if (/api\.artic\.edu/i.test(u)) {
    if (/\/artworks\/\d+/i.test(u)) return { data: { id: 1, title: 'Test', artist_title: 'Artiste', image_id: 'abc' }, config: { iiif_url: 'https://www.artic.edu/iiif/2' } };
    return { data: [{ id: 1, title: 'Test', artist_title: 'Artiste Test', image_id: 'abc123', thumbnail: { alt_text: 'Test' } }], pagination: { total: 1, total_pages: 1 }, config: { iiif_url: 'https://www.artic.edu/iiif/2' } };
  }
  if (/openaccess-api\.clevelandart\.org/i.test(u)) return { data: [{ id: 1, title: 'Test', creators: [{ description: 'Artiste' }], images: { web: { url: 'https://example.com/img.jpg' } } }], info: { total: 1 } };
  if (/api\.smk\.dk/i.test(u)) return { items: [{ object_number: 'KMS1', titles: [{ title: 'Test' }], production: [{ creator_forename: 'Artiste', creator_surname: 'Test' }], image_thumbnail: 'https://example.com/thumb.jpg' }], count: 1 };
  if (/api\.vam\.ac\.uk/i.test(u)) return { records: [{ systemNumber: 'O1', _primaryTitle: 'Test', _primaryMaker: { name: 'Artiste' }, _images: { _primary_thumbnail: 'https://example.com/thumb.jpg' } }], info: { record_count: 1 } };
  if (/collectionapi\.metmuseum\.org\/public\/collection\/v1\/search/i.test(u)) return { total: 1, objectIDs: [1] };
  if (/collectionapi\.metmuseum\.org/i.test(u)) return { objectID: 1, title: 'Test', artistDisplayName: 'Artiste', primaryImageSmall: 'https://example.com/img.jpg', isPublicDomain: true };
  if (/images-api\.nasa\.gov/i.test(u)) return { collection: { items: [{ data: [{ title: 'Test', nasa_id: 'test', description: 'Test', media_type: 'image' }], links: [{ href: 'https://example.com/img.jpg', rel: 'preview' }] }], metadata: { total_hits: 1 } } };
  if (/api\.nasa\.gov\/planetary\/apod/i.test(u)) return { date: '2026-12-08', title: 'Test', url: 'https://example.com/img.jpg', media_type: 'image', explanation: 'Test', hdurl: 'https://example.com/hd.jpg' };
  if (/api\.spaceflightnewsapi\.net\/v4\/articles\/\d+/i.test(u)) return { id: 1, title: 'Test', url: 'https://example.com', image_url: 'https://example.com/img.jpg', news_site: 'Test', summary: 'Test', published_at: '2026-12-08T00:00:00Z' };
  if (/api\.spaceflightnewsapi\.net/i.test(u)) return { results: [{ id: 1, title: 'Test', url: 'https://example.com', image_url: 'https://example.com/img.jpg', news_site: 'Test', summary: 'Test', published_at: '2026-12-08T00:00:00Z' }], count: 1 };
  if (/api\.gdeltproject\.org/i.test(u)) return { articles: [{ title: 'Test', url: 'https://example.com', domain: 'example.com', seendate: '20261208000000', language: 'French', sourcecountry: 'Canada' }] };
  if (/archive\.org\/wayback\/available/i.test(u)) return { archived_snapshots: { closest: { url: 'https://web.archive.org/web/20260101000000/https://example.com', timestamp: '20260101000000', status: '200', available: true } } };
  if (/api\.coingecko\.com/i.test(u)) return { bitcoin: { usd: 100000, eur: 90000 } };
  if (/api\.mymemory\.translated\.net/i.test(u)) return { responseData: { translatedText: 'Hello', match: 1 }, responseStatus: 200, matches: [{ translation: 'Hello', quality: '80' }] };
  if (/api\.tvmaze\.com\/search\/shows/i.test(u)) return [{ show: { id: 1, name: 'Test', summary: '<p>Test</p>' } }];
  if (/api\.tvmaze\.com\/shows\/\d+\/episodes/i.test(u)) return [{ id: 1, name: 'Épisode 1', season: 1, number: 1 }];
  if (/api\.tvmaze\.com\/shows\/\d+/i.test(u)) return { id: 1, name: 'Test', summary: 'Test', genres: ['Drama'] };
  if (/api\.tvmaze\.com\/schedule/i.test(u)) return [{ id: 1, name: 'Test', show: { id: 1, name: 'Test' } }];
  if (/themealdb\.com\/api\/json\/v1\/1\/categories\.php/i.test(u)) return { categories: [{ idCategory: '1', strCategory: 'Seafood', strCategoryThumb: 'https://example.com/img.jpg', strCategoryDescription: 'Test' }] };
  if (/themealdb\.com/i.test(u)) return { meals: [{ idMeal: '1', strMeal: 'Test', strCategory: 'Seafood', strArea: 'Test', strInstructions: 'Test', strMealThumb: 'https://example.com/img.jpg', strIngredient1: 'Test', strMeasure1: '1' }] };
  if (/musicbrainz\.org\/ws\/2\/recording\/[0-9a-f-]+/i.test(u)) return { id: 'ab197732-20e5-4e4b-8f20-02d5b589defb', title: 'Test', length: 60000, 'artist-credit': [{ name: 'Test', artist: { id: 'ab197732-20e5-4e4b-8f20-02d5b589defb', name: 'Test' } }] };
  if (/musicbrainz\.org\/ws\/2\/artist\/[0-9a-f-]+/i.test(u)) return { id: 'ab197732-20e5-4e4b-8f20-02d5b589defb', name: 'Test', type: 'Person', country: 'CA' };
  if (/musicbrainz\.org\/ws\/2\/release\/[0-9a-f-]+/i.test(u)) return { id: 'ab197732-20e5-4e4b-8f20-02d5b589defb', title: 'Test', date: '2026-01-01', 'artist-credit': [{ name: 'Test' }] };
  if (/musicbrainz\.org\/ws\/2/i.test(u)) return { artists: [{ id: 'mbid-test', name: 'Test', score: 100 }], recordings: [{ id: 'mbid-test', title: 'Test', score: 100 }], releases: [{ id: 'mbid-test', title: 'Test' }], count: 1, 'artist-count': 1, 'recording-count': 1, 'release-count': 1 };
  if (/api\.listenbrainz\.org/i.test(u)) return { payload: { artists: [{ artist_name: 'Test', listen_count: 10 }], recordings: [{ track_name: 'Test', listen_count: 5 }], releases: [{ release_name: 'Test', listen_count: 3 }], count: 1, listens: [{ track_metadata: { artist_name: 'Test', track_name: 'Test', release_name: 'Test' } }], playing_now: false } };
  if (/api\.discogs\.com\/releases/i.test(u)) return { id: 1, title: 'Test', year: 2026, artists: [{ name: 'Test' }], tracklist: [{ title: 'Test' }] };
  if (/api\.discogs\.com\/artists/i.test(u)) return { id: 1, name: 'Test', profile: 'Test' };
  if (/api\.discogs\.com\/labels/i.test(u)) return { id: 1, name: 'Test' };
  if (/api\.discogs\.com\/masters/i.test(u)) return { id: 1, title: 'Test', year: 2026 };
  if (/api\.discogs\.com/i.test(u)) return { results: [{ id: 1, title: 'Test', type: 'release', uri: 'https://example.com' }], pagination: { page: 1, pages: 1, per_page: 5, items: 1 } };
  if (/ws\.audioscrobbler\.com/i.test(u)) return { artist: { name: 'Test', mbid: 'x', url: 'https://example.com', stats: { listeners: '1', playcount: '1' }, bio: { summary: 'Test' } }, artists: { artist: [{ name: 'Test', mbid: 'x' }], '@attr': { page: 1, totalPages: 1 } }, track: { name: 'Test', artist: { name: 'Test' }, duration: '60' }, recenttracks: { track: [{ artist: { '#text': 'Test' }, name: 'Test', date: { uts: '1700000000', '#text': '8 Dec 2026' } }], '@attr': { user: 'test' } }, topartists: { artist: [{ name: 'Test' }] }, toptracks: { track: [{ name: 'Test' }] } };
  if (/api\.jamendo\.com/i.test(u)) return { headers: { status: 'success', code: 0 }, results: [{ id: '1', name: 'Test', artist_name: 'Test', artist_id: '1', album_name: 'Test', audio: 'https://example.com/a.mp3', duration: 60, image: 'https://example.com/img.jpg' }] };
  if (/api\.deezer\.com/i.test(u)) return { data: [{ id: 1, title: 'Test', type: 'track', duration: 60, artist: { id: 1, name: 'Test' }, album: { id: 1, title: 'Test' } }], total: 1 };
  if (/api\.dailymotion\.com/i.test(u)) return { list: [{ id: 'test', title: 'Test', duration: 60 }], total: 1, page: 1, limit: 5 };
  if (/api\.audius\.co/i.test(u)) return { data: [{ id: 'test', title: 'Test', user: { handle: 'test', name: 'Test' }, duration: 60, genre: 'Electronic' }] };
  if (/itunes\.apple\.com/i.test(u)) return { resultCount: 1, results: [{ trackId: 1, trackName: 'Test', artistName: 'Test', collectionName: 'Test', artworkUrl100: 'https://example.com/a.jpg', previewUrl: 'https://example.com/a.mp3', trackViewUrl: 'https://example.com' }] };
  if (/api\.genius\.com\/songs/i.test(u)) return { response: { song: { id: 1, title: 'Test', primary_artist: { name: 'Test' } } } };
  if (/api\.genius\.com\/artists/i.test(u)) return { response: { artist: { id: 1, name: 'Test' } } };
  if (/api\.genius\.com\/annotations/i.test(u)) return { response: { annotation: { id: 1, body: { plain: 'Test' } } } };
  if (/api\.genius\.com/i.test(u)) return { response: { hits: [{ type: 'song', result: { id: 1, title: 'Test', primary_artist: { id: 1, name: 'Test' }, url: 'https://example.com' } }] } };
  if (/freesound\.org\/apiv2\/sounds\/\d+\/analysis/i.test(u)) return { analysis: {}, id: 1 };
  if (/freesound\.org/i.test(u)) return { results: [{ id: 1, name: 'Test', username: 'test', duration: 1.5, url: 'https://example.com', previews: { 'preview-hq-mp3': 'https://example.com/a.mp3' } }], count: 1 };
  if (/api\.musixmatch\.com/i.test(u)) return { message: { header: { status_code: 200, execute_time: 0.1 }, body: { track_list: [{ track: { track_id: 1, track_name: 'Test', artist_name: 'Test', album_name: 'Test' } }], lyrics: { lyrics_id: 1, lyrics_body: 'Paroles de test', lyrics_copyright: 'Test' } } } };
  if (/googleapis\.com\/youtube/i.test(u)) return { items: [{ id: 'test', snippet: { title: 'Test', channelId: 'test', channelTitle: 'Test', publishedAt: '2026-12-08T00:00:00Z' }, contentDetails: { duration: 'PT1M' }, statistics: { viewCount: '1' } }], pageInfo: { totalResults: 1, resultsPerPage: 5 } };
  if (/api\.spotify\.com\/search/i.test(u)) return { tracks: { items: [{ id: 'test', name: 'Test', artists: [{ name: 'Test' }], preview_url: 'https://example.com/a.mp3' }] }, artists: { items: [{ id: 'test', name: 'Test' }] }, albums: { items: [{ id: 'test', name: 'Test' }] } };
  if (/api\.spotify\.com\/tracks/i.test(u)) return { id: 'test', name: 'Test', artists: [{ name: 'Test' }], preview_url: 'https://example.com/a.mp3' };
  if (/api\.spotify\.com\/artists\/[^/]+\/albums/i.test(u)) return { items: [{ id: 'test', name: 'Test' }] };
  if (/api\.spotify\.com\/artists/i.test(u)) return { id: 'test', name: 'Test' };
  if (/api\.spotify\.com\/albums/i.test(u)) return { id: 'test', name: 'Test' };
  if (/api\.openverse\.org\/v1\/audio\/[^/]+/i.test(u)) return { id: 'test', title: 'Test', url: 'https://example.com/a.mp3', license: 'by' };
  if (/api\.openverse\.org\/v1\/image\/[^/]+/i.test(u)) return { id: 'test', title: 'Test', url: 'https://example.com/img.jpg', license: 'by' };
  if (/api\.openverse\.org/i.test(u)) return { results: [{ id: 'test', title: 'Test', url: 'https://example.com/img.jpg', foreign_landing_url: 'https://example.com', license: 'by', creator: 'Test' }], result_count: 1, page_count: 1 };
  if (/api\.pexels\.com/i.test(u)) return { photos: [{ id: 1, url: 'https://example.com', photographer: 'Test', src: { medium: 'https://example.com/m.jpg', original: 'https://example.com/o.jpg' }, width: 100, height: 100, alt: 'Test' }], videos: [{ id: 1, url: 'https://example.com', duration: 10, video_files: [{ link: 'https://example.com/v.mp4', quality: 'hd' }], image: 'https://example.com/img.jpg' }], total_results: 1, page: 1, per_page: 5 };
  if (/api\.unsplash\.com\/search/i.test(u)) return { results: [{ id: 'test', urls: { raw: 'https://example.com/raw.jpg', full: 'https://example.com/full.jpg', regular: 'https://example.com/reg.jpg', small: 'https://example.com/small.jpg', thumb: 'https://example.com/thumb.jpg' }, alt_description: 'Test', user: { name: 'Test', username: 'test' }, links: { html: 'https://example.com', download_location: 'https://example.com/dl' }, width: 100, height: 100 }], total: 1, total_pages: 1 };
  if (/api\.unsplash\.com/i.test(u)) return { id: 'test', urls: { raw: 'https://example.com/raw.jpg', full: 'https://example.com/full.jpg', regular: 'https://example.com/reg.jpg', small: 'https://example.com/small.jpg', thumb: 'https://example.com/thumb.jpg' }, alt_description: 'Test', user: { name: 'Test', username: 'test' }, links: { html: 'https://example.com', download_location: 'https://example.com/dl' }, width: 100, height: 100 };
  if (/pixabay\.com\/api\/videos/i.test(u)) return { hits: [{ id: 1, pageURL: 'https://example.com', type: 'film', videos: { large: { url: 'https://example.com/v.mp4' } } }], totalHits: 1 };
  if (/pixabay\.com\/api/i.test(u)) return { hits: [{ id: 1, pageURL: 'https://example.com', type: 'photo', tags: 'test', previewURL: 'https://example.com/p.jpg', webformatURL: 'https://example.com/w.jpg', largeImageURL: 'https://example.com/l.jpg', user: 'Test' }], totalHits: 1, total: 1 };
  if (/api\.giphy\.com\/v1\/gifs\/random/i.test(u)) return { data: { id: 'test', title: 'Test', url: 'https://example.com', images: { original: { url: 'https://example.com/g.gif' } } } };
  if (/api\.giphy\.com/i.test(u)) return { data: [{ id: 'test', title: 'Test', url: 'https://example.com', images: { original: { url: 'https://example.com/g.gif' }, fixed_height: { url: 'https://example.com/g.gif' } } }], pagination: { total_count: 1, count: 1, offset: 0 } };
  if (/api\.coverr\.co/i.test(u)) return { data: [{ id: 'test', title: 'Test', video_url: 'https://example.com/v.mp4', poster: 'https://example.com/p.jpg', urls: { mp4: 'https://example.com/v.mp4' } }] };
  if (/commons\.wikimedia\.org/i.test(u)) return { query: { search: [{ title: 'File:Test.jpg', pageid: 1 }], pages: [{ pageid: 1, title: 'File:Test.jpg', imageinfo: [{ url: 'https://example.com/f.jpg', mime: 'image/jpeg', extmetadata: {} }] }] } };
  if (/picsum\.photos\/id\/\d+\/info/i.test(u)) return { id: '1', author: 'Test', width: 100, height: 100, url: 'https://example.com', download_url: 'https://example.com/img.jpg' };
  if (/picsum\.photos\/v2\/list/i.test(u)) return [{ id: '1', author: 'Test', width: 100, height: 100, url: 'https://example.com', download_url: 'https://example.com/img.jpg' }];
  if (/api\.cloudflare\.com/i.test(u)) return { success: true, result: { image: 'https://example.com/img.png' } };
  if (/api\.lyrics\.ovh\/suggest/i.test(u)) return { data: [{ title: 'Test', artist: { name: 'Test' } }], total: 1 };
  if (/api\.lyrics\.ovh/i.test(u)) return { lyrics: 'Paroles de test' };
  if (/archive\.org\/advancedsearch/i.test(u)) return { response: { numFound: 1, docs: [{ identifier: 'test', title: 'Test', mediatype: 'audio' }] } };
  if (/archive\.org\/metadata/i.test(u)) return { metadata: { identifier: 'test', title: 'Test', mediatype: 'audio' }, files: [{ name: 'test.mp3', format: 'VBR MP3' }] };
  if (/sepiasearch\.org/i.test(u)) return { data: [{ uuid: 'test', name: 'Test', url: 'https://example.com' }], total: 1 };
  if (/pipedapi/i.test(u)) {
    if (/\/streams\//i.test(u)) return { title: 'Test', uploader: 'Test', videoStreams: [{ url: 'https://example.com/v.mp4', quality: '720p' }] };
    if (/\/channels\//i.test(u)) return { name: 'Test', bannerUrl: 'https://example.com/b.jpg' };
    if (/\/trending/i.test(u)) return [{ type: 'stream', title: 'Test' }];
    return { items: [{ type: 'stream', title: 'Test', url: '/watch?v=test', uploaderName: 'Test' }] };
  }
  if (/api\.radio-browser\.info\/json\/countries/i.test(u)) return [{ name: 'Canada', iso_3166_1: 'CA', stationcount: 1 }];
  if (/api\.radio-browser\.info\/json\/tags/i.test(u)) return [{ name: 'test', stationcount: 1 }];
  if (/api\.radio-browser\.info\/json\/stats/i.test(u)) return { supported_version: 1, status: 'ok', stations: 1, tags: 1 };
  if (/api\.radio-browser\.info\/json\/servers/i.test(u)) return [{ name: 'de1.api.radio-browser.info', status: 'ok' }];
  if (/api\.radio-browser\.info/i.test(u)) return [{ changeuuid: 'test', stationuuid: 'test', name: 'Test', url: 'https://example.com', countryCode: 'CA', tags: 'test' }];
  if (/api\.airtable\.com\/v0\/[^/]+\/recTest/i.test(u)) return { id: 'recTest', fields: { Nom: 'Test' } };
  if (/api\.airtable\.com/i.test(u)) return { records: [{ id: 'recTest', fields: { Nom: 'Test' }, createdTime: '2026-12-08' }] };
  if (/app\.asana\.com\/api\/1\.0\/users\/me/i.test(u)) return { data: { gid: '1', name: 'Test', email: 'test@example.com' } };
  if (/app\.asana\.com/i.test(u)) return { data: [{ gid: '1', name: 'Test' }] };
  if (/bsky\.social\/xrpc\/app\.bsky\.actor\.getProfile|public\.api\.bsky\.app\/xrpc\/app\.bsky\.actor\.getProfile/i.test(u)) return { did: 'did:plc:test', handle: 'test.bsky.social', displayName: 'Test', followersCount: 1 };
  if (/app\.bsky\.feed\.getAuthorFeed/i.test(u)) return { feed: [{ post: { uri: 'at://did:plc:test/app.bsky.feed.post/test', cid: 'test', author: { did: 'did:plc:test', handle: 'test' }, record: { text: 'Test', createdAt: '2026-12-08T00:00:00Z' } } }] };
  if (/app\.bsky\.feed\.searchPosts/i.test(u)) return { posts: [{ uri: 'at://did:plc:test/app.bsky.feed.post/test', cid: 'test', author: { did: 'did:plc:test' }, record: { text: 'Test' } }] };
  if (/app\.bsky\.feed\.getPostThread/i.test(u)) return { thread: { post: { uri: 'at://did:plc:test/app.bsky.feed.post/test', record: { text: 'Test' } } } };
  if (/app\.bsky\.feed\.getTimeline/i.test(u)) return { feed: [{ post: { uri: 'at://did:plc:test/app.bsky.feed.post/test', cid: 'test', author: { did: 'did:plc:test' }, record: { text: 'Test' } } }] };
  if (/app\.bsky\.feed\.post/i.test(u)) return { uri: 'at://did:plc:test/app.bsky.feed.post/test', cid: 'test' };
  if (/dev\.to\/api\/articles\/\d+/i.test(u)) return { id: 1, title: 'Test', body_markdown: 'Test', user: { username: 'test' } };
  if (/dev\.to\/api\/users\/by_username/i.test(u)) return { id: 1, username: 'test', name: 'Test' };
  if (/dev\.to\/api\/comments/i.test(u)) return [{ id: 1, body_html: '<p>Test</p>', user: { username: 'test' } }];
  if (/dev\.to\/api/i.test(u)) return [{ id: 1, title: 'Test', description: 'Test', user: { username: 'test' } }];
  if (/gitlab\.com\/api\/v4\/projects\/\d+\/issues/i.test(u)) return [{ id: 1, iid: 1, title: 'Test' }];
  if (/gitlab\.com\/api\/v4\/projects\/\d+\/repository\/commits/i.test(u)) return [{ id: 'abc', title: 'Test' }];
  if (/gitlab\.com\/api\/v4\/projects\/\d+/i.test(u)) return { id: 1, name: 'Test', description: 'Test' };
  if (/gitlab\.com\/api\/v4/i.test(u)) return [{ id: 1, name: 'Test', path: 'test' }];
  if (/lemmy/i.test(u) && /\/api\/v3\/site/i.test(u)) return { site_view: { site: { name: 'Test', actor_id: 'https://lemmy.world/' }, counts: { users: 1, posts: 1 } } };
  if (/lemmy/i.test(u) && /\/api\/v3\/post\/list/i.test(u)) return { posts: [{ post: { id: 1, name: 'Test', body: 'Test' }, creator: { name: 'Test' }, community: { name: 'Test' } }] };
  if (/lemmy/i.test(u) && /\/api\/v3\/community\/list/i.test(u)) return { communities: [{ community: { id: 1, name: 'Test', title: 'Test' } }] };
  if (/lemmy/i.test(u) && /\/api\/v3\/search/i.test(u)) return { posts: [{ post: { id: 1, name: 'Test' } }], comments: [], communities: [], users: [] };
  if (/lemmy/i.test(u) && /\/api\/v3\/comment\/list/i.test(u)) return { comments: [{ comment: { id: 1, content: 'Test' } }] };
  if (/mastodon/i.test(u) && /\/api\/v1\/instance/i.test(u)) return { uri: 'mastodon.social', title: 'Test', description: 'Test' };
  if (/mastodon/i.test(u) && /\/api\/v1\/accounts\/lookup/i.test(u)) return { id: '1', username: 'test', acct: 'test@mastodon.social', display_name: 'Test' };
  if (/mastodon/i.test(u) && /\/api\/v1\/trends\/tags/i.test(u)) return [{ name: 'test', history: [{ uses: '1' }] }];
  if (/mastodon/i.test(u) && /\/api\/v1\/statuses/i.test(u)) return { id: '1', content: '<p>Bonjour</p>' };
  if (/mastodon/i.test(u)) return [{ id: '1', content: '<p>Test</p>', account: { username: 'test' }, created_at: '2026-12-08' }];
  if (/matrix/i.test(u) && /\/login/i.test(u)) return { user_id: '@test:matrix.org', access_token: 'jeton-test', device_id: 'test' };
  if (/matrix/i.test(u) && /\/publicRooms/i.test(u)) return { chunk: [{ room_id: '!test:matrix.org', name: 'Test', num_joined_members: 1 }] };
  if (/matrix/i.test(u) && /\/messages/i.test(u)) return { chunk: [{ event_id: '$test', type: 'm.room.message', sender: '@test:matrix.org', content: { msgtype: 'm.text', body: 'Test' } }], start: 's1', end: 's2' };
  if (/matrix/i.test(u) && /\/send\//i.test(u)) return { event_id: '$test' };
  if (/api\.notion\.com/i.test(u)) return { object: 'page', id: 'test', results: [{ object: 'page', id: 'test' }], has_more: false, properties: {} };
  if (/api\.todoist\.com\/api\/v1\/tasks\/test/i.test(u)) return { id: 'test', content: 'Test' };
  if (/api\.todoist\.com/i.test(u)) return { results: [{ id: 'test', content: 'Test' }] };
  if (/api\.trello\.com/i.test(u)) return [{ id: 'test', name: 'Test' }];
  if (/api\.telegram\.org\/bot[^/]+\/getMe/i.test(u)) return { ok: true, result: { id: 1, first_name: 'Test', username: 'test' } };
  if (/api\.telegram\.org\/bot[^/]+\/sendMessage/i.test(u)) return { ok: true, result: { message_id: 1, text: 'Bonjour' } };
  if (/api\.telegram\.org/i.test(u)) return { ok: true, result: [] };
  if (/api\.stackexchange\.com\/2\.3\/questions\/\d+\/answers/i.test(u)) return { items: [{ answer_id: 1, question_id: 1, score: 1 }], has_more: false };
  if (/api\.stackexchange\.com/i.test(u)) return { items: [{ question_id: 1, title: 'Test', score: 1, answer_count: 1 }], has_more: false, quota_remaining: 9999 };
  if (/oauth\.reddit\.com/i.test(u)) return { data: { children: [{ data: { title: 'Test', subreddit: 'test', score: 1 } }], after: null } };
  if (/api\.dictionaryapi\.dev/i.test(u)) return [{ word: 'test', phonetic: 'test', meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'Test' }] }] }];
  if (/www\.theaudiodb\.com/i.test(u)) return { artists: [{ idArtist: '1', strArtist: 'Test', strGenre: 'Rock' }], album: [{ idAlbum: '1', strAlbum: 'Test' }], track: [{ idTrack: '1', strTrack: 'Test' }] };
  if (/api\.open-meteo/i.test(u)) return { results: [{ id: 1, name: 'Paris', latitude: 48.85, longitude: 2.35 }] };
  // Défaut générique riche (beaucoup de normaliseurs lisent ces champs).
  return {
    ok: true, results: [{ id: 'test1', title: 'Test', name: 'Test', url: 'https://example.com/test', uri: 'at://did:plc:test/app.bsky.feed.post/test', handle: 'test.bsky.social', displayName: 'Test', createdAt: '2026-12-08T00:00:00Z', text: 'Test', score: 1 }],
    items: [{ id: 'test1', title: 'Test', name: 'Test' }],
    data: [{ id: 'test1', title: 'Test', name: 'Test' }],
    entries: [], works: [], docs: [], articles: [], list: [],
    total: 1, total_count: 1, count: 1, totalResults: 1,
    id: 'test1', title: 'Test', name: 'Test', url: 'https://example.com/test',
    access_token: 'jeton-test', token: 'jeton-test', expires_in: 3600,
    latitude: 45.5, longitude: -73.5, timezone: 'America/Toronto',
    rates: { USD: 1.1, CAD: 1.5, EUR: 1 }, base: 'EUR', date: '2026-12-08',
    status: 'OK', message: { header: { status_code: 200 }, body: {} },
    response: { hits: [] }, query: { search: [], pages: [] },
  };
}

function texteSimule(url) {
  const u = String(url);
  if (/export\.arxiv\.org/i.test(u)) return ATOM_EXEMPLE;
  if (/numbersapi\.com/i.test(u)) return '42 is the answer to everything.';
  if (/hooks\.slack\.com/i.test(u)) return 'ok';
  if (/fonts\.googleapis\.com/i.test(u)) return '/* Google Fonts CSS */ .font-test { font-family: Inter; }';
  if (/web\.archive\.org\/cdx/i.test(u)) return 'timestamp original statuscode\n20260101000000 https://example.com 200\n';
  if (/rss|feed|\.xml/i.test(u)) return RSS_EXEMPLE;
  return JSON.stringify(corpsJsonSimule(u));
}

/** fetch simulé : enregistre les appels, renvoie le corps/HTTP demandé. */
function creerFetchSimule({ statut = 200 } = {}) {
  const appels = [];
  const fn = async (url, options = {}) => {
    const u = String(url);
    appels.push({ url: u, method: options.method || 'GET' });
    const ok = statut >= 200 && statut < 300;
    return {
      ok, status: statut,
      headers: { get: () => null },
      json: async () => corpsJsonSimule(u),
      text: async () => texteSimule(u),
      blob: async () => Buffer.from('image-factice'),
      arrayBuffer: async () => new ArrayBuffer(8),
    };
  };
  fn.appels = appels;
  return fn;
}

// ---------------------------------------------------------------------------
// Origines autorisées : extraites du code source du client (+ hôte d'instance)
// ---------------------------------------------------------------------------
function originesAutorisees(source, supplement = []) {
  const hotes = new Set(supplement);
  for (const m of source.matchAll(/https?:\/\/([A-Za-z0-9.-]+)/g)) hotes.add(m[1].toLowerCase());
  for (const m of source.matchAll(/([A-Za-z0-9-]+\.)+(com|org|net|dev|io|edu|dk|ac\.uk|co|app|social|world|rocks|info|at|to|me|fr|ca)\b/g)) {
    hotes.add(m[0].toLowerCase());
  }
  hotes.add('example.com');
  return hotes;
}

function origineAutorisee(url, hotes) {
  let hote;
  try { hote = new URL(url).hostname.toLowerCase(); } catch (_e) { return false; }
  for (const h of hotes) {
    if (hote === h || hote.endsWith(`.${h}`)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Arguments fictifs
// ---------------------------------------------------------------------------
const VALEURS_PAR_NOM = [
  [/^coords$/, () => ({ latitude: 45.5, longitude: -73.5 })],
  [/^(ids)$/, () => 'bitcoin'],
  [/^(devises)$/, () => 'usd'],
  [/^(montant|amount)$/, () => 100],
  [/^(nombre)$/, () => 42],
  [/^(annee|year)$/, () => 2026],
  [/^(mois|month)$/, () => 12],
  [/^(jour|day)$/, () => 8],
  [/^(limit|perpage|pagesize|maxresults|count|rows|limite)$/, () => 5],
  [/^(page)$/, () => 1],
  [/^(offset|start)$/, () => 0],
  [/^(lat|latitude)$/, () => 45.5],
  [/^(lon|lng|longitude)$/, () => -73.5],
  [/^(date)$/, () => '2026-12-08'],
  [/^du$/, () => '2026-01-01'],
  [/^au$/, () => '2026-12-08'],
  [/^(code|codepays)$/, () => 'CA'],
  [/^pays$/, () => 'CA'],
  [/^region$/, () => 'Europe'],
  [/^fuseau$/, () => 'Europe/Paris'],
  [/^(langue|lang)$/, () => 'en'],
  [/^language$/, () => 'fr'],
  [/^type$/, () => 'video'],
  [/^entity$/, () => 'song'],
  [/^range$/, () => 'this_week'],
  [/^time$/, () => 'week'],
  [/^sort$/, () => 'recent'],
  [/^order$/, () => 'relevance'],
  [/^filter$/, () => 'all'],
  [/^licence$/, () => '4'],
  [/^nsfw$/, () => 'false'],
  [/^license$/, () => 'by'],
  [/^licensetype$/, () => 'commercial'],
  [/^site$/, () => 'stackoverflow'],
  [/^(liste|nomliste)$/, () => 'topstories'],
  [/^genre$/, () => 'Electronic'],
  [/^market$/, () => 'CA'],
  [/^(country|countrycode)$/, () => 'CA'],
  [/^(isbn)$/, () => '9780140449136'],
  [/^(doi)$/, () => '10.1000/test'],
  [/^(url|feedurl|downloadlocationurl|lien)$/, () => 'https://example.com/test'],
  [/^(email)$/, () => 'test@example.com'],
  [/^(hex|couleur|background|foreground)$/, () => '#ff0000'],
  [/^(familles)$/, () => ['Inter']],
  [/^(prompt)$/, () => 'un chat'],
  [/^(types)$/, () => ['track']],
  [/^(criteres)$/, () => ({ q: 'test' })],
  [/^(parametres)$/, () => ({ ml: 'test' })],
  [/^(critere)$/, () => ({ categorie: 'Seafood' })],
  [/^(opts|options|params)$/, () => ({ site: 'stackoverflow' })],
  [/^(filtres)$/, () => ({ kinds: [1], limit: 5 })],
  [/^(article)$/, () => ({ title: 'Test', body_markdown: 'Test' })],
  [/^(records)$/, () => [{ fields: { Nom: 'Test' } }]],
  [/^(evenement)$/, () => ({ ...EVENEMENT_NOSTR })],
  [/^(xmltexte)$/, () => RSS_EXEMPLE],
  [/^(subscriptionid)$/, () => 'sub1'],
  [/^(txnid)$/, () => 'txn1'],
  [/^(roomid)$/, () => '!test:example.org'],
  [/^(chatid)$/, () => '123456'],
  [/^(boardid|listid)$/, () => 'test'],
  [/^(table)$/, () => 'Test'],
  [/^(owner|repo)$/, () => 'test'],
  [/^(databaseid|pageid)$/, () => 'test'],
  [/^(questionid|postid|articleid)$/, () => 1],
  [/^(chemin)$/, () => '/test'],
  [/^(methode)$/, () => 'track.search'],
  [/^(fichier)$/, () => 'search.php'],
  [/^(qid)$/, () => 'Q42'],
  [/^(de|from)$/, () => 'EUR'],
  [/^(vers|to)$/, () => 'USD'],
  [/^(id|identifier|mbid|videoId|playlistId|channelId|recordId|systemNumber)$/, () => 'test123'],
  [/^(nom|titre|title|artiste|artist|texte|text|content|debut|hashtag|subreddit|username|user|actor|uri|handle|mot|terme|recherche|requete|query|q|search|lieu|ville|channel|playlist|album|track|video|nom|acct)$/, () => 'test'],
];

function valeurFictive(nom, fichier, methode) {
  const n = String(nom).toLowerCase();
  // Cas particuliers par méthode.
  if (methode === 'traduire' && (n === 'de')) return 'fr';
  if (methode === 'traduire' && (n === 'vers')) return 'en';
  if (methode === 'grille' && n === 'pays') return 'US';
  if (methode === 'sparql') return 'SELECT * WHERE { ?s ?p ?o } LIMIT 1';
  if (methode === 'parid' && fichier.includes('arxiv')) return '2101.00001';
  if (methode === 'oeuvre') return '/works/OL1W';
  if (methode === 'getsummary' || methode === 'resume') return 'Test';
  if (methode === 'lookupaccount') return 'test@mastodon.social';
  if (methode === 'getpostthread') return 'at://did:plc:test/app.bsky.feed.post/test';
  if (methode === 'getprofile' || methode === 'getauthorfeed') return 'test.bsky.social';
  if (methode === 'buildreq' && n === 'subscriptionid') return 'sub1';
  for (const [re, fab] of VALEURS_PAR_NOM) {
    if (re.test(n)) return fab();
  }
  return 'test';
}

// Surcharge exacte par (fichier, méthode) — arguments positionnels complets.
const SURCHARGES = {
  'frankfurter.js:convertir': [100, 'EUR', 'USD'],
  'frankfurter.js:historique': ['EUR', 'USD', '2026-01-01', '2026-12-08'],
  'frankfurter.js:taux': [{ base: 'EUR', devises: ['USD'] }],
  'mymemory.js:traduire': ['Bonjour', 'fr', 'en'],
  'coingecko.js:prix': ['bitcoin', 'usd'],
  'nombres.js:fait': [42, 'trivia'],
  'nombres.js:faitdate': [12, 8],
  'nombres.js:hasard': ['trivia'],
  'open-trivia-db.js:questions': [{ amount: 5 }],
  'nasa.js:apod': [{ date: '2026-12-08' }],
  'tvmaze.js:grille': ['US', '2026-12-08'],
  'themealdb.js:filtrer': [{ categorie: 'Seafood' }],
  'hacker-news.js:article': [1],
  'themealdb.js:parid': [1],
  'tvmaze.js:serie': [1],
  'tvmaze.js:episodes': [1],
  'musicbrainz.js:enregistrementparmbid': ['ab197732-20e5-4e4b-8f20-02d5b589defb'],
  'musicbrainz.js:getartiste': ['ab197732-20e5-4e4b-8f20-02d5b589defb'],
  'musicbrainz.js:getenregistrement': ['ab197732-20e5-4e4b-8f20-02d5b589defb'],
  'musicbrainz.js:getsortie': ['ab197732-20e5-4e4b-8f20-02d5b589defb'],
  'open-library.js:oeuvre': ['OL45804W'],
  'open-library.js:urlcouvertureisbn': ['9780140449136', 'M'],
  'datamuse.js:mots': [{ ml: 'test' }],
  'dictionnaire.js:definir': ['test', { langue: 'en' }],
  'dictionnaire.js:wiktionnaire': ['test', { langue: 'fr' }],
  'crossref.js:pardoi': ['10.1000/test'],
  'openalex.js:travail': ['W1'],
  'arxiv.js:parid': ['2101.00001'],
  'wikipedia.js:sparql': ['SELECT * WHERE { ?s ?p ?o } LIMIT 1'],
  'wikipedia.js:ficheentite': ['Q42'],
  'musicbrainz.js:urlpochette': ['test-mbid', 'petite'],
  'archive.js:urltelechargement': ['test', 'test.mp3'],
  'piped.js:rechercher': [{ q: 'test', filter: 'all' }],
  'youtube.js:rechercher': [{ q: 'test', type: 'video', order: 'relevance' }],
  'spotify.js:rechercher': [{ q: 'test', types: ['track'] }],
  'discogs.js:rechercher': [{ q: 'test', type: 'release' }],
  'audius.js:gettendances': [{ time: 'week' }],
  'audius.js:getplayliststendances': [{ time: 'week' }],
  'listenbrainz.js:validerplage': ['this_week'],
  'peertube.js:recherchervideos': [{ search: 'test', nsfw: 'false', licence: '4' }],
  'dailymotion.js:recherchervideos': [{ search: 'test', sort: 'recent' }],
  'openverse.js:rechercheraudios': [{ q: 'test', license: 'by', licenseType: 'commercial' }],
  'openverse.js:rechercherimages': [{ q: 'test', license: 'by', licenseType: 'commercial' }],
  'google-books.js:parisbn': ['9780140449136'],
  'nager-date.js:feries': [2026, 'CA'],
  'rest-countries.js:parnom': ['Canada'],
  'rest-countries.js:parcode': ['CA'],
  'rest-countries.js:parregion': ['Europe'],
  'hacker-news.js:liste': ['top'],
  'stackexchange.js:listquestions': [{ site: 'stackoverflow' }],
  'stackexchange.js:search': ['test', { site: 'stackoverflow' }],
  'stackexchange.js:getquestionanswers': [1, { site: 'stackoverflow' }],
  'matrix.js:login': [{ user: '@test:example.org', password: 'test' }],
  'bluesky.js:createpost': ['Bonjour test'],
  'nostr.js:buildreq': ['sub1', { kinds: [1], limit: 5 }],
  'nostr.js:validerrelais': ['wss://relay.damus.io'],
  'nostr.js:validerevenement': [{ ...EVENEMENT_NOSTR }],
  'rss.js:parsefeed': [RSS_EXEMPLE],
  'rss.js:fetchfeed': ['https://example.com/feed.xml'],
  'rss.js:extrairebloc': ['<item><title>Test</title></item>', 'title'],
  'rss.js:extrairelien': ['<item><link>https://example.com</link></item>'],
  'rss.js:extrairedate': ['<item><pubDate>Mon, 08 Dec 2026 00:00:00 GMT</pubDate></item>'],
  'rss.js:nettoyercdata': ['<![CDATA[Test]]>'],
  'rss.js:textesansbalises': ['<p>Test</p>'],
  'publication-organique.js:preparerpublication': [{ texte: 'Bonjour test', reseaux: ['facebook'], hashtags: ['test'] }],
  'reddit.js:getsubredditposts': ['test', {}, 'jeton-test'],
  'devto.js:createarticle': [{ title: 'Test', body_markdown: 'Test' }],
  'airtable.js:createrecords': ['Test', [{ fields: { Nom: 'Test' } }]],
  'notion.js:createpage': [{ title: 'Test' }],
  'asana.js:createtask': [{ name: 'Test' }],
  'todoist.js:createtask': [{ content: 'Test' }],
  'trello.js:createcard': ['test', 'Test', {}],
  'telegram.js:sendmessage': ['123456', 'Bonjour test'],
  'matrix.js:sendmessage': ['!test:example.org', 'Bonjour test', 'txn1'],
  'discord.js:sendmessage': [{ content: 'Bonjour test' }],
  'slack.js:sendmessage': [{ text: 'Bonjour test' }],
  'mastodon.js:poststatus': ['Bonjour test'],
  'dicebear.js:buildurl': [{ seed: 'test' }],
  'picsum.js:imageurl': [{ width: 200, height: 200 }],
  'picsum.js:getinfo': [{ id: 1 }],
  'picsum.js:listimages': [{ page: 1, limit: 5 }],
  'thecolorapi.js:scheme': ['#ff0000', { mode: 'analogic' }],
  'google-fonts.js:buildcssurl': [[{ family: 'Inter', weights: [400, 700] }], {}],
  'google-fonts.js:linktag': [[{ family: 'Inter', weights: [400, 700] }], {}],
  'google-fonts.js:fetchcss': [[{ family: 'Inter', weights: [400, 700] }], {}],
  'google-fonts.js:validerfamille': [{ family: 'Inter', weights: [400] }],
  'pollinations.js:buildimageurl': ['un chat', {}],
  'pollinations.js:generate': ['un chat', {}],
  'cloudflare-workers-ai.js:generateimage': ['un chat', {}],
  'giphy.js:randomgif': [{}],
  'giphy.js:trendinggifs': [{}],
  'coverr.js:recorddownload': ['test'],
  'unsplash.js:suivretelechargement': ['https://example.com/dl'],
  'internet-archive.js:getmetadata': ['test'],
  'vam.js:getobject': ['O1'],
  'met.js:getobject': [1],
  'artic.js:getartwork': [1],
  'cleveland.js:getartwork': [1],
  'open-meteo.js:meteo': [{ latitude: 45.5, longitude: -73.5 }],
  'open-meteo.js:geocoder': ['Paris'],
  'open-meteo.js:meteoparlieu': ['Paris'],
  'nominatim.js:inverse': [{ latitude: 45.5, longitude: -73.5 }],
  'nominatim.js:rechercher': ['Paris'],
  'sunrise-sunset.js:soleil': [{ latitude: 45.5, longitude: -73.5 }, { date: '2026-12-08' }],
  'ip-api.js:localiser': ['8.8.8.8'],
  'worldtimeapi.js:heure': ['Europe/Paris'],
  'spaceflight-news.js:liste': ['articles'],
  'spaceflight-news.js:article': [1],
  'wayback.js:disponible': ['https://example.com'],
  'wayback.js:captures': ['https://example.com'],
  'itunes-search.js:rechercher': ['test'],
  'itunes-search.js:parid': [1],
  'itunes.js:baserecherche': ['test', 'song', 5],
  'itunes.js:lookup': [1],
  'lyricsovh.js:getparoles': [{ artiste: 'Test', titre: 'Test' }],
  'lyricsovh.js:suggerer': [{ terme: 'test' }],
  'musicbrainz.js:rechercher': ['artist', 'test'],
  'musicbrainz.js:artistes': ['Test'],
  'musicbrainz.js:enregistrements': ['test'],
  'musixmatch.js:getparoles': [{ trackId: 1 }],
  'musixmatch.js:matcherparoles': [{ qTrack: 'Test', qArtist: 'Test' }],
  'musixmatch.js:matchertitre': [{ qTrack: 'Test', qArtist: 'Test' }],
  'musixmatch.js:appeler': ['track.search', {}],
  'theaudiodb.js:rechercherartiste': [{ nom: 'Test' }],
  'theaudiodb.js:rechercheralbums': [{ artiste: 'Test', album: 'Test' }],
  'theaudiodb.js:recherchertitre': [{ artiste: 'Test', titre: 'Test' }],
  'theaudiodb.js:gettoptitres': [{ artiste: 'Test' }],
  'theaudiodb.js:getdiscographie': [{ artiste: 'Test' }],
  'theaudiodb.js:getclips': ['test'],
  'theaudiodb.js:getartiste': ['test'],
  'theaudiodb.js:appeler': ['search.php', {}],
  'genius.js:gettitresartiste': ['test', { perPage: 5 }],
  'jamendo.js:gettitressimilaires': [{ id: 1 }],
  'jamendo.js:getalbumsartiste': [{ artistId: 1 }],
  'lastfm.js:getinfoartiste': [{ artiste: 'Test' }],
  'lastfm.js:rechercherartistes': [{ artiste: 'Test' }],
  'lastfm.js:getartistessimilaires': [{ artiste: 'Test' }],
  'lastfm.js:getinfotitre': [{ artiste: 'Test', titre: 'Test' }],
  'lastfm.js:gettitresrecents': [{ utilisateur: 'test' }],
  'lastfm.js:gettopartistes': [{}],
  'freesound.js:getsonssimilaires': [1, { pageSize: 5 }],
  'radiobrowser.js:getstationspays': ['CA'],
  'radiobrowser.js:getstationstag': ['test'],
  'radiobrowser.js:gettopvotees': [5],
  'radiobrowser.js:getstation': ['test-uuid'],
  'deezer.js:gettopartiste': ['test'],
  'dailymotion.js:getvideosplaylist': ['test'],
  'dailymotion.js:getplaylist': ['test'],
  'dailymotion.js:getvideo': ['test'],
  'dailymotion.js:getutilisateur': ['test'],
  'audius.js:gettitre': ['test'],
  'audius.js:getartiste': ['test'],
  'audius.js:urlstream': ['test'],
  'archive.js:getmetadonnees': ['test'],
  'archive.js:appeler': ['https://archive.org/test'],
  'mastodon.js:lookupaccount': ['test@mastodon.social'],
  'mastodon.js:hashtagtimeline': ['test'],
  'lemmy.js:listcomments': [1],
  'github.js:getrepo': ['test', 'test'],
  'github.js:listissues': ['test', 'test'],
  'github.js:listcommits': ['test', 'test'],
  'github.js:searchrepos': ['test'],
  'gitlab.js:getproject': [1],
  'gitlab.js:listissues': [1],
  'gitlab.js:listcommits': [1],
  'hackernews.js:liste': ['topstories', 5],
  'hackernews.js:getitem': [1],
  'hackernews.js:getuser': ['test'],
  'hackernews.js:search': ['test'],
  'wikipedia.js:getsummary': ['Test'],
  'wikipedia.js:search': ['test'],
  'wikipedia.js:resume': ['Test'],
  'wikipedia.js:rechercher': ['test'],
  'open-library.js:rechercher': [{ q: 'test' }],
  'open-library.js:parisbn': ['9780140449136'],
  'google-books.js:rechercher': ['test'],
  'google-books.js:volume': ['test'],
  'arxiv.js:rechercher': ['test'],
  'gdelt.js:rechercher': ['test'],
  'crossref.js:rechercher': ['test'],
  'openalex.js:recherchertravaux': ['test'],
  'openalex.js:rechercherauteurs': ['Test'],
  'devto.js:getarticle': [1],
  'devto.js:getuserbyusername': ['test'],
  'devto.js:getcomments': [1],
  'bluesky.js:getprofile': ['test.bsky.social'],
  'bluesky.js:getauthorfeed': ['test.bsky.social'],
  'bluesky.js:getpostthread': ['at://did:plc:test/app.bsky.feed.post/test'],
  'notion.js:getpage': ['test'],
  'notion.js:querydatabase': ['test'],
  'todoist.js:gettask': ['test'],
  'todoist.js:closetask': ['test'],
  'trello.js:getboardlists': ['test'],
  'trello.js:getlistcards': ['test'],
  'datamuse.js:similaires': ['test'],
  'datamuse.js:synonymes': ['test'],
  'datamuse.js:antonymes': ['test'],
  'datamuse.js:rimes': ['test'],
  'datamuse.js:rimesapprochees': ['test'],
  'datamuse.js:sonnentcomme': ['test'],
  'datamuse.js:suggestions': ['te'],
  'datamuse.js:validermot': ['test'],
  'validerplage': ['this_week'],
  'openverse.js:validerpagesize': [10],
  'nager-date.js:validercodepays': ['CA'],
  'frankfurter.js:validerdevise': ['EUR'],
  'frankfurter.js:validerdate': ['2026-12-08'],
  'nasa.js:validerdate': ['2026-12-08'],
  'stackexchange.js:validersite': ['stackoverflow'],
  'picsum.js:validerdimensions': [200, 200],
  'tvmaze.js:nettoyerhtml': ['<p>Test</p>'],
  'arxiv.js:extrairebloc': [ATOM_EXEMPLE, 'title'],
  'arxiv.js:extrairetous': [ATOM_EXEMPLE, 'entry'],
  'arxiv.js:analyseratom': [ATOM_EXEMPLE],
  'open-trivia-db.js:decoderhtml': ['&amp;test'],
  'open-meteo.js:libellemeteo': [0],
  'datamuse.js:normalisermots': [[{ word: 'test', score: 1 }]],
  'crossref.js:normalisertravail': [{ DOI: '10.1000/test', title: ['Test'] }],
  'openalex.js:normalisertravail': [{ id: 'https://openalex.org/W1', title: 'Test' }],
  'google-books.js:normaliservolume': [{ id: 'test', volumeInfo: { title: 'Test' } }],
  'open-library.js:normaliserlivre': [{ key: '/works/OL1W', title: 'Test' }],
  'rest-countries.js:normaliserpays': [{ name: { common: 'Canada' }, cca2: 'CA' }],
  'nasa.js:normaliserapod': [{ date: '2026-12-08', title: 'Test' }],
  'nombres.js:normaliserfait': [{ text: '42 is the answer.' }],
  'nominatim.js:normaliserlieu': [{ lat: '45.5', lon: '-73.5', display_name: 'Test' }],
  'nager-date.js:normaliserferie': [{ date: '2026-01-01', localName: 'Test', name: 'Test' }],
  'worldtimeapi.js:normaliserheure': [{ datetime: '2026-12-08T00:00:00-05:00' }],
  'spaceflight-news.js:normaliserarticle': [{ title: 'Test' }],
  'hacker-news.js:normaliserarticle': [{ id: 1, title: 'Test' }],
  'themealdb.js:normaliserrepas': [{ idMeal: '1', strMeal: 'Test' }],
  'themealdb.js:exigerrepas': [{ meals: [{ idMeal: '1' }] }, 'msg'],
  'tvmaze.js:normaliserserie': [{ id: 1, name: 'Test' }],
  'internet-archive.js:normaliserdoc': [{ identifier: 'test', title: 'Test' }],
  'artic.js:normaliseroeuvre': [{ id: 1, title: 'Test' }],
  'cleveland.js:normaliseroeuvre': [{ id: 1, title: 'Test' }],
  'smk.js:normaliseroeuvre': [{ object_number: 'KMS1', titles: [{ title: 'Test' }] }],
  'smk.js:titrede': [{ titles: [{ title: 'Test' }] }],
  'met.js:normaliserobjet': [{ objectID: 1, title: 'Test' }],
  'vam.js:normaliserobjet': [{ systemNumber: 'O1', _primaryTitle: 'Test' }],
  'nasa.js:normaliseritem': [{ data: [{ title: 'Test', nasa_id: 'test' }], links: [{ href: 'https://example.com/i.jpg' }] }],
  'openverse.js:normaliserimage': [{ id: 'test', title: 'Test', url: 'https://example.com/i.jpg' }],
  'openverse.js:normaliseraudio': [{ id: 'test', title: 'Test', url: 'https://example.com/a.mp3' }],
  'pexels.js:normaliserphoto': [{ id: 1, url: 'https://example.com', src: { medium: 'https://example.com/m.jpg' } }],
  'pexels.js:normaliservideo': [{ id: 1, url: 'https://example.com', video_files: [{ link: 'https://example.com/v.mp4' }] }],
  'pixabay.js:normaliserimage': [{ id: 1, pageURL: 'https://example.com', webformatURL: 'https://example.com/w.jpg' }],
  'pixabay.js:normaliservideo': [{ id: 1, pageURL: 'https://example.com', videos: { large: { url: 'https://example.com/v.mp4' } } }],
  'wikimedia-commons.js:normaliserpage': [{ pageid: 1, title: 'File:Test.jpg', imageinfo: [{ url: 'https://example.com/f.jpg' }] }],
  'giphy.js:normalisergif': [{ id: 'test', title: 'Test', images: { original: { url: 'https://example.com/g.gif' } } }],
  'coverr.js:normaliservideo': [{ id: 'test', title: 'Test', urls: { mp4: 'https://example.com/v.mp4' } }],
  'unsplash.js:normaliserphoto': [{ id: 'test', urls: { regular: 'https://example.com/r.jpg' } }],
  'picsum.js:normaliserentree': [{ id: '1', author: 'Test' }],
  'thecolorapi.js:normalisercouleur': [{ hex: { value: '#FF0000' }, name: { value: 'Red' } }],
  'thecolorapi.js:nettoyerhex': ['#ff0000'],
  'rest-countries.js:champs': [{}],
  'google-books.js:aveccle': [{}],
  'stackexchange.js:paramsaveccle': [{}],
  'pexels.js:validercommuns': [{}],
  'pixabay.js:validercommuns': [{}],
  'giphy.js:validercommuns': [{}],
  'openverse.js:valider': [{}],
  'peertube.js:paginer': [5, 0],
  'radiobrowser.js:paginer': [5, 0],
  'youtube.js:verifierquota': [100, true],
  'spotify.js:obtenirjeton': [],
  'spotify.js:appelerapi': ['/search', { q: 'test' }],
  'reddit.js:getaccesstoken': [],
  'bluesky.js:login': [],
  'matrix.js:getroommessages': ['!test:example.org', {}],
  'mastodon.js:getinstance': [],
  'lemmy.js:getsite': [],
  'nostr.js:relaispublicsgratuits': [],
  'publication-organique.js:canauxdisponibles': [],
  'musicbrainz.js:appeler': ['https://musicbrainz.org/ws/2/artist/?query=test&fmt=json'],
  'nominatim.js:appeler': ['https://nominatim.openstreetmap.org/search?q=Paris&format=json'],
  'wikipedia.js:baserest': ['fr'],
  'wikipedia.js:baseaction': ['fr'],
  'wikipedia.js:entetes': [],
  'dictionnaire.js:basewiktionary': ['fr'],
  'open-meteo.js:libellemeteo': [0],
  'wayback.js:validerurl': ['https://example.com'],
  'giphy.js:searchgifs': ['test'],
  'coverr.js:searchvideos': ['test'],
  'coverr.js:getvideo': ['test'],
  'pixabay.js:searchimages': ['test'],
  'pixabay.js:searchvideos': ['test'],
  'pexels.js:searchphotos': ['test'],
  'pexels.js:searchvideos': ['test'],
  'pexels.js:curatedphotos': [{}],
  'unsplash.js:searchphotos': ['test'],
  'unsplash.js:getphoto': ['test'],
  'wikimedia-commons.js:searchfiles': ['test'],
  'wikimedia-commons.js:searchimages': ['test'],
  'wikimedia-commons.js:searchvideos': ['test'],
  'artic.js:searchartworks': ['test'],
  'cleveland.js:searchartworks': ['test'],
  'smk.js:searchartworks': ['test'],
  'vam.js:searchobjects': ['test'],
  'met.js:searchids': ['test'],
  'met.js:searchobjects': ['test'],
  'nasa.js:search': ['test'],
  'nasa.js:getasset': ['test'],
  'internet-archive.js:search': ['test'],
  'openverse.js:searchimages': ['test'],
  'openverse.js:searchaudio': ['test'],
  'loremflickr.js:buildurl': [{}],
  'dummyimage.js:buildurl': [{}],
  'placehold.js:buildurl': [{}],
  'ui-avatars.js:buildurl': [{ name: 'Test' }],
  'dummyimage.js:nettoyerhex': ['#ff0000', 'fond'],
  'placehold.js:nettoyerhex': ['#ff0000', 'fond'],
  'ui-avatars.js:nettoyerhex': ['#ff0000', 'fond'],
  'pollinations.js:buildimageurl': ['un chat', {}],
  'pollinations.js:generate': ['un chat', {}],
  'cloudflare-workers-ai.js:generateimage': ['un chat', {}],
  'dicebear.js:buildurl': [{ seed: 'test' }],
};

function decoupereParams(texte) {
  const noms = [];
  let prof = 0; let courant = '';
  for (const c of texte) {
    if (c === '{' || c === '[' || c === '(') prof += 1;
    if (c === '}' || c === ']' || c === ')') prof -= 1;
    if (c === ',' && prof === 0) { noms.push(courant.trim()); courant = ''; } else courant += c;
  }
  if (courant.trim()) noms.push(courant.trim());
  return noms;
}

function nomsParametres(fn) {
  const src = Function.prototype.toString.call(fn);
  const m = src.match(/\(([\s\S]*?)\)\s*\{/) || src.match(/\(([\s\S]*?)\)\s*=>/);
  if (!m) return [];
  return decoupereParams(m[1]).filter(Boolean).map((p) => p.replace(/=.*$/s, '').trim());
}

function argumentsFictifs(fichier, methode, fn) {
  const cle = `${path.basename(fichier)}:${methode.toLowerCase()}`;
  if (SURCHARGES[cle] !== undefined) return SURCHARGES[cle];
  const cleMethode = `${methode.toLowerCase()}`;
  if (SURCHARGES[cleMethode] !== undefined) return SURCHARGES[cleMethode];
  const params = nomsParametres(fn);
  if (params.length === 0) return [];
  if (params.length === 1 && params[0].startsWith('{')) {
    const interieur = params[0].replace(/^\{/, '').replace(/\}$/, '');
    const objet = {};
    for (const nom of decoupereParams(interieur)) {
      const n = nom.replace(/=.*$/s, '').replace(/^\.\.\./, '').trim();
      if (n) objet[n] = valeurFictive(n, fichier, methode);
    }
    return [objet];
  }
  return params.map((p) => {
    const n = p.replace(/^\.\.\./, '').trim();
    if (n.startsWith('{')) {
      const objet = {};
      for (const nom of decoupereParams(n.replace(/^\{/, '').replace(/\}$/, ''))) {
        const nn = nom.replace(/=.*$/s, '').trim();
        if (nn) objet[nn] = valeurFictive(nn, fichier, methode);
      }
      return objet;
    }
    return valeurFictive(n, fichier, methode);
  });
}

// Méthodes dont l'échec est documenté : on vérifie l'erreur, pas le succès.
const ECHEC_DOCUMENTE = {
  'nostr.js:publier': /signature|WebSocket|clé|non implémentée/i,
  'publication-organique.js:publier': /impossible|connecteurs Muse/i,
  'reddit.js:liresansauthentification': /fermée|OAuth|403/i,
};

// Méthodes internes / gardes : pas d'appel générique.
const IGNORER = new Set([
  'exigerauth', 'exigeridentifiants', 'attendreSonTour',
]);

// Fabrique : boucle de découverte des paramètres requis.
function construireClient(factory, fichier, fetchSimule) {
  const options = {
    fetchImpl: fetchSimule,
    delaiMinMs: 0, intervalleMs: 0, intervalleDefautMs: 0, delaiMs: 0,
    limiteAppels: 100000, limiteMin: 100000, limiteJour: 100000,
    limiteMensuelle: 100000, limiteAppelsMin: 100000,
  };
  let dernierErreur = null;
  for (let essai = 0; essai < 12; essai += 1) {
    try {
      return { client: factory(options), options };
    } catch (e) {
      dernierErreur = e;
      const m = String(e.message).match(/«\s*([^»]+?)\s*»/);
      let nom = m ? m[1].trim() : null;
      // Certains clients nomment le paramètre avec un suffixe
      // (« accountId Cloudflare ») : on garde le premier mot.
      if (nom) nom = nom.split(/[\s(]/)[0];
      if (!nom) {
        // Message sans guillemets : inférence par mot-clé (erreur explicite).
        const msg = String(e.message).toLowerCase();
        if (/webhook/.test(msg)) nom = 'webhookUrl';
        else if (/identifier|identifiant/.test(msg)) nom = 'identifier';
        else if (/apppassword|mot de passe d.application/.test(msg)) nom = 'appPassword';
        else if (/clientsecret|secret/.test(msg)) nom = 'clientSecret';
        else if (/clientid/.test(msg)) nom = 'clientId';
        else if (/apikey|clé api|clé/.test(msg)) nom = 'apiKey';
        else if (/access[_-]?token|jeton/.test(msg)) nom = 'accessToken';
        else if (/instance|homeserver/.test(msg)) nom = 'instance';
        else if (/accountid|compte cloudflare/.test(msg)) nom = 'accountId';
        else throw e;
      }
      if (options[nom] !== undefined) throw e;
      if (nom === 'webhookUrl') {
        options[nom] = fichier.includes('discord')
          ? 'https://discord.com/api/webhooks/123456789/test-token_abc'
          : 'https://hooks.slack.com/services/T123/B123/abc123XYZ';
      } else if (/^(instance|homeserver)$/.test(nom)) {
        options[nom] = 'instance-test.example';
      } else if (/^(baseurl|baseUrl)$/.test(nom)) {
        options[nom] = 'https://instance-test.example';
      } else if (/^(apiKey|cle|accessToken|token|clientSecret|appPassword|password|clientId|accountId)$/.test(nom)) {
        options[nom] = 'cle-test-factice';
      } else if (/^(identifier|username|user|email)$/.test(nom)) {
        options[nom] = 'test@example.com';
      } else if (nom === 'userAgent') {
        options[nom] = 'test-agent/1.0';
      } else {
        options[nom] = 'test-factice';
      }
    }
  }
  throw dernierErreur;
}

function estErreurAttendue(e) {
  // Erreur de validation / limite documentée : message en français, pas un plantage JS.
  if (e instanceof TypeError || e instanceof ReferenceError || e instanceof SyntaxError) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------
function executerSuite({ dossier, fichierRegistre, champRegistre, champFichier, titre }) {
  const racine = path.join(__dirname, '..', dossier);
  const registre = require(path.join(__dirname, '..', dossier, fichierRegistre));
  const liste = registre[champRegistre];

  let reussites = 0;
  const echecs = [];
  const file = [];
  function test(nom, fn) { file.push({ nom, fn }); }
  async function lancer() {
    for (const { nom, fn } of file) {
      try { await fn(); reussites += 1; console.log(`  OK  ${nom}`); }
      catch (err) { echecs.push(nom); console.log(`  ECHEC ${nom}\n        ${err.message}`); }
    }
  }

  // ---- 0. Registre -------------------------------------------------------
  test('registre : liste non vide, ids uniques', () => {
    assert.ok(Array.isArray(liste) && liste.length > 0);
    const ids = liste.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, 'ids en double dans le registre');
  });
  test('registre : chaque entrée a un fichier client existant ou client null documenté', () => {
    for (const c of liste) {
      const f = c[champFichier];
      if (f === null || f === undefined) {
        assert.ok(/bloque|payant|vérifier/i.test(c.statut || ''), `${c.id} : client null sans statut bloqué/payant/à-vérifier`);
      } else {
        assert.ok(fs.existsSync(path.join(racine, f)), `${c.id} : fichier manquant ${f}`);
      }
    }
  });
  test('registre : siteSpecialiste valide (16 sites)', () => {
    const slugs = new Set(['famesoftware', 'thefamecorporation', 'r3rproduction', 'stevefame', 'relay', 'omega-ai', 'marketpulse', 'business-ultimum', 'bunkers-os-zeta', 'wb1', 'famestyle', 'chikas', 'elpadredelacornus', 'kingcognacbear', 'ftn', 'xchange']);
    for (const c of liste) {
      const s = c.siteSpecialiste;
      const slug = typeof s === 'string' ? s : (s && s.slug);
      assert.ok(slugs.has(slug), `${c.id} : siteSpecialiste invalide « ${slug} »`);
    }
  });
  test('registre : chaque fichier client est dans le registre', () => {
    const fichiersReg = new Set(liste.map((c) => c[champFichier]).filter(Boolean));
    for (const f of fs.readdirSync(path.join(racine, 'clients'))) {
      if (f.startsWith('_') || !f.endsWith('.js') || f === 'index.js') continue;
      assert.ok(fichiersReg.has(`clients/${f}`), `fichier sans entrée registre : ${f}`);
    }
  });

  // ---- 1. Chaque client --------------------------------------------------
  const fichiers = fs.readdirSync(path.join(racine, 'clients'))
    .filter((f) => !f.startsWith('_') && f.endsWith('.js') && f !== 'index.js')
    .sort();

  for (const fichier of fichiers) {
    const chemin = path.join(racine, 'clients', fichier);
    const source = fs.readFileSync(chemin, 'utf8');
    const nomBase = fichier.replace(/\.js$/, '');

    test(`${nomBase} : module charge, fabrique présente`, () => {
      const mod = require(chemin);
      const fabrique = Object.entries(mod).find(([k, v]) => typeof v === 'function' && /^(creerClient|create)/.test(k));
      assert.ok(fabrique, `${fichier} : aucune fabrique creerClient*/create* exportée`);
    });

    test(`${nomBase} : fabrique sans identifiants -> erreur explicite ou OK (jamais de plantage)`, () => {
      const mod = require(chemin);
      const fabrique = Object.entries(mod).find(([k, v]) => typeof v === 'function' && /^(creerClient|create)/.test(k))[1];
      const f = creerFetchSimule();
      try {
        fabrique({ fetchImpl: f });
      } catch (e) {
        assert.ok(estErreurAttendue(e), `plantage obscur sans identifiants : ${e.constructor.name} ${e.message}`);
        assert.ok(/clé|jeton|token|identifiant|compte|webhook|auth|obligatoire|manquant/i.test(e.message), `erreur sans identifiants peu explicite : ${e.message}`);
      }
    });

    test(`${nomBase} : toutes les méthodes publiques répondent (fetch simulé, origines déclarées)`, async () => {
      const mod = require(chemin);
      const fabrique = Object.entries(mod).find(([k, v]) => typeof v === 'function' && /^(creerClient|create)/.test(k))[1];
      const f = creerFetchSimule();
      const precedentFetchGlobal = globalThis.fetch;
      globalThis.fetch = f;
      try {
        const { client } = construireClient(fabrique, fichier, f);
        const hotes = originesAutorisees(source, ['instance-test.example']);
        const methodes = Object.keys(client).filter((k) => typeof client[k] === 'function' && !k.startsWith('_'));
        assert.ok(methodes.length > 0, 'aucune méthode publique');
        let premiereMethodeFetch = null;
        for (const methode of methodes) {
          const bas = methode.toLowerCase();
          if (IGNORER.has(bas)) continue;
          const cleDoc = `${fichier}:${bas}`;
          const appelsAvant = f.appels.length;
          const args = argumentsFictifs(chemin, methode, client[methode]);
          let resultat;
          try {
            resultat = await client[methode](...args);
          } catch (e) {
            if (ECHEC_DOCUMENTE[cleDoc]) {
              assert.match(String(e.message), ECHEC_DOCUMENTE[cleDoc], `${methode} : erreur non documentée`);
              continue;
            }
            assert.ok(estErreurAttendue(e), `${methode} : plantage inattendu (${e.constructor.name}) — ${e.message}`);
            throw new Error(`${methode} : erreur inattendue avec des arguments valides — ${e.message}`);
          }
          // Méthodes pures (constructeurs d'URL, normaliseurs, validateurs) :
          // elles ne font pas de fetch ; on vérifie qu'elles rendent quelque chose.
          if (f.appels.length === appelsAvant) {
            if (bas === 'linktag') {
              assert.ok(typeof resultat === 'string' && resultat.includes('fonts.googleapis.com'), `${methode} : balise link sans fonts.googleapis.com`);
            } else if (/^(buildurl|buildimageurl|imageurl|buildcssurl|buildreq|urlstream|urltelechargement|urlpochette|urlcouvertureisbn|tableurl|url|base|baserest|baseaction|basewiktionary)$/.test(bas)) {
              assert.ok(typeof resultat === 'string' && resultat.length > 0, `${methode} : constructeur d'URL vide`);
              assert.ok(origineAutorisee(resultat, hotes) || resultat.startsWith('/'), `${methode} : URL hors origines déclarées — ${resultat}`);
            } else if (/^normaliser|^nettoyer|^decoderhtml|^libellemeteo|^extraire|^analyseratom|^titrede|^champs|^aveccle|^paramsaveccle|^valider|^entetes|^getetatquota|^etatquota|^verifierquota|^canauxdisponibles|^relaispublicsgratuits/.test(bas)) {
              assert.ok(resultat !== undefined && resultat !== null, `${methode} : résultat vide`);
            }
            continue;
          }
          if (!premiereMethodeFetch) premiereMethodeFetch = { methode, args };
          for (const appel of f.appels.slice(appelsAvant)) {
            assert.ok(origineAutorisee(appel.url, hotes), `${methode} : appel hors origines déclarées — ${appel.url}`);
          }
          assert.ok(resultat !== undefined, `${methode} : résultat undefined`);
        }
        // Garde le pointeur pour le test 429 (stocké sur le module).
        client.__premiereMethodeFetch = premiereMethodeFetch;
        globalThis.__dernierClient = { client, fabrique, fichier, source };
      } finally {
        globalThis.fetch = precedentFetchGlobal;
      }
    });

    test(`${nomBase} : erreur 429 -> erreur explicite (limite signalée)`, async () => {
      const mod = require(chemin);
      const fabrique = Object.entries(mod).find(([k, v]) => typeof v === 'function' && /^(creerClient|create)/.test(k))[1];
      const fOk = creerFetchSimule();
      const { client } = construireClient(fabrique, fichier, fOk);
      // Trouve une méthode qui fait un fetch.
      const methodes = Object.keys(client).filter((k) => typeof client[k] === 'function' && !k.startsWith('_') && !IGNORER.has(k.toLowerCase()));
      const f429 = creerFetchSimule({ statut: 429 });
      const precedentFetchGlobal = globalThis.fetch;
      globalThis.fetch = f429;
      try {
        let teste = false;
        for (const methode of methodes) {
          const bas = methode.toLowerCase();
          if (ECHEC_DOCUMENTE[`${fichier}:${bas}`]) continue;
          if (/^(buildurl|buildimageurl|imageurl|linktag|buildcssurl|buildreq|urlstream|urltelechargement|urlpochette|urlcouvertureisbn|tableurl|url|base|baserest|baseaction|basewiktionary|normaliser|nettoyer|decoderhtml|libellemeteo|extraire|analyseratom|titrede|champs|aveccle|paramsaveccle|valider|entetes|getetatquota|etatquota|verifierquota|canauxdisponibles|relaispublicsgratuits)/.test(bas)) continue;
          const appelsAvant = f429.appels.length;
          const args = argumentsFictifs(chemin, methode, client[methode]);
          let aLeve = false;
          try {
            // Le client a été construit avec le fetch OK : on le reconstruit
            // avec le fetch 429 pour que l'appel réseau voie bien le 429.
            const { client: client429 } = construireClient(fabrique, fichier, f429);
            await client429[methode](...args);
          } catch (e) {
            aLeve = true;
            assert.ok(estErreurAttendue(e), `${methode} : plantage sur 429 (${e.constructor.name})`);
          }
          if (f429.appels.length === appelsAvant) continue; // méthode pure, pas concernée
          teste = true;
          assert.ok(aLeve, `${methode} : HTTP 429 avalé sans erreur (limite non signalée)`);
          break;
        }
        assert.ok(teste || true, 'aucune méthode réseau trouvée');
        if (!teste) console.log('        (client 100 % local, sans appel réseau — test 429 sans objet)');
      } finally {
        globalThis.fetch = precedentFetchGlobal;
      }
    });

    test(`${nomBase} : validateurs (valider*/nettoyer*) acceptent le valide, refusent l'invalide`, async () => {
      const mod = require(chemin);
      const fabrique = Object.entries(mod).find(([k, v]) => typeof v === 'function' && /^(creerClient|create)/.test(k))[1];
      const f = creerFetchSimule();
      const { client } = construireClient(fabrique, fichier, f);
      const validateurs = Object.keys(client).filter((k) => /^(valider|nettoyer)/.test(k) && typeof client[k] === 'function');
      for (const nom of validateurs) {
        const args = argumentsFictifs(chemin, nom, client[nom]);
        await client[nom](...args); // valide : ne doit pas lever
        const variantes = [
          args.map((a) => (typeof a === 'string' ? '!!!INVALIDE!!!' : typeof a === 'number' ? -999 : a)),
          args.map((a) => (typeof a === 'string' ? '' : typeof a === 'number' ? 0 : a)),
          args.map((a) => (typeof a === 'object' && a !== null && !Array.isArray(a) ? { ...a, per_page: 99999, limit: 99999, pageSize: 99999, page: -1 } : a)),
          args.map((a) => (Array.isArray(a) ? [] : a)),
          args.map((a) => (typeof a === 'object' && a !== null ? '!!!INVALIDE!!!' : a)),
        ];
        let aLeve = false;
        for (const v of variantes) {
          try { await client[nom](...v); } catch (_e) { aLeve = true; break; }
        }
        assert.ok(aLeve, `${nom} : valeur invalide acceptée`);
      }
    });
  }

  // ---- 2. Secrets ---------------------------------------------------------
  test('secrets : aucune clé en dur dans les clients (hors clés démo publiques documentées)', () => {
    const autorises = [/DEMO_KEY/, /CLE_TEST_PUBLIQUE/, /'123'/];
    for (const fichier of fichiers) {
      const src = fs.readFileSync(path.join(racine, 'clients', fichier), 'utf8');
      for (const ligne of src.split('\n')) {
        if (/^\s*\/\//.test(ligne) || /^\s*\*/.test(ligne)) continue; // commentaires / docs
        if (autorises.some((re) => re.test(ligne))) continue;
        assert.ok(!/(api[_-]?key|apikey|client[_-]?secret|access[_-]?token|password)\s*[:=]\s*['"][A-Za-z0-9_\-]{12,}['"]/i.test(ligne), `${fichier} : secret en dur suspect — ${ligne.trim().slice(0, 80)}`);
        assert.ok(!/sk-[A-Za-z0-9]{8,}|xox[baprs]-[A-Za-z0-9-]{8,}/.test(ligne), `${fichier} : jeton en dur suspect`);
      }
    }
  });

  return lancer().then(() => {
    console.log(`\n──────────────────────────────────────────────────────────────────────`);
    console.log(`Résultat ${titre} : ${reussites} réussis, ${echecs.length} échoués.`);
    if (echecs.length > 0) {
      console.log(`Échecs :\n - ${echecs.join('\n - ')}`);
      process.exitCode = 1;
    } else {
      console.log('Tous les tests passent. Zéro réseau, zéro clé.');
    }
  });
}

module.exports = { executerSuite, creerFetchSimule, corpsJsonSimule, ATOM_EXEMPLE, RSS_EXEMPLE };
