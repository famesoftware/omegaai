'use strict';
/**
 * bluesky.js — Bluesky / AT Protocol (gratuit, ouvert, sans révision d'app).
 * Vérifié le 8 déc. 2026 — lexiques app.bsky.* ; public.api.bsky.app.
 *   Lecture publique SANS auth sur https://public.api.bsky.app/xrpc :
 *   getProfile, getAuthorFeed, getPostThread, getPosts, getFollowers/Follows.
 *   AVEC auth requise : getTimeline (fil d'accueil), searchPosts (403 sans
 *   auth sur l'AppView publique), getActorLikes, et toute écriture.
 *   Auth : compte Bluesky + mot de passe d'application
 *   (Réglages > Mots de passe d'application), session via
 *   com.atproto.server.createSession sur bsky.social (PDS).
 *   Publication : com.atproto.repo.createRecord, record app.bsky.feed.post.
 *   Texte : 300 caractères maximum. Aucun tarif, aucune limite publiée
 *   de type « requêtes/mois » — respecter les 429 et ne pas abuser.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const PUBLIC = 'https://public.api.bsky.app/xrpc';
const PDS = 'https://bsky.social/xrpc';

function createBlueskyClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const identifier = opts.identifier ? String(opts.identifier).trim() : null;
  const appPassword = opts.appPassword ? String(opts.appPassword).trim() : null;

  function exigerAuth() {
    if (!identifier || !appPassword) {
      throw erreur('Bluesky bloqué pour cette action : authentification requise. Créer un compte Bluesky gratuit puis un mot de passe d\'application (Réglages > Mots de passe d\'application) et fournir identifier + appPassword.');
    }
  }

  async function login() {
    exigerAuth();
    const session = await appelerJson(fetchImpl, `${PDS}/com.atproto.server.createSession`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password: appPassword }),
    }, 'Bluesky (connexion)');
    if (!session || !session.accessJwt) {
      throw erreur('Bluesky (connexion) : aucun accessJwt reçu. Vérifier identifier / mot de passe d\'application.');
    }
    return session;
  }

  return {
    id: 'bluesky',
    /** GET app.bsky.actor.getProfile — public, sans auth. */
    async getProfile(actor) {
      const a = exigerChaine(actor, 'actor (handle ou DID)');
      return appelerJson(fetchImpl, construireUrl(PUBLIC, '/app.bsky.actor.getProfile', { actor: a }), {}, 'Bluesky');
    },
    /** GET app.bsky.feed.getAuthorFeed — public, sans auth. */
    async getAuthorFeed(actor, params) {
      const a = exigerChaine(actor, 'actor (handle ou DID)');
      const p = params || {};
      const limit = p.limit === undefined ? 25 : exigerEntier(p.limit, 'limit', 1, 100);
      const query = { actor: a, limit };
      if (p.filter !== undefined) {
        const filtre = exigerChaine(p.filter, 'filter');
        if (!['posts_with_replies', 'posts_no_replies', 'posts_with_media', 'posts_and_author_threads'].includes(filtre)) {
          throw erreur('filter doit être « posts_with_replies », « posts_no_replies », « posts_with_media » ou « posts_and_author_threads ».');
        }
        query.filter = filtre;
      }
      if (p.cursor !== undefined) query.cursor = exigerChaine(p.cursor, 'cursor');
      return appelerJson(fetchImpl, construireUrl(PUBLIC, '/app.bsky.feed.getAuthorFeed', query), {}, 'Bluesky');
    },
    /** GET app.bsky.feed.getPostThread — public, sans auth. */
    async getPostThread(uri, params) {
      const u = exigerChaine(uri, 'uri du post (at://...)');
      if (!u.startsWith('at://')) throw erreur(`uri invalide : « ${u} » (format at://did/.../app.bsky.feed.post/...).`);
      const p = params || {};
      const query = { uri: u };
      if (p.depth !== undefined) query.depth = exigerEntier(p.depth, 'depth', 0, 1000);
      return appelerJson(fetchImpl, construireUrl(PUBLIC, '/app.bsky.feed.getPostThread', query), {}, 'Bluesky');
    },
    /** GET app.bsky.feed.getTimeline — AUTH requise (fil d'accueil du compte). */
    async getTimeline(params) {
      exigerAuth();
      const session = await login();
      const p = params || {};
      const limit = p.limit === undefined ? 25 : exigerEntier(p.limit, 'limit', 1, 100);
      return appelerJson(fetchImpl, construireUrl(PDS, '/app.bsky.feed.getTimeline', { limit }), {
        headers: { Authorization: `Bearer ${session.accessJwt}` },
      }, 'Bluesky');
    },
    /** GET app.bsky.feed.searchPosts — AUTH requise (403 sans auth sur l'AppView publique). */
    async searchPosts(q, params) {
      const requete = exigerChaine(q, 'q (recherche Bluesky)');
      exigerAuth();
      const session = await login();
      const p = params || {};
      const limit = p.limit === undefined ? 25 : exigerEntier(p.limit, 'limit', 1, 100);
      return appelerJson(fetchImpl, construireUrl(PDS, '/app.bsky.feed.searchPosts', { q: requete, limit }), {
        headers: { Authorization: `Bearer ${session.accessJwt}` },
      }, 'Bluesky');
    },
    /** POST com.atproto.repo.createRecord — publication, AUTH requise, 300 caractères max. */
    async createPost(texte) {
      const t = exigerChaine(texte, 'texte du post Bluesky');
      if (t.length > 300) throw erreur('Post Bluesky trop long : 300 caractères maximum.');
      exigerAuth();
      const session = await login();
      return appelerJson(fetchImpl, `${PDS}/com.atproto.repo.createRecord`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.accessJwt}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo: session.did,
          collection: 'app.bsky.feed.post',
          record: { $type: 'app.bsky.feed.post', text: t, createdAt: new Date().toISOString() },
        }),
      }, 'Bluesky');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createBlueskyClient };
}
