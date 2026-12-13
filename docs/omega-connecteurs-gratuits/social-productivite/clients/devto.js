'use strict';
/**
 * devto.js — DEV.to / Forem API publique (gratuit, sans clé pour la lecture).
 * Vérifié le 8 déc. 2026 — dev.to/api (docs Forem) :
 *   Lecture publique sans clé : GET https://dev.to/api/articles,
 *   /articles/{id}, /articles/search, /users/by_username, /comments, /tags.
 *   CORS : oui pour les lectures publiques (navigateur OK).
 *   Limite : ~10 req/s par IP (docs) ; rafales de ~6 appels rapides → 429
 *   avec Retry-After: 1 s. Écriture / brouillons / stats : clé api-key
 *   (dev.to/settings/extensions), en-tête « api-key », serveur seulement.
 * Site spécialiste (autogestion v2.2) : bunkers-os-zeta — veille/recherche.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://dev.to/api';

function createDevToClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const apiKey = opts.apiKey ? String(opts.apiKey).trim() : null;

  function entetes() {
    const h = { Accept: 'application/vnd.forem.api-v1+json' };
    if (apiKey) h['api-key'] = apiKey;
    return h;
  }
  function get(chemin, params) {
    return appelerJson(fetchImpl, construireUrl(BASE, chemin, params), { headers: entetes() }, 'DEV.to');
  }

  return {
    id: 'devto',
    /** GET /articles?tag=&top=&per_page= — lecture publique, sans clé. */
    async listArticles(params) {
      const p = params || {};
      const perPage = p.per_page === undefined ? 10 : exigerEntier(p.per_page, 'per_page', 1, 1000);
      const query = { per_page: perPage };
      if (p.tag !== undefined) query.tag = exigerChaine(p.tag, 'tag');
      if (p.username !== undefined) query.username = exigerChaine(p.username, 'username');
      if (p.top !== undefined) {
        const top = exigerEntier(p.top, 'top', 1, 365);
        query.top = top;
      }
      if (p.page !== undefined) query.page = exigerEntier(p.page, 'page', 1, 100000);
      return get('/articles', query);
    },
    /** GET /articles/search?q= — sans clé. */
    async searchArticles(requete, params) {
      const q = exigerChaine(requete, 'requête de recherche DEV.to');
      const p = params || {};
      const perPage = p.per_page === undefined ? 10 : exigerEntier(p.per_page, 'per_page', 1, 1000);
      return get('/articles/search', { q, per_page: perPage });
    },
    /** GET /articles/{id} — sans clé. */
    async getArticle(id) {
      return get(`/articles/${exigerEntier(id, 'id d\'article DEV.to', 1, Number.MAX_SAFE_INTEGER)}`);
    },
    /** GET /users/by_username?url= — sans clé. */
    async getUserByUsername(username) {
      return get('/users/by_username', { url: exigerChaine(username, 'username DEV.to') });
    },
    /** GET /comments?a_id= — sans clé. */
    async getComments(articleId) {
      return get('/comments', { a_id: exigerEntier(articleId, 'a_id (id d\'article)', 1, Number.MAX_SAFE_INTEGER) });
    },
    /**
     * POST /articles — publication. BLOQUÉ sans clé api-key.
     */
    async createArticle(article) {
      if (!apiKey) {
        throw erreur('Publication DEV.to bloquée : clé api-key requise (gratuite, dev.to/settings/extensions). La lecture publique, elle, reste sans clé.');
      }
      if (!article || typeof article !== 'object') throw erreur('createArticle DEV.to : fournir un objet article {title, body_markdown, ...}.');
      exigerChaine(article.title, 'article.title');
      exigerChaine(article.body_markdown, 'article.body_markdown');
      return appelerJson(fetchImpl, construireUrl(BASE, '/articles'), {
        method: 'POST', headers: { ...entetes(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ article }),
      }, 'DEV.to');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createDevToClient };
}
