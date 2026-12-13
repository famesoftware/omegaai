'use strict';
/**
 * reddit.js — Reddit Data API (OAuth UNIQUEMENT depuis le 28 mai 2026).
 * HONNÊTETÉ VÉRIFIÉE le 8 déc. 2026 :
 *   Reddit a annoncé le 28 mai 2026 la fermeture des endpoints .json NON
 *   authentifiés (« scraping without accountability »). Depuis, un appel
 *   sans OAuth renvoie en général HTTP 403. Il n'y a PLUS de plan gratuit
 *   anonyme. Les anciennes limites (10 req/min sans auth) sont HISTORIQUES.
 *   Sources : github.com/verebelyin/vibe-quant (recherche d'accès, juil. 2026),
 *   fetchlayer.dev/blog/reddit-api-rate-limits, dev.to — « Why Reddit Blocked
 *   Unauthenticated JSON in 2026 ».
 *   Voie conforme restante : application Reddit (reddit.com/prefs/apps) +
 *   OAuth2, 100 req/min par client ID (en-têtes X-Ratelimit-*), User-Agent
 *   obligatoire au format <plateforme>:<app ID>:<version> (par /u/<nom>).
 *   Le RSS Reddit est lui aussi dégradé (~1 req/min anonyme + 429/403).
 * Ce client N'ESSAIE PAS le .json anonyme : il refuse explicitement, et
 * n'utilise que oauth.reddit.com avec un jeton.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const NOM_SUBREDDIT = /^[A-Za-z0-9_]+$/;

function createRedditClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const clientId = opts.clientId ? String(opts.clientId).trim() : null;
  const clientSecret = opts.clientSecret ? String(opts.clientSecret).trim() : null;
  const userAgent = exigerChaine(
    opts.userAgent || 'omega-ai-fame-software:1.0 (par /u/SteveFame)',
    'userAgent Reddit',
  );

  function exigerIdentifiants() {
    if (!clientId || !clientSecret) {
      throw erreur('Reddit bloqué : OAuth requis. Créer une application sur reddit.com/prefs/apps et fournir clientId + clientSecret (aucun appel anonyme possible depuis le 28 mai 2026).');
    }
  }

  return {
    id: 'reddit',
    /**
     * Lecture publique SANS auth : FERMÉE. Cette méthode existe pour que
     * l'échec soit explicite au lieu d'un 403 silencieux.
     */
    async lireSansAuthentification(subreddit) {
      exigerChaine(subreddit, 'subreddit');
      throw erreur('Reddit : lecture .json sans authentification fermée par Reddit le 28 mai 2026 (HTTP 403 en général). Utiliser getAccessToken() puis getSubredditPosts() avec OAuth (100 req/min).');
    },
    /** POST https://www.reddit.com/api/v1/access_token — grant client_credentials. */
    async getAccessToken() {
      exigerIdentifiants();
      const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const donnees = await appelerJson(fetchImpl, 'https://www.reddit.com/api/v1/access_token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': userAgent,
        },
        body: 'grant_type=client_credentials',
      }, 'Reddit (OAuth)');
      if (!donnees || !donnees.access_token) {
        throw erreur('Reddit (OAuth) : aucun access_token reçu. Vérifier clientId / clientSecret.');
      }
      return donnees;
    },
    /** GET https://oauth.reddit.com/r/{sub}/{tri} — tri : hot | new | top | rising. */
    async getSubredditPosts(subreddit, params, accessToken) {
      const sub = exigerChaine(subreddit, 'subreddit');
      if (!NOM_SUBREDDIT.test(sub)) {
        throw erreur(`subreddit invalide : « ${sub} » (lettres, chiffres et _ seulement).`);
      }
      const jeton = accessToken ? String(accessToken).trim() : null;
      if (!jeton) {
        throw erreur('Reddit : accessToken OAuth obligatoire (getAccessToken() d\'abord). La lecture anonyme est fermée depuis le 28 mai 2026.');
      }
      const p = params || {};
      const tri = p.sort === undefined ? 'hot' : exigerChaine(p.sort, 'sort');
      if (!['hot', 'new', 'top', 'rising'].includes(tri)) {
        throw erreur('sort doit être « hot », « new », « top » ou « rising ».');
      }
      const limit = p.limit === undefined ? 25 : exigerEntier(p.limit, 'limit', 1, 100);
      return appelerJson(fetchImpl, construireUrl('https://oauth.reddit.com', `/r/${sub}/${tri}`, { limit }), {
        headers: { Authorization: `Bearer ${jeton}`, 'User-Agent': userAgent },
      }, 'Reddit (OAuth)');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createRedditClient };
}
