// ============================================================================
// theaudiodb.js — TheAudioDB API v1 (gratuit, clé de test publique, sans compte)
// Vérifié le 8 déc. 2026.
// Sources : theaudiodb.com/free_music_api (docs officielles),
//   endtime-instruments.org (vérifié 11 nov. 2026, clé 123),
//   bytetools.bytevancer.com (19 août 2026), publicapis.io.
//   ATTENTION : l'ancienne clé de test « 2 » renvoie désormais 404 ;
//   la clé de test actuelle documentée est « 123 ».
//
// PLAN GRATUIT :
// - AUCUNE inscription : la clé de test PUBLIQUE « 123 » est écrite dans
//   l'URL elle-même : https://www.theaudiodb.com/api/v1/json/123/search.php?s=...
//   (clé partagée par tout le monde — ne jamais compter dessus pour du
//   volume : elle est bridée par IP en pratique).
// - Limite gratuite : 30 requêtes/minute (429 ensuite, attendre 1 min).
//   Certaines méthodes sont réduites sur la clé gratuite (ex. top 10
//   ne renvoie qu'un seul titre).
// - Clé privée : abonnement Patreon 8 $/mois -> clé personnelle + API v2
//   (en-tête X-API-KEY) + limites plus élevées. La recherche par MBID
//   (artist-mb.php) est réservée Premium.
// - Données : biographies d'artistes, pochettes, fanart, bannières, logos,
//   discographies, clips (mvid), liens YouTube. strMusicBrainzID fait le
//   lien avec MusicBrainz. Un titre introuvable renvoie null, pas une erreur.
// - CORS : oui — appelable depuis le navigateur.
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

const NOM = 'TheAudioDB';
const CLE_TEST_PUBLIQUE = '123';
const URL_BASE = 'https://www.theaudiodb.com/api/v1/json';
const LIMITE_MIN = 30; // requêtes / minute (clé gratuite)

/**
 * Crée un client TheAudioDB (clé de test publique, sans compte).
 * @param {Object} options
 * @param {string} [options.apiKey] - Clé (défaut '123', clé de test publique).
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {number} [options.limiteMin] - Plafond local (défaut 30 / min).
 */
function creerClientTheAudioDB({ apiKey, fetchImpl, limiteMin } = {}) {
  const cle = apiKey || CLE_TEST_PUBLIQUE;
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('TheAudioDB : aucune fonction fetch disponible.');
  }
  const plafond = limiteMin === undefined ? LIMITE_MIN : limiteMin;
  const garde = creerGardeQuota(plafond, 60 * 1000, NOM);

  async function appeler(fichier, params) {
    garde.verifier();
    const url = construireUrl(`${URL_BASE}/${cle}/${fichier}`, params);
    const reponse = await appel(url);
    return gererReponse(reponse, NOM);
  }

  return {
    nom: NOM,
    CLE_TEST_PUBLIQUE,
    LIMITE_MIN: plafond,

    /** Recherche d'un artiste par nom (bio, genre, style, pochettes, liens). */
    async rechercherArtiste({ nom } = {}) {
      return appeler('search.php', { s: validerChaine(nom, 'nom') });
    },

    /** Albums d'un artiste (par nom d'artiste, et/ou nom d'album). */
    async rechercherAlbums({ artiste, album } = {}) {
      if (!artiste && !album) {
        throw new Error('TheAudioDB : fournissez « artiste » ou « album ».'); 
      }
      return appeler('searchalbum.php', {
        s: artiste ? validerChaine(artiste, 'artiste') : undefined,
        a: album ? validerChaine(album, 'album') : undefined,
      });
    },

    /** Recherche d'un titre (artiste + titre). */
    async rechercherTitre({ artiste, titre } = {}) {
      return appeler('searchtrack.php', {
        s: validerChaine(artiste, 'artiste'),
        t: validerChaine(titre, 'titre'),
      });
    },

    /** Artiste par ID TheAudioDB. */
    async getArtiste(id) {
      return appeler('artist.php', { i: validerId(id, 'id') });
    },

    /** Top titres d'un artiste (réduit sur la clé gratuite). */
    async getTopTitres({ artiste } = {}) {
      return appeler('track-top10.php', { s: validerChaine(artiste, 'artiste') });
    },

    /** Clips musicaux d'un artiste (par ID TheAudioDB). */
    async getClips(id) {
      return appeler('mvid.php', { i: validerId(id, 'id') });
    },

    /** Discographie d'un artiste (par nom). */
    async getDiscographie({ artiste } = {}) {
      return appeler('discography.php', { s: validerChaine(artiste, 'artiste') });
    },

    /** Pour les tests : réinitialise le garde-fou 30 / min. */
    _reinitialiserGarde() { garde.reset(); },
  };
}

module.exports = { creerClientTheAudioDB, URL_BASE, CLE_TEST_PUBLIQUE, LIMITE_MIN };
