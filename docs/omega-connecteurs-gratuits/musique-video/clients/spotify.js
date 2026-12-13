// ============================================================================
// spotify.js — Spotify Web API (plan gratuit, Client Credentials)
// Vérifié le 8 déc. 2026.
// Sources : developer.spotify.com/documentation/web-api (docs officielles),
//   dev.to/0012303 (mars 2026), freeapihub.com/apis/spotify-web-api,
//   activepieces.com/blog/spotify-web-api-free-access-modes-scopes-limits
//
// PLAN GRATUIT — ce qui est VRAI :
// - L'API elle-même est gratuite (aucun frais par appel, aucun quota journalier
//   publié). Limite de débit : fenêtre glissante non publiée (~180 req/min
//   selon les guides) ; dépassement -> HTTP 429 avec en-tête Retry-After.
// - Client Credentials (serveur à serveur, sans connexion utilisateur) :
//   recherche titres/artistes/albums/playlists, métadonnées publiques,
//   extraits audio de 30 s (champ preview_url).
// - Jeton valable 1 h (3 600 s), à renouveler côté serveur.
// - NOUVELLES RESTRICTIONS (resserrées en fév. 2026) :
//   * Le compte propriétaire de l'application DOIT avoir Spotify Premium.
//   * Mode développement : 5 utilisateurs autorisés maximum (liste blanche).
//   * Endpoints RETIRÉS pour les nouvelles applis en mode dev : nouveautés,
//     top titres d'un artiste, marchés disponibles, recherche par lots de
//     titres, profils d'autres utilisateurs, label d'un album, nombre
//     d'abonnés / popularité d'un artiste.
//   * Recommandations et audio-features DÉPRÉCIÉS pour les nouvelles applis
//     depuis le 27 nov. 2024.
// - CE QUI EXIGE Premium / un compte utilisateur (Authorization Code + PKCE) :
//   lecture complète d'un titre (l'API Web ne donne que l'extrait 30 s),
//   contrôle de lecture, playlists personnelles, bibliothèque de l'utilisateur.
//   La lecture complète exige en plus le SDK Spotify, pas l'API Web.
// - Mode « Extended Quota » (sans plafond d'utilisateurs) : sur demande
//   seulement, pour une entreprise établie avec un service lancé et une
//   large base d'utilisateurs mensuels.
// - Le Client Secret ne doit JAMAIS être dans le navigateur : échange du
//   jeton côté serveur (backend Kit1) uniquement.
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
} = require('./_commun');

const NOM = 'Spotify';
const URL_JETON = 'https://accounts.spotify.com/api/token';
const URL_API = 'https://api.spotify.com/v1';

/**
 * Crée un client Spotify (Client Credentials).
 * @param {Object} options
 * @param {string} options.clientId - Client ID (dashboard developer.spotify.com).
 * @param {string} options.clientSecret - Client Secret (SERVEURS UNIQUEMENT).
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 */
function creerClientSpotify({ clientId, clientSecret, fetchImpl } = {}) {
  validerChaine(clientId, 'clientId');
  validerChaine(clientSecret, 'clientSecret');
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Spotify : aucune fonction fetch disponible.');
  }

  let jeton = null;
  let jetonExpireA = 0; // horodatage ms

  async function obtenirJeton() {
    if (jeton && Date.now() < jetonExpireA - 60000) return jeton; // marge 60 s
    const identifiants = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const reponse = await appel(URL_JETON, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${identifiants}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    const corps = await gererReponse(reponse, NOM);
    if (!corps || !corps.access_token) {
      throw new Error('Spotify : le serveur n’a pas renvoyé de jeton d’accès.');
    }
    jeton = corps.access_token;
    jetonExpireA = Date.now() + (Number(corps.expires_in) || 3600) * 1000;
    return jeton;
  }

  async function appelerApi(chemin, params) {
    const token = await obtenirJeton();
    const url = construireUrl(`${URL_API}${chemin}`, params);
    const reponse = await appel(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return gererReponse(reponse, NOM);
  }

  const TYPES_RECHERCHE = ['track', 'artist', 'album', 'playlist', 'show', 'episode', 'audiobook'];

  return {
    nom: NOM,

    /**
     * Recherche dans le catalogue public.
     * @param {Object} options
     * @param {string} options.q - Requête (obligatoire).
     * @param {string[]} [options.types] - Types parmi track/artist/album/playlist/...
     * @param {number} [options.limit] - 1 à 50 (défaut 10).
     * @param {string} [options.market] - Code pays ISO (ex. 'CA', 'FR').
     */
    async rechercher({ q, types, limit, market } = {}) {
      const requete = validerChaine(q, 'q');
      const listeTypes = Array.isArray(types) && types.length > 0 ? types : ['track', 'artist', 'album'];
      for (const t of listeTypes) {
        if (!TYPES_RECHERCHE.includes(t)) {
          throw new Error(`Spotify : type de recherche invalide « ${t} ». Types acceptés : ${TYPES_RECHERCHE.join(', ')}.`);
        }
      }
      return appelerApi('/search', {
        q: requete,
        type: listeTypes.join(','),
        limit: validerLimite(limit, 10, 1, 50, 'limit'),
        market: market ? validerChaine(market, 'market') : undefined,
      });
    },

    /** Détails publics d'un titre (métadonnées + extrait 30 s, pas la lecture complète). */
    async getTitre(id) {
      return appelerApi(`/tracks/${validerId(id, 'id')}`, {});
    },

    /** Détails publics d'un artiste (sans nombre d'abonnés / popularité en mode dev). */
    async getArtiste(id) {
      return appelerApi(`/artists/${validerId(id, 'id')}`, {});
    },

    /** Détails publics d'un album (sans label en mode dev). */
    async getAlbum(id) {
      return appelerApi(`/albums/${validerId(id, 'id')}`, {});
    },

    /** Albums d'un artiste (discographie publique). */
    async getAlbumsArtiste(id, { limit } = {}) {
      return appelerApi(`/artists/${validerId(id, 'id')}/albums`, {
        limit: validerLimite(limit, 10, 1, 50, 'limit'),
      });
    },

    /** Pour les tests : oublie le jeton mis en cache. */
    _oublierJeton() { jeton = null; jetonExpireA = 0; },
  };
}

module.exports = { creerClientSpotify, URL_JETON, URL_API };
