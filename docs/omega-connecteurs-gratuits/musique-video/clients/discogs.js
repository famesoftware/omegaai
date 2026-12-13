// ============================================================================
// discogs.js — Discogs API v2 (gratuit ; lecture par ID sans clé)
// Vérifié le 8 déc. 2026.
// Sources : discogs.com/developers (docs officielles),
//   bytetools.bytevancer.com (21 août 2026),
//   github.com/sotirisbimpas/cratekeeper (skill Discogs),
//   sonovault.now (25 sept. 2026).
//
// PLAN GRATUIT :
// - AUCUN FRAIS. Base : https://api.discogs.com
// - Lecture par ID SANS clé : GET /releases/{id}, /masters/{id},
//   /artists/{id}, /labels/{id} répondent sans authentification.
// - RECHERCHE (/database/search) EXIGE un jeton : personal access token
//   gratuit (Discogs -> Settings -> Developers -> Generate Token), envoyé
//   en en-tête Authorization: Discogs token=<jeton>. Sans jeton : 401.
// - User-Agent DESCRIPTIF OBLIGATOIRE sur chaque appel, sinon 403.
//   (Côté navigateur, fetch ne peut pas le définir : passer par le backend.)
// - Limites (fenêtre glissante 60 s, en-têtes X-Discogs-Ratelimit-*) :
//   ~25 requêtes/min SANS jeton, 60 req/min AVEC jeton. 429 si dépassé.
// - Discogs modélise des SORTIES (pressings vinyle/CD), pas des
//   enregistrements : pas d'ISRC, pas de MBID. Idéal pour discographies,
//   crédits, pochettes de pressings, prix du marché.
// - Images : i.discogs.com, récupérables avec User-Agent seul.
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
  creerGardeQuota,
} = require('./_commun');

const NOM = 'Discogs';
const URL_API = 'https://api.discogs.com';
const USER_AGENT = 'OMEGA-AI/1.0 (https://thefamecorporation.github.io/ ; contact Fame Software)';
const LIMITE_SANS_JETON_MIN = 25;
const LIMITE_AVEC_JETON_MIN = 60;

/**
 * Crée un client Discogs.
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {string} [options.token] - Personal access token gratuit (optionnel ;
 *   requis pour /database/search, sinon lecture par ID seulement).
 * @param {string} [options.userAgent] - User-Agent descriptif (obligatoire en prod).
 */
function creerClientDiscogs({ fetchImpl, token, userAgent } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Discogs : aucune fonction fetch disponible.');
  }
  const agent = userAgent || USER_AGENT;
  const limite = token ? LIMITE_AVEC_JETON_MIN : LIMITE_SANS_JETON_MIN;
  const garde = creerGardeQuota(limite, 60 * 1000, NOM);

  async function appeler(chemin, params) {
    garde.verifier();
    const url = construireUrl(`${URL_API}${chemin}`, params);
    const headers = { 'User-Agent': agent };
    if (token) headers.Authorization = `Discogs token=${token}`;
    const reponse = await appel(url, { headers });
    if (reponse.status === 401) {
      throw new Error('Discogs : authentification requise (HTTP 401). Cet endpoint exige un personal access token gratuit.');
    }
    return gererReponse(reponse, NOM);
  }

  return {
    nom: NOM,
    avecJeton: Boolean(token),
    LIMITE_SANS_JETON_MIN,
    LIMITE_AVEC_JETON_MIN,

    /** Détails d'une sortie (pressing) par ID Discogs — SANS jeton. */
    async getSortie(id) {
      return appeler(`/releases/${validerId(id, 'id')}`, {});
    },

    /** Détails d'un master (toutes les pressions d'un album) — SANS jeton. */
    async getMaster(id) {
      return appeler(`/masters/${validerId(id, 'id')}`, {});
    },

    /** Détails d'un artiste par ID Discogs — SANS jeton. */
    async getArtiste(id) {
      return appeler(`/artists/${validerId(id, 'id')}`, {});
    },

    /** Détails d'un label par ID Discogs — SANS jeton. */
    async getLabel(id) {
      return appeler(`/labels/${validerId(id, 'id')}`, {});
    },

    /**
     * Recherche dans la base (releases, masters, artistes, labels).
     * EXIGE un personal access token gratuit (sinon 401).
     */
    async rechercher({ q, type, artist, releaseTitle, label, perPage, page } = {}) {
      if (!token) {
        throw new Error('Discogs : la recherche exige un personal access token gratuit (Discogs -> Settings -> Developers -> Generate Token). Lecture par ID possible sans jeton.');
      }
      if (!q && !artist && !releaseTitle && !label) {
        throw new Error('Discogs : fournissez au moins un critère (q, artist, releaseTitle ou label).');
      }
      if (type !== undefined && !['release', 'master', 'artist', 'label'].includes(type)) {
        throw new Error('Discogs : « type » doit être release, master, artist ou label.');
      }
      return appeler('/database/search', {
        q: q ? validerChaine(q, 'q') : undefined,
        type,
        artist: artist ? validerChaine(artist, 'artist') : undefined,
        release_title: releaseTitle ? validerChaine(releaseTitle, 'releaseTitle') : undefined,
        label: label ? validerChaine(label, 'label') : undefined,
        per_page: validerLimite(perPage, 10, 1, 100, 'perPage'),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 100000, 'page'),
      });
    },

    /** Pour les tests : réinitialise le garde-fou de débit. */
    _reinitialiserGarde() { garde.reset(); },
  };
}

module.exports = { creerClientDiscogs, URL_API, USER_AGENT, LIMITE_SANS_JETON_MIN, LIMITE_AVEC_JETON_MIN };
