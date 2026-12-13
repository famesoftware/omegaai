'use strict';
/**
 * lemmy.js — Lemmy API v3 (gratuit, sans clé pour la lecture publique).
 * Vérifié le 8 déc. 2026 — join-lemmy.org / lemmy.world/api/v3 :
 *   Chaque instance expose /api/v3 ; lectures publiques sans auth.
 *   GET /post/list?community_name=&sort=Hot|New|Top...&limit= (max 50
 *   par requête sur lemmy.world — limit=100 y renvoie une erreur).
 *   GET /community/list, /community, /comment/list, /search, /site.
 *   CORS : origine reflétée (navigateur OK sur lemmy.world / lemmy.ml).
 *   Limites publiées par l'instance dans /site (local_site_rate_limit).
 *   Voter / publier / s'abonner : compte + JWT (connexion sur l'instance).
 *   Alternative libre à Reddit, dont le JSON public est fermé depuis 2026.
 * Site spécialiste (autogestion v2.2) : xchange — réseau social (veille).
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const NOM_INSTANCE = /^[A-Za-z0-9.-]+(:[0-9]{1,5})?$/;

function createLemmyClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const instance = exigerChaine(opts.instance || 'lemmy.world', 'instance Lemmy');
  if (instance.includes('/') || !NOM_INSTANCE.test(instance)) {
    throw erreur(`instance Lemmy invalide : « ${instance} » (nom d'hôte seul, sans https:// ni chemin, ex. lemmy.world).`);
  }
  const base = `https://${instance}/api/v3`;

  function get(chemin, params) {
    return appelerJson(fetchImpl, construireUrl(base, chemin, params), {}, `Lemmy (${instance})`);
  }

  return {
    id: 'lemmy',
    instance,
    /** GET /site — infos de l'instance, version, limites publiées. */
    async getSite() {
      return get('/site');
    },
    /** GET /post/list — sans auth. sort : Hot, New, TopHour, TopDay, TopWeek... */
    async listPosts(params) {
      const p = params || {};
      const limit = p.limit === undefined ? 20 : exigerEntier(p.limit, 'limit', 1, 50);
      const query = { limit };
      if (p.community_name !== undefined) query.community_name = exigerChaine(p.community_name, 'community_name');
      if (p.sort !== undefined) {
        const tri = exigerChaine(p.sort, 'sort');
        if (!['Hot', 'New', 'TopHour', 'TopSixHour', 'TopTwelveHour', 'TopDay', 'TopWeek', 'TopMonth', 'TopYear', 'Active', 'Scaled', 'Controversial', 'MostComments', 'NewComments'].includes(tri)) {
          throw erreur(`sort Lemmy invalide : « ${tri} » (ex. Hot, New, TopDay).`);
        }
        query.sort = tri;
      }
      if (p.page_cursor !== undefined) query.page_cursor = exigerChaine(p.page_cursor, 'page_cursor');
      return get('/post/list', query);
    },
    /** GET /community/list — sans auth. */
    async listCommunities(params) {
      const p = params || {};
      const limit = p.limit === undefined ? 20 : exigerEntier(p.limit, 'limit', 1, 50);
      return get('/community/list', { limit, sort: p.sort === undefined ? 'TopAll' : exigerChaine(p.sort, 'sort') });
    },
    /** GET /search?q=&type_=Posts — sans auth. */
    async search(requete, params) {
      const q = exigerChaine(requete, 'requête de recherche Lemmy');
      const p = params || {};
      const limit = p.limit === undefined ? 10 : exigerEntier(p.limit, 'limit', 1, 50);
      return get('/search', { q, type_: p.type_ === undefined ? 'Posts' : exigerChaine(p.type_, 'type_'), limit });
    },
    /** GET /comment/list?post_id= — sans auth. */
    async listComments(postId, params) {
      const p = params || {};
      const limit = p.limit === undefined ? 20 : exigerEntier(p.limit, 'limit', 1, 50);
      return get('/comment/list', { post_id: exigerEntier(postId, 'post_id', 1, Number.MAX_SAFE_INTEGER), limit });
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createLemmyClient };
}
