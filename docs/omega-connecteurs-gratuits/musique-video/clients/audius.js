// ============================================================================
// audius.js — Audius API (gratuit, sans clé, streaming intégral)
// Vérifié le 8 déc. 2026.
// Sources : docs.audius.co (docs officielles), bytetools.bytevancer.com
//   (21 août 2026), cors.dev (oct. 2026), free-web-services.com (1er déc. 2026).
//
// PLAN GRATUIT :
// - Lecture SANS clé, SANS compte : chaque requête porte seulement un
//   paramètre app_name = une chaîne que VOUS inventez (ex. « OMEGA-AI »).
//   Ce n'est pas une clé à enregistrer, juste un identifiant de courtoisie.
// - Base : https://api.audius.co (ou un nœud de découverte ; la liste des
//   nœuds sains s'obtient via GET https://api.audius.co).
// - SEUL connecteur de cette liste qui diffuse des titres ENTIERS
//   (pas seulement 30 s) : /v1/tracks/{id}/stream pour les titres
//   is_streamable, hébergés par Audius avec l'accord des artistes.
// - Plan gratuit AVEC clé (optionnel, gratuite, sans carte) : 10 req/s,
//   500 000 req/mois. Sans clé : aucune limite publiée vérifiée.
// - CORS : oui — appelable depuis le navigateur.
// - Mise en ligne et actions sur un compte : clé + autorisation utilisateur.
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
} = require('./_commun');

const NOM = 'Audius';
const URL_API = 'https://api.audius.co/v1';
const APP_NAME_DEFAUT = 'OMEGA-AI';

/**
 * Crée un client Audius (lecture, sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {string} [options.appName] - Nom d'application déclaré (défaut 'OMEGA-AI').
 * @param {string} [options.baseUrl] - Hôte API (défaut api.audius.co/v1).
 */
function creerClientAudius({ fetchImpl, appName, baseUrl } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Audius : aucune fonction fetch disponible.');
  }
  const nomApp = appName || APP_NAME_DEFAUT;
  const base = (baseUrl || URL_API).replace(/\/$/, '');

  async function appeler(chemin, params) {
    const url = construireUrl(`${base}${chemin}`, { app_name: nomApp, ...params });
    const reponse = await appel(url);
    return gererReponse(reponse, NOM);
  }

  return {
    nom: NOM,

    /** Titres tendance (top 100). time : week | month | year | allTime. */
    async getTendances({ genre, time, limit, offset } = {}) {
      if (time !== undefined && !['week', 'month', 'year', 'allTime'].includes(time)) {
        throw new Error('Audius : « time » doit être week, month, year ou allTime.');
      }
      return appeler('/tracks/trending', {
        genre: genre ? validerChaine(genre, 'genre') : undefined,
        time,
        limit: limit === undefined ? undefined : validerLimite(limit, 10, 1, 100, 'limit'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
      });
    },

    /** Recherche de titres (métadonnées + streamable). */
    async rechercherTitres({ query, limit, offset, genre, sort } = {}) {
      return appeler('/tracks/search', {
        query: validerChaine(query, 'query'),
        limit: limit === undefined ? undefined : validerLimite(limit, 10, 1, 100, 'limit'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
        genre: genre ? validerChaine(genre, 'genre') : undefined,
        sort: sort ? validerChaine(sort, 'sort') : undefined,
      });
    },

    /** Détails d'un titre par ID Audius. */
    async getTitre(id) {
      return appeler(`/tracks/${validerId(id, 'id')}`, {});
    },

    /** URL de streaming intégral d'un titre (à mettre dans <audio>). */
    urlStream(id) {
      return construireUrl(`${base}/tracks/${validerId(id, 'id')}/stream`, { app_name: nomApp });
    },

    /** Recherche d'artistes (utilisateurs Audius). */
    async rechercherArtistes({ query, limit, offset } = {}) {
      return appeler('/users/search', {
        query: validerChaine(query, 'query'),
        limit: limit === undefined ? undefined : validerLimite(limit, 10, 1, 100, 'limit'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
      });
    },

    /** Détails d'un artiste par ID Audius. */
    async getArtiste(id) {
      return appeler(`/users/${validerId(id, 'id')}`, {});
    },

    /** Playlists / albums tendance. */
    async getPlaylistsTendances({ time, limit, offset } = {}) {
      if (time !== undefined && !['week', 'month', 'year', 'allTime'].includes(time)) {
        throw new Error('Audius : « time » doit être week, month, year ou allTime.');
      }
      return appeler('/playlists/trending', {
        time,
        limit: limit === undefined ? undefined : validerLimite(limit, 10, 1, 100, 'limit'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
      });
    },
  };
}

module.exports = { creerClientAudius, URL_API, APP_NAME_DEFAUT };
