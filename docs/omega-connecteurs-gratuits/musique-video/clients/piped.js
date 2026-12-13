// ============================================================================
// piped.js — Piped API (gratuit, sans clé, YouTube sans quota Google)
// Vérifié le 8 déc. 2026.
// Sources : github.com/TeamPiped/OpenAPI/blob/main/swagger.yaml (spécification
//   officielle), docs.piped.video, pypi.org/project/piped-api,
//   docs.platypush.tech (fév. 2025).
//
// PLAN GRATUIT :
// - Aucune clé, aucun compte pour les lectures publiques : Piped est une
//   interface alternative à YouTube (open source, AGPL) qui extrait les
//   données YouTube sans passer par l'API officielle Google — donc SANS
//   quota de 10 000 unités/jour et sans clé Google.
// - Instance officielle : https://pipedapi.kavin.rocks (d'autres instances
//   publiques existent ; ce client accepte baseUrl pour en choisir une).
// - Endpoints (spécification OpenAPI officielle) :
//   GET /search?q=...&filter=videos|channels|playlists|music_songs|...
//   GET /streams/{videoId} (infos + flux vidéo/audio)
//   GET /channel/{channelId} | /c/{name} | /user/{username}
//   GET /trending?region=CA
//   GET /playlists/{playlistId}
// - ATTENTION FIABILITÉ : les instances publiques sont parfois hors ligne
//   ou bloquées par les contre-mesures de Google (constaté fév. 2025).
//   Toujours prévoir un repli (API YouTube officielle) et la possibilité
//   de changer d'instance. Aucune limite chiffrée publiée.
// - Flux privés / abonnements : jeton d'authentification de l'instance
//   (compte Piped, optionnel, hors périmètre lecture publique).
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
} = require('./_commun');

const NOM = 'Piped';
const URL_API = 'https://pipedapi.kavin.rocks';

const FILTRES = ['all', 'videos', 'channels', 'playlists', 'music_songs', 'music_videos', 'music_albums', 'music_artists'];

/**
 * Crée un client Piped (sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {string} [options.baseUrl] - Instance Piped (défaut pipedapi.kavin.rocks).
 */
function creerClientPiped({ fetchImpl, baseUrl } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Piped : aucune fonction fetch disponible.');
  }
  const base = (baseUrl || URL_API).replace(/\/$/, '');

  async function appeler(chemin, params) {
    const url = construireUrl(`${base}${chemin}`, params);
    const reponse = await appel(url);
    const corps = await gererReponse(reponse, NOM);
    if (corps && corps.message) {
      throw new Error(`Piped : ${corps.message}`);
    }
    return corps;
  }

  return {
    nom: NOM,
    FILTRES,

    /**
     * Recherche YouTube (vidéos, chaînes, playlists, musique).
     * @param {Object} options
     * @param {string} options.q - Requête (obligatoire).
     * @param {string} [options.filter] - all | videos | channels | playlists |
     *   music_songs | music_videos | music_albums | music_artists.
     */
    async rechercher({ q, filter } = {}) {
      const f = filter === undefined ? 'all' : validerChaine(filter, 'filter');
      if (!FILTRES.includes(f)) {
        throw new Error(`Piped : filtre invalide « ${f} ». Valeurs acceptées : ${FILTRES.join(', ')}.`);
      }
      return appeler('/search', { q: validerChaine(q, 'q'), filter: f });
    },

    /** Infos + flux d'une vidéo YouTube par son ID (11 caractères). */
    async getVideo(videoId) {
      const id = validerId(videoId, 'videoId');
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) {
        throw new Error('Piped : « videoId » doit être un ID YouTube de 11 caractères.');
      }
      return appeler(`/streams/${id}`, {});
    },

    /** Infos d'une chaîne YouTube par son ID (UC...). */
    async getChaine(channelId) {
      return appeler(`/channel/${validerId(channelId, 'channelId')}`, {});
    },

    /** Infos d'une chaîne YouTube par son nom personnalisé. */
    async getChaineParNom(nom) {
      return appeler(`/c/${encodeURIComponent(validerChaine(nom, 'nom'))}`, {});
    },

    /** Vidéos tendance d'une région (code pays ISO, ex. 'CA'). */
    async getTendances({ region } = {}) {
      return appeler('/trending', {
        region: region ? validerChaine(region, 'region') : 'CA',
      });
    },

    /** Contenu d'une playlist YouTube par son ID (PL...). */
    async getPlaylist(playlistId) {
      return appeler(`/playlists/${validerId(playlistId, 'playlistId')}`, {});
    },
  };
}

module.exports = { creerClientPiped, URL_API, FILTRES };
