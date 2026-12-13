// ============================================================================
// musicbrainz.js — MusicBrainz Web Service v2 (gratuit, sans clé)
// Vérifié le 8 déc. 2026.
// Sources : wiki.musicbrainz.org/MusicBrainz_API (docs officielles),
//   musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting,
//   freeapi.watch/free-music-apis/ (nov. 2026).
//
// PLAN GRATUIT — 100 % gratuit, sans clé, sans compte, sans inscription :
// - Base : https://musicbrainz.org/ws/2/ — lectures et recherches anonymes.
// - LIMITE STRICTE : 1 appel par seconde maximum par application.
//   Dépasser = HTTP 503 puis BLOCAGE DE L'ADRESSE IP. Ce client bloque
//   l'appel trop rapide au lieu de risquer le bannissement.
// - User-Agent DESCRIPTIF OBLIGATOIRE : « App/1.0 (contact@exemple.com) ».
//   Un User-Agent générique ou absent = blocage. (Côté navigateur, le
//   User-Agent ne peut pas être défini par fetch : passer par le backend
//   Kit1 ou un proxy serveur.)
// - Format JSON : ?fmt=json (XML par défaut). Accept: application/json.
// - Recherche Lucene : query=artist:"Nom", recording:"Titre", release:"Album".
// - Les MBID (identifiants stables) sont la clé de jointure de tout
//   l'écosystème ouvert : Cover Art Archive, ListenBrainz, AcoustID.
// - Bonus gratuit sans clé : Cover Art Archive — pochettes via
//   https://coverartarchive.org/release/{mbid}/front (pas d'API à clé).
// - Écriture / soumission de données et infos utilisateur : OAuth requis
//   (hors périmètre lecture d'OMEGA AI).
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
  creerGardeUneParSeconde,
} = require('./_commun');

const NOM = 'MusicBrainz';
const URL_API = 'https://musicbrainz.org/ws/2';
// User-Agent OMEGA AI : à adapter avec le vrai contact de Steve si besoin.
const USER_AGENT = 'OMEGA-AI/1.0 (https://thefamecorporation.github.io/ ; contact Fame Software)';

/**
 * Crée un client MusicBrainz (lecture seule, sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {number} [options.delaiMinMs] - Délai min. entre appels (défaut 1000).
 *   Mettre 0 dans les tests pour désactiver le garde-fou.
 * @param {string} [options.userAgent] - User-Agent descriptif (obligatoire en prod).
 */
function creerClientMusicBrainz({ fetchImpl, delaiMinMs, userAgent } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('MusicBrainz : aucune fonction fetch disponible.');
  }
  const agent = userAgent || USER_AGENT;
  const garde = creerGardeUneParSeconde(NOM, delaiMinMs === undefined ? 1000 : delaiMinMs);

  async function appeler(chemin, params) {
    garde.verifier();
    const url = construireUrl(`${URL_API}${chemin}`, { ...params, fmt: 'json' });
    const reponse = await appel(url, {
      headers: { 'User-Agent': agent, Accept: 'application/json' },
    });
    if (reponse.status === 503) {
      throw new Error(
        'MusicBrainz : serveur surchargé ou limite 1 appel/s dépassée (HTTP 503). ' +
        'Attendez et ralentissez les appels, sinon l’adresse IP sera bloquée.'
      );
    }
    return gererReponse(reponse, NOM);
  }

  return {
    nom: NOM,

    /** Recherche d'enregistrements (titres) : query Lucene, ex. recording:"Get Lucky". */
    async rechercherEnregistrements({ query, limit, offset } = {}) {
      return appeler('/recording/', {
        query: validerChaine(query, 'query'),
        limit: validerLimite(limit, 10, 1, 100, 'limit'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
      });
    },

    /** Recherche d'artistes : ex. artist:"Daft Punk". */
    async rechercherArtistes({ query, limit, offset } = {}) {
      return appeler('/artist/', {
        query: validerChaine(query, 'query'),
        limit: validerLimite(limit, 10, 1, 100, 'limit'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
      });
    },

    /** Recherche de sorties (albums) : ex. release:"Random Access Memories". */
    async rechercherSorties({ query, limit, offset } = {}) {
      return appeler('/release/', {
        query: validerChaine(query, 'query'),
        limit: validerLimite(limit, 10, 1, 100, 'limit'),
        offset: offset === undefined ? undefined : validerLimite(offset, 0, 0, 10000, 'offset'),
      });
    },

    /** Détails d'un artiste par MBID (avec sorties et relations si inc demandé). */
    async getArtiste(mbid, { inc } = {}) {
      return appeler(`/artist/${validerId(mbid, 'mbid')}`, {
        inc: inc ? validerChaine(inc, 'inc') : undefined,
      });
    },

    /** Détails d'un enregistrement par MBID. */
    async getEnregistrement(mbid, { inc } = {}) {
      return appeler(`/recording/${validerId(mbid, 'mbid')}`, {
        inc: inc ? validerChaine(inc, 'inc') : undefined,
      });
    },

    /** Détails d'une sortie (album) par MBID. */
    async getSortie(mbid, { inc } = {}) {
      return appeler(`/release/${validerId(mbid, 'mbid')}`, {
        inc: inc ? validerChaine(inc, 'inc') : undefined,
      });
    },

    /** URL de pochette (Cover Art Archive, gratuit, sans clé) pour une sortie. */
    urlPochette(mbid, taille) {
      const id = validerId(mbid, 'mbid');
      const suffixe = taille === 'petite' ? '-250' : taille === 'grande' ? '-1200' : '';
      return `https://coverartarchive.org/release/${id}/front${suffixe}`;
    },

    /** Pour les tests : réinitialise le garde-fou 1 appel/s. */
    _reinitialiserGarde() { garde.reset(); },
  };
}

module.exports = { creerClientMusicBrainz, URL_API, USER_AGENT };
