// ============================================================================
// freesound.js — Freesound APIv2 (gratuit, clé gratuite, effets sonores)
// Vérifié le 8 déc. 2026.
// Sources : freesound.org/docs/api/overview.html (docs officielles),
//   agentgid.com (oct. 2026), greatapis.com (vérifié juil. 2026).
//
// PLAN GRATUIT :
// - Compte Freesound gratuit -> demande de credential sur
//   freesound.org/apiv2/apply -> clé API gratuite. À passer en paramètre
//   token sur chaque appel (ex. /apiv2/search/text/?query=piano&token=...).
// - Limites (docs officielles) : 60 requêtes/min et 2 000 requêtes/jour
//   pour les endpoints standards. Téléchargements / écriture (mise en ligne,
//   commentaire, note) : 30 req/min et 500 req/jour.
//   Dépassement : HTTP 429 avec champ detail.
// - Téléchargement en qualité originale : OAuth2 requis. Les APERÇUS
//   (previews) se téléchargent avec la clé seule.
// - Chaque son porte sa licence (CC0, CC BY, CC BY-NC...) : attribution
//   requise selon le son. Usage non commercial par défaut ; usage commercial
//   = accord de licence séparé.
// - La clé doit rester secrète et CÔTÉ SERVEUR (jamais dans le navigateur
//   ni dans un dépôt public).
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

const NOM = 'Freesound';
const URL_API = 'https://freesound.org/apiv2';
const LIMITE_MIN = 60; // requêtes / minute
const LIMITE_JOUR = 2000; // requêtes / jour

/**
 * Crée un client Freesound (clé gratuite).
 * @param {Object} options
 * @param {string} options.apiKey - Clé API gratuite (freesound.org/apiv2/apply).
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {number} [options.limiteMin] - Plafond local / min (défaut 60).
 * @param {number} [options.limiteJour] - Plafond local / jour (défaut 2000).
 */
function creerClientFreesound({ apiKey, fetchImpl, limiteMin, limiteJour } = {}) {
  validerChaine(apiKey, 'apiKey');
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Freesound : aucune fonction fetch disponible.');
  }
  const plafondMin = limiteMin === undefined ? LIMITE_MIN : limiteMin;
  const plafondJour = limiteJour === undefined ? LIMITE_JOUR : limiteJour;
  const gardeMin = creerGardeQuota(plafondMin, 60 * 1000, NOM);
  const gardeJour = creerGardeQuota(plafondJour, 24 * 60 * 60 * 1000, NOM);

  async function appeler(chemin, params) {
    gardeMin.verifier();
    gardeJour.verifier();
    const url = construireUrl(`${URL_API}${chemin}`, { token: apiKey, ...params });
    const reponse = await appel(url);
    return gererReponse(reponse, NOM);
  }

  return {
    nom: NOM,
    LIMITE_MIN: plafondMin,
    LIMITE_JOUR: plafondJour,

    /**
     * Recherche textuelle de sons (effets, ambiances, samples).
     * @param {Object} options
     * @param {string} options.query - Mots-clés (obligatoire).
     * @param {number} [options.pageSize] - 1 à 150 (défaut 15).
     * @param {string} [options.filter] - Filtre, ex. 'license:"Creative Commons 0"'.
     * @param {string} [options.sort] - Ex. 'score', 'downloads_desc', 'rating_desc'.
     * @param {string} [options.fields] - Champs à retourner.
     */
    async rechercherSons({ query, pageSize, filter, sort, fields } = {}) {
      return appeler('/search/text/', {
        query: validerChaine(query, 'query'),
        page_size: validerLimite(pageSize, 15, 1, 150, 'pageSize'),
        filter: filter ? validerChaine(filter, 'filter') : undefined,
        sort: sort ? validerChaine(sort, 'sort') : undefined,
        fields: fields ? validerChaine(fields, 'fields') : 'id,name,username,license,previews,duration',
      });
    },

    /** Détails d'un son par ID (licence, aperçus, tags, analyse). */
    async getSon(id) {
      return appeler(`/sounds/${validerId(id, 'id')}/`, {});
    },

    /** Sons similaires (analyse audio) à un son. */
    async getSonsSimilaires(id, { pageSize } = {}) {
      return appeler(`/sounds/${validerId(id, 'id')}/similar/`, {
        page_size: validerLimite(pageSize, 15, 1, 150, 'pageSize'),
      });
    },

    /** Analyse audio d'un son (descripteurs). */
    async getAnalyse(id) {
      return appeler(`/sounds/${validerId(id, 'id')}/analysis/`, {});
    },

    /** Pour les tests : réinitialise les compteurs locaux. */
    _reinitialiserGardes() { gardeMin.reset(); gardeJour.reset(); },
  };
}

module.exports = { creerClientFreesound, URL_API, LIMITE_MIN, LIMITE_JOUR };
