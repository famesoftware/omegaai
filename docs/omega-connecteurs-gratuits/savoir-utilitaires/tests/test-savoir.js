/**
 * tests/test-savoir.js — Tests des connecteurs OMEGA AI (savoir & utilitaires).
 * Zéro réseau, zéro clé : fetch est simulé.
 * Exécution : node tests/test-savoir.js
 * Vérifie pour chaque client : URL exacte construite, blocage quand un
 * paramètre manque (aucun appel réseau), gestion d'erreur.
 */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const clients = require('../clients/index.js');
const registre = require('../connecteurs-savoir.js');

let reussis = 0;
let echoues = 0;
const echecs = [];

async function test(nom, fn) {
  try {
    await fn();
    reussis++;
    console.log(`  OK  ${nom}`);
  } catch (err) {
    echoues++;
    echecs.push(nom);
    console.log(`  ECHEC ${nom} — ${err.message}`);
  }
}

function eq(actual, attendu, message) {
  assert.equal(actual, attendu, message || `attendu ${JSON.stringify(attendu)}, reçu ${JSON.stringify(actual)}`);
}

function contient(texte, fragment, message) {
  assert.ok(String(texte).includes(fragment), message || `« ${texte} » devrait contenir « ${fragment} »`);
}

async function rejette(promise, code, message) {
  let erreur = null;
  try {
    await promise;
  } catch (err) {
    erreur = err;
  }
  assert.ok(erreur, message || 'la promesse aurait dû rejeter');
  assert.equal(erreur.code, code, message || `code attendu ${code}, reçu ${erreur && erreur.code} (${erreur && erreur.message})`);
}

/** Fabrique une réponse fetch simulée. */
function reponseSimulee(statut, corps) {
  return {
    ok: statut >= 200 && statut < 300,
    status: statut,
    json: async () => corps,
    text: async () => (typeof corps === 'string' ? corps : JSON.stringify(corps)),
  };
}

/**
 * fetch simulé : `table` = liste de [fragment d'URL, statut, corps].
 * Enregistre chaque appel dans `appels`.
 */
function creerFetchSimule(table) {
  const appels = [];
  async function fetchSimule(url, options) {
    appels.push({ url, options });
    for (const [fragment, statut, corps] of table) {
      if (url.includes(fragment)) return reponseSimulee(statut, corps);
    }
    return reponseSimulee(404, { message: 'Not found' });
  }
  fetchSimule.appels = appels;
  return fetchSimule;
}

/** fetch simulé qui échoue toujours avec le statut donné. */
function creerFetchErreur(statut) {
  const appels = [];
  async function fetchSimule(url) {
    appels.push({ url });
    return reponseSimulee(statut, { message: 'Erreur simulée' });
  }
  fetchSimule.appels = appels;
  return fetchSimule;
}

/* ---------------- Données simulées ---------------- */

