// ============================================================================
// genius.js — Genius API (jeton gratuit, compte gratuit)
// Vérifié le 8 déc. 2026.
// Sources : docs.genius.com (docs officielles), publicapis.io/genius-api,
//   openpublicapis.com/api/genius, melaniewalsh.github.io (guide Genius API).
//
// PLAN GRATUIT :
// - Compte Genius gratuit -> genius.com/api-clients -> « New API Client »
//   -> « Generate Access Token » = Client Access Token (jeton Bearer).
//   Aucune carte, aucun frais. Suffit pour la lecture (recherche, titres,
//   artistes, annotations).
// - Auth : en-tête Authorization: Bearer <jeton> sur chaque appel.
//   (Le flux OAuth 2.0 complet avec Client ID/Secret n'est nécessaire que
//   pour les actions liées à un utilisateur.)
// - Endpoints : GET https://api.genius.com/search?q=... ,
//   /songs/{id}, /artists/{id}, /artists/{id}/songs, /annotations/{id}.
// - LIMITE IMPORTANTE : l'API officielle NE RENVOIE PAS le texte des paroles
//   (restrictions légales). Elle renvoie les métadonnées du titre et l'URL
//   de la page Genius où lire les paroles annotées. Le texte intégral ne
//   s'obtient que par extraction de la page web (hors API, à éviter).
// - Aucune limite de débit publiée trouvée au 8 déc. 2026 : rester raisonnable
//   (cache + pas de rafales) et surveiller les HTTP 429.
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
} = require('./_commun');

const NOM = 'Genius';
const URL_API = 'https://api.genius.com';

/**
 * Crée un client Genius.
 * @param {Object} options
 * @param {string} options.accessToken - Client Access Token gratuit (genius.com/api-clients).
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 */
function creerClientGenius({ accessToken, fetchImpl } = {}) {
  validerChaine(accessToken, 'accessToken');
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Genius : aucune fonction fetch disponible.');
  }

  async function appeler(chemin, params) {
    const url = construireUrl(`${URL_API}${chemin}`, params);
    const reponse = await appel(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const corps = await gererReponse(reponse, NOM);
    // L'API enveloppe ses réponses : { meta: { status: 200 }, response: {...} }
    if (corps && corps.meta && corps.meta.status && corps.meta.status !== 200) {
      throw new Error(`Genius : erreur ${corps.meta.status} — ${corps.meta.message || 'erreur inconnue.'}`);
    }
    return corps;
  }

  return {
    nom: NOM,

    /**
     * Recherche titres / artistes. Renvoie des « hits » avec métadonnées et
     * URL de la page Genius (pas le texte des paroles — restriction légale).
     */
    async rechercher({ q, perPage, page } = {}) {
      return appeler('/search', {
        q: validerChaine(q, 'q'),
        per_page: perPage === undefined ? undefined : validerLimite(perPage, 10, 1, 50, 'perPage'),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 1000, 'page'),
      });
    },

    /** Détails d'un titre par ID Genius (métadonnées + URL page paroles). */
    async getTitre(id) {
      return appeler(`/songs/${validerId(id, 'id')}`, {});
    },

    /** Détails d'un artiste par ID Genius. */
    async getArtiste(id) {
      return appeler(`/artists/${validerId(id, 'id')}`, {});
    },

    /** Titres d'un artiste (triés par popularité). */
    async getTitresArtiste(id, { perPage, page, sort } = {}) {
      return appeler(`/artists/${validerId(id, 'id')}/songs`, {
        per_page: perPage === undefined ? undefined : validerLimite(perPage, 10, 1, 50, 'perPage'),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 1000, 'page'),
        sort: sort ? validerChaine(sort, 'sort') : undefined,
      });
    },

    /** Une annotation par ID (explication d'un passage, pas les paroles). */
    async getAnnotation(id) {
      return appeler(`/annotations/${validerId(id, 'id')}`, {});
    },
  };
}

module.exports = { creerClientGenius, URL_API };
