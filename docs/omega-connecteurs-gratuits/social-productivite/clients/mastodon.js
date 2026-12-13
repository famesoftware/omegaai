'use strict';
/**
 * mastodon.js — Mastodon API publique (gratuit, sans clé pour la lecture publique).
 * Vérifié le 8 déc. 2026 — docs.joinmastodon.org/api/rate-limits/
 *   Défaut par instance : 300 requêtes / 5 min, par compte ET par IP
 *   (chaque instance peut changer ces chiffres ; lire les en-têtes X-RateLimit-*).
 *   Médias : 30 envois / 30 min. Création de compte : 5 / 30 min par IP.
 *   Timelines publiques, hashtags, tendances, lookup de compte : sans auth.
 *   Publication / timeline d'accueil / recherche plein texte : OAuth requis.
 *   Pas de CORS sur la plupart des instances : appeler depuis le serveur, pas du navigateur.
 * Instance par défaut : mastodon.social (toute instance Mastodon expose la même API).
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const NOM_INSTANCE = /^[A-Za-z0-9.-]+(:[0-9]{1,5})?$/;

function createMastodonClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const instance = exigerChaine(opts.instance || 'mastodon.social', 'instance Mastodon');
  if (instance.includes('/') || instance.includes(':') && !/^[A-Za-z0-9.-]+:[0-9]+$/.test(instance) || !NOM_INSTANCE.test(instance)) {
    throw erreur(`instance Mastodon invalide : « ${instance} » (nom d'hôte seul, sans https:// ni chemin, ex. mastodon.social).`);
  }
  const base = `https://${instance}`;
  const token = opts.accessToken ? String(opts.accessToken).trim() : null;

  function entetes() {
    const h = { Accept: 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }
  function get(chemin, params) {
    return appelerJson(fetchImpl, construireUrl(base, chemin, params), { headers: entetes() }, `Mastodon (${instance})`);
  }

  return {
    id: 'mastodon',
    instance,
    /** GET /api/v2/instance — métadonnées et règles de l'instance. */
    async getInstance() {
      return get('/api/v2/instance');
    },
    /** GET /api/v1/timelines/public — timeline publique fédérée (sans auth). */
    async publicTimeline(params) {
      const p = params || {};
      const limit = p.limit === undefined ? 20 : exigerEntier(p.limit, 'limit', 1, 40);
      return get('/api/v1/timelines/public', { local: p.local === true ? 'true' : undefined, limit });
    },
    /** GET /api/v1/timelines/tag/{hashtag} — sans auth. */
    async hashtagTimeline(hashtag, params) {
      const tag = exigerChaine(hashtag, 'hashtag').replace(/^#/, '');
      if (!/^[A-Za-z0-9_]+$/.test(tag)) {
        throw erreur(`hashtag invalide : « ${hashtag} » (lettres, chiffres et _ seulement, sans #).`);
      }
      const p = params || {};
      const limit = p.limit === undefined ? 20 : exigerEntier(p.limit, 'limit', 1, 40);
      return get(`/api/v1/timelines/tag/${encodeURIComponent(tag)}`, { limit });
    },
    /** GET /api/v1/accounts/lookup?acct= — sans auth. */
    async lookupAccount(acct) {
      return get('/api/v1/accounts/lookup', { acct: exigerChaine(acct, 'acct (ex. @utilisateur@instance)') });
    },
    /** GET /api/v1/trends/tags — sans auth. */
    async trendingTags(params) {
      const p = params || {};
      const limit = p.limit === undefined ? 10 : exigerEntier(p.limit, 'limit', 1, 20);
      return get('/api/v1/trends/tags', { limit });
    },
    /**
     * POST /api/v1/statuses — publication. BLOQUÉ sans OAuth :
     * il faut un compte sur l'instance + une application enregistrée + un access token.
     */
    async postStatus(texte) {
      const status = exigerChaine(texte, 'texte du statut');
      if (!token) {
        throw erreur('Publication Mastodon bloquée : OAuth requis. Créer un compte sur l\'instance, enregistrer une application et fournir accessToken — la lecture publique, elle, reste sans clé.');
      }
      return appelerJson(fetchImpl, construireUrl(base, '/api/v1/statuses'), {
        method: 'POST',
        headers: { ...entetes(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }, `Mastodon (${instance})`);
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createMastodonClient };
}
