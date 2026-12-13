'use strict';
/**
 * pixabay.js — Connecteur Pixabay API pour OMEGA AI.
 * Photos, illustrations, vecteurs + vidéos, une seule clé
 * (pochettes, visuels, clips, posts).
 *
 * Vérifié le 8 déc. 2026 :
 * - Images : GET https://pixabay.com/api/?key=<clé>&q=<recherche>&per_page=
 *   Vidéos : GET https://pixabay.com/api/videos/?key=<clé>&q=<recherche>
 * - Auth : clé en PARAMÈTRE `key` de l'URL (pas d'en-tête) — donc la clé
 *   est visible dans l'URL : appel CÔTÉ SERVEUR uniquement, jamais en front.
 * - Plan gratuit : compte gratuit, aucune carte bancaire. Limites :
 *   100 requêtes/minute et 5 000 requêtes/heure par clé (429 au-delà).
 * - per_page : 3 à 200 (défaut 20) — 1 ou 2 renvoient HTTP 400.
 *   Maximum 500 résultats par recherche. Réponses à mettre en cache 24 h
 *   (conditions Pixabay). Images limitées à 1 280 px de large via l'API.
 * - Licence Pixabay : usage commercial gratuit, attribution non requise
 *   (appréciée). q : 100 caractères maximum.
 * Sources : https://pixabay.com/api/docs/ ,
 * https://github.com/rizklee/generate-vocabulary-learning-videos-with-ai/blob/HEAD/.claude/skills/pixabay-api-docs/SKILL.md ,
 * https://blog.laozhang.ai/en/posts/free-image-api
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

const BASE_URL = 'https://pixabay.com/api';
const NOM = 'Pixabay';
const LIMITE_MSG = 'limite gratuite : 100 requêtes/minute et 5 000 requêtes/heure par clé.';

const IMAGE_TYPES = ['all', 'photo', 'illustration', 'vector'];
const ORIENTATIONS = ['all', 'horizontal', 'vertical'];
const ORDERS = ['popular', 'latest'];

function normaliserImage(h) {
  if (!h || typeof h !== 'object') return null;
  return {
    id: h.id || null,
    titre: (h.tags || '').split(',')[0] ? (h.tags || '').split(',')[0].trim() : '',
    tags: h.tags || '',
    url: h.largeImageURL || h.webformatURL || null,
    urlMiniature: h.webformatURL || h.previewURL || null,
    urlPage: h.pageURL || null,
    auteur: h.user || 'Contributeur Pixabay',
    urlAuteur: null,
    licence: 'Licence Pixabay (usage commercial gratuit, attribution non requise)',
    attribution: h.user ? `Image par ${h.user} sur Pixabay` : 'Image sur Pixabay',
    largeur: h.imageWidth || null,
    hauteur: h.imageHeight || null,
    source: 'pixabay',
    type: 'image',
  };
}

function normaliserVideo(h) {
  if (!h || typeof h !== 'object') return null;
  const videos = h.videos || {};
  const meilleur = videos.large || videos.medium || videos.small || videos.tiny || {};
  return {
    id: h.id || null,
    titre: (h.tags || '').split(',')[0] ? (h.tags || '').split(',')[0].trim() : '',
    tags: h.tags || '',
    url: meilleur.url || null,
    urlApercu: videos.medium ? videos.medium.url : null,
    urlMiniature: null,
    urlPage: h.pageURL || null,
    auteur: h.user || 'Contributeur Pixabay',
    licence: 'Licence Pixabay (usage commercial gratuit, attribution non requise)',
    attribution: h.user ? `Vidéo par ${h.user} sur Pixabay` : 'Vidéo sur Pixabay',
    largeur: meilleur.width || null,
    hauteur: meilleur.height || null,
    dureeSecondes: h.duration || null,
    source: 'pixabay',
    type: 'video',
  };
}

function createPixabayClient(options = {}) {
  const apiKey = requireApiKey(options.apiKey, NOM);
  const fetchImpl = resolveFetch(options.fetchImpl);

  async function appeler(chemin, params) {
    const url = new URL(BASE_URL + chemin);
    url.searchParams.set('key', apiKey);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url.toString());
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  function validerCommuns(opts) {
    const perPage = requireIntInRange(opts.perPage, 'perPage', 3, 200, 20);
    const page = requireIntInRange(opts.page, 'page', 1, 10000, 1);
    if (opts.order && !ORDERS.includes(opts.order)) {
      throw new Error(`Paramètre invalide : « order » doit être l'une de : ${ORDERS.join(', ')}.`);
    }
    return { perPage, page };
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Recherche d'images. perPage : 3 à 200 (1-2 = HTTP 400 côté Pixabay). */
    async searchImages(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      if (query.length > 100) throw new Error('Paramètre invalide : « requête » ne doit pas dépasser 100 caractères (limite Pixabay).');
      const { perPage, page } = validerCommuns(opts);
      if (opts.imageType && !IMAGE_TYPES.includes(opts.imageType)) {
        throw new Error(`Paramètre invalide : « imageType » doit être l'une de : ${IMAGE_TYPES.join(', ')}.`);
      }
      if (opts.orientation && !ORIENTATIONS.includes(opts.orientation)) {
        throw new Error(`Paramètre invalide : « orientation » doit être l'une de : ${ORIENTATIONS.join(', ')}.`);
      }
      const data = await appeler('/', {
        q: query, per_page: perPage, page,
        image_type: opts.imageType || 'photo',
        orientation: opts.orientation || 'all',
        category: opts.category, order: opts.order || 'popular',
        safesearch: opts.safesearch === false ? 'false' : 'true',
        lang: opts.lang || 'fr',
      });
      const resultats = Array.isArray(data.hits) ? data.hits.map(normaliserImage).filter(Boolean) : [];
      return { source: 'pixabay', requete: query, total: data.totalHits || resultats.length, page, perPage, resultats };
    },

    /** Recherche de vidéos. perPage : 3 à 200. */
    async searchVideos(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      if (query.length > 100) throw new Error('Paramètre invalide : « requête » ne doit pas dépasser 100 caractères (limite Pixabay).');
      const { perPage, page } = validerCommuns(opts);
      const data = await appeler('/videos/', {
        q: query, per_page: perPage, page,
        video_type: opts.videoType || 'all',
        category: opts.category, order: opts.order || 'popular',
        safesearch: opts.safesearch === false ? 'false' : 'true',
        lang: opts.lang || 'fr',
      });
      const resultats = Array.isArray(data.hits) ? data.hits.map(normaliserVideo).filter(Boolean) : [];
      return { source: 'pixabay', requete: query, total: data.totalHits || resultats.length, page, perPage, resultats };
    },
  };
}

module.exports = { createPixabayClient, BASE_URL, normaliserImage, normaliserVideo };
