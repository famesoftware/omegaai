'use strict';
/**
 * vam.js — Connecteur Victoria and Albert Museum (Collections API v2) pour OMEGA AI.
 * Objets de musée + images IIIF — visuels, design (usage NON commercial).
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://api.vam.ac.uk/v2
 *   - GET /objects/search?q=&page_size=&page=
 *   - GET /museumobject/{system_number}
 * - Auth : AUCUNE clé, AUCUN compte. Limites : 1 requête/seconde,
 *   3 000 requêtes/jour ; page_size max 100. Ne pas mettre en cache
 *   le contenu plus de 4 semaines.
 * - Licence : usage NON commercial, personnel et éducatif seulement
 *   (pas CC0) ; crédit « © Victoria and Albert Museum, London ».
 *   Images IIIF : https://framemark.vam.ac.uk/collections/{imageId}/full/!600,600/0/default.jpg
 * - ⚠️ BLOQUÉ : pas d'usage commercial (donc pas pour les pochettes vendues).
 * Sources : https://developers.vam.ac.uk/ , https://endtime-instruments.org/free-datasets/d/vam-collections
 * (vérifié 11 nov. 2026 : HTTP 200, CORS *), https://cat1060.github.io/museum-collection-apis/
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur (CORS *).
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://api.vam.ac.uk/v2';
const NOM = 'V&A (Victoria and Albert Museum)';
const LIMITE_MSG = 'limites : 1 requête/seconde, 3 000 requêtes/jour.';

function normaliserObjet(r) {
  if (!r || typeof r !== 'object') return null;
  const imageId = r._primaryImageId || null;
  const image = imageId ? `https://framemark.vam.ac.uk/collections/${imageId}/full/!600,600/0/default.jpg` : null;
  return {
    id: r.systemNumber || null,
    titre: r._primaryTitle || r.objectType || '',
    url: image,
    urlMiniature: image,
    urlPage: r.systemNumber ? `https://collections.vam.ac.uk/item/${r.systemNumber}` : null,
    auteur: (r._primaryMaker && r._primaryMaker.name) || 'Créateur inconnu (V&A)',
    licence: 'Usage non commercial et éducatif seulement — crédit « © Victoria and Albert Museum, London »',
    attribution: `${r._primaryTitle || r.objectType || 'Objet'} — © Victoria and Albert Museum, London`,
    date: r._primaryDate || '',
    source: 'vam',
    type: 'image',
  };
}

function createVamClient(options = {}) {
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

    /** Recherche d'objets. pageSize : 1 à 100. */
    async searchObjects(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const pageSize = requireIntInRange(opts.pageSize, 'pageSize', 1, 100, 15);
      const page = requireIntInRange(opts.page, 'page', 1, 10000, 1);
      const data = await appeler('/objects/search', {
        q: query, page_size: pageSize, page,
        images: opts.imagesOnly === false ? undefined : 'true',
      });
      const liste = Array.isArray(data.records) ? data.records : [];
      const resultats = liste.map(normaliserObjet).filter(Boolean);
      const total = data.info ? data.info.record_count : resultats.length;
      return { source: 'vam', requete: query, total, page, perPage: pageSize, resultats };
    },

    /** Un objet par son system number (ex. « O94917 »). */
    async getObject(systemNumber) {
      const numero = requireNonEmptyString(systemNumber, 'system_number');
      const data = await appeler(`/museumobject/${encodeURIComponent(numero)}`, {});
      return normaliserObjet(data.record || {});
    },
  };
}

module.exports = { createVamClient, BASE_URL, normaliserObjet };
