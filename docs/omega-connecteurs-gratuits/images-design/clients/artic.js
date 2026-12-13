'use strict';
/**
 * artic.js — Connecteur Art Institute of Chicago API pour OMEGA AI.
 * Œuvres d'art (CC0) + images IIIF — pochettes, visuels, design.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://api.artic.edu/api/v1
 *   - GET /artworks/search?q=&limit=&page=&fields=id,title,artist_display,date_display,image_id,is_public_domain
 *   - GET /artworks/{id}?fields=...
 * - Auth : AUCUNE clé, AUCUN compte. Limite : 60 requêtes/minute par IP.
 *   En-tête `AIC-User-Agent` suggéré (nom du projet + contact).
 * - Données CC0, sauf le champ `description` (CC BY 4.0). Images : IIIF
 *   {iiif_url}/{image_id}/full/843,/0/default.jpg — lisez iiif_url dans
 *   la réponse (config), ne le codez pas en dur. Filtrez is_public_domain.
 * Sources : https://api.artic.edu/docs , https://endtime-instruments.org/free-datasets/d/artic
 * (vérifié 11 nov. 2026 : HTTP 200, 60/min)
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur (CORS *).
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://api.artic.edu/api/v1';
const NOM = 'Art Institute of Chicago';
const LIMITE_MSG = 'limite : 60 requêtes/minute par IP.';
const CHAMPS_DEFAUT = 'id,title,artist_display,date_display,image_id,is_public_domain';

function normaliserOeuvre(a, iiifUrl) {
  if (!a || typeof a !== 'object') return null;
  const base = iiifUrl || 'https://www.artic.edu/iiif/2';
  const image = a.image_id ? `${base}/${a.image_id}/full/843,/0/default.jpg` : null;
  return {
    id: a.id || null,
    titre: a.title || '',
    url: image,
    urlMiniature: image,
    urlPage: a.id ? `https://www.artic.edu/artworks/${a.id}` : null,
    auteur: a.artist_display || 'Artiste inconnu (Art Institute of Chicago)',
    licence: a.is_public_domain ? 'CC0 (données ; description CC BY 4.0)' : 'Non domaine public — vérifiez avant usage',
    attribution: a.artist_display ? `${a.title || 'Œuvre'} par ${a.artist_display} — Art Institute of Chicago (CC0)` : `${a.title || 'Œuvre'} — Art Institute of Chicago`,
    date: a.date_display || '',
    domainePublic: a.is_public_domain === true,
    source: 'artic',
    type: 'image',
  };
}

function createArticClient(options = {}) {
  const fetchImpl = resolveFetch(options.fetchImpl);
  const userAgent = options.userAgent || 'OMEGA-AI-Fame-Software/1.0';

  async function appeler(chemin, params) {
    const url = new URL(BASE_URL + chemin);
    for (const [k, v] of Object.entries(params || {})) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url.toString(), { headers: { 'AIC-User-Agent': userAgent } });
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Recherche d'œuvres. limit : 1 à 100. */
    async searchArtworks(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const limit = requireIntInRange(opts.limit, 'limit', 1, 100, 10);
      const page = requireIntInRange(opts.page, 'page', 1, 10000, 1);
      const data = await appeler('/artworks/search', {
        q: query, limit, page, fields: opts.fields || CHAMPS_DEFAUT,
      });
      const iiifUrl = data.config ? data.config.iiif_url : null;
      const liste = Array.isArray(data.data) ? data.data : [];
      const resultats = liste.map((a) => normaliserOeuvre(a, iiifUrl)).filter(Boolean);
      const total = data.pagination ? data.pagination.total : resultats.length;
      return { source: 'artic', requete: query, total, page, perPage: limit, resultats };
    },

    /** Une œuvre par son id. */
    async getArtwork(id) {
      const identifiant = requireIntInRange(id, 'id', 1, 10000000, undefined);
      const data = await appeler(`/artworks/${identifiant}`, { fields: CHAMPS_DEFAUT });
      const iiifUrl = data.config ? data.config.iiif_url : null;
      return normaliserOeuvre(data.data || {}, iiifUrl);
    },
  };
}

module.exports = { createArticClient, BASE_URL, normaliserOeuvre };
