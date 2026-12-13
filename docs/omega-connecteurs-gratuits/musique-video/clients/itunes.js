// ============================================================================
// itunes.js — Apple iTunes Search API (gratuite, sans clé, navigateur OK)
// Vérifié le 8 déc. 2026.
// Sources : performance-partners.apple.com/search-api (docs officielles Apple),
//   scrapeio.com/blog/is-the-apple-music-api-free (8 nov. 2026),
//   endtime-instruments.org (vérifié 11 nov. 2026), cors.dev (oct. 2026).
//
// PLAN GRATUIT — LE PLUS SIMPLE DE TOUS :
// - Aucune clé, aucun compte, aucune inscription : un simple GET suffit.
//   Base : https://itunes.apple.com/search et /lookup
// - Limite documentée par Apple : environ 20 appels par minute par IP
//   (souvent appliquée avec souplesse ; dépassement = 403 temporaires).
//   Usage plus lourd -> Enterprise Partner Feed (Apple, payant, hors sujet).
// - limit : 1 à 200 résultats par appel (défaut 50). Pas de paramètre offset
//   documenté.
// - Chaque titre inclut un extrait audio 30 s (previewUrl), pochette
//   (artworkUrl100, agrandissable en 600x600 en remplaçant 100x100),
//   prix, genre, date de sortie, lien Apple Music / iTunes Store.
// - Entités musique : song, album, musicArtist, musicVideo ; aussi podcast,
//   movie, tvShow, audiobook, software, ebook.
// - CORS : Access-Control-Allow-Origin: * — appelable DIRECTEMENT depuis le
//   navigateur, sans proxy ni backend. C'est le connecteur le plus simple
//   à activer pour OMEGA AI.
// - Conditions Apple : métadonnées et extraits à utiliser pour promouvoir
//   le contenu du Store, près d'un badge Store. Usage commercial restreint.
// - À ne pas confondre avec l'Apple Music API (payante : 99 $/an de
//   programme développeur Apple + jeton signé). Ici, c'est l'API Search,
//   gratuite.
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

const NOM = 'iTunes Search';
const URL_API = 'https://itunes.apple.com';
const LIMITE_APPELS_MIN = 20; // appels / minute environ (doc Apple)

/**
 * Crée un client iTunes Search API (sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {string} [options.country] - Code pays ISO (défaut 'CA').
 * @param {string} [options.lang] - Langue (défaut 'fr_ca').
 */
function creerClientItunes({ fetchImpl, country, lang } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('iTunes Search : aucune fonction fetch disponible.');
  }
  const pays = country || 'CA';
  const langue = lang || 'fr_ca';
  const garde = creerGardeQuota(LIMITE_APPELS_MIN, 60 * 1000, NOM);

  async function appeler(chemin, params) {
    garde.verifier();
    const url = construireUrl(`${URL_API}${chemin}`, params);
    const reponse = await appel(url);
    return gererReponse(reponse, NOM);
  }

  function baseRecherche(term, entity, limit) {
    return {
      term: validerChaine(term, 'term'),
      media: 'music',
      entity,
      limit: validerLimite(limit, 10, 1, 200, 'limit'),
      country: pays,
      lang: langue,
    };
  }

  return {
    nom: NOM,
    LIMITE_APPELS_MIN,

    /** Recherche de titres (extraits 30 s + pochettes + liens Store). */
    async rechercherTitres({ term, limit } = {}) {
      return appeler('/search', baseRecherche(term, 'song', limit));
    },

    /** Recherche d'albums. */
    async rechercherAlbums({ term, limit } = {}) {
      return appeler('/search', baseRecherche(term, 'album', limit));
    },

    /** Recherche d'artistes. */
    async rechercherArtistes({ term, limit } = {}) {
      return appeler('/search', baseRecherche(term, 'musicArtist', limit));
    },

    /** Recherche de clips vidéo musicaux. */
    async rechercherClips({ term, limit } = {}) {
      return appeler('/search', baseRecherche(term, 'musicVideo', limit));
    },

    /** Recherche de podcasts musicaux. */
    async rechercherPodcasts({ term, limit } = {}) {
      return appeler('/search', {
        term: validerChaine(term, 'term'),
        media: 'podcast',
        entity: 'podcast',
        limit: validerLimite(limit, 10, 1, 200, 'limit'),
        country: pays,
        lang: langue,
      });
    },

    /** Détails d'un élément par son ID iTunes (trackId, collectionId...). */
    async lookup(id, { entity } = {}) {
      return appeler('/lookup', {
        id: validerId(id, 'id'),
        entity: entity ? validerChaine(entity, 'entity') : undefined,
        country: pays,
        lang: langue,
      });
    },

    /** Pour les tests : réinitialise le garde-fou 20 appels / min. */
    _reinitialiserGarde() { garde.reset(); },
  };
}

module.exports = { creerClientItunes, URL_API, LIMITE_APPELS_MIN };
