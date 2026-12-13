'use strict';
/**
 * cleveland.js — Connecteur Cleveland Museum of Art (Open Access API) pour OMEGA AI.
 * Œuvres d'art CC0 + images directes — pochettes, visuels, design.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://openaccess-api.clevelandart.org/api
 *   - GET /artworks/?q=&has_image=1&cc0=1&skip=&limit=&fields=
 *   - GET /artworks/{id ou accession} — ex. /artworks/1958.39
 *   - GET /creators/ et /exhibitions/
 * - Auth : AUCUNE clé, AUCUN compte. Aucune limite publiée.
 *   ⚠️ CORS navigateur NON confirmé (11 nov. 2026 : pas d'en-tête CORS sur
 *   la requête testée) — préférez l'appel CÔTÉ SERVEUR pour ce connecteur.
 * - Métadonnées CC0 ; images CC0 seulement si share_license_status = CC0
 *   (filtre cc0=1). Images : images.web.url / images.print.url.
 *   Ne JAMAIS charger _full.tif (~500 Mo). Recherche plafonnée à 1 000 résultats.
 * Sources : https://openaccess-api.clevelandart.org/ , https://endtime-instruments.org/free-datasets/d/cleveland-museum-of-art
 * (vérifié 11 nov. 2026 : HTTP 200)
 *
 * Aucune clé en dur.
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://openaccess-api.clevelandart.org/api';
const NOM = 'Cleveland Museum of Art';
const LIMITE_MSG = 'aucune limite publiée. Recherche plafonnée à 1 000 résultats.';

function normaliserOeuvre(a) {
  if (!a || typeof a !== 'object') return null;
  const images = a.images || {};
  const web = images.web || {};
  const print = images.print || {};
  const createurs = Array.isArray(a.creators) ? a.creators.map((c) => c.description).filter(Boolean) : [];
  return {
    id: a.id || null,
    titre: a.title || '',
    url: web.url || print.url || null,
    urlMiniature: web.url || null,
    urlPage: a.url || null,
    auteur: createurs.join(', ') || 'Créateur inconnu (Cleveland Museum of Art)',
    licence: a.share_license_status === 'CC0' ? 'CC0 (Open Access)' : 'Non CC0 — vérifiez share_license_status avant usage',
    attribution: createurs.length ? `${a.title || 'Œuvre'} par ${createurs.join(', ')} — Cleveland Museum of Art (CC0)` : `${a.title || 'Œuvre'} — Cleveland Museum of Art`,
    date: a.creation_date || '',
    domainePublic: a.share_license_status === 'CC0',
    source: 'cleveland',
    type: 'image',
  };
}

function createClevelandClient(options = {}) {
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

    /** Recherche d'œuvres (CC0 + avec image par défaut). limit : 1 à 1000. */
    async searchArtworks(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const limit = requireIntInRange(opts.limit, 'limit', 1, 1000, 10);
      const skip = requireIntInRange(opts.skip, 'skip', 0, 100000, 0);
      const data = await appeler('/artworks/', {
        q: query, limit, skip,
        has_image: opts.hasImage === false ? '0' : '1',
        cc0: opts.cc0Only === false ? '0' : '1',
        fields: opts.fields || 'id,title,creation_date,creators,share_license_status,images,url',
      });
      const liste = Array.isArray(data.data) ? data.data : [];
      const resultats = liste.map(normaliserOeuvre).filter(Boolean);
      const total = data.info ? data.info.total : resultats.length;
      return { source: 'cleveland', requete: query, total, resultats };
    },

    /** Une œuvre par id numérique ou numéro d'accession (ex. « 1958.39 »). */
    async getArtwork(id) {
      const identifiant = requireNonEmptyString(String(id), 'id');
      const data = await appeler(`/artworks/${encodeURIComponent(identifiant)}`, {});
      return normaliserOeuvre(data.data || {});
    },
  };
}

module.exports = { createClevelandClient, BASE_URL, normaliserOeuvre };
