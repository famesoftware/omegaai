// ============================================================================
// listenbrainz.js — ListenBrainz API (gratuit, sans clé, remplaçant Last.fm)
// Vérifié le 8 déc. 2026.
// Sources : listenbrainz.readthedocs.io (docs officielles),
//   bytetools.bytevancer.com (21 août 2026),
//   endtime-instruments.org (vérifié 11 nov. 2026),
//   portalzine.de (nov. 2026 — migration Last.fm -> ListenBrainz).
//
// PLAN GRATUIT — 100 % gratuit, sans clé pour la lecture :
// - Projet de la Fondation MetaBrainz (même fondation que MusicBrainz),
//   open source, données ouvertes. En service depuis 2017.
// - Lectures publiques SANS clé : classements du site, écoutes publiques
//   d'un utilisateur, titre en cours, nombre total d'écoutes, top artistes
//   d'un utilisateur. Base : https://api.listenbrainz.org/1
// - Limites : 1 appel par seconde maximum par client + User-Agent sensé
//   identifiant l'application. Ne pas paginer tout l'historique d'un
//   utilisateur (utiliser l'export pour ça).
// - CORS : Access-Control-Allow-Origin: * — appelable depuis le navigateur.
// - Soumission d'écoutes (scrobbling) : jeton utilisateur GRATUIT requis
//   (compte ListenBrainz -> paramètres -> jeton, en-tête Authorization:
//   Token <jeton>). Import de l'historique Last.fm possible.
// - Certaines routes (ex. /popularity/...) renvoient 401 sans jeton.
// - Les artistes sont identifiés par MBID : jointure directe avec
//   MusicBrainz (discographie, relations) et Cover Art Archive (pochettes).
// - REMPLACE Last.fm pour OMEGA AI depuis que Last.fm exige Pro (1er déc. 2026).
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  construireUrl,
  gererReponse,
  creerGardeUneParSeconde,
} = require('./_commun');

const NOM = 'ListenBrainz';
const URL_API = 'https://api.listenbrainz.org/1';
const USER_AGENT = 'OMEGA-AI/1.0 (https://thefamecorporation.github.io/ ; contact Fame Software)';

const PLAGES = ['this_week', 'week', 'month', 'quarter', 'half_year', 'year', 'all_time'];

/**
 * Crée un client ListenBrainz (lecture publique, sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {number} [options.delaiMinMs] - Délai min. entre appels (défaut 1000).
 *   Mettre 0 dans les tests pour désactiver le garde-fou.
 * @param {string} [options.userAgent] - User-Agent descriptif.
 * @param {string} [options.userToken] - Jeton utilisateur GRATUIT (optionnel :
 *   requis seulement pour soumettre des écoutes / données privées).
 */
function creerClientListenBrainz({ fetchImpl, delaiMinMs, userAgent, userToken } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('ListenBrainz : aucune fonction fetch disponible.');
  }
  const agent = userAgent || USER_AGENT;
  const garde = creerGardeUneParSeconde(NOM, delaiMinMs === undefined ? 1000 : delaiMinMs);

  async function appeler(chemin, params) {
    garde.verifier();
    const url = construireUrl(`${URL_API}${chemin}`, params);
    const headers = { 'User-Agent': agent };
    if (userToken) headers.Authorization = `Token ${userToken}`;
    const reponse = await appel(url, { headers });
    return gererReponse(reponse, NOM);
  }

  function validerPlage(range) {
    if (range === undefined) return 'this_week';
    const r = validerChaine(range, 'range');
    if (!PLAGES.includes(r)) {
      throw new Error(`ListenBrainz : plage invalide « ${r} ». Valeurs acceptées : ${PLAGES.join(', ')}.`);
    }
    return r;
  }

  return {
    nom: NOM,
    PLAGES,

    /** Top artistes écoutés sur tout le site (classement mondial). */
    async getTopArtistesSite({ range, count, offset } = {}) {
      return appeler('/stats/sitewide/artists', {
        range: validerPlage(range),
        count: validerLimite(count, 10, 1, 100, 'count'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
      });
    },

    /** Top titres écoutés sur tout le site. */
    async getTopTitresSite({ range, count, offset } = {}) {
      return appeler('/stats/sitewide/recordings', {
        range: validerPlage(range),
        count: validerLimite(count, 10, 1, 100, 'count'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
      });
    },

    /** Top albums écoutés sur tout le site. */
    async getTopAlbumsSite({ range, count, offset } = {}) {
      return appeler('/stats/sitewide/releases', {
        range: validerPlage(range),
        count: validerLimite(count, 10, 1, 100, 'count'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
      });
    },

    /** Écoutes publiques récentes d'un utilisateur (nom d'utilisateur ListenBrainz). */
    async getEcoutesUtilisateur({ utilisateur, count, maxTs, minTs } = {}) {
      return appeler(`/user/${validerChaine(utilisateur, 'utilisateur')}/listens`, {
        count: validerLimite(count, 10, 1, 100, 'count'),
        max_ts: maxTs === undefined ? undefined : validerLimite(maxTs, 0, 0, 9999999999, 'maxTs'),
        min_ts: minTs === undefined ? undefined : validerLimite(minTs, 0, 0, 9999999999, 'minTs'),
      });
    },

    /** Titre en cours de lecture chez un utilisateur (public). */
    async getTitreEnCours({ utilisateur } = {}) {
      return appeler(`/user/${validerChaine(utilisateur, 'utilisateur')}/playing-now`, {});
    },

    /** Nombre total d'écoutes d'un utilisateur (public). */
    async getNombreEcoutes({ utilisateur } = {}) {
      return appeler(`/user/${validerChaine(utilisateur, 'utilisateur')}/listen-count`, {});
    },

    /** Top artistes d'un utilisateur (public). */
    async getTopArtistesUtilisateur({ utilisateur, range, count } = {}) {
      return appeler(`/stats/user/${validerChaine(utilisateur, 'utilisateur')}/artists`, {
        range: validerPlage(range),
        count: validerLimite(count, 10, 1, 100, 'count'),
      });
    },

    /** Pour les tests : réinitialise le garde-fou 1 appel/s. */
    _reinitialiserGarde() { garde.reset(); },
  };
}

module.exports = { creerClientListenBrainz, URL_API, USER_AGENT, PLAGES };