const GEO_PARIS = { results: [{ name: 'Paris', country: 'France', admin1: 'Île-de-France', latitude: 48.85, longitude: 2.35, timezone: 'Europe/Paris' }] };
const PREVISION = {
  latitude: 48.85, longitude: 2.35, timezone: 'Europe/Paris',
  current: { temperature_2m: 12, relative_humidity_2m: 60, apparent_temperature: 11, weather_code: 1, wind_speed_10m: 15, time: '2026-12-08T12:00' },
  daily: { time: ['2026-12-08'], temperature_2m_max: [14], temperature_2m_min: [8], precipitation_probability_max: [20], weather_code: [1] },
};
const WIKI_RESUME = { title: 'Paris', description: 'Capitale de la France', extract: 'Paris est la capitale.', content_urls: { desktop: { page: 'https://fr.wikipedia.org/wiki/Paris' } }, thumbnail: { source: 'https://img' }, wikibase_item: 'Q90' };
const WIKI_RECHERCHE = { query: { search: [{ title: 'Paris', snippet: '<b>Paris</b> est', wordcount: 100, timestamp: '2026-01-01T00:00:00Z' }] } };
const SPARQL = { head: { vars: ['libelle'] }, results: { bindings: [{ libelle: { value: 'Douglas Adams' } }] } };
const OL_RECHERCHE = { numFound: 1, docs: [{ key: '/works/OL45804W', title: 'Dune', author_name: ['Frank Herbert'], first_publish_year: 1965, isbn: ['9780441172719'], cover_i: 123, subject: ['Science fiction'] }] };
const OL_ISBN = { title: 'Dune', publishers: ['Ace Books'], publish_date: '1990', number_of_pages: 896, key: '/books/OL7353617M' };
const OL_OEUVRE = { key: '/works/OL45804W', title: 'Dune', description: 'Roman.', subjects: ['Science fiction'] };
const DICT = [{ word: 'happy', phonetic: 'ˈhæpi', phonetics: [{ text: 'ˈhæpi', audio: 'https://audio' }], meanings: [{ partOfSpeech: 'adjective', definitions: [{ definition: 'Feeling joy', example: 'She was happy', synonyms: ['glad'], antonyms: ['sad'] }], synonyms: [], antonyms: [] }], sourceUrls: ['https://en.wiktionary.org/wiki/happy'] }];
const WIKTIONNAIRE = { query: { pages: { 123: { title: 'Bonjour', extract: 'Salutation.' } } } };
const PAYS_CA = [{ name: { common: 'Canada', official: 'Canada' }, cca2: 'CA', cca3: 'CAN', capital: ['Ottawa'], region: 'Americas', subregion: 'North America', population: 38000000, area: 9984670, languages: { eng: 'English', fra: 'French' }, currencies: { CAD: { name: 'Canadian dollar', symbol: '$' } }, flag: '🇨🇦', flags: { png: 'https://flagcdn.com/w320/ca.png' } }];
const HN_IDS = [8863, 123, 456];
const HN_ITEM = { id: 8863, title: 'Test', url: 'https://example.com', by: 'pg', score: 100, descendants: 50, time: 1700000000, type: 'story' };
const HN_USER = { id: 'pg', karma: 1000, created: 1160000000, about: 'Founder' };
const HN_ALGOLIA = { hits: [{ objectID: '8863', title: 'Test', url: 'https://example.com', author: 'pg', points: 100, num_comments: 50, created_at: '2026-01-01T00:00:00.000Z' }] };
const FRANK_RATES = { base: 'EUR', date: '2026-12-08', rates: { USD: 1.08, CAD: 1.47 } };
const FRANK_RATE = { base: 'EUR', date: '2026-12-08', rate: 1.08 };
const FRANK_DEVISES = { EUR: 'Euro', USD: 'US Dollar' };
const NOMI_LIEU = [{ display_name: 'Paris, France', lat: '48.85', lon: '2.35', type: 'city', category: 'place', importance: 0.9, address: { city: 'Paris', country: 'France' } }];
const GB_VOLUMES = { totalItems: 1, items: [{ id: 'abc', volumeInfo: { title: 'Dune', authors: ['Frank Herbert'], publisher: 'Ace', publishedDate: '1965', description: 'Roman.', pageCount: 896, categories: ['Fiction'], language: 'en', industryIdentifiers: [{ type: 'ISBN_13', identifier: '9780441172719' }], imageLinks: { thumbnail: 'https://img' }, previewLink: 'https://books.google.com' } }] };
const NASA_APOD = { date: '2026-12-08', title: 'Nébuleuse', explanation: 'Belle image.', media_type: 'image', url: 'https://apod.nasa.gov/image.jpg', hdurl: 'https://apod.nasa.gov/hd.jpg', copyright: 'NASA' };
const DATAMUSE_MOTS = [{ word: 'sea', score: 100, numSyllables: 1, defs: ['n\tbody of water'], tags: ['n'] }];
const NOMBRE_FAIT = { text: '42 is the answer.', number: 42, found: true, type: 'trivia' };
const TRIVIA = { response_code: 0, results: [{ category: 'Science', difficulty: 'easy', type: 'multiple', question: 'What is 2+2?', correct_answer: '4', incorrect_answers: ['3', '5', '6'] }] };
const TRIVIA_CATS = { trivia_categories: [{ id: 9, name: 'General Knowledge' }] };
const TRIVIA_JETON = { response_code: 0, token: 'abc123' };
const FERIES = [{ date: '2026-01-01', localName: 'Nouvel An', name: "New Year's Day", countryCode: 'CA', fixed: true, global: true, counties: null, types: ['Public'] }];
const PAYS_DISPO = [{ countryCode: 'CA', name: 'Canada' }];
const HEURE = { timezone: 'America/Toronto', datetime: '2026-12-08T07:00:00-05:00', utc_datetime: '2026-12-08T12:00:00+00:00', utc_offset: '-05:00', abbreviation: 'EST', dst: false, day_of_week: 2, day_of_year: 342, week_number: 50, unixtime: 1796000000 };
const SOLEIL = { status: 'OK', results: { sunrise: '2026-12-08T12:00:00+00:00', sunset: '2026-12-08T20:00:00+00:00', solar_noon: '2026-12-08T16:00:00+00:00', day_length: 28800, civil_twilight_begin: '2026-12-08T11:30:00+00:00', civil_twilight_end: '2026-12-08T20:30:00+00:00', nautical_twilight_begin: '2026-12-08T11:00:00+00:00', nautical_twilight_end: '2026-12-08T21:00:00+00:00', astronomical_twilight_begin: '2026-12-08T10:30:00+00:00', astronomical_twilight_end: '2026-12-08T21:30:00+00:00' } };
const ISS = { message: 'success', timestamp: 1700000000, iss_position: { latitude: '45.0', longitude: '-122.0' } };
const ASTROS = { message: 'success', number: 2, people: [{ name: 'A', craft: 'ISS' }, { name: 'B', craft: 'Tiangong' }] };
const IP = { status: 'success', query: '8.8.8.8', country: 'United States', countryCode: 'US', regionName: 'California', city: 'Mountain View', zip: '94043', lat: 37.42, lon: -122.08, timezone: 'America/Los_Angeles', isp: 'Google', org: 'Google LLC', as: 'AS15169' };
const GDELT = { articles: [{ title: 'Test', url: 'https://example.com', domain: 'example.com', language: 'English', sourcecountry: 'US', seendate: '20261208T120000Z', socialimage: 'https://img' }] };
const SF_ARTICLES = { count: 1, results: [{ id: 1, title: 'Launch', summary: 'Résumé.', url: 'https://example.com', image_url: 'https://img', news_site: 'NASA', published_at: '2026-12-08T00:00:00Z', updated_at: '2026-12-08T00:00:00Z', featured: true }] };
const SF_ARTICLE = { id: 1, title: 'Launch', summary: 'Résumé.', url: 'https://example.com', image_url: 'https://img', news_site: 'NASA', published_at: '2026-12-08T00:00:00Z', updated_at: '2026-12-08T00:00:00Z', featured: true };
const WAYBACK_DISPO = { archived_snapshots: { closest: { available: true, url: 'http://web.archive.org/web/20260101/https://example.com/', timestamp: '20260101000000', status: '200' } } };
const WAYBACK_CDX = [['example.com', '20260101000000', 'https://example.com/', 'text/html', '200', 'abc', '123']];
const CROSSREF_ITEM = { DOI: '10.1038/nature12373', title: ['Test'], author: [{ given: 'John', family: 'Doe' }], 'container-title': ['Nature'], publisher: 'Nature', type: 'journal-article', published: { 'date-parts': [[2020, 1, 1]] }, 'is-referenced-by-count': 42, URL: 'https://doi.org/10.1038/nature12373' };
const CROSSREF_WORKS = { message: { 'total-results': 1, items: [CROSSREF_ITEM] } };
const CROSSREF_DOI = { message: CROSSREF_ITEM };
const OA_TRAVAIL = { id: 'https://openalex.org/W123', doi: 'https://doi.org/10.1234/x', title: 'Test', authorships: [{ author: { display_name: 'Jane' } }], publication_year: 2024, primary_location: { source: { display_name: 'Nature' } }, cited_by_count: 5, open_access: { is_oa: true, oa_url: 'https://example.com/oa' } };
const OA_WORKS = { meta: { count: 1 }, results: [OA_TRAVAIL] };
const OA_AUTEURS = { results: [{ id: 'https://openalex.org/A1', display_name: 'Jane', orcid: 'https://orcid.org/0000-1', works_count: 10, cited_by_count: 100, last_known_institutions: [{ display_name: 'MIT' }] }] };
const ARXIV_ATOM = '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:opensearch="http://a9.com/-/spec/opensearch/1.1/" xmlns:arxiv="http://arxiv.org/schemas/atom"><opensearch:totalResults>1</opensearch:totalResults><entry><id>http://arxiv.org/abs/2301.00001v1</id><title>Test Paper</title><summary>Abstract here.</summary><author><name>Jane Doe</name></author><published>2023-01-01T00:00:00Z</published><updated>2023-01-02T00:00:00Z</updated><arxiv:primary_category term="cs.AI" scheme="http://arxiv.org/schemas/atom"/><arxiv:doi>10.1234/test</arxiv:doi><link href="http://arxiv.org/abs/2301.00001v1" rel="alternate" type="text/html"/></entry></feed>';
const MB_ARTISTES = { count: 1, artists: [{ id: 'mbid-1', name: 'Coldplay', type: 'Group', country: 'GB', score: 100, 'life-span': { begin: '1997', end: null } }] };
const MB_TITRES = { count: 1, recordings: [{ id: 'mbid-2', title: 'Yellow', 'artist-credit': [{ name: 'Coldplay' }], length: 266000, score: 100, releases: [{ title: 'Parachutes' }] }] };
const MB_TITRE = { id: 'ab197732-20e5-4e4b-8f20-02d5b589defb', title: 'Yellow', 'artist-credit': [{ name: 'Coldplay' }], length: 266000, isrcs: ['GBAYE0000123'] };
const ITUNES = { resultCount: 1, results: [{ trackId: 123, trackName: 'Yellow', artistName: 'Coldplay', collectionName: 'Parachutes', primaryGenreName: 'Rock', trackPrice: 1.29, currency: 'CAD', releaseDate: '2000-07-10T07:00:00Z', trackTimeMillis: 266000, previewUrl: 'https://audio', artworkUrl100: 'https://img', trackViewUrl: 'https://music.apple.com', wrapperType: 'track', kind: 'song' }] };
const TV_SERIE = { id: 1, name: 'Breaking Bad', language: 'English', genres: ['Drama'], status: 'Ended', premiered: '2008-01-20', ended: '2013-09-29', summary: '<p>Great show.</p>', rating: { average: 9.2 }, image: { medium: 'https://img' }, url: 'https://tvmaze.com', network: { name: 'AMC' } };
const TV_RECHERCHE = [{ score: 1, show: TV_SERIE }];
const TV_EPISODES = [{ id: 1, name: 'Pilot', season: 1, number: 1, airdate: '2008-01-20', summary: '<p>Intro.</p>', url: 'https://x' }];
const TV_GRILLE = [{ airtime: '21:00', show: { name: 'Show' }, name: 'Ep', season: 1, number: 1 }];
const REPAS = { idMeal: '52771', strMeal: 'Spicy Arrabiata Penne', strCategory: 'Vegetarian', strArea: 'Italian', strInstructions: 'Cook.', strMealThumb: 'https://img', strYoutube: 'https://youtube', strIngredient1: 'penne', strMeasure1: '500g', strIngredient2: '', strMeasure2: '', strSource: 'https://example.com' };
const REPAS_LISTE = { meals: [REPAS] };
const REPAS_FILTRE = { meals: [{ idMeal: '52771', strMeal: 'Arrabiata', strMealThumb: 'https://img' }] };
const REPAS_CATS = { categories: [{ idCategory: '1', strCategory: 'Beef', strCategoryDescription: 'Beef dishes' }] };
const MYMEMORY = { responseData: { translatedText: 'Bonjour', match: 1 }, responseStatus: 200, matches: [{ translation: 'Salut', quality: '80', 'created-by': 'user' }] };
const COINGECKO = { bitcoin: { usd: 67000, usd_market_cap: 1300000000000, usd_24h_vol: 20000000000, usd_24h_change: 2.5 } };

