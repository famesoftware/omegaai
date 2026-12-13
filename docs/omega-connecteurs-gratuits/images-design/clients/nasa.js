'use strict';
/**
 * nasa.js — Connecteur NASA Image and Video Library pour OMEGA AI.
 * Photos, vidéos et audios de la NASA — visuels espace, histoire, science.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://images-api.nasa.gov
 *   - GET /search?q=&media_type=image|video|audio&page=&page_size=
 *   - GET /asset/{nasa_id} : toutes les déclinaisons d'un élément
 *   - GET /metadata/{nasa_id} : métadonnées complètes (JSON)
 * - Auth : AUCUNE clé, AUCUN compte (hôte distinct de api.nasa.gov,
 *   qui lui exige une clé). Aucune limite publiée.
 * - Réponse : collection.items[], chaque item a data[0] (métadonnées,
 *   nasa_id, title, description, date_created, media_type) et links[]
 *   (aperçus ~thumb / ~small). /asset donne les fichiers originaux.
 * - Licence : imagerie NASA généralement libre de droits (insignes et
 *   logos NASA restreints, ainsi que certains contenus tiers).
 * Sources : https://images.nasa.gov/ , https://endtime-instruments.org/free-datasets/d/nasa-image-video-library
 * (vérifié 11 nov. 2026 : HTTP 200, sans clé)
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur (CORS *).
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://images-api.nasa.gov';
const NOM = 'NASA Image and Video Library';
const LIMITE_MSG = 'aucune limite publiée (usage raisonnable).';
const MEDIA_TYPES = ['image', 'video', 'audio'];

function normaliserItem(item) {
  if (!item || typeof item !== 'object') return null;
  const data = Array.isArray(item.data) && item.data[0] ? item.data[0] : {};
  const links = Array.isArray(item.links) ? item.links : [];
  const apercu = links.find((l) => l.rel === 'preview') || links[0] || {};
  return {
    id: data.nasa_id || null,
    titre: data.title || '',
    description: data.description || '',
    url: apercu.href || null,
    urlMiniature: apercu.href || null,
    urlPage: data.nasa_id ? `https://images.nasa.gov/details/${data.nasa_id}` : null,
    auteur: data.photographer || data.center || 'NASA',
    licence: 'Imagerie NASA — généralement libre de droits (insignes/logos NASA exclus)',
    attribution: data.nasa_id ? `NASA (${data.nasa_id})` : 'NASA',
    date: data.date_created || null,
    centre: data.center || null,
    source: 'nasa',
    type: data.media_type || 'image',
  };
}

function createNasaClient(options = {}) {
  const fetchImpl = resolveFetch(options.fetchImpl);

  async function appeler(chemin, params) {
    const url = new URL(BASE_URL + chemin);
    for (const [k, v] of Object.entries(params || {})) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url.toString());
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Recherche images / vidéos / audios. pageSize : 1 à 100. */
    async search(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const mediaType = opts.mediaType || 'image';
      if (!MEDIA_TYPES.includes(mediaType)) {
        throw new Error(`Paramètre invalide : « mediaType » doit être l'un de : ${MEDIA_TYPES.join(', ')}.`);
      }
      const page = requireIntInRange(opts.page, 'page', 1, 10000, 1);
      const pageSize = requireIntInRange(opts.pageSize, 'pageSize', 1, 100, 10);
      const data = await appeler('/search', {
        q: query, media_type: mediaType, page, page_size: pageSize,
        year_start: opts.yearStart, year_end: opts.yearEnd, center: opts.center,
      });
      const collection = data.collection || {};
      const items = Array.isArray(collection.items) ? collection.items : [];
      const resultats = items.map(normaliserItem).filter(Boolean);
      const total = collection.metadata ? collection.metadata.total_hits : resultats.length;
      return { source: 'nasa', requete: query, mediaType, total, page, perPage: pageSize, resultats };
    },

    /** Toutes les déclinaisons (URLs de fichiers) d'un élément, par nasa_id. */
    async getAsset(nasaId) {
      const id = requireNonEmptyString(nasaId, 'nasa_id');
      const data = await appeler(`/asset/${encodeURIComponent(id)}`, {});
      const collection = data.collection || {};
      const hrefs = Array.isArray(collection.items) ? collection.items.map((i) => i.href).filter(Boolean) : [];
      return { source: 'nasa', nasaId: id, fichiers: hrefs };
    },
  };
}

module.exports = { createNasaClient, BASE_URL, normaliserItem };
