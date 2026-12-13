'use strict';
/**
 * coverr.js — Connecteur Coverr API pour OMEGA AI.
 * Vidéos stock gratuites (HD/4K) — fonds vidéo, clips, posts.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://api.coverr.co — GET /videos?query=&page=&page_size=&sort=&filter=
 *   Détail : GET /videos/:id — Statistique téléchargement : PATCH /videos/:id/stats/downloads
 * - Auth : clé API gratuite en en-tête `x-api-key` (jamais en front : la clé
 *   est liée aux URL signées — appel CÔTÉ SERVEUR uniquement).
 * - Plan gratuit (clé Démo) : 50 appels/heure. Production : 2 000 appels/heure.
 *   ⚠️ Chiffres à confirmer : la page d'accueil Coverr mentionne aussi
 *   « 1 000 appels gratuits par mois » pour l'API/MCP — la doc Démo dit 50/h.
 *   Les deux chiffres sont notés dans le registre, à re-vérifier au premier appel.
 * - Règles : clé Démo = vidéos GRATUITES seulement (filtre is_premium:false),
 *   crédit Coverr requis sur la clé Démo ; appeler PATCH /videos/:id/stats/downloads
 *   quand un utilisateur sélectionne/télécharge une vidéo.
 * - Licence Coverr : usage personnel et commercial gratuit pour les vidéos
 *   gratuites ; revente et entraînement IA interdits.
 * Sources : https://api.coverr.co/docs/ , https://api.coverr.co/docs/videos/ ,
 * https://coverr.co/ , https://agentgid.com/assets/coverr/
 *
 * Aucune clé en dur : passez `apiKey` (variable d'environnement côté serveur).
 */
const {
  resolveFetch,
  requireApiKey,
  requireNonEmptyString,
  requireIntInRange,
  requirePage,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://api.coverr.co';
const NOM = 'Coverr';
const LIMITE_MSG = 'limite clé Démo : 50 appels/heure (chiffre de la doc ; la page d’accueil mentionne aussi 1 000 appels/mois — à confirmer).';

const SORTS = ['popular', 'date', 'trending'];

function normaliserVideo(v) {
  if (!v || typeof v !== 'object') return null;
  const urls = v.urls || {};
  return {
    id: v.id || null,
    titre: v.title || v.name || '',
    url: urls.mp4_preview || urls.download || null,
    urlApercu: urls.mp4_preview || null,
    urlMiniature: urls.poster || null,
    urlPage: v.url || null,
    auteur: 'Coverr',
    licence: 'Licence Coverr (gratuit, usage commercial OK pour les vidéos gratuites ; crédit Coverr requis sur clé Démo)',
    attribution: 'Vidéo via Coverr',
    largeur: v.width || null,
    hauteur: v.height || null,
    dureeSecondes: v.duration || null,
    gratuit: v.is_premium === false || v.is_premium === undefined ? true : false,
    source: 'coverr',
    type: 'video',
  };
}

function createCoverrClient(options = {}) {
  const apiKey = requireApiKey(options.apiKey, NOM);
  const fetchImpl = resolveFetch(options.fetchImpl);

  async function appeler(chemin, params, methode) {
    const url = new URL(BASE_URL + chemin);
    for (const [k, v] of Object.entries(params || {})) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url.toString(), {
      method: methode || 'GET',
      headers: { 'x-api-key': apiKey },
    });
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Recherche de vidéos gratuites. page : défaut 0 (doc Coverr). */
    async searchVideos(requete, opts = {}) {
      const query = typeof requete === 'string' ? requete.trim() : '';
      const page = requirePage(opts.page, 0);
      const pageSize = requireIntInRange(opts.pageSize, 'pageSize', 1, 100, 20);
      if (opts.sort && !SORTS.includes(opts.sort)) {
        throw new Error(`Paramètre invalide : « sort » doit être l'une de : ${SORTS.join(', ')}.`);
      }
      const filtres = [];
      if (opts.freeOnly !== false) filtres.push('is_premium:false');
      if (opts.filter) filtres.push(opts.filter);
      const data = await appeler('/videos', {
        query, page, page_size: pageSize,
        sort: opts.sort || 'popular',
        filter: filtres.length ? filtres.join(',') : undefined,
        urls: 'true',
      });
      const liste = Array.isArray(data) ? data : (Array.isArray(data.videos) ? data.videos : []);
      const resultats = liste.map(normaliserVideo).filter(Boolean);
      return { source: 'coverr', requete: query, total: resultats.length, page, perPage: pageSize, resultats };
    },

    /** Une vidéo par son id. */
    async getVideo(id) {
      const identifiant = requireNonEmptyString(id, 'id de la vidéo');
      const data = await appeler(`/videos/${encodeURIComponent(identifiant)}`, {});
      return normaliserVideo(data.video || data);
    },

    /** À appeler quand un utilisateur sélectionne/télécharge une vidéo (règle Coverr). */
    async recordDownload(id) {
      const identifiant = requireNonEmptyString(id, 'id de la vidéo');
      await appeler(`/videos/${encodeURIComponent(identifiant)}/stats/downloads`, {}, 'PATCH');
      return true;
    },
  };
}

module.exports = { createCoverrClient, BASE_URL, normaliserVideo };