/* ---------------- Tests ---------------- */

async function main() {
  console.log('Tests des connecteurs OMEGA AI — savoir & utilitaires (zéro réseau, zéro clé)\n');

  // --- Open-Meteo ---
  await test('open-meteo : géocodage — URL exacte + résultat normalisé', async () => {
    const f = creerFetchSimule([['geocoding-api.open-meteo.com', 200, GEO_PARIS]]);
    const c = clients.creerClientOpenMeteo({ fetchImpl: f });
    const r = await c.geocoder('Paris', { nombre: 1 });
    eq(f.appels[0].url, 'https://geocoding-api.open-meteo.com/v1/search?name=Paris&count=1&language=fr&format=json');
    eq(r[0].nom, 'Paris'); eq(r[0].latitude, 48.85); eq(r[0].pays, 'France');
  });
  await test('open-meteo : météo — URL exacte + libellé WMO français', async () => {
    const f = creerFetchSimule([['api.open-meteo.com', 200, PREVISION]]);
    const c = clients.creerClientOpenMeteo({ fetchImpl: f });
    const r = await c.meteo({ latitude: 48.85, longitude: 2.35 }, { jours: 1 });
    contient(f.appels[0].url, 'https://api.open-meteo.com/v1/forecast?latitude=48.85&longitude=2.35');
    contient(f.appels[0].url, 'forecast_days=1');
    eq(r.actuel.temperature, 12); eq(r.actuel.conditions, 'Presque dégagé'); eq(r.jours[0].tempMax, 14);
  });
  await test('open-meteo : lieu manquant → blocage sans appel réseau', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientOpenMeteo({ fetchImpl: f });
    await rejette(c.geocoder(''), 'PARAMETRE_MANQUANT');
    await rejette(c.meteo({ latitude: 200, longitude: 0 }), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });
  await test('open-meteo : aucun lieu trouvé → INTROUVABLE', async () => {
    const f = creerFetchSimule([['geocoding-api.open-meteo.com', 200, {}]]);
    const c = clients.creerClientOpenMeteo({ fetchImpl: f });
    await rejette(c.geocoder('Zzzzz'), 'INTROUVABLE');
  });

  // --- Wikipédia ---
  await test('wikipedia : résumé FR — URL exacte + champs', async () => {
    const f = creerFetchSimule([['fr.wikipedia.org/api/rest_v1/page/summary/Paris', 200, WIKI_RESUME]]);
    const c = clients.creerClientWikipedia({ fetchImpl: f });
    const r = await c.resume('Paris', { langue: 'fr' });
    eq(f.appels[0].url, 'https://fr.wikipedia.org/api/rest_v1/page/summary/Paris');
    eq(r.titre, 'Paris'); eq(r.wikidataId, 'Q90'); eq(r.description, 'Capitale de la France');
  });
  await test('wikipedia : recherche — espaces convertis, snippet nettoyé', async () => {
    const f = creerFetchSimule([['w/api.php', 200, WIKI_RECHERCHE]]);
    const c = clients.creerClientWikipedia({ fetchImpl: f });
    const r = await c.rechercher('Paris', { langue: 'fr', limite: 5 });
    contient(f.appels[0].url, 'action=query&list=search&srsearch=Paris&srlimit=5&format=json&origin=*');
    eq(r[0].extrait, 'Paris est');
  });
  await test('wikipedia : SPARQL — URL exacte + lignes simplifiées', async () => {
    const f = creerFetchSimule([['query.wikidata.org/sparql', 200, SPARQL]]);
    const c = clients.creerClientWikipedia({ fetchImpl: f });
    const r = await c.sparql('SELECT ?libelle WHERE { wd:Q42 rdfs:label ?libelle. }');
    contient(f.appels[0].url, 'https://query.wikidata.org/sparql?query=SELECT');
    contient(f.appels[0].url, 'format=json');
    eq(r.lignes[0].libelle, 'Douglas Adams');
  });
  await test('wikipedia : titre manquant / SPARQL invalide / QID invalide → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientWikipedia({ fetchImpl: f });
    await rejette(c.resume(''), 'PARAMETRE_MANQUANT');
    await rejette(c.sparql('DELETE WHERE { }'), 'PARAMETRE_INVALIDE');
    await rejette(c.ficheEntite('42'), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- Open Library ---
  await test('open-library : recherche — URL exacte + livre normalisé', async () => {
    const f = creerFetchSimule([['openlibrary.org/search.json', 200, OL_RECHERCHE]]);
    const c = clients.creerClientOpenLibrary({ fetchImpl: f });
    const r = await c.rechercher({ titre: 'Dune', auteur: 'Frank Herbert', limite: 5 });
    contient(f.appels[0].url, 'https://openlibrary.org/search.json?title=Dune&author=Frank+Herbert&limit=5&page=1');
    eq(r.total, 1); eq(r.livres[0].titre, 'Dune'); eq(r.livres[0].auteurs[0], 'Frank Herbert');
    eq(r.livres[0].urlCouverture, 'https://covers.openlibrary.org/b/id/123-M.jpg');
  });
  await test('open-library : ISBN — URL exacte + couverture sans appel', async () => {
    const f = creerFetchSimule([['openlibrary.org/isbn/9780441172719.json', 200, OL_ISBN]]);
    const c = clients.creerClientOpenLibrary({ fetchImpl: f });
    const r = await c.parIsbn('978-0-441-17271-9');
    eq(f.appels[0].url, 'https://openlibrary.org/isbn/9780441172719.json');
    eq(r.titre, 'Dune');
    eq(c.urlCouvertureIsbn('9780441172719', 'L'), 'https://covers.openlibrary.org/b/isbn/9780441172719-L.jpg');
    eq(f.appels.length, 1, 'urlCouvertureIsbn ne fait aucun appel réseau');
  });
  await test('open-library : sans critère / ISBN invalide / clé invalide → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientOpenLibrary({ fetchImpl: f });
    await rejette(c.rechercher({}), 'PARAMETRE_MANQUANT');
    await rejette(c.parIsbn('123'), 'PARAMETRE_INVALIDE');
    await rejette(c.oeuvre('ABC'), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- Dictionnaire ---
  await test('dictionnaire : définir (en) — URL exacte + définitions', async () => {
    const f = creerFetchSimule([['api.dictionaryapi.dev/api/v2/entries/en/happy', 200, DICT]]);
    const c = clients.creerClientDictionnaire({ fetchImpl: f });
    const r = await c.definir('happy');
    eq(f.appels[0].url, 'https://api.dictionaryapi.dev/api/v2/entries/en/happy');
    eq(r[0].mot, 'happy'); eq(r[0].significations[0].definitions[0].definition, 'Feeling joy');
    eq(r[0].significations[0].definitions[0].synonymes[0], 'glad');
  });
  await test('dictionnaire : 404 → INTROUVABLE ; langue non-en → LANGUE_NON_SUPPORTEE', async () => {
    const f404 = creerFetchErreur(404);
    const c1 = clients.creerClientDictionnaire({ fetchImpl: f404 });
    await rejette(c1.definir('zzzzzz'), 'INTROUVABLE');
    const f = creerFetchSimule([]);
    const c2 = clients.creerClientDictionnaire({ fetchImpl: f });
    await rejette(c2.definir('bonjour', { langue: 'fr' }), 'LANGUE_NON_SUPPORTEE');
    eq(f.appels.length, 0);
  });
  await test('dictionnaire : wiktionnaire FR — URL exacte', async () => {
    const f = creerFetchSimule([['fr.wiktionary.org/w/api.php', 200, WIKTIONNAIRE]]);
    const c = clients.creerClientDictionnaire({ fetchImpl: f });
    const r = await c.wiktionnaire('Bonjour', { langue: 'fr' });
    contient(f.appels[0].url, 'https://fr.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=Bonjour&format=json&origin=*');
    eq(r.mot, 'Bonjour'); eq(r.texte, 'Salutation.');
  });

  // --- REST Countries ---
  await test('rest-countries : par nom — URL exacte + pays normalisé', async () => {
    const f = creerFetchSimule([['restcountries.com/v3.1/name/Canada', 200, PAYS_CA]]);
    const c = clients.creerClientRestCountries({ fetchImpl: f });
    const r = await c.parNom('Canada');
    contient(f.appels[0].url, 'https://restcountries.com/v3.1/name/Canada?fields=');
    eq(r[0].nomCommun, 'Canada'); eq(r[0].capitale, 'Ottawa'); eq(r[0].monnaies[0].code, 'CAD');
  });
  await test('rest-countries : code invalide / région invalide / 404 → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientRestCountries({ fetchImpl: f });
    await rejette(c.parCode('C1'), 'PARAMETRE_INVALIDE');
    await rejette(c.parRegion('atlantide'), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
    const f404 = creerFetchErreur(404);
    const c2 = clients.creerClientRestCountries({ fetchImpl: f404 });
    await rejette(c2.parNom('Zzzzz'), 'INTROUVABLE');
  });

  // --- Hacker News ---
  await test('hacker-news : liste top — 1 appel liste + 1 appel par article', async () => {
    const f = creerFetchSimule([
      ['topstories.json', 200, HN_IDS],
      ['/item/8863.json', 200, HN_ITEM],
      ['/item/123.json', 200, { ...HN_ITEM, id: 123, title: 'Deuxième' }],
    ]);
    const c = clients.creerClientHackerNews({ fetchImpl: f });
    const r = await c.liste('top', { limite: 2 });
    eq(f.appels[0].url, 'https://hacker-news.firebaseio.com/v0/topstories.json');
    eq(r.length, 2); eq(r[0].rang, 1); eq(r[0].titre, 'Test'); eq(r[1].titre, 'Deuxième');
  });
  await test('hacker-news : liste invalide / limite > 30 / id invalide → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientHackerNews({ fetchImpl: f });
    await rejette(c.liste('mauvaise'), 'PARAMETRE_INVALIDE');
    await rejette(c.liste('top', { limite: 31 }), 'PARAMETRE_INVALIDE');
    await rejette(c.article('abc'), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });
  await test('hacker-news : recherche Algolia — URL exacte', async () => {
    const f = creerFetchSimule([['hn.algolia.com/api/v1/search', 200, HN_ALGOLIA]]);
    const c = clients.creerClientHackerNews({ fetchImpl: f });
    const r = await c.rechercher('launch', { limite: 5 });
    contient(f.appels[0].url, 'https://hn.algolia.com/api/v1/search?query=launch&hitsPerPage=5');
    eq(r[0].id, 8863); eq(r[0].score, 100);
  });

  // --- Frankfurter ---
  await test('frankfurter : taux — URL exacte v2', async () => {
    const f = creerFetchSimule([['api.frankfurter.dev/v2/rates', 200, FRANK_RATES]]);
    const c = clients.creerClientFrankfurter({ fetchImpl: f });
    const r = await c.taux({ base: 'EUR', devises: ['USD', 'CAD'] });
    eq(f.appels[0].url, 'https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD%2CCAD');
    eq(r.taux.USD, 1.08);
  });
  await test('frankfurter : convertir — URL exacte + montant arrondi', async () => {
    const f = creerFetchSimule([['api.frankfurter.dev/v2/rate/EUR/USD', 200, FRANK_RATE]]);
    const c = clients.creerClientFrankfurter({ fetchImpl: f });
    const r = await c.convertir(100, 'eur', 'usd');
    eq(f.appels[0].url, 'https://api.frankfurter.dev/v2/rate/EUR/USD');
    eq(r.taux, 1.08); eq(r.converti, 108);
  });
  await test('frankfurter : devise invalide / montant négatif / date invalide → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientFrankfurter({ fetchImpl: f });
    await rejette(c.convertir(-5, 'EUR', 'USD'), 'PARAMETRE_INVALIDE');
    await rejette(c.convertir(10, 'EURO', 'USD'), 'PARAMETRE_INVALIDE');
    await rejette(c.taux({ date: '08/12/2026' }), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- Nominatim ---
  await test('nominatim : recherche — URL exacte + lieu normalisé', async () => {
    const f = creerFetchSimule([['nominatim.openstreetmap.org/search', 200, NOMI_LIEU]]);
    const c = clients.creerClientNominatim({ fetchImpl: f, intervalleMs: 0 });
    const r = await c.rechercher('Paris', { limite: 1 });
    contient(f.appels[0].url, 'https://nominatim.openstreetmap.org/search?format=jsonv2&q=Paris&limit=1&addressdetails=1&accept-language=fr');
    eq(r[0].latitude, 48.85); eq(r[0].nomAffiche, 'Paris, France');
  });
  await test('nominatim : cache mémoire — 2e appel identique sans réseau', async () => {
    const f = creerFetchSimule([['nominatim.openstreetmap.org/search', 200, NOMI_LIEU]]);
    const c = clients.creerClientNominatim({ fetchImpl: f, intervalleMs: 0 });
    await c.rechercher('Paris', { limite: 1 });
    await c.rechercher('Paris', { limite: 1 });
    eq(f.appels.length, 1);
  });
  await test('nominatim : requête vide / coordonnées hors limites → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientNominatim({ fetchImpl: f, intervalleMs: 0 });
    await rejette(c.rechercher(''), 'PARAMETRE_MANQUANT');
    await rejette(c.inverse({ latitude: 100, longitude: 0 }), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- Google Books ---
  await test('google-books : recherche — URL exacte sans clé', async () => {
    const f = creerFetchSimule([['www.googleapis.com/books/v1/volumes', 200, GB_VOLUMES]]);
    const c = clients.creerClientGoogleBooks({ fetchImpl: f });
    const r = await c.rechercher('intitle:Dune', { maxResultats: 5 });
    eq(f.appels[0].url, 'https://www.googleapis.com/books/v1/volumes?q=intitle%3ADune&maxResults=5&startIndex=0');
    eq(r.total, 1); eq(r.livres[0].titre, 'Dune'); eq(r.livres[0].isbn[0].numero, '9780441172719');
  });
  await test('google-books : avec clé — key= ajouté ; ISBN invalide → blocage', async () => {
    const f = creerFetchSimule([['www.googleapis.com/books/v1/volumes', 200, GB_VOLUMES]]);
    const c = clients.creerClientGoogleBooks({ fetchImpl: f, cleApi: 'CLE_TEST' });
    await c.rechercher('Dune');
    contient(f.appels[0].url, 'key=CLE_TEST');
    eq(c.avecCleApi, true);
    await rejette(c.parIsbn('123'), 'PARAMETRE_INVALIDE');
  });

  // --- NASA ---
  await test('nasa : APOD — URL exacte avec DEMO_KEY par défaut', async () => {
    const f = creerFetchSimule([['api.nasa.gov/planetary/apod', 200, NASA_APOD]]);
    const c = clients.creerClientNasa({ fetchImpl: f });
    const r = await c.apod({ date: '2026-12-08' });
    eq(f.appels[0].url, 'https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY&date=2026-12-08');
    eq(r.titre, 'Nébuleuse'); eq(r.type, 'image'); eq(c.avecClePerso, false);
  });
  await test('nasa : date avant 1995-06-16 / date + nombre → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientNasa({ fetchImpl: f });
    await rejette(c.apod({ date: '1990-01-01' }), 'PARAMETRE_INVALIDE');
    await rejette(c.apod({ date: '2026-12-08', nombre: 3 }), 'PARAMETRE_INVALIDE');
    await rejette(c.apod({ debut: '2026-12-01' }), 'PARAMETRE_MANQUANT');
    eq(f.appels.length, 0);
  });

  // --- Datamuse ---
  await test('datamuse : synonymes — URL exacte', async () => {
    const f = creerFetchSimule([['api.datamuse.com/words', 200, DATAMUSE_MOTS]]);
    const c = clients.creerClientDatamuse({ fetchImpl: f });
    const r = await c.synonymes('ocean', { max: 5 });
    eq(f.appels[0].url, 'https://api.datamuse.com/words?rel_syn=ocean&max=5');
    eq(r[0].mot, 'sea'); eq(r[0].definitions[0], 'body of water');
  });
  await test('datamuse : suggestions — URL exacte /sug', async () => {
    const f = creerFetchSimule([['api.datamuse.com/sug', 200, DATAMUSE_MOTS]]);
    const c = clients.creerClientDatamuse({ fetchImpl: f });
    await c.suggestions('oce', { max: 3 });
    eq(f.appels[0].url, 'https://api.datamuse.com/sug?s=oce&max=3');
  });
  await test('datamuse : mot manquant → blocage sans appel', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientDatamuse({ fetchImpl: f });
    await rejette(c.rimes(''), 'PARAMETRE_MANQUANT');
    eq(f.appels.length, 0);
  });

  // --- Nombres ---
  await test('nombres : fait trivia — URL exacte (HTTP)', async () => {
    const f = creerFetchSimule([['numbersapi.com/42/trivia', 200, NOMBRE_FAIT]]);
    const c = clients.creerClientNombres({ fetchImpl: f });
    const r = await c.fait(42, 'trivia');
    eq(f.appels[0].url, 'http://numbersapi.com/42/trivia?json=true');
    eq(r.texte, '42 is the answer.'); eq(r.trouve, true);
  });
  await test('nombres : type invalide / mois invalide → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientNombres({ fetchImpl: f });
    await rejette(c.fait(42, 'chance'), 'PARAMETRE_INVALIDE');
    await rejette(c.faitDate(13, 1), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- Open Trivia DB ---
  await test('open-trivia-db : questions — URL exacte + décodage HTML', async () => {
    const f = creerFetchSimule([['opentdb.com/api.php', 200, TRIVIA]]);
    const c = clients.creerClientOpenTriviaDb({ fetchImpl: f });
    const r = await c.questions({ nombre: 1, categorie: 18, difficulte: 'easy', type: 'multiple' });
    eq(f.appels[0].url, 'https://opentdb.com/api.php?amount=1&category=18&difficulty=easy&type=multiple');
    eq(r[0].question, 'What is 2+2?'); eq(r[0].bonneReponse, '4');
    const decoderHtml = require('../clients/open-trivia-db.js').decoderHtml;
    eq(decoderHtml('&quot;test&quot; &amp; &#039;x&#039;'), '"test" & \'x\'');
  });
  await test('open-trivia-db : response_code 5 (limite) → REPONSE_5 ; catégories ; jeton', async () => {
    const f = creerFetchSimule([
      ['opentdb.com/api.php', 200, { response_code: 5, results: [] }],
      ['opentdb.com/api_category.php', 200, TRIVIA_CATS],
      ['opentdb.com/api_token.php', 200, TRIVIA_JETON],
    ]);
    const c = clients.creerClientOpenTriviaDb({ fetchImpl: f });
    await rejette(c.questions({ nombre: 1 }), 'REPONSE_5');
    const cats = await c.categories();
    eq(cats[0].nom, 'General Knowledge');
    eq(await c.nouveauJeton(), 'abc123');
  });
  await test('open-trivia-db : nombre > 50 / catégorie hors 9-32 → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientOpenTriviaDb({ fetchImpl: f });
    await rejette(c.questions({ nombre: 51 }), 'PARAMETRE_INVALIDE');
    await rejette(c.questions({ categorie: 5 }), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- Nager.Date ---
  await test('nager-date : fériés — URL exacte', async () => {
    const f = creerFetchSimule([['date.nager.at/api/v3/PublicHolidays/2026/CA', 200, FERIES]]);
    const c = clients.creerClientNagerDate({ fetchImpl: f });
    const r = await c.feries(2026, 'ca');
    eq(f.appels[0].url, 'https://date.nager.at/api/v3/PublicHolidays/2026/CA');
    eq(r[0].nomLocal, 'Nouvel An'); eq(r[0].mondial, true);
  });
  await test('nager-date : aujourd’hui férié — 200 = oui, 204 = non', async () => {
    const fOui = creerFetchSimule([['IsTodayPublicHoliday/CA', 200, {}]]);
    const c1 = clients.creerClientNagerDate({ fetchImpl: fOui });
    eq(await c1.estFerieAujourdhui('CA'), true);
    const fNon = creerFetchSimule([['IsTodayPublicHoliday/CA', 204, {}]]);
    const c2 = clients.creerClientNagerDate({ fetchImpl: fNon });
    eq(await c2.estFerieAujourdhui('CA'), false);
  });
  await test('nager-date : année hors plage / code pays invalide → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientNagerDate({ fetchImpl: f });
    await rejette(c.feries(1800, 'CA'), 'PARAMETRE_INVALIDE');
    await rejette(c.feries(2026, 'CAN'), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- WorldTimeAPI ---
  await test('worldtimeapi : heure — URL exacte + champs', async () => {
    const f = creerFetchSimule([['worldtimeapi.org/api/timezone/America/Toronto', 200, HEURE]]);
    const c = clients.creerClientWorldTimeApi({ fetchImpl: f });
    const r = await c.heure('America/Toronto');
    eq(f.appels[0].url, 'https://worldtimeapi.org/api/timezone/America/Toronto');
    eq(r.fuseau, 'America/Toronto'); eq(r.decalageUtc, '-05:00'); eq(r.heureEte, false);
  });
  await test('worldtimeapi : fuseau invalide / 404 → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientWorldTimeApi({ fetchImpl: f });
    await rejette(c.heure('Toronto'), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
    const f404 = creerFetchErreur(404);
    const c2 = clients.creerClientWorldTimeApi({ fetchImpl: f404 });
    await rejette(c2.heure('America/Toronto'), 'INTROUVABLE');
  });

  // --- Sunrise-Sunset ---
  await test('sunrise-sunset : soleil — URL exacte + durée du jour', async () => {
    const f = creerFetchSimule([['api.sunrise-sunset.org/json', 200, SOLEIL]]);
    const c = clients.creerClientSunriseSunset({ fetchImpl: f });
    const r = await c.soleil({ latitude: 45.5, longitude: -73.6 }, { date: '2026-12-08' });
    eq(f.appels[0].url, 'https://api.sunrise-sunset.org/json?lat=45.5&lng=-73.6&date=2026-12-08&formatted=0');
    eq(r.dureeJourSecondes, 28800); eq(r.lever, '2026-12-08T12:00:00+00:00');
  });
  await test('sunrise-sunset : coordonnées manquantes → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientSunriseSunset({ fetchImpl: f });
    await rejette(c.soleil(null), 'PARAMETRE_MANQUANT');
    eq(f.appels.length, 0);
  });

  // --- Open Notify ---
  await test('open-notify : ISS — URL exacte (HTTP) + astronautes', async () => {
    const f = creerFetchSimule([
      ['api.open-notify.org/iss-now.json', 200, ISS],
      ['api.open-notify.org/astros.json', 200, ASTROS],
    ]);
    const c = clients.creerClientOpenNotify({ fetchImpl: f });
    const p = await c.positionIss();
    eq(f.appels[0].url, 'http://api.open-notify.org/iss-now.json');
    eq(p.latitude, 45); eq(p.longitude, -122);
    const a = await c.personnesDansEspace();
    eq(a.nombre, 2); eq(a.personnes[1].vaisseau, 'Tiangong');
  });

  // --- ip-api ---
  await test('ip-api : localiser — URL exacte (HTTP) + champs', async () => {
    const f = creerFetchSimule([['ip-api.com/json/8.8.8.8', 200, IP]]);
    const c = clients.creerClientIpApi({ fetchImpl: f });
    const r = await c.localiser('8.8.8.8');
    contient(f.appels[0].url, 'http://ip-api.com/json/8.8.8.8?fields=');
    eq(r.ville, 'Mountain View'); eq(r.pays, 'United States'); eq(r.fai, 'Google');
  });
  await test('ip-api : status fail → INTROUVABLE avec message', async () => {
    const f = creerFetchSimule([['ip-api.com/json', 200, { status: 'fail', message: 'invalid query' }]]);
    const c = clients.creerClientIpApi({ fetchImpl: f });
    await rejette(c.localiser('999.999.999.999'), 'INTROUVABLE');
  });

  // --- GDELT ---
  await test('gdelt : recherche — URL exacte + articles', async () => {
    const f = creerFetchSimule([['api.gdeltproject.org/api/v2/doc/doc', 200, GDELT]]);
    const c = clients.creerClientGdelt({ fetchImpl: f, intervalleMs: 0 });
    const r = await c.rechercher('intelligence artificielle', { max: 10, periode: '24h', langue: 'eng' });
    contient(f.appels[0].url, 'https://api.gdeltproject.org/api/v2/doc/doc?query=intelligence+artificielle+sourcelang%3Aeng&mode=artlist&format=json&maxrecords=10&timespan=24h&sort=datedesc');
    eq(r[0].titre, 'Test'); eq(r[0].domaine, 'example.com');
  });
  await test('gdelt : max > 250 / requête vide → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientGdelt({ fetchImpl: f, intervalleMs: 0 });
    await rejette(c.rechercher('', {}), 'PARAMETRE_MANQUANT');
    await rejette(c.rechercher('test', { max: 251 }), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- Spaceflight News ---
  await test('spaceflight-news : articles — URL exacte + total', async () => {
    const f = creerFetchSimule([['api.spaceflightnewsapi.net/v4/articles/', 200, SF_ARTICLES]]);
    const c = clients.creerClientSpaceflightNews({ fetchImpl: f });
    const r = await c.articles({ limite: 5, recherche: 'launch' });
    contient(f.appels[0].url, 'https://api.spaceflightnewsapi.net/v4/articles/?limit=5&offset=0&search=launch&ordering=-published_at');
    eq(r.total, 1); eq(r.articles[0].site, 'NASA');
  });
  await test('spaceflight-news : article par id — URL exacte', async () => {
    const f = creerFetchSimule([['api.spaceflightnewsapi.net/v4/articles/1/', 200, SF_ARTICLE]]);
    const c = clients.creerClientSpaceflightNews({ fetchImpl: f });
    const r = await c.article(1);
    eq(f.appels[0].url, 'https://api.spaceflightnewsapi.net/v4/articles/1/');
    eq(r.titre, 'Launch');
    await rejette(c.article('x'), 'PARAMETRE_INVALIDE');
  });

  // --- Wayback ---
  await test('wayback : disponible — URL exacte + capture', async () => {
    const f = creerFetchSimule([['archive.org/wayback/available', 200, WAYBACK_DISPO]]);
    const c = clients.creerClientWayback({ fetchImpl: f });
    const r = await c.disponible('https://example.com', { date: '2026-01-01' });
    eq(f.appels[0].url, 'https://archive.org/wayback/available?url=https%3A%2F%2Fexample.com&timestamp=20260101');
    eq(r.archive, true); eq(r.capture.horodatage, '20260101000000');
  });
  await test('wayback : non archivé → archive false ; URL invalide → blocage', async () => {
    const f = creerFetchSimule([['archive.org/wayback/available', 200, { archived_snapshots: {} }]]);
    const c = clients.creerClientWayback({ fetchImpl: f });
    const r = await c.disponible('https://example.com');
    eq(r.archive, false); eq(r.capture, null);
    await rejette(c.disponible('example.com'), 'PARAMETRE_INVALIDE');
  });
  await test('wayback : captures CDX — URL exacte + ligne normalisée', async () => {
    const f = creerFetchSimule([['web.archive.org/cdx/search/cdx', 200, WAYBACK_CDX]]);
    const c = clients.creerClientWayback({ fetchImpl: f });
    const r = await c.captures('https://example.com', { limite: 5 });
    contient(f.appels[0].url, 'https://web.archive.org/cdx/search/cdx?url=https%3A%2F%2Fexample.com&output=json&limit=5&filter=statuscode%3A200&collapse=timestamp%3A8');
    eq(r[0].urlArchive, 'https://web.archive.org/web/20260101000000/https://example.com/');
  });

  // --- Crossref ---
  await test('crossref : recherche — URL exacte + travail normalisé', async () => {
    const f = creerFetchSimule([['api.crossref.org/works', 200, CROSSREF_WORKS]]);
    const c = clients.creerClientCrossref({ fetchImpl: f });
    const r = await c.rechercher('machine learning', { lignes: 5 });
    contient(f.appels[0].url, 'https://api.crossref.org/works?query=machine+learning&rows=5&select=');
    eq(r.total, 1); eq(r.travaux[0].doi, '10.1038/nature12373'); eq(r.travaux[0].auteurs[0], 'John Doe');
  });
  await test('crossref : DOI invalide / 404 → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientCrossref({ fetchImpl: f });
    await rejette(c.parDoi('nimporte'), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
    const f404 = creerFetchErreur(404);
    const c2 = clients.creerClientCrossref({ fetchImpl: f404 });
    await rejette(c2.parDoi('10.1038/nature12373'), 'INTROUVABLE');
  });

  // --- OpenAlex ---
  await test('openalex : travaux — URL exacte + auteur', async () => {
    const f = creerFetchSimule([['api.openalex.org/works', 200, OA_WORKS]]);
    const c = clients.creerClientOpenAlex({ fetchImpl: f });
    const r = await c.rechercherTravaux('climate', { parPage: 5 });
    contient(f.appels[0].url, 'https://api.openalex.org/works?search=climate&per-page=5');
    eq(r.total, 1); eq(r.travaux[0].auteurs[0], 'Jane'); eq(r.travaux[0].libreAcces, true);
  });
  await test('openalex : auteurs — URL exacte', async () => {
    const f = creerFetchSimule([['api.openalex.org/authors', 200, OA_AUTEURS]]);
    const c = clients.creerClientOpenAlex({ fetchImpl: f });
    const r = await c.rechercherAuteurs('Jane');
    contient(f.appels[0].url, 'https://api.openalex.org/authors?search=Jane&per-page=10');
    eq(r[0].nom, 'Jane'); eq(r[0].derniereInstitution, 'MIT');
  });

  // --- arXiv ---
  await test('arxiv : recherche — URL exacte + analyse Atom', async () => {
    const f = creerFetchSimule([['export.arxiv.org/api/query', 200, ARXIV_ATOM]]);
    const c = clients.creerClientArxiv({ fetchImpl: f, intervalleMs: 0 });
    const r = await c.rechercher('ti:deep learning', { max: 5 });
    contient(f.appels[0].url, 'https://export.arxiv.org/api/query?search_query=ti%3Adeep+learning&start=0&max_results=5&sortBy=relevance&sortOrder=descending');
    eq(r.total, 1); eq(r.articles[0].titre, 'Test Paper'); eq(r.articles[0].auteurs[0], 'Jane Doe');
    eq(r.articles[0].doi, '10.1234/test'); eq(r.articles[0].categoriePrincipale, 'cs.AI');
  });
  await test('arxiv : ID invalide → blocage ; tri invalide → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientArxiv({ fetchImpl: f, intervalleMs: 0 });
    await rejette(c.parId('nimporte'), 'PARAMETRE_INVALIDE');
    await rejette(c.rechercher('test', { tri: 'nimporte' }), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- MusicBrainz ---
  await test('musicbrainz : artistes — URL exacte + MBID', async () => {
    const f = creerFetchSimule([['musicbrainz.org/ws/2/artist', 200, MB_ARTISTES]]);
    const c = clients.creerClientMusicBrainz({ fetchImpl: f, intervalleMs: 0 });
    const r = await c.artistes('Coldplay', { limite: 2 });
    eq(f.appels[0].url, 'https://musicbrainz.org/ws/2/artist?query=Coldplay&limit=2&fmt=json');
    eq(r.artistes[0].mbid, 'mbid-1'); eq(r.artistes[0].pays, 'GB');
    eq(f.appels[0].options.headers['User-Agent'], 'OMEGA-AI/1.0 (The Fame Corporation; Fame Software)');
  });
  await test('musicbrainz : enregistrement par MBID — URL exacte + ISRC', async () => {
    const f = creerFetchSimule([['musicbrainz.org/ws/2/recording/ab197732', 200, MB_TITRE]]);
    const c = clients.creerClientMusicBrainz({ fetchImpl: f, intervalleMs: 0 });
    const r = await c.enregistrementParMbid('ab197732-20e5-4e4b-8f20-02d5b589defb');
    contient(f.appels[0].url, 'https://musicbrainz.org/ws/2/recording/ab197732-20e5-4e4b-8f20-02d5b589defb?inc=isrcs&fmt=json');
    eq(r.isrc[0], 'GBAYE0000123');
    await rejette(c.enregistrementParMbid('abc'), 'PARAMETRE_INVALIDE');
  });

  // --- iTunes Search ---
  await test('itunes-search : recherche — URL exacte + aperçu', async () => {
    const f = creerFetchSimule([['itunes.apple.com/search', 200, ITUNES]]);
    const c = clients.creerClientItunesSearch({ fetchImpl: f });
    const r = await c.rechercher('Yellow', { entite: 'song', limite: 5 });
    contient(f.appels[0].url, 'https://itunes.apple.com/search?term=Yellow&country=CA&entity=song&limit=5&lang=fr_ca');
    eq(r.resultats[0].nom, 'Yellow'); eq(r.resultats[0].apercuAudio, 'https://audio');
  });
  await test('itunes-search : entité invalide / terme vide → blocage', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientItunesSearch({ fetchImpl: f });
    await rejette(c.rechercher(''), 'PARAMETRE_MANQUANT');
    await rejette(c.rechercher('x', { entite: 'nimporte' }), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
  });

  // --- TVMaze ---
  await test('tvmaze : recherche — URL exacte + résumé nettoyé', async () => {
    const f = creerFetchSimule([['api.tvmaze.com/search/shows', 200, TV_RECHERCHE]]);
    const c = clients.creerClientTvmaze({ fetchImpl: f });
    const r = await c.rechercherSeries('Breaking Bad');
    eq(f.appels[0].url, 'https://api.tvmaze.com/search/shows?q=Breaking+Bad');
    eq(r[0].serie.nom, 'Breaking Bad'); eq(r[0].serie.resume, 'Great show.'); eq(r[0].serie.note, 9.2);
  });
  await test('tvmaze : grille — URL exacte ; id invalide → blocage', async () => {
    const f = creerFetchSimule([['api.tvmaze.com/schedule', 200, TV_GRILLE]]);
    const c = clients.creerClientTvmaze({ fetchImpl: f });
    const r = await c.grille('ca', '2026-12-08');
    eq(f.appels[0].url, 'https://api.tvmaze.com/schedule?country=CA&date=2026-12-08');
    eq(r[0].serie, 'Show');
    await rejette(c.serie('x'), 'PARAMETRE_INVALIDE');
  });

  // --- TheMealDB ---
  await test('themealdb : recherche — URL exacte + ingrédients mesurés', async () => {
    const f = creerFetchSimule([['themealdb.com/api/json/v1/1/search.php', 200, REPAS_LISTE]]);
    const c = clients.creerClientThemealdb({ fetchImpl: f });
    const r = await c.rechercher('arrabiata');
    eq(f.appels[0].url, 'https://www.themealdb.com/api/json/v1/1/search.php?s=arrabiata');
    eq(r[0].nom, 'Spicy Arrabiata Penne'); eq(r[0].ingredients[0].ingredient, 'penne'); eq(r[0].ingredients[0].mesure, '500g');
  });
  await test('themealdb : meals null → INTROUVABLE ; deux critères → blocage', async () => {
    const f = creerFetchSimule([['themealdb.com/api/json/v1/1/search.php', 200, { meals: null }]]);
    const c = clients.creerClientThemealdb({ fetchImpl: f });
    await rejette(c.rechercher('zzzzzz'), 'INTROUVABLE');
    const f2 = creerFetchSimule([]);
    const c2 = clients.creerClientThemealdb({ fetchImpl: f2 });
    await rejette(c2.filtrer({ categorie: 'Beef', cuisine: 'Italian' }), 'PARAMETRE_INVALIDE');
    eq(f2.appels.length, 0);
  });

  // --- MyMemory ---
  await test('mymemory : traduction — URL exacte + alternatives', async () => {
    const f = creerFetchSimule([['api.mymemory.translated.net/get', 200, MYMEMORY]]);
    const c = clients.creerClientMymemory({ fetchImpl: f });
    const r = await c.traduire('Hello', 'en', 'fr');
    eq(f.appels[0].url, 'https://api.mymemory.translated.net/get?q=Hello&langpair=en%7Cfr');
    eq(r.traduction, 'Bonjour'); eq(r.alternatives[0].traduction, 'Salut');
  });
  await test('mymemory : texte > 500 octets → blocage ; quota épuisé → TRADUCTION_IMPOSSIBLE', async () => {
    const f = creerFetchSimule([]);
    const c = clients.creerClientMymemory({ fetchImpl: f });
    await rejette(c.traduire('x'.repeat(600), 'en', 'fr'), 'PARAMETRE_INVALIDE');
    eq(f.appels.length, 0);
    const fQuota = creerFetchSimule([['api.mymemory.translated.net/get', 200, { responseData: { translatedText: 'QUERY LENGTH LIMIT EXCEEDED' }, responseStatus: 429, responseDetails: 'quota exceeded' }]]);
    const c2 = clients.creerClientMymemory({ fetchImpl: fQuota });
    await rejette(c2.traduire('Hello', 'en', 'fr'), 'TRADUCTION_IMPOSSIBLE');
  });

  // --- CoinGecko ---
  await test('coingecko : prix — URL exacte + variation 24 h', async () => {
    const f = creerFetchSimule([['api.coingecko.com/api/v3/simple/price', 200, COINGECKO]]);
    const c = clients.creerClientCoingecko({ fetchImpl: f });
    const r = await c.prix(['bitcoin'], ['usd'], { variation24h: true, capitalisation: true });
    eq(f.appels[0].url, 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_market_cap=true&include_24hr_change=true');
    eq(r.bitcoin.usd.prix, 67000); eq(r.bitcoin.usd.variation24h, 2.5);
  });
  await test('coingecko : avec clé démo — en-tête envoyé ; symbole au lieu d’ID → blocage', async () => {
    const f = creerFetchSimule([['api.coingecko.com/api/v3/simple/price', 200, COINGECKO]]);
    const c = clients.creerClientCoingecko({ fetchImpl: f, cleDemo: 'CLE_DEMO_TEST' });
    await c.prix('bitcoin', 'usd');
    eq(f.appels[0].options.headers['x-cg-demo-api-key'], 'CLE_DEMO_TEST');
    eq(c.avecCleDemo, true);
    await rejette(c.prix('BTC!', 'usd'), 'PARAMETRE_INVALIDE');
  });

  // --- Erreurs HTTP génériques ---
  await test('erreurs : 429 → LIMITE_ATTEINTE ; 500 → HTTP_500 ; JSON invalide → JSON_INVALIDE', async () => {
    const f429 = creerFetchErreur(429);
    const c1 = clients.creerClientHackerNews({ fetchImpl: f429 });
    await rejette(c1.article(8863), 'LIMITE_ATTEINTE');
    const f500 = creerFetchErreur(500);
    const c2 = clients.creerClientHackerNews({ fetchImpl: f500 });
    await rejette(c2.article(8863), 'HTTP_500');
    const fMauvaisJson = async () => ({ ok: true, status: 200, json: async () => { throw new Error('pas du JSON'); }, text: async () => 'texte' });
    const c3 = clients.creerClientHackerNews({ fetchImpl: fMauvaisJson });
    await rejette(c3.article(8863), 'JSON_INVALIDE');
  });

  // --- Registre ---
  await test('registre : 30 connecteurs, simplicité 1-30 unique, sites valides', async () => {
    const liste = registre.CONNECTEURS_SAVOIR;
    eq(liste.length, 30);
    const rangs = liste.map((c) => c.simplicite).sort((a, b) => a - b);
    eq(JSON.stringify(rangs), JSON.stringify(Array.from({ length: 30 }, (_, i) => i + 1)));
    const slugs16 = ['famesoftware', 'thefamecorporation', 'r3rproduction', 'stevefame', 'relay', 'omega-ai', 'marketpulse', 'business-ultimum', 'bunkers-os-zeta', 'wb1', 'famestyle', 'chikas', 'elpadredelacornus', 'kingcognacbear', 'ftn', 'xchange'];
    for (const c of liste) {
      assert.ok(slugs16.includes(c.siteSpecialiste), `${c.id} : siteSpecialiste « ${c.siteSpecialiste} » inconnu`);
      assert.ok(c.endpoints && c.endpoints.length > 0, `${c.id} : endpoints manquants`);
      assert.ok(c.activation && c.activationNiveau, `${c.id} : activation manquante`);
      const chemin = path.join(__dirname, '..', c.fichier);
      assert.ok(fs.existsSync(chemin), `${c.id} : fichier manquant ${c.fichier}`);
    }
  });
  await test('registre : répartition par site et sans-rien', async () => {
    eq(registre.listerParSite('bunkers-os-zeta').length, 16);
    eq(registre.listerParSite('business-ultimum').length, 4);
    eq(registre.listerParSite('relay').length, 4);
    eq(registre.listerParSite('marketpulse').length, 2);
    eq(registre.listerParSite('r3rproduction').length, 2);
    eq(registre.listerParSite('xchange').length, 1);
    eq(registre.listerParSite('omega-ai').length, 1);
    eq(registre.listerSansRien().length, 17);
    eq(registre.getConnecteur('nasa').activationNiveau, 'cle-gratuite-obligatoire');
    eq(registre.getConnecteur('datamuse').activationNiveau, 'cle-gratuite-future');
    eq(registre.listerParSimplicite()[0].id, 'hacker-news');
    eq(registre.listerParSimplicite()[29].id, 'ip-api');
  });
  await test('registre : aucune clé en dur dans les clients', async () => {
    const dossier = path.join(__dirname, '..', 'clients');
    // Motifs de clés secrètes en dur. « api_key= » n'y figure pas : c'est le nom
    // du paramètre d'URL de l'API NASA, dont la valeur est DEMO_KEY, la clé
    // publique de démonstration documentée par la NASA (vérifiée ci-dessous).
    const suspects = ['apiKey=', 'sk-', 'ghp_', 'x-cg-pro-api-key', 'Bearer '];
    for (const fichier of fs.readdirSync(dossier)) {
      if (!fichier.endsWith('.js')) continue;
      const contenu = fs.readFileSync(path.join(dossier, fichier), 'utf8');
      for (const motif of suspects) {
        assert.ok(!contenu.includes(motif), `${fichier} contient « ${motif} » (clé en dur suspecte)`);
      }
    }
    // Seule exception documentée : DEMO_KEY, la clé publique de démonstration de la NASA.
    const nasa = fs.readFileSync(path.join(dossier, 'nasa.js'), 'utf8');
    assert.ok(nasa.includes("CLE_DEMO = 'DEMO_KEY'"), 'nasa.js doit documenter DEMO_KEY comme clé publique de démonstration');
  });

  console.log(`\n${reussis} tests réussis, ${echoues} échoués.`);
  if (echoues > 0) {
    console.log('Échecs :', echecs.join(', '));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Erreur fatale du fichier de tests :', err);
  process.exit(1);
});
