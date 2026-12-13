'use strict';
/**
 * internet-archive.js — Connecteur Internet Archive pour OMEGA AI.
 * Films, audios, textes et images d'archive (domaine public) — clips, samples.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://archive.org
 *   - GET /advancedsearch.php?q=<recherche> AND mediatype:<type>
 *         &fl[]=identifier&fl[]=title&fl[]=creator&fl[]=date&fl[]=downloads
 *         &fl[]=mediatype&rows=&page=&output=json
 *   - GET /metadata/{identifier} : fiche complète + liste des fichiers
 *   - Couverture d'un élément : https://archive.org/services/img/{identifier}
 *   - Détail : https://archive.org/details/{identifier}
 * - Auth : AUCUNE clé, AUCUN compte. Aucune limite officielle ;
 *   soyez poli (~1 requête/seconde). User-Agent poli recommandé.
 *   Pagination par `page` (rows : 100 fonctionne). mediatype : texts,
 *   audio, movies, image, software, collection...
 * - Licence variable par élément (souvent domaine public) : vérifiez
 *   la licence de chaque élément avant usage commercial.
 * Sources : https://archive.org/advancedsearch.php ,
 * https://raw.githubusercontent.com/browser-use/browser-harness/main/agent-workspace/domain-skills/archive-org/scraping.md
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur.
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://archive.org';
const NOM = 'Internet Archive';
const LIMITE_MSG = 'aucune limite officielle — soyez poli (environ 1 requête/seconde).';
const MEDIA_TYPES = ['texts', 'audio', 'movies', 'image', 'software', 'collection', 'data', 'etree'];

function normaliserDoc(d) {
  if (!d || typeof d !== 'object') return null;
  const titre = Array.isArray(d.title) ? d.title[0] : d.title || '';
  const createur = Array.isArray(d.creator) ? d.creator.join(', ') : d.creator || 'Créateur inconnu (Internet Archive)';
  return {
    id: d.identifier || null,
    titre,
    url: d.identifier ? `https://archive.org/details/${d.identifier}` : null,
    urlMiniature: d.identifier ? `https://archive.org/services/img/${d.identifier}` : null,
    urlPage: d.identifier ? `https://archive.org/details/${d.identifier}` : null,
    auteur: createur,
    licence: 'Licence variable par élément — vérifiez avant usage (souvent domaine public)',
    attribution: titre ? `${titre} — ${createur} (Internet Archive)` : `Élément ${d.identifier} (Internet Archive)`,
    date: d.date || d.year || '',
    telechargements: d.downloads || 0,
    source: 'internet-archive',
    type: d.mediatype === 'movies' ? 'video' : d.mediatype === 'audio' ? 'audio' : d.mediatype === 'image' ? 'image' : 'document',
  };
}

function createInternetArchiveClient(options = {}) {
  const fetchImpl = resolveFetch(options.fetchImpl);
  const userAgent = options.userAgent || 'OMEGA-AI-Fame-Software/1.0';

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Recherche. mediatype : 'movies' (vidéos), 'audio', 'texts', 'image'... rows : 1 à 100. */
    async search(requete, opts = {}) {
      const query = requireNonEmptyString(requete, 'requête');
      const mediatype = opts.mediatype || 'movies';
      if (!MEDIA_TYPES.includes(mediatype)) {
        throw new Error(`Paramètre invalide : « mediatype » doit être l'un de : ${MEDIA_TYPES.join(', ')}.`);
      }
      const rows = requireIntInRange(opts.rows, 'rows', 1, 100, 10);
      const page = requireIntInRange(opts.page, 'page', 1, 10000, 1);
      const url = new URL(`${BASE_URL}/advancedsearch.php`);
      url.searchParams.set('q', `${query} AND mediatype:${mediatype}`);
      for (const champ of ['identifier', 'title', 'creator', 'date', 'downloads', 'mediatype']) {
        url.searchParams.append('fl[]', champ);
      }
      url.searchParams.set('rows', String(rows));
      url.searchParams.set('page', String(page));
      url.searchParams.set('output', 'json');
      const res = await fetchImpl(url.toString(), { headers: { 'User-Agent': userAgent } });
      await verifierReponse(NOM, res, LIMITE_MSG);
      const data = await res.json();
      const reponse = data.response || {};
      const docs = Array.isArray(reponse.docs) ? reponse.docs : [];
      const resultats = docs.map(normaliserDoc).filter(Boolean);
      return { source: 'internet-archive', requete: query, mediatype, total: reponse.numFound || resultats.length, page, perPage: rows, resultats };
    },

    /** Fiche complète d'un élément (métadonnées + fichiers téléchargeables). */
    async getMetadata(identifier) {
      const id = requireNonEmptyString(identifier, 'identifier');
      const res = await fetchImpl(`${BASE_URL}/metadata/${encodeURIComponent(id)}`, { headers: { 'User-Agent': userAgent } });
      await verifierReponse(NOM, res, LIMITE_MSG);
      const data = await res.json();
      const meta = data.metadata || {};
      const fichiers = Array.isArray(data.files)
        ? data.files.map((f) => ({ nom: f.name, format: f.format, url: `${BASE_URL}/download/${encodeURIComponent(id)}/${encodeURIComponent(f.name)}` }))
        : [];
      return { source: 'internet-archive', identifier: id, titre: meta.title || '', createur: meta.creator || '', licence: meta.licenseurl || 'Licence variable — vérifiez avant usage', fichiers };
    },
  };
}

module.exports = { createInternetArchiveClient, BASE_URL, normaliserDoc };
