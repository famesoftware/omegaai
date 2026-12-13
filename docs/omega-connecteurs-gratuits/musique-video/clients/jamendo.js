// ============================================================================
// jamendo.js — Jamendo API v3.0 (gratuit, client_id gratuit, musique CC)
// Vérifié le 8 déc. 2026.
// Sources : developer.jamendo.com/v3.0 (docs officielles),
//   devportal.jamendo.com/api_terms_of_use,
//   freeapihub.com/apis/jamendo-api (nov. 2026),
//   greatapis.com (vérifié juil. 2026).
//
// PLAN GRATUIT :
// - Compte développeur gratuit sur devportal.jamendo.com -> une application
//   -> un client_id. À passer en paramètre client_id sur chaque appel.
//   (Il existe une clé de développement publique citée dans des guides, à
//   NE PAS utiliser : elle est limitée et partagée. Chaque app doit avoir
//   la sienne.)
// - Limite : jusqu'à 35 000 requêtes/mois pour les applications
//   NON COMMERCIALES. Au-delà / usage commercial : devis auprès de
//   licensing@jamendo.com. Pas de mise en cache ni d'accès hors ligne
//   (conditions d'utilisation).
// - Catalogue : ~500 000 titres d'artistes indépendants, licences Creative
//   Commons par titre (à lire champ par champ). Titres ENTIERS en streaming
//   (pas seulement 30 s) + téléchargement si audiodownload_allowed.
// - Endpoints : GET https://api.jamendo.com/v3.0/tracks/?client_id=...
//   &format=json , /artists/, /albums/, /tracks/similar, /radios/.
//   limit : défaut 10, max 200.
// - OAuth2 seulement pour les actions sur le compte d'un utilisateur.
// - Crédit artiste + Jamendo obligatoire sur chaque utilisation.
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

const NOM = 'Jamendo';
const URL_API = 'https://api.jamendo.com/v3.0';
const LIMITE_MENSUELLE = 35000; // requêtes / mois (apps non commerciales)

/**
 * Crée un client Jamendo (client_id gratuit).
 * @param {Object} options
 * @param {string} options.clientId - Client ID gratuit (devportal.jamendo.com).
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {number} [options.limiteMensuelle] - Plafond local (défaut 35000).
 */
function creerClientJamendo({ clientId, fetchImpl, limiteMensuelle } = {}) {
  validerChaine(clientId, 'clientId');
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Jamendo : aucune fonction fetch disponible.');
  }
  const plafond = limiteMensuelle === undefined ? LIMITE_MENSUELLE : limiteMensuelle;
  const gardeMois = creerGardeQuota(plafond, 30 * 24 * 60 * 60 * 1000, NOM);

  async function appeler(chemin, params) {
    gardeMois.verifier();
    const url = construireUrl(`${URL_API}${chemin}`, {
      client_id: clientId,
      format: 'json',
      ...params,
    });
    const reponse = await appel(url);
    const corps = await gererReponse(reponse, NOM);
    if (corps && corps.headers && corps.headers.status === 'failed') {
      throw new Error(`Jamendo : ${corps.headers.error_message || 'erreur inconnue.'}`);
    }
    return corps;
  }

  return {
    nom: NOM,
    LIMITE_MENSUELLE: plafond,

    /**
     * Recherche de titres (streaming intégral, licences CC).
     * @param {Object} options
     * @param {string} [options.search] - Mots-clés (titre / artiste).
     * @param {string} [options.tags] - Tags (ex. 'ambient', 'rock').
     * @param {number} [options.limit] - 1 à 200 (défaut 10).
     * @param {string} [options.order] - Ex. 'popularity_total', 'releasedate_desc'.
     */
    async rechercherTitres({ search, tags, limit, order, artistName, albumName } = {}) {
      if (!search && !tags && !artistName && !albumName) {
        throw new Error('Jamendo : fournissez au moins un critère (search, tags, artistName ou albumName).');
      }
      return appeler('/tracks/', {
        search: search ? validerChaine(search, 'search') : undefined,
        tags: tags ? validerChaine(tags, 'tags') : undefined,
        artist_name: artistName ? validerChaine(artistName, 'artistName') : undefined,
        album_name: albumName ? validerChaine(albumName, 'albumName') : undefined,
        limit: validerLimite(limit, 10, 1, 200, 'limit'),
        order: order ? validerChaine(order, 'order') : undefined,
      });
    },

    /** Titres similaires (acoustiquement proches) d'un titre Jamendo. */
    async getTitresSimilaires({ id, limit } = {}) {
      return appeler('/tracks/similar', {
        id: validerId(id, 'id'),
        limit: validerLimite(limit, 10, 1, 200, 'limit'),
      });
    },

    /** Recherche d'artistes. */
    async rechercherArtistes({ name, limit } = {}) {
      return appeler('/artists/', {
        name: validerChaine(name, 'name'),
        limit: validerLimite(limit, 10, 1, 200, 'limit'),
      });
    },

    /** Albums d'un artiste (par ID Jamendo ou par nom). */
    async getAlbumsArtiste({ artistId, artistName, limit } = {}) {
      if (!artistId && !artistName) {
        throw new Error('Jamendo : fournissez « artistId » ou « artistName ».'); 
      }
      return appeler('/albums/', {
        artist_id: artistId ? validerId(artistId, 'artistId') : undefined,
        artist_name: artistName ? validerChaine(artistName, 'artistName') : undefined,
        limit: validerLimite(limit, 10, 1, 200, 'limit'),
      });
    },

    /** Pour les tests : réinitialise le compteur mensuel local. */
    _reinitialiserGarde() { gardeMois.reset(); },
  };
}

module.exports = { creerClientJamendo, URL_API, LIMITE_MENSUELLE };
