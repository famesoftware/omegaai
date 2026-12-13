'use strict';
/**
 * met.js — Connecteur Metropolitan Museum of Art (Collection API) pour OMEGA AI.
 * Œuvres d'art en domaine public (CC0) — pochettes, visuels, design.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://collectionapi.metmuseum.org/public/collection
 *   - GET /v1.1/search?q=&hasImages=true : recherche paginée (v1.1).
 *     ⚠️ L'ancien /v1/search est DÉPRÉCIÉ et devait être retiré le 1er oct. 2026.
 *   - GET /v1/objects/{id} : fiche complète (primaryImage, primaryImageSmall,
 *     artistDisplayName, objectDate, medium, isPublicDomain, objectURL).
 * - Auth : AUCUNE clé, AUCUN compte. Limite : 80 requêtes/seconde (doc officielle).
 * - La recherche renvoie des IDs seulement (objectIDs, null si aucun résultat)
 *   : il faut ensuite appeler /objects/{id} par œuvre. Images CC0 pour les
 *   œuvres du domaine public ; les autres n'ont pas d'image libre.
 * Sources : https://metmuseum.github.io/ (mise à jour 4 sept. 2026),
 * https://dev.to/0012303/10-free-art-museum-apis-with-no-key-2026-3nm8
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur.
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://collectionapi.metmuseum.org/public/collection';
const NOM = 'The Met';
const LIMITE_MSG = 'limite : 80 requêtes/seconde (doc officielle). Restez poli : une recherche puis quelques fiches à la fois.';

function normaliserObjet(o) {
  if (!o || typeof o !== 'object') return null;
  return {
    id: o.objectID || null,
    titre: o.title || '',
    url: o.primaryImage || null,
    urlMiniature: o.primaryImageSmall || o.primaryImage || null,
    urlPage: o.objectURL || null,
    auteur: o.artistDisplayName || 'Artiste inconnu (The Met)',
    licence: o.isPublicDomain ? 'CC0 (domaine public, The Met Open Access)' : 'Non domaine public — image non libre, vérifiez avant usage',
    attribution: o.artistDisplayName ? `${o.title || 'Œuvre'} par ${o.artistDisplayName} — The Met (CC0)` : `${o.title || 'Œuvre'} — The Met`,
    date: o.objectDate || '',
    medium: o.medium || '',
    domainePublic: o.isPublicDomain === true,
    source: 'met',
    type: 'image',
  };
}

function createMetClient(options = {}) {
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

    /** Recherche : renvoie les IDs des œuvres (+ total). objectIDs = null si rien. */
    async searchIds(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const data = await appeler('/v1.1/search', {
        q: query, hasImages: opts.hasImages === false ? 'false' : 'true',
        isHighlight: opts.isHighlight ? 'true' : undefined,
        departmentId: opts.departmentId, title: opts.title, artistOrCulture: opts.artistOrCulture,
      });
      const ids = Array.isArray(data.objectIDs) ? data.objectIDs : [];
      return { source: 'met', requete: query, total: data.total || ids.length, objectIDs: ids };
    },

    /** Une œuvre par son id. */
    async getObject(id) {
      const identifiant = requireIntInRange(id, 'id', 1, 10000000, undefined);
      const data = await appeler(`/v1/objects/${identifiant}`, {});
      return normaliserObjet(data);
    },

    /** Recherche + fiches des N premières œuvres (en série, poli). limit : 1 à 20. */
    async searchObjects(requete, opts = {}) {
      const limit = requireIntInRange(opts.limit, 'limit', 1, 20, 10);
      const recherche = await this.searchIds(requete, opts);
      const resultats = [];
      for (const id of recherche.objectIDs.slice(0, limit)) {
        const objet = await this.getObject(id);
        if (objet && objet.url) resultats.push(objet);
      }
      return { source: 'met', requete: recherche.requete, total: recherche.total, resultats };
    },
  };
}

module.exports = { createMetClient, BASE_URL, normaliserObjet };
