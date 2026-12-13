'use strict';
/**
 * pexels.js — Connecteur Pexels API pour OMEGA AI.
 * Photos + vidéos libres de droits, même clé (pochettes, visuels, clips, posts).
 *
 * Vérifié le 8 déc. 2026 :
 * - Photos : https://api.pexels.com/v1/search?query=&per_page=&page=
 *   Vidéos : https://api.pexels.com/v1/videos/search (l'ancien
 *   https://api.pexels.com/videos/ sera déprécié — doc officielle Pexels).
 * - Auth : en-tête `Authorization: <clé>` (clé brute, sans « Bearer »).
 * - Plan gratuit : 200 requêtes/heure et 20 000 requêtes/mois par clé ;
 *   illimité gratuit possible si l'appli respecte les conditions (demande à
 *   api@pexels.com). En-têtes X-Ratelimit-* sur chaque réponse.
 * - per_page : défaut 15, max 80 (doc officielle).
 * - ⚠️ BLOCAGE ACTUEL : depuis début octobre 2026, Pexels a MIS EN PAUSE
 *   l'émission de NOUVELLES clés API (« New API key issuance is currently
 *   paused »). Les clés existantes continuent de fonctionner. Sans clé
 *   existante, ce connecteur est PRÊT mais INACTIVABLE tant que Pexels
 *   ne rouvre pas les inscriptions — vérifier https://www.pexels.com/api/
 * - Règles : montrer un lien vers Pexels, créditer le photographe quand
 *   possible, ne pas répliquer le cœur de Pexels.
 * Sources : https://www.pexels.com/api/documentation/ ,
 * https://help.pexels.com/hc/en-us/articles/47677890260761-Is-the-Pexels-API-free-to-use ,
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

const BASE_URL = 'https://api.pexels.com/v1';
const NOM = 'Pexels';
const LIMITE_MSG = 'limite gratuite : 200 requêtes/heure et 20 000 requêtes/mois par clé.';

const ORIENTATIONS = ['landscape', 'portrait', 'square'];
const TAILLES = ['large', 'medium', 'small'];

function normaliserPhoto(p) {
  if (!p || typeof p !== 'object') return null;
  const src = p.src || {};
  return {
    id: p.id || null,
    titre: p.alt || '',
    url: src.large || src.large2x || src.original || null,
    urlOriginale: src.original || null,
    urlMiniature: src.medium || src.small || null,
    urlPage: p.url || null,
    auteur: p.photographer || 'Photographe Pexels',
    urlAuteur: p.photographer_url || null,
    licence: 'Licence Pexels (utilisation gratuite, crédit recommandé)',
    attribution: p.photographer ? `Photo par ${p.photographer} sur Pexels` : 'Photo sur Pexels',
    largeur: p.width || null,
    hauteur: p.height || null,
    source: 'pexels',
    type: 'image',
  };
}

function normaliserVideo(v) {
  if (!v || typeof v !== 'object') return null;
  const fichiers = Array.isArray(v.video_files) ? v.video_files.slice() : [];
  fichiers.sort((a, b) => (b.width || 0) - (a.width || 0));
  const meilleur = fichiers[0] || {};
  const user = v.user || {};
  return {
    id: v.id || null,
    titre: '',
    url: meilleur.link || null,
    urlApercu: (v.video_pictures && v.video_pictures[0] && v.video_pictures[0].picture) || v.image || null,
    urlMiniature: v.image || null,
    urlPage: v.url || null,
    auteur: user.name || 'Créateur Pexels',
    urlAuteur: user.url || null,
    licence: 'Licence Pexels (utilisation gratuite, crédit recommandé)',
    attribution: user.name ? `Vidéo par ${user.name} sur Pexels` : 'Vidéo sur Pexels',
    largeur: meilleur.width || v.width || null,
    hauteur: meilleur.height || v.height || null,
    dureeSecondes: v.duration || null,
    source: 'pexels',
    type: 'video',
  };
}

function createPexelsClient(options = {}) {
  const apiKey = requireApiKey(options.apiKey, NOM);
  const fetchImpl = resolveFetch(options.fetchImpl);

  async function appeler(chemin, params) {
    const url = new URL(BASE_URL + chemin);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url.toString(), { headers: { Authorization: apiKey } });
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  function validerCommuns(opts) {
    const perPage = requireIntInRange(opts.perPage, 'perPage', 1, 80, 15);
    const page = requireIntInRange(opts.page, 'page', 1, 10000, 1);
    if (opts.orientation && !ORIENTATIONS.includes(opts.orientation)) {
      throw new Error(`Paramètre invalide : « orientation » doit être l'une de : ${ORIENTATIONS.join(', ')}.`);
    }
    if (opts.size && !TAILLES.includes(opts.size)) {
      throw new Error(`Paramètre invalide : « size » doit être l'une de : ${TAILLES.join(', ')}.`);
    }
    return { perPage, page };
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Recherche de photos. perPage : 1 à 80 (max documenté). */
    async searchPhotos(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const { perPage, page } = validerCommuns(opts);
      const data = await appeler('/search', {
        query, per_page: perPage, page,
        orientation: opts.orientation, size: opts.size,
        color: opts.color, locale: opts.locale || 'fr-FR',
      });
      const resultats = Array.isArray(data.photos) ? data.photos.map(normaliserPhoto).filter(Boolean) : [];
      return { source: 'pexels', requete: query, total: data.total_results || resultats.length, page, perPage, resultats };
    },

    /** Recherche de vidéos. perPage : 1 à 80 (max documenté). */
    async searchVideos(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const { perPage, page } = validerCommuns(opts);
      const minDuration = requireIntInRange(opts.minDuration, 'minDuration', 0, 3600, undefined);
      const maxDuration = requireIntInRange(opts.maxDuration, 'maxDuration', 0, 3600, undefined);
      const data = await appeler('/videos/search', {
        query, per_page: perPage, page,
        orientation: opts.orientation, size: opts.size,
        locale: opts.locale || 'fr-FR',
        min_width: opts.minWidth, min_height: opts.minHeight,
        min_duration: minDuration, max_duration: maxDuration,
      });
      const resultats = Array.isArray(data.videos) ? data.videos.map(normaliserVideo).filter(Boolean) : [];
      return { source: 'pexels', requete: query, total: data.total_results || resultats.length, page, perPage, resultats };
    },

    /** Photos mises en avant par l'équipe Pexels. */
    async curatedPhotos(opts = {}) {
      const { perPage, page } = validerCommuns(opts);
      const data = await appeler('/curated', { per_page: perPage, page });
      const resultats = Array.isArray(data.photos) ? data.photos.map(normaliserPhoto).filter(Boolean) : [];
      return { source: 'pexels', requete: null, total: data.total_results || resultats.length, page, perPage, resultats };
    },
  };
}

module.exports = { createPexelsClient, BASE_URL, normaliserPhoto, normaliserVideo };
