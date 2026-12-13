'use strict';
/**
 * stackexchange.js — Stack Exchange API v2.3 (gratuit, sans clé pour la lecture).
 * Vérifié le 8 déc. 2026 — api.stackexchange.com/docs :
 *   Lecture sans clé : 300 requêtes/jour par IP (quota partagé de l'IP).
 *   Avec clé gratuite (stackapps.com, sans OAuth pour la lecture seule) :
 *   10 000 requêtes/jour. Chaque réponse indique quota_remaining ;
 *   respecter le champ « backoff » (secondes) quand il est présent.
 *   >30 req/s depuis une même IP : bannissement temporaire.
 *   Base : https://api.stackexchange.com/2.3 — paramètre site= (stackoverflow,
 *   serverfault, superuser, fr.stackoverflow...). Contenu CC BY-SA.
 * Site spécialiste (autogestion v2.2) : bunkers-os-zeta — recherche en ligne.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://api.stackexchange.com/2.3';

function createStackExchangeClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const key = opts.key ? String(opts.key).trim() : null;
  const siteDefaut = opts.site || 'stackoverflow';

  function paramsAvecCle(params) {
    const p = { ...(params || {}) };
    if (key) p.key = key;
    return p;
  }
  function get(chemin, params) {
    return appelerJson(fetchImpl, construireUrl(BASE, chemin, paramsAvecCle(params)), {}, 'Stack Exchange');
  }
  function validerSite(site) {
    const s = exigerChaine(site || siteDefaut, 'site Stack Exchange');
    if (!/^[a-z0-9.-]+$/.test(s)) throw erreur(`site Stack Exchange invalide : « ${s} » (ex. stackoverflow).`);
    return s;
  }

  return {
    id: 'stackexchange',
    /** GET /questions?order=desc&sort=activity&site= — sans clé (300/j). */
    async listQuestions(params) {
      const p = params || {};
      const pagesize = p.pagesize === undefined ? 10 : exigerEntier(p.pagesize, 'pagesize', 1, 100);
      const query = { order: 'desc', sort: 'activity', site: validerSite(p.site), pagesize };
      if (p.tagged !== undefined) query.tagged = exigerChaine(p.tagged, 'tagged');
      if (p.page !== undefined) query.page = exigerEntier(p.page, 'page', 1, 100000);
      return get('/questions', query);
    },
    /** GET /search/advanced?q=&site= — sans clé (300/j). */
    async search(requete, params) {
      const q = exigerChaine(requete, 'requête de recherche Stack Exchange');
      const p = params || {};
      const pagesize = p.pagesize === undefined ? 10 : exigerEntier(p.pagesize, 'pagesize', 1, 100);
      return get('/search/advanced', { q, order: 'desc', sort: 'relevance', site: validerSite(p.site), pagesize });
    },
    /** GET /questions/{ids}/answers?site= — sans clé (300/j). */
    async getQuestionAnswers(questionId, params) {
      const id = exigerEntier(questionId, 'id de question Stack Exchange', 1, Number.MAX_SAFE_INTEGER);
      const p = params || {};
      return get(`/questions/${id}/answers`, { order: 'desc', sort: 'votes', site: validerSite(p.site) });
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createStackExchangeClient };
}
