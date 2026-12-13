'use strict';
/**
 * wikimedia-commons.js — Connecteur Wikimedia Commons API pour OMEGA AI.
 * Images, vidéos et audios libres (Wikipédia) — pochettes, visuels, clips.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://commons.wikimedia.org/w/api.php
 *   GET ?action=query&format=json&formatversion=2&generator=search
 *       &gsrnamespace=6&gsrlimit=&gsrsearch=<recherche filetype:bitmap>
 *       &prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=640
 *       &iiextmetadatafilter=LicenseShortName|Artist&origin=*
 * - Auth : AUCUNE clé, AUCUN compte. `origin=*` obligatoire pour le CORS
 *   navigateur. Wikimedia demande un User-Agent avec contact
 *   (en-tête `Api-User-Agent`) — sinon blocage possible.
 * - Limite : AUCUNE limite dure publiée pour la lecture ; Wikimedia demande
 *   des requêtes en série (pas en parallèle massif). Soyez poli : 1 req/s.
 * - Licence variable par fichier : lire extmetadata.LicenseShortName + Artist.
 * Sources : https://www.mediawiki.org/wiki/API:Main_page ,
 * https://cors.dev/guides/free-image-api ,
 * https://bettersheets.co/blog/wikimedia-commons-api-google-sheets
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur (CORS * avec origin=*).
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
  nettoyerHtml,
} = require('./_common');

const BASE_URL = 'https://commons.wikimedia.org/w/api.php';
const NOM = 'Wikimedia Commons';
const LIMITE_MSG = 'pas de limite dure publiée ; envoyez les requêtes en série et restez poli (environ 1 requête/seconde).';

const FILE_TYPES = ['bitmap', 'video', 'audio', 'drawing', 'multimedia'];

function normaliserPage(p) {
  if (!p || typeof p !== 'object') return null;
  const info = Array.isArray(p.imageinfo) && p.imageinfo[0] ? p.imageinfo[0] : {};
  const meta = info.extmetadata || {};
  const licence = meta.LicenseShortName ? nettoyerHtml(meta.LicenseShortName.value) : 'Licence inconnue — vérifiez avant usage';
  const auteur = meta.Artist ? nettoyerHtml(meta.Artist.value) : 'Auteur Wikimedia Commons';
  const mime = info.mime || '';
  return {
    id: p.pageid || null,
    titre: (p.title || '').replace(/^File:/, ''),
    url: info.url || null,
    urlMiniature: info.thumburl || info.url || null,
    urlPage: info.descriptionurl || null,
    auteur,
    licence,
    attribution: `${(p.title || '').replace(/^File:/, '')} — ${auteur} (${licence}), via Wikimedia Commons`,
    largeur: info.width || null,
    hauteur: info.height || null,
    mime,
    source: 'wikimedia-commons',
    type: mime.indexOf('video') === 0 ? 'video' : mime.indexOf('audio') === 0 ? 'audio' : 'image',
  };
}

function createWikimediaClient(options = {}) {
  const fetchImpl = resolveFetch(options.fetchImpl);
  const userAgent = options.userAgent || 'OMEGA-AI-Fame-Software/1.0';

  async function appeler(params) {
    const url = new URL(BASE_URL);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url.toString(), { headers: { 'Api-User-Agent': userAgent } });
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /**
     * Recherche de fichiers. fileType : 'bitmap' (images), 'video', 'audio'.
     * limit : 1 à 50.
     */
    async searchFiles(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const limit = requireIntInRange(opts.limit, 'limit', 1, 50, 10);
      const fileType = opts.fileType || 'bitmap';
      if (!FILE_TYPES.includes(fileType)) {
        throw new Error(`Paramètre invalide : « fileType » doit être l'une de : ${FILE_TYPES.join(', ')}.`);
      }
      const thumbWidth = requireIntInRange(opts.thumbWidth, 'thumbWidth', 1, 2000, 640);
      const data = await appeler({
        action: 'query', format: 'json', formatversion: 2,
        generator: 'search', gsrnamespace: 6, gsrlimit: limit,
        gsrsearch: `${query} filetype:${fileType}`,
        prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata',
        iiurlwidth: thumbWidth, iiextmetadatafilter: 'LicenseShortName|Artist',
        origin: '*',
      });
      const pages = data.query && data.query.pages ? data.query.pages : [];
      const triees = pages.slice().sort((a, b) => (a.index || 0) - (b.index || 0));
      const resultats = triees.map(normaliserPage).filter(Boolean);
      return { source: 'wikimedia-commons', requete: query, fileType, total: resultats.length, resultats };
    },

    /** Raccourci : images uniquement. */
    async searchImages(requete, opts = {}) {
      return this.searchFiles(requete, { ...opts, fileType: 'bitmap' });
    },

    /** Raccourci : vidéos uniquement. */
    async searchVideos(requete, opts = {}) {
      return this.searchFiles(requete, { ...opts, fileType: 'video' });
    },
  };
}

module.exports = { createWikimediaClient, BASE_URL, normaliserPage };
