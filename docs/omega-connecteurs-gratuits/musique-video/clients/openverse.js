// ============================================================================
// openverse.js — Openverse API (gratuit, sans clé, médias libres de droits)
// Vérifié le 8 déc. 2026.
// Sources : api.openverse.org (docs officielles), agentapilist.com (vérifié
//   31 oct. 2026), endtime-instruments.org (vérifié 11 nov. 2026).
//
// PLAN GRATUIT :
// - Aucune clé, aucun compte : GET https://api.openverse.org/v1/audio/?q=...
//   et /v1/images/?q=... répondent en anonyme (HTTP 200 vérifié).
// - Limites ANONYMES (en-têtes x-ratelimit sur chaque réponse) :
//   20 requêtes/minute (rafale) et 200 requêtes/jour (soutenu). Au-delà : 429.
//   page_size max 20 en anonyme.
// - Inscription gratuite (OAuth2 : POST /v1/auth_tokens/register/ avec nom,
//   description, e-mail, puis vérification de l'e-mail) = limites « un peu
//   plus élevées » (chiffres non publiés) + pages plus grandes.
//   GET /v1/rate_limit/ indique l'usage courant.
// - Catalogue : 5,2 millions d'audios (Jamendo, Freesound, Wikimedia Commons)
//   + images (Flickr, Wikimedia, NASA...), tous sous licence Creative Commons
//   ou domaine public. Chaque résultat porte sa licence + texte d'attribution
//   à afficher. Filtres : license=cc0 / by / ... , license_type=commercial.
// - CORS : Access-Control-Allow-Origin: * — appelable depuis le navigateur.
// - Ce client bloque localement au-delà de 20/min et 200/jour en anonyme.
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

const NOM = 'Openverse';
const URL_API = 'https://api.openverse.org/v1';

const LIMITE_ANONYME_MIN = 20; // requêtes / minute
const LIMITE_ANONYME_JOUR = 200; // requêtes / jour
const PAGE_MAX_ANONYME = 20;

/**
 * Crée un client Openverse.
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {string} [options.accessToken] - Jeton Bearer OAuth2 (optionnel, gratuit,
 *   limites plus élevées). Absent = mode anonyme (20/min, 200/jour).
 */
function creerClientOpenverse({ fetchImpl, accessToken } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Openverse : aucune fonction fetch disponible.');
  }
  const anonyme = !accessToken;
  const gardeMinute = creerGardeQuota(LIMITE_ANONYME_MIN, 60 * 1000, NOM);
  const gardeJour = creerGardeQuota(LIMITE_ANONYME_JOUR, 24 * 60 * 60 * 1000, NOM);

  async function appeler(chemin, params) {
    if (anonyme) { gardeMinute.verifier(); gardeJour.verifier(); }
    const url = construireUrl(`${URL_API}${chemin}`, params);
    const headers = {};
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const reponse = await appel(url, { headers });
    return gererReponse(reponse, NOM);
  }

  function validerPageSize(pageSize) {
    const n = validerLimite(pageSize, 10, 1, 50, 'pageSize');
    if (anonyme && n > PAGE_MAX_ANONYME) {
      throw new Error(
        `Openverse : page_size ne peut pas dépasser ${PAGE_MAX_ANONYME} en mode anonyme ` +
        '(sans jeton). Inscrivez-vous gratuitement pour des pages plus grandes.'
      );
    }
    return n;
  }

  return {
    nom: NOM,
    anonyme,
    LIMITE_ANONYME_MIN,
    LIMITE_ANONYME_JOUR,
    PAGE_MAX_ANONYME,

    /**
     * Recherche d'audios libres (musique, effets sonores).
     * @param {Object} options
     * @param {string} options.q - Mot-clé.
     * @param {string} [options.license] - ex. 'cc0', 'by', 'by-sa', 'pdm'.
     * @param {string} [options.licenseType] - 'commercial' | 'noncommercial'.
     * @param {string} [options.source] - ex. 'jamendo', 'freesound', 'wikimedia'.
     * @param {number} [options.pageSize] - 1 à 20 en anonyme (défaut 10).
     * @param {number} [options.page] - Page (défaut 1).
     */
    async rechercherAudios({ q, license, licenseType, source, pageSize, page } = {}) {
      return appeler('/audio/', {
        q: validerChaine(q, 'q'),
        license: license ? validerChaine(license, 'license') : undefined,
        license_type: licenseType ? validerChaine(licenseType, 'licenseType') : undefined,
        source: source ? validerChaine(source, 'source') : undefined,
        page_size: validerPageSize(pageSize),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 1000, 'page'),
      });
    },

    /** Recherche d'images libres (pochettes, visuels, photos d'artistes). */
    async rechercherImages({ q, license, licenseType, source, pageSize, page } = {}) {
      return appeler('/images/', {
        q: validerChaine(q, 'q'),
        license: license ? validerChaine(license, 'license') : undefined,
        license_type: licenseType ? validerChaine(licenseType, 'licenseType') : undefined,
        source: source ? validerChaine(source, 'source') : undefined,
        page_size: validerPageSize(pageSize),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 1000, 'page'),
      });
    },

    /** Détails d'un audio par ID Openverse (inclut le lien de téléchargement direct). */
    async getAudio(id) {
      return appeler(`/audio/${validerId(id, 'id')}/`, {});
    },

    /** Détails d'une image par ID Openverse. */
    async getImage(id) {
      return appeler(`/images/${validerId(id, 'id')}/`, {});
    },

    /** État du quota (tel que rapporté par l'API pour l'appelant). */
    async getEtatQuota() {
      return appeler('/rate_limit/', {});
    },

    /** Pour les tests : réinitialise les gardes locaux. */
    _reinitialiserGardes() { gardeMinute.reset(); gardeJour.reset(); },
  };
}

module.exports = { creerClientOpenverse, URL_API, LIMITE_ANONYME_MIN, LIMITE_ANONYME_JOUR, PAGE_MAX_ANONYME };
