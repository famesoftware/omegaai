'use strict';
/**
 * matrix.js — Matrix Client-Server API (gratuit, compte gratuit sur un homeserver).
 * Vérifié le 8 déc. 2026 — spec.matrix.org (Client-Server API) :
 *   Protocole ouvert, gratuit, sans clé centrale : on choisit un homeserver
 *   (ex. matrix.org — inscription gratuite, ou son propre serveur).
 *   GET/POST /_matrix/client/v3/publicRooms — liste des salons publics,
 *   SANS authentification (authentication: None dans la spec).
 *   POST /_matrix/client/v3/login {type: "m.login.password", user, password}
 *   → access_token. Lire / écrire ensuite avec Bearer.
 *   POST /_matrix/client/v3/register?kind=guest — accès invité (peut être
 *   désactivé par le homeserver, ex. matrix.org ne l'accepte plus).
 *   Aucune limite de débit publiée ici : chaque homeserver fixe les siennes.
 *   Messages chiffrés de bout en bout : ce client ne gère que le texte clair.
 * Site spécialiste (autogestion v2.2) : relay — communication unifiée.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

function createMatrixClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const homeserver = exigerChaine(opts.homeserver || 'https://matrix.org', 'homeserver Matrix');
  if (!/^https?:\/\/.+/.test(homeserver)) {
    throw erreur(`homeserver Matrix invalide : « ${homeserver} » (URL http(s) requise, ex. https://matrix.org).`);
  }
  const base = homeserver.replace(/\/+$/, '');
  const token = opts.accessToken ? String(opts.accessToken).trim() : null;

  function entetes() {
    const h = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }

  return {
    id: 'matrix',
    homeserver: base,
    /** POST /_matrix/client/v3/publicRooms — sans auth (spec : authentication None). */
    async listPublicRooms(params) {
      const p = params || {};
      const corps = {};
      if (p.limit !== undefined) corps.limit = exigerEntier(p.limit, 'limit', 1, 100);
      if (p.filter !== undefined) corps.filter = p.filter;
      return appelerJson(fetchImpl, `${base}/_matrix/client/v3/publicRooms`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
      }, 'Matrix');
    },
    /** POST /_matrix/client/v3/login — mot de passe, retourne access_token. */
    async login(params) {
      const p = params || {};
      const user = exigerChaine(p.user, 'user Matrix (ex. @steve:matrix.org)');
      const password = exigerChaine(p.password, 'password Matrix');
      return appelerJson(fetchImpl, `${base}/_matrix/client/v3/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'm.login.password', identifier: { type: 'm.id.user', user }, password }),
      }, 'Matrix');
    },
    /** GET /_matrix/client/v3/rooms/{roomId}/messages — accessToken requis. */
    async getRoomMessages(roomId, params) {
      if (!token) {
        throw erreur('Matrix bloqué pour la lecture des messages : accessToken requis. Se connecter d\'abord avec login() (compte gratuit sur le homeserver). Seule la liste des salons publics est sans auth.');
      }
      const p = params || {};
      const dir = p.dir === undefined ? 'b' : exigerChaine(p.dir, 'dir');
      if (!['b', 'f'].includes(dir)) throw erreur('dir Matrix doit être « b » (en arrière) ou « f » (en avant).');
      return appelerJson(fetchImpl, construireUrl(base, `/_matrix/client/v3/rooms/${encodeURIComponent(exigerChaine(roomId, 'roomId Matrix'))}/messages`, {
        dir, limit: p.limit === undefined ? 20 : exigerEntier(p.limit, 'limit', 1, 100),
      }), { headers: entetes() }, 'Matrix');
    },
    /** PUT /_matrix/client/v3/rooms/{roomId}/send/m.room.message/{txnId} — token requis. */
    async sendMessage(roomId, texte, txnId) {
      if (!token) {
        throw erreur('Matrix bloqué pour l\'envoi : accessToken requis. Se connecter d\'abord avec login().');
      }
      const message = exigerChaine(texte, 'texte du message Matrix');
      const txn = txnId ? String(txnId) : `omega-${Date.now()}`;
      return appelerJson(fetchImpl, `${base}/_matrix/client/v3/rooms/${encodeURIComponent(exigerChaine(roomId, 'roomId Matrix'))}/send/m.room.message/${encodeURIComponent(txn)}`, {
        method: 'PUT', headers: entetes(),
        body: JSON.stringify({ msgtype: 'm.text', body: message }),
      }, 'Matrix');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createMatrixClient };
}
