'use strict';
/**
 * hackernews.js — Hacker News API Firebase v0 (gratuit, sans clé, sans compte).
 * Vérifié le 8 déc. 2026 — github.com/HackerNews/API :
 *   Base : https://hacker-news.firebaseio.com/v0/ — aucune clé, aucune
 *   limite de débit publiée dans le README (« currently no rate limit »),
 *   CORS Access-Control-Allow-Origin: * (navigateur OK).
 *   /topstories.json, /newstories.json, /beststories.json → jusqu'à 500 IDs.
 *   /item/{id}.json → un item (story, comment, job, poll).
 *   /user/{username}.json → profil public. Lecture seule, pas de recherche
 *   (recherche = API Algolia hn.algolia.com/api/v1/search, aussi gratuite
 *   et sans clé, 10 000 req/h par IP — implémentée ici en search()).
 * Site spécialiste (autogestion v2.2) : bunkers-os-zeta — veille/recherche.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://hacker-news.firebaseio.com/v0';
const ALGOLIA = 'https://hn.algolia.com/api/v1';

function createHackerNewsClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;

  async function liste(nom, limit) {
    const ids = await appelerJson(fetchImpl, `${BASE}/${nom}.json`, {}, 'Hacker News');
    if (!Array.isArray(ids)) throw erreur(`Hacker News : réponse inattendue pour ${nom} (liste d'IDs attendue).`);
    return ids.slice(0, limit);
  }

  return {
    id: 'hackernews',
    /** GET /v0/topstories.json (+ détails des N premiers). */
    async topStories(params) {
      const p = params || {};
      const limit = p.limit === undefined ? 10 : exigerEntier(p.limit, 'limit', 1, 50);
      const ids = await liste('topstories', limit);
      const items = await Promise.all(ids.map((id) => this.getItem(id)));
      return items.filter(Boolean);
    },
    /** GET /v0/newstories.json (IDs seulement si details=false). */
    async newStories(params) {
      const p = params || {};
      const limit = p.limit === undefined ? 10 : exigerEntier(p.limit, 'limit', 1, 50);
      return liste('newstories', limit);
    },
    /** GET /v0/item/{id}.json */
    async getItem(id) {
      const itemId = exigerEntier(id, 'id d\'item Hacker News', 1, Number.MAX_SAFE_INTEGER);
      return appelerJson(fetchImpl, `${BASE}/item/${itemId}.json`, {}, 'Hacker News');
    },
    /** GET /v0/user/{username}.json */
    async getUser(username) {
      return appelerJson(fetchImpl, `${BASE}/user/${exigerChaine(username, 'username Hacker News')}.json`, {}, 'Hacker News');
    },
    /** GET hn.algolia.com/api/v1/search?query=... — recherche plein texte, sans clé. */
    async search(requete, params) {
      const q = exigerChaine(requete, 'requête de recherche Hacker News');
      const p = params || {};
      const hitsPerPage = p.hitsPerPage === undefined ? 10 : exigerEntier(p.hitsPerPage, 'hitsPerPage', 1, 100);
      return appelerJson(fetchImpl, construireUrl(ALGOLIA, '/search', { query: q, hitsPerPage }), {}, 'Hacker News (Algolia)');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createHackerNewsClient };
}
