'use strict';
/**
 * giphy.js — Connecteur GIPHY API pour OMEGA AI.
 * GIFs et stickers animés — publications organiques, posts XchanGe, Relay.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://api.giphy.com/v1
 *   - GET /gifs/search?api_key=&q=&limit=&offset=&rating=&lang=
 *   - GET /gifs/trending?api_key=&limit= — GET /gifs/random?api_key=
 * - Auth : clé API gratuite (compte développeur GIPHY, clé immédiate).
 *   Clé en PARAMÈTRE `api_key` de l'URL — appel CÔTÉ SERVEUR uniquement.
 * - Plan gratuit (clé Bêta) : 100 appels/heure ; limit : défaut 25, max 50.
 *   Clé Production : sur demande (revue de l'application), limites supérieures.
 * - Règles : attribution GIPHY requise ; chargez les GIFs depuis les serveurs
 *   GIPHY (ne les stockez pas) ; rating g/pg/pg-13/r.
 * Sources : https://developers.giphy.com/docs/api/ , https://freeapihub.com/apis/giphy-api ,
 * https://github.com/jptweb/igme-340-shared/blob/HEAD/reference/network/giphy-api-setup.md
 *
 * Aucune clé en dur : passez `apiKey` (variable d'environnement côté serveur).
 */
const {
  resolveFetch,
  requireApiKey,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://api.giphy.com/v1';
const NOM = 'GIPHY';
const LIMITE_MSG = 'limite clé Bêta gratuite : 100 appels/heure. Demandez une clé Production pour davantage.';
const RATINGS = ['g', 'pg', 'pg-13', 'r'];

function normaliserGif(g) {
  if (!g || typeof g !== 'object') return null;
  const images = g.images || {};
  const original = images.original || {};
  const fixe = images.fixed_width || {};
  return {
    id: g.id || null,
    titre: g.title || '',
    url: original.url || null,
    urlMiniature: fixe.url || (images.fixed_width_small ? images.fixed_width_small.url : null),
    urlPage: g.url || null,
    auteur: (g.user && g.user.display_name) || g.username || 'GIPHY',
    licence: 'Conditions GIPHY — attribution requise, chargement depuis les serveurs GIPHY',
    attribution: g.username ? `GIF par ${g.username} via GIPHY` : 'GIF via GIPHY',
    largeur: original.width ? parseInt(original.width, 10) : null,
    hauteur: original.height ? parseInt(original.height, 10) : null,
    source: 'giphy',
    type: 'gif',
  };
}

function createGiphyClient(options = {}) {
  const apiKey = requireApiKey(options.apiKey, NOM);
  const fetchImpl = resolveFetch(options.fetchImpl);

  async function appeler(chemin, params) {
    const url = new URL(BASE_URL + chemin);
    url.searchParams.set('api_key', apiKey);
    for (const [k, v] of Object.entries(params || {})) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url.toString());
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  function validerCommuns(opts) {
    const limit = requireIntInRange(opts.limit, 'limit', 1, 50, 25);
    const offset = requireIntInRange(opts.offset, 'offset', 0, 100000, 0);
    if (opts.rating && !RATINGS.includes(opts.rating)) {
      throw new Error(`Paramètre invalide : « rating » doit être l'un de : ${RATINGS.join(', ')}.`);
    }
    return { limit, offset };
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Recherche de GIFs. limit : 1 à 50 (défaut 25). */
    async searchGifs(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const { limit, offset } = validerCommuns(opts);
      const data = await appeler('/gifs/search', {
        q: query, limit, offset, rating: opts.rating || 'g', lang: opts.lang || 'fr',
      });
      const resultats = Array.isArray(data.data) ? data.data.map(normaliserGif).filter(Boolean) : [];
      const total = data.pagination ? data.pagination.total_count : resultats.length;
      return { source: 'giphy', requete: query, total, resultats };
    },

    /** GIFs en tendance. */
    async trendingGifs(opts = {}) {
      const { limit, offset } = validerCommuns(opts);
      const data = await appeler('/gifs/trending', { limit, offset, rating: opts.rating || 'g' });
      const resultats = Array.isArray(data.data) ? data.data.map(normaliserGif).filter(Boolean) : [];
      return { source: 'giphy', requete: null, total: resultats.length, resultats };
    },

    /** Un GIF aléatoire (optionnellement sur un mot-clé). */
    async randomGif(opts = {}) {
      const data = await appeler('/gifs/random', { tag: opts.tag, rating: opts.rating || 'g' });
      return normaliserGif(data.data || {});
    },
  };
}

module.exports = { createGiphyClient, BASE_URL, normaliserGif };
