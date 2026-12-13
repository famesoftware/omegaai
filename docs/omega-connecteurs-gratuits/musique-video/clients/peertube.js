// ============================================================================
// peertube.js — PeerTube / SepiaSearch (gratuit, sans clé, vidéo fédérée)
// Vérifié le 8 déc. 2026.
// Sources : docs.joinpeertube.org/api-rest-reference.html (docs officielles),
//   bytetools.bytevancer.com (20 août 2026),
//   docs.searxng.org (moteur peertube, require_api_key: False).
//
// PLAN GRATUIT :
// - Aucune clé, aucun compte : SepiaSearch indexe les vidéos de milliers
//   d'instances PeerTube indépendantes (fédérées, open source).
// - Base : https://sepiasearch.org/api/v1/search
//   GET /videos?search=...&count=10 — aussi /video-channels et /video-playlists.
// - Chaque instance PeerTube expose la MÊME API à son propre domaine
//   (ex. https://peer.tube/api/v1/search/videos) : ce client accepte
//   baseUrl pour cibler une instance précise.
// - Pagination : start / count (max 100), pas de paramètre page.
// - CORS : oui — appelable depuis le navigateur.
// - Aucune limite chiffrée publiée : usage raisonnable.
// - Mise en ligne / compte : OAuth2 par instance (hors périmètre lecture).
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  construireUrl,
  gererReponse,
} = require('./_commun');

const NOM = 'PeerTube';
const URL_API = 'https://sepiasearch.org/api/v1/search';

/**
 * Crée un client PeerTube / SepiaSearch (sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {string} [options.baseUrl] - Base de recherche (défaut SepiaSearch ;
 *   ex. 'https://peer.tube/api/v1/search' pour une instance précise).
 */
function creerClientPeerTube({ fetchImpl, baseUrl } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('PeerTube : aucune fonction fetch disponible.');
  }
  const base = (baseUrl || URL_API).replace(/\/$/, '');

  async function appeler(chemin, params) {
    const url = construireUrl(`${base}${chemin}`, params);
    const reponse = await appel(url);
    return gererReponse(reponse, NOM);
  }

  function paginer(count, start) {
    return {
      count: validerLimite(count, 10, 1, 100, 'count'),
      start: start === undefined ? undefined : validerLimite(start, 0, 0, 1000000, 'start'),
    };
  }

  return {
    nom: NOM,

    /**
     * Recherche de vidéos dans tout le réseau fédéré PeerTube.
     * @param {Object} options
     * @param {string} options.search - Mots-clés (obligatoire).
     * @param {number} [options.count] - 1 à 100 (défaut 10).
     * @param {number} [options.start] - Décalage (défaut 0).
     * @param {string} [options.sort] - Ex. '-publishedAt', '-views', '-match'.
     * @param {string} [options.nsfw] - 'false' | 'true' | 'both'.
     * @param {string} [options.licence] - Ex. '4' (CC BY), voir docs PeerTube.
     */
    async rechercherVideos({ search, count, start, sort, nsfw, licence } = {}) {
      return appeler('/videos', {
        search: validerChaine(search, 'search'),
        sort: sort ? validerChaine(sort, 'sort') : undefined,
        nsfw: nsfw ? validerChaine(nsfw, 'nsfw') : undefined,
        licence: licence ? validerChaine(licence, 'licence') : undefined,
        ...paginer(count, start),
      });
    },

    /** Recherche de chaînes vidéo. */
    async rechercherChaines({ search, count, start } = {}) {
      return appeler('/video-channels', {
        search: validerChaine(search, 'search'),
        ...paginer(count, start),
      });
    },

    /** Recherche de playlists vidéo. */
    async rechercherPlaylists({ search, count, start } = {}) {
      return appeler('/video-playlists', {
        search: validerChaine(search, 'search'),
        ...paginer(count, start),
      });
    },
  };
}

module.exports = { creerClientPeerTube, URL_API };
