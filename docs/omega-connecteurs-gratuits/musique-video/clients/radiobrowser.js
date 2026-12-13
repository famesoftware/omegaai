// ============================================================================
// radiobrowser.js — Radio Browser API (gratuit, sans clé, radios du monde)
// Vérifié le 8 déc. 2026.
// Sources : docs.radio-browser.info (docs officielles),
//   bytetools.bytevancer.com (19 août 2026),
//   endtime-instruments.org (vérifié 11 nov. 2026).
//
// PLAN GRATUIT :
// - Aucune clé, aucun compte : ~52 000 stations de radio internet (58 000
//   selon certains relevés) avec URL de flux directe jouable dans <audio>.
// - Base : https://de1.api.radio-browser.info/json (miroirs : de1, de2, nl1...
//   liste via GET https://all.api.radio-browser.info/json/servers).
// - User-Agent descriptif DEMANDÉ (appname/version) pour que le responsable
//   puisse contacter les gros utilisateurs. Pas de limite chiffrée publiée :
//   usage raisonnable.
// - CORS : Access-Control-Allow-Origin: * — appelable depuis le navigateur.
// - Chaque station : url_resolved (flux jouable), favicon, tags, pays,
//   langue, codec, bitrate, votes, clickcount, lastcheckok.
// - Astuce : hidebroken=true pour ne garder que les flux vérifiés OK.
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
} = require('./_commun');

const NOM = 'Radio Browser';
const URL_API = 'https://de1.api.radio-browser.info/json';
const USER_AGENT = 'OMEGA-AI/1.0 (https://thefamecorporation.github.io/ ; contact Fame Software)';

/**
 * Crée un client Radio Browser (sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {string} [options.baseUrl] - Miroir API (défaut de1).
 * @param {string} [options.userAgent] - User-Agent descriptif.
 */
function creerClientRadioBrowser({ fetchImpl, baseUrl, userAgent } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Radio Browser : aucune fonction fetch disponible.');
  }
  const base = (baseUrl || URL_API).replace(/\/$/, '');
  const agent = userAgent || USER_AGENT;

  async function appeler(chemin, params) {
    const url = construireUrl(`${base}${chemin}`, params);
    const reponse = await appel(url, { headers: { 'User-Agent': agent } });
    return gererReponse(reponse, NOM);
  }

  function paginer(limit, offset) {
    return {
      limit: validerLimite(limit, 10, 1, 100000, 'limit'),
      offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 1000000, 'offset'),
    };
  }

  return {
    nom: NOM,

    /**
     * Recherche de stations (nom, tag, pays, langue, codec...).
     * @param {Object} options
     * @param {string} [options.name] - Nom de station.
     * @param {string} [options.tag] - Genre/tag (ex. 'jazz', 'rock').
     * @param {string} [options.countrycode] - Code pays ISO (ex. 'CA', 'FR').
     * @param {string} [options.language] - Langue (ex. 'french').
     * @param {boolean} [options.hidebroken] - Ne garder que les flux vérifiés (défaut true).
     */
    async rechercherStations({ name, tag, countrycode, language, codec, limit, offset, hidebroken } = {}) {
      if (!name && !tag && !countrycode && !language && !codec) {
        throw new Error('Radio Browser : fournissez au moins un critère (name, tag, countrycode, language ou codec).');
      }
      return appeler('/stations/search', {
        name: name ? validerChaine(name, 'name') : undefined,
        tag: tag ? validerChaine(tag, 'tag') : undefined,
        countrycode: countrycode ? validerChaine(countrycode, 'countrycode') : undefined,
        language: language ? validerChaine(language, 'language') : undefined,
        codec: codec ? validerChaine(codec, 'codec') : undefined,
        hidebroken: hidebroken === undefined ? true : Boolean(hidebroken),
        order: 'clickcount',
        reverse: true,
        ...paginer(limit, offset),
      });
    },

    /** Stations d'un pays (code ISO alpha-2, ex. 'CA'). */
    async getStationsPays(code, { limit, offset } = {}) {
      return appeler(`/stations/bycountrycodeexact/${validerChaine(code, 'code')}`, paginer(limit, offset));
    },

    /** Stations d'un tag/genre (ex. 'jazz'). */
    async getStationsTag(tag, { limit, offset } = {}) {
      return appeler(`/stations/bytag/${encodeURIComponent(validerChaine(tag, 'tag'))}`, paginer(limit, offset));
    },

    /** Stations les plus votées (top N). */
    async getTopVotees(count) {
      const n = validerLimite(count, 10, 1, 1000, 'count');
      return appeler(`/stations/topvote/${n}`, {});
    },

    /** Une station par son UUID. */
    async getStation(uuid) {
      return appeler(`/stations/byuuid/${validerId(uuid, 'uuid')}`, {});
    },

    /** Liste des pays avec nombre de stations. */
    async getPays({ limit } = {}) {
      return appeler('/countries', { limit: validerLimite(limit, 50, 1, 1000, 'limit') });
    },

    /** Liste des tags/genres avec nombre de stations. */
    async getTags({ limit } = {}) {
      return appeler('/tags', { limit: validerLimite(limit, 50, 1, 1000, 'limit') });
    },

    /** Statistiques de l'annuaire (nombre de stations, tags, langues...). */
    async getStats() {
      return appeler('/stats', {});
    },

    /** Liste des serveurs miroirs (pour choisir un miroir sain). */
    async getServeurs() {
      return appeler('/servers', {});
    },
  };
}

module.exports = { creerClientRadioBrowser, URL_API, USER_AGENT };
