// ============================================================================
// dailymotion.js — Dailymotion API (gratuit, sans clé, vidéo publique)
// Vérifié le 8 déc. 2026.
// Sources : developers.dailymotion.com/api (docs officielles),
//   bytetools.bytevancer.com (20 août 2026),
//   free-web-services.com (vérifié 6 déc. 2026).
//
// PLAN GRATUIT :
// - Lectures publiques SANS clé, SANS compte : recherche vidéo, métadonnées,
//   chaînes, playlists. Base : https://api.dailymotion.com
// - Modèle « fields » : par défaut, chaque vidéo ne renvoie que 4 champs
//   (id, title, channel, owner). TOUJOURS préciser fields= pour obtenir
//   durée, vues, vignette, URL d'intégration, etc.
// - Limite : environ 100 requêtes / 10 secondes par IP en anonyme
//   (chiffre rapporté ; les docs officielles disent « throttled, soyez
//   polis »). Les applications OAuth obtiennent des limites plus élevées.
// - total plafonné à 1 000 sur /videos (ce n'est pas le vrai total).
// - CORS : oui — appelable depuis le navigateur.
// - Mise en ligne et données utilisateur : OAuth 2.0 (compte Dailymotion
//   + application enregistrée sur developer.dailymotion.com).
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

const NOM = 'Dailymotion';
const URL_API = 'https://api.dailymotion.com';
const LIMITE_APPELS = 100; // requêtes
const LIMITE_FENETRE_MS = 10000; // par 10 secondes (anonyme)
const CHAMPS_DEFAUT = 'id,title,duration,views_total,thumbnail_url,url,owner.screenname,created_time';

/**
 * Crée un client Dailymotion (lecture publique, sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {number} [options.limiteAppels] - Plafond local (défaut 100 / 10 s).
 */
function creerClientDailymotion({ fetchImpl, limiteAppels } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Dailymotion : aucune fonction fetch disponible.');
  }
  const plafond = limiteAppels === undefined ? LIMITE_APPELS : limiteAppels;
  const garde = creerGardeQuota(plafond, LIMITE_FENETRE_MS, NOM);

  async function appeler(chemin, params) {
    garde.verifier();
    const url = construireUrl(`${URL_API}${chemin}`, params);
    const reponse = await appel(url);
    const corps = await gererReponse(reponse, NOM);
    if (corps && corps.error) {
      throw new Error(`Dailymotion : ${corps.error.message || corps.error.code || 'erreur inconnue.'}`);
    }
    return corps;
  }

  return {
    nom: NOM,
    LIMITE_APPELS: plafond,
    CHAMPS_DEFAUT,

    /**
     * Recherche de vidéos publiques.
     * @param {Object} options
     * @param {string} [options.search] - Mots-clés.
     * @param {string} [options.fields] - Champs à retourner (défaut : liste utile).
     * @param {number} [options.limit] - 1 à 100 (défaut 10).
     * @param {string} [options.sort] - Ex. 'visited', 'recent', 'rated'.
     * @param {string} [options.channel] - Chaîne/catégorie (ex. 'music').
     */
    async rechercherVideos({ search, fields, limit, sort, channel } = {}) {
      return appeler('/videos', {
        search: search ? validerChaine(search, 'search') : undefined,
        fields: fields ? validerChaine(fields, 'fields') : CHAMPS_DEFAUT,
        limit: validerLimite(limit, 10, 1, 100, 'limit'),
        sort: sort ? validerChaine(sort, 'sort') : undefined,
        channel: channel ? validerChaine(channel, 'channel') : undefined,
      });
    },

    /** Détails d'une vidéo par ID Dailymotion. */
    async getVideo(id, { fields } = {}) {
      return appeler(`/video/${validerId(id, 'id')}`, {
        fields: fields ? validerChaine(fields, 'fields') : CHAMPS_DEFAUT,
      });
    },

    /** Vidéos d'une playlist par ID. */
    async getVideosPlaylist(id, { fields, limit, page } = {}) {
      return appeler(`/playlist/${validerId(id, 'id')}/videos`, {
        fields: fields ? validerChaine(fields, 'fields') : CHAMPS_DEFAUT,
        limit: validerLimite(limit, 10, 1, 100, 'limit'),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 100000, 'page'),
      });
    },

    /** Détails d'une playlist par ID. */
    async getPlaylist(id, { fields } = {}) {
      return appeler(`/playlist/${validerId(id, 'id')}`, {
        fields: fields ? validerChaine(fields, 'fields') : 'id,name,description,owner.screenname',
      });
    },

    /** Les 17 chaînes/catégories Dailymotion (music, news, sport...). */
    async getChaines({ fields, limit } = {}) {
      return appeler('/channels', {
        fields: fields ? validerChaine(fields, 'fields') : 'id,name,description',
        limit: validerLimite(limit, 20, 1, 100, 'limit'),
      });
    },

    /** Détails d'un utilisateur / d'une chaîne d'utilisateur. */
    async getUtilisateur(id, { fields } = {}) {
      return appeler(`/user/${validerId(id, 'id')}`, {
        fields: fields ? validerChaine(fields, 'fields') : 'id,screenname,avatar_120_url,url',
      });
    },

    /** Pour les tests : réinitialise le garde-fou de débit. */
    _reinitialiserGarde() { garde.reset(); },
  };
}

module.exports = { creerClientDailymotion, URL_API, LIMITE_APPELS, LIMITE_FENETRE_MS, CHAMPS_DEFAUT };
