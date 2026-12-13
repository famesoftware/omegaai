'use strict';
/**
 * openverse.js — Connecteur Openverse API pour OMEGA AI.
 * Images (+ audio) sous licence Creative Commons / domaine public.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://api.openverse.org/v1 — GET /images/?q=&page=&page_size=
 *   et GET /audio/?q=&page=&page_size= (PAS de recherche vidéo sur Openverse).
 * - Auth : AUCUNE clé requise en anonyme. Enregistrement OAuth2 gratuit
 *   possible (POST /v1/auth_tokens/register/ puis /v1/auth_tokens/token/)
 *   pour des limites « légèrement supérieures » (chiffres non publiés).
 * - Limites anonymes (lues dans les en-têtes x-ratelimit) : 20 requêtes/minute
 *   (burst) et 200 requêtes/jour (sustained) ; 429 au-delà.
 *   page_size anonyme : max 20. Pagination plafonnée à ~240 résultats.
 * - Chaque résultat porte sa licence + une chaîne `attribution` prête à afficher.
 *   Filtre license_type=commercial pour l'usage commercial.
 * Sources : https://api.openverse.org/ , https://blog.laozhang.ai/en/posts/free-image-api ,
 * https://cors.dev/guides/free-image-api
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur (CORS *).
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://api.openverse.org/v1';
const NOM = 'Openverse';
const LIMITE_MSG = 'limite anonyme : 20 requêtes/minute et 200 requêtes/jour. Enregistrez une application OAuth2 gratuite pour des limites supérieures.';

function normaliserImage(r) {
  if (!r || typeof r !== 'object') return null;
  return {
    id: r.id || null,
    titre: r.title || '',
    url: r.url || null,
    urlMiniature: r.thumbnail || r.url || null,
    urlPage: r.foreign_landing_url || null,
    auteur: r.creator || 'Créateur Openverse',
    licence: r.license || 'Licence inconnue — vérifiez avant usage',
    urlLicence: r.license_url || null,
    attribution: r.attribution || '',
    largeur: r.width || null,
    hauteur: r.height || null,
    source: 'openverse',
    type: 'image',
  };
}

function normaliserAudio(r) {
  if (!r || typeof r !== 'object') return null;
  return {
    id: r.id || null,
    titre: r.title || '',
    url: r.url || null,
    urlMiniature: r.thumbnail || null,
    urlPage: r.foreign_landing_url || null,
    auteur: r.creator || 'Créateur Openverse',
    licence: r.license || 'Licence inconnue — vérifiez avant usage',
    urlLicence: r.license_url || null,
    attribution: r.attribution || '',
    dureeSecondes: r.duration ? Math.round(r.duration / 1000) : null,
    source: 'openverse',
    type: 'audio',
  };
}

function createOpenverseClient(options = {}) {
  const fetchImpl = resolveFetch(options.fetchImpl);
  const token = options.token && typeof options.token === 'string' ? options.token.trim() : null;

  async function appeler(chemin, params) {
    const url = new URL(BASE_URL + chemin);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetchImpl(url.toString(), { headers });
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  function valider(opts) {
    const perPage = requireIntInRange(opts.perPage, 'perPage', 1, 20, 10);
    const page = requireIntInRange(opts.page, 'page', 1, 10000, 1);
    return { perPage, page };
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,
    anonyme: !token,

    /** Recherche d'images libres. perPage : 1 à 20 (max anonyme). */
    async searchImages(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const { perPage, page } = valider(opts);
      const data = await appeler('/images/', {
        q: query, page, page_size: perPage,
        license: opts.license, license_type: opts.licenseType || 'commercial',
        mature: 'false',
      });
      const resultats = Array.isArray(data.results) ? data.results.map(normaliserImage).filter(Boolean) : [];
      return { source: 'openverse', requete: query, total: data.result_count || resultats.length, page, perPage, resultats };
    },

    /** Recherche d'audio libre (utile pour les vidéos : bande-son). */
    async searchAudio(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const { perPage, page } = valider(opts);
      const data = await appeler('/audio/', {
        q: query, page, page_size: perPage,
        license: opts.license, license_type: opts.licenseType || 'commercial',
        mature: 'false',
      });
      const resultats = Array.isArray(data.results) ? data.results.map(normaliserAudio).filter(Boolean) : [];
      return { source: 'openverse', requete: query, total: data.result_count || resultats.length, page, perPage, resultats };
    },
  };
}

module.exports = { createOpenverseClient, BASE_URL, normaliserImage, normaliserAudio };
