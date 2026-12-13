/**
 * clients/index.js — Point d'entrée unique des connecteurs OMEGA AI
 * (catégorie recherche, savoir, actualités & utilitaires).
 * Usage Node : const { creerClientWikipedia, ... } = require('./clients/index.js');
 * Chaque fabrique accepte { fetchImpl } (injectable pour les tests) et,
 * selon le connecteur, des options serveur (courriel polite pool, clé
 * gratuite) — jamais de clé en dur dans ce dossier.
 */

'use strict';

const { ErreurConnecteur } = require('./_http.js');
const { creerClientOpenMeteo, libelleMeteo } = require('./open-meteo.js');
const { creerClientWikipedia } = require('./wikipedia.js');
const { creerClientOpenLibrary } = require('./open-library.js');
const { creerClientDictionnaire } = require('./dictionnaire.js');
const { creerClientRestCountries } = require('./rest-countries.js');
const { creerClientHackerNews } = require('./hacker-news.js');
const { creerClientFrankfurter } = require('./frankfurter.js');
const { creerClientNominatim } = require('./nominatim.js');
const { creerClientGoogleBooks } = require('./google-books.js');
const { creerClientNasa } = require('./nasa.js');
const { creerClientDatamuse } = require('./datamuse.js');
const { creerClientNombres } = require('./nombres.js');
const { creerClientOpenTriviaDb } = require('./open-trivia-db.js');
const { creerClientNagerDate } = require('./nager-date.js');
const { creerClientWorldTimeApi } = require('./worldtimeapi.js');
const { creerClientSunriseSunset } = require('./sunrise-sunset.js');
const { creerClientOpenNotify } = require('./open-notify.js');
const { creerClientIpApi } = require('./ip-api.js');
const { creerClientGdelt } = require('./gdelt.js');
const { creerClientSpaceflightNews } = require('./spaceflight-news.js');
const { creerClientWayback } = require('./wayback.js');
const { creerClientCrossref } = require('./crossref.js');
const { creerClientOpenAlex } = require('./openalex.js');
const { creerClientArxiv } = require('./arxiv.js');
const { creerClientMusicBrainz } = require('./musicbrainz.js');
const { creerClientItunesSearch } = require('./itunes-search.js');
const { creerClientTvmaze } = require('./tvmaze.js');
const { creerClientThemealdb } = require('./themealdb.js');
const { creerClientMymemory } = require('./mymemory.js');
const { creerClientCoingecko } = require('./coingecko.js');

module.exports = {
  ErreurConnecteur,
  libelleMeteo,
  creerClientOpenMeteo,
  creerClientWikipedia,
  creerClientOpenLibrary,
  creerClientDictionnaire,
  creerClientRestCountries,
  creerClientHackerNews,
  creerClientFrankfurter,
  creerClientNominatim,
  creerClientGoogleBooks,
  creerClientNasa,
  creerClientDatamuse,
  creerClientNombres,
  creerClientOpenTriviaDb,
  creerClientNagerDate,
  creerClientWorldTimeApi,
  creerClientSunriseSunset,
  creerClientOpenNotify,
  creerClientIpApi,
  creerClientGdelt,
  creerClientSpaceflightNews,
  creerClientWayback,
  creerClientCrossref,
  creerClientOpenAlex,
  creerClientArxiv,
  creerClientMusicBrainz,
  creerClientItunesSearch,
  creerClientTvmaze,
  creerClientThemealdb,
  creerClientMymemory,
  creerClientCoingecko,
};
