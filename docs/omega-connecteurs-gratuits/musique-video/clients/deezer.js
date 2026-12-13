// ============================================================================
// deezer.js — Deezer API publique (gratuite, sans clé)
// Vérifié le 8 déc. 2026.
// Sources : developers.deezer.com/api (docs officielles), cors.dev/guides/
//   deezer-api-cors (vérifié oct. 2026), bytetools.bytevancer.com (19 août 2026),
//   freeapi.watch/free-music-apis/ (nov. 2026).
//
// PLAN GRATUIT :
// - Données publiques SANS clé, SANS compte, SANS inscription :
//   recherche, artistes, albums, titres, classements, genres, radio.
//   Base : https://api.deezer.com
// - Limite : ~50 requêtes / 5 secondes par IP (support développeur Deezer).
//   Dépassement : HTTP 200 avec { error: { code: 4, message: "Quota limit exceeded" } }.
//   Ce client bloque localement au-delà de 50 appels / 5 s.
// - Chaque titre inclut un extrait MP3 de 30 s (champ preview, 128 kbps)
//   + pochettes jusqu'à 1000 px (cover_xl) + BPM, ISRC, contributeurs.
// - ATTENTION NAVIGATEUR : api.deezer.com n'envoie PAS d'en-tête CORS
//   (Access-Control-Allow-Origin absent) : fetch() direct depuis une page web
//   est bloqué. Solutions : appel côté serveur (backend Kit1, recommandé),
//   JSONP (&output=jsonp), ou proxy. Les extraits MP3 (CDN dzcdn.net),
//   eux, se lisent directement dans <audio>.
// - Seules les données utilisateur (playlists perso, favoris, /user/me)
//   exigent OAuth. Hors périmètre lecture publique d'OMEGA AI.
// - Pas de plan payant pour l'API publique : elle est gratuite, point.
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
  creerGardeQuota,
} = require('./_commun');

const NOM = 'Deezer';
const URL_API = 'https://api.deezer.com';
const LIMITE_APPELS = 50; // requêtes
const LIMITE_FENETRE_MS = 5000; // par 5 secondes

/**
 * Crée un client Deezer (données publiques, sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 */
function creerClientDeezer({ fetchImpl } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Deezer : aucune fonction fetch disponible.');
  }
  const garde = creerGardeQuota(LIMITE_APPELS, LIMITE_FENETRE_MS, NOM);

  async function appeler(chemin, params) {
    garde.verifier();
    const url = construireUrl(`${URL_API}${chemin}`, params);
    const reponse = await appel(url);
    const corps = await gererReponse(reponse, NOM);
    // Deezer renvoie ses erreurs en HTTP 200 : { error: { type, message, code } }
    if (corps && corps.error) {
      const code = corps.error.code;
      if (code === 4) {
        throw new Error('Deezer : quota dépassé (50 requêtes / 5 s). Attendez avant de réessayer.');
      }
      throw new Error(`Deezer : erreur ${code || ''} — ${corps.error.message || 'erreur inconnue.'}`);
    }
    return corps;
  }

  return {
    nom: NOM,
    LIMITE_APPELS,
    LIMITE_FENETRE_MS,

    /**
     * Recherche titres (avec extraits 30 s + pochettes).
     * @param {Object} options
     * @param {string} options.q - Requête (obligatoire).
     * @param {number} [options.limit] - 1 à 100 (défaut 25, API Deezer).
     * @param {string} [options.order] - RANKING | TRACK_ASC | TRACK_DESC | ARTIST_ASC | ...
     */
    async rechercherTitres({ q, limit, order } = {}) {
      return appeler('/search', {
        q: validerChaine(q, 'q'),
        limit: validerLimite(limit, 10, 1, 100, 'limit'),
        order: order ? validerChaine(order, 'order') : undefined,
      });
    },

    /** Recherche d'artistes. */
    async rechercherArtistes({ q, limit } = {}) {
      return appeler('/search/artist', {
        q: validerChaine(q, 'q'),
        limit: validerLimite(limit, 10, 1, 100, 'limit'),
      });
    },

    /** Recherche d'albums. */
    async rechercherAlbums({ q, limit } = {}) {
      return appeler('/search/album', {
        q: validerChaine(q, 'q'),
        limit: validerLimite(limit, 10, 1, 100, 'limit'),
      });
    },

    /** Détails d'un titre : ISRC, BPM, contributeurs, extrait 30 s, pochette. */
    async getTitre(id) {
      return appeler(`/track/${validerId(id, 'id')}`, {});
    },

    /** Détails d'un artiste. */
    async getArtiste(id) {
      return appeler(`/artist/${validerId(id, 'id')}`, {});
    },

    /** Titres les plus populaires d'un artiste (max 50). */
    async getTopArtiste(id, { limit } = {}) {
      return appeler(`/artist/${validerId(id, 'id')}/top`, {
        limit: validerLimite(limit, 10, 1, 50, 'limit'),
      });
    },

    /** Détails d'un album (+ liste des titres dans la réponse). */
    async getAlbum(id) {
      return appeler(`/album/${validerId(id, 'id')}`, {});
    },

    /** Classement mondial des titres (chart/0). */
    async getClassement({ limit } = {}) {
      return appeler('/chart/0/tracks', {
        limit: validerLimite(limit, 10, 1, 100, 'limit'),
      });
    },

    /** Pour les tests : réinitialise le garde-fou 50 appels / 5 s. */
    _reinitialiserGarde() { garde.reset(); },
  };
}

module.exports = { creerClientDeezer, URL_API, LIMITE_APPELS, LIMITE_FENETRE_MS };
