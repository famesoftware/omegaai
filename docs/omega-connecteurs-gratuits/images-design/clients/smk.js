'use strict';
/**
 * smk.js — Connecteur SMK (Statens Museum for Kunst, Danemark) pour OMEGA AI.
 * Œuvres d'art (souvent CC0) + images IIIF — pochettes, visuels, design.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://api.smk.dk/api/v1
 *   - GET /art/search/?keys=&rows=&offset=&lang=en : recherche plein texte
 *   - GET /art/?object_number=kms1&lang=en : une œuvre par numéro d'inventaire
 * - Auth : AUCUNE clé, AUCUN compte. Aucune limite publiée.
 *   rows : 10 par défaut, 2 000 maximum. `found` compte les notices, pas
 *   les œuvres du type cherché (recherche plein texte large).
 * - Champ public_domain : true = œuvre libre de droits (photos réutilisables).
 * Sources : https://www.smk.dk/en/article/smk-api/ , https://api.smk.dk/api/v1/docs ,
 * https://dev.to/0012303/10-free-art-museum-apis-with-no-key-2026-3nm8 (200 le 16 juil. 2026)
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur.
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://api.smk.dk/api/v1';
const NOM = 'SMK (National Gallery of Denmark)';
const LIMITE_MSG = 'aucune limite publiée (usage raisonnable).';

function titreDe(item) {
  if (Array.isArray(item.titles) && item.titles[0]) return item.titles[0].title || '';
  return item.title || '';
}

function normaliserOeuvre(item) {
  if (!item || typeof item !== 'object') return null;
  const artistes = Array.isArray(item.artist) ? item.artist.filter(Boolean) : [];
  const image = item.image_native || item.image_thumbnail || item.image_iiif || null;
  return {
    id: item.object_number || item.id || null,
    titre: titreDe(item),
    url: image,
    urlMiniature: item.image_thumbnail || image,
    urlPage: item.presentation_url || null,
    auteur: artistes.join(', ') || 'Artiste inconnu (SMK)',
    licence: item.public_domain ? 'Domaine public (SMK Open)' : 'Non domaine public — vérifiez avant usage',
    attribution: artistes.length ? `${titreDe(item)} par ${artistes.join(', ')} — SMK` : `${titreDe(item)} — SMK`,
    date: item.production_date || '',
    domainePublic: item.public_domain === true,
    source: 'smk',
    type: 'image',
  };
}

function createSmkClient(options = {}) {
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

    /** Recherche d'œuvres. rows : 1 à 2000 (défaut 10). */
    async searchArtworks(requete, opts = {}) {
      const keys = requireNonEmptyString(requete, 'requête');
      const rows = requireIntInRange(opts.rows, 'rows', 1, 2000, 10);
      const offset = requireIntInRange(opts.offset, 'offset', 0, 1000000, 0);
      const data = await appeler('/art/search/', {
        keys, rows, offset, lang: opts.lang || 'en',
      });
      const liste = Array.isArray(data.items) ? data.items : [];
      const resultats = liste.map(normaliserOeuvre).filter(Boolean);
      return { source: 'smk', requete: keys, total: data.found || resultats.length, resultats };
    },

    /** Une œuvre par numéro d'objet (ex. « kms1 »). */
    async getArtwork(objectNumber) {
      const numero = requireNonEmptyString(objectNumber, 'object_number');
      const data = await appeler('/art/', { object_number: numero, lang: 'en' });
      const items = Array.isArray(data.items) ? data.items : [];
      return items.length ? normaliserOeuvre(items[0]) : null;
    },
  };
}

module.exports = { createSmkClient, BASE_URL, normaliserOeuvre };
