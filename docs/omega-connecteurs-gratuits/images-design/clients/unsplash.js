'use strict';
/**
 * unsplash.js — Connecteur Unsplash API pour OMEGA AI.
 * Photos éditoriales haute qualité (pochettes, visuels, posts).
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://api.unsplash.com/ — GET /search/photos?query=&page=&per_page=
 * - Auth : en-tête `Authorization: Client-ID <Access Key>` + `Accept-Version: v1`
 * - Plan gratuit : compte développeur gratuit, nouvelle appli en mode DÉMO
 *   = 50 requêtes/heure ; après approbation production = 1 000 requêtes/heure.
 *   (Ancienne doc : 5 000/h en production — chiffre remplacé par 1 000/h
 *   dans la doc actuelle, cf. README.)
 * - Seules les requêtes JSON vers api.unsplash.com comptent ; le chargement
 *   des fichiers images (images.unsplash.com) ne compte pas.
 * - Règles : hotlinker les URL de `photo.urls`, appeler
 *   `photo.links.download_location` lors d'un téléchargement, créditer le
 *   photographe + Unsplash. Clé confidentielle : appel CÔTÉ SERVEUR uniquement.
 * Sources : https://unsplash.com/developers , https://www.pexels.com/api/documentation/
 * (comparatif), https://blog.laozhang.ai/en/posts/free-image-api ,
 * https://cors.dev/guides/free-image-api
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

const BASE_URL = 'https://api.unsplash.com';
const NOM = 'Unsplash';
const LIMITE_MSG = 'limite gratuite : 50 requêtes/heure en mode démo, 1 000/heure après approbation production.';

const ORIENTATIONS = ['landscape', 'portrait', 'squarish'];
const ORDERS = ['relevant', 'latest'];

function normaliserPhoto(p) {
  if (!p || typeof p !== 'object') return null;
  const urls = p.urls || {};
  const links = p.links || {};
  const user = p.user || {};
  const auteur = user.name || 'Photographe Unsplash';
  return {
    id: p.id || null,
    titre: p.alt_description || p.description || '',
    url: urls.regular || urls.full || urls.raw || null,
    urlOriginale: urls.raw || null,
    urlMiniature: urls.small || urls.thumb || null,
    urlPage: links.html || null,
    auteur,
    urlAuteur: user.links ? user.links.html : null,
    licence: 'Licence Unsplash (utilisation gratuite, crédit requis)',
    attribution: `Photo par ${auteur} sur Unsplash`,
    telechargementSuiviUrl: links.download_location || null,
    largeur: p.width || null,
    hauteur: p.height || null,
    source: 'unsplash',
  };
}

function createUnsplashClient(options = {}) {
  const apiKey = requireApiKey(options.apiKey, NOM);
  const fetchImpl = resolveFetch(options.fetchImpl);

  async function appeler(chemin, params) {
    const url = new URL(BASE_URL + chemin);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url.toString(), {
      headers: { Authorization: `Client-ID ${apiKey}`, 'Accept-Version': 'v1' },
    });
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Recherche de photos. perPage : 1 à 30 (max documenté). */
    async searchPhotos(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const perPage = requireIntInRange(opts.perPage, 'perPage', 1, 30, 10);
      const page = requireIntInRange(opts.page, 'page', 1, 10000, 1);
      if (opts.orientation && !ORIENTATIONS.includes(opts.orientation)) {
        throw new Error(`Paramètre invalide : « orientation » doit être l'une de : ${ORIENTATIONS.join(', ')}.`);
      }
      if (opts.orderBy && !ORDERS.includes(opts.orderBy)) {
        throw new Error(`Paramètre invalide : « orderBy » doit être l'une de : ${ORDERS.join(', ')}.`);
      }
      const data = await appeler('/search/photos', {
        query, page, per_page: perPage,
        orientation: opts.orientation, order_by: opts.orderBy,
        content_filter: opts.contentFilter || 'low',
      });
      const resultats = Array.isArray(data.results) ? data.results.map(normaliserPhoto).filter(Boolean) : [];
      return { source: 'unsplash', requete: query, total: data.total || resultats.length, page, perPage, resultats };
    },

    /** Une photo par son id. */
    async getPhoto(id) {
      const identifiant = requireNonEmptyString(id, 'id de la photo');
      const data = await appeler(`/photos/${encodeURIComponent(identifiant)}`, {});
      return normaliserPhoto(data);
    },

    /**
     * À appeler quand l'utilisateur télécharge une photo (règle Unsplash) :
     * GET photo.links.download_location — ne retourne pas un fichier image.
     */
    async suivreTelechargement(downloadLocationUrl) {
      const url = requireNonEmptyString(downloadLocationUrl, 'URL download_location');
      const res = await fetchImpl(url, {
        headers: { Authorization: `Client-ID ${apiKey}`, 'Accept-Version': 'v1' },
      });
      await verifierReponse(NOM, res, LIMITE_MSG);
      return true;
    },
  };
}

module.exports = { createUnsplashClient, BASE_URL, normaliserPhoto };
