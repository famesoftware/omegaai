// ============================================================================
// youtube.js — YouTube Data API v3 (quota gratuit)
// Vérifié le 8 déc. 2026.
// Sources : developers.google.com/youtube/v3/determine_quota_cost (docs
//   officielles), dev.to/handlesapi (nov. 2026), dev.to/pikacho (nov. 2026),
//   dev.to/datawharf-tools (nov. 2026).
//
// PLAN GRATUIT — quota par projet Google Cloud (réinitialisé à minuit, heure
// du Pacifique) :
// - 10 000 unités/jour pour la plupart des méthodes.
// - search.list : depuis le 1er juin 2026, 1 unité/appel MAIS dans un
//   compartiment séparé limité à 100 appels/jour. (Avant juin 2026 : 100
//   unités/appel. Certains guides anciens citent encore 100 unités.)
//   => max 100 recherches/jour, 50 résultats max par recherche.
// - videos.list / channels.list / playlistItems.list / commentThreads.list :
//   1 unité/appel (jusqu'à 50 éléments par appel).
// - videos.insert (mise en ligne, OAuth requis) : compartiment séparé,
//   100 appels/jour.
// - TOUT appel, même invalide, coûte au moins 1 unité.
// - Aucun prix par appel : le coût, c'est le quota. Dépassé = appels refusés
//   jusqu'à la réinitialisation. Plus de quota = audit de conformité YouTube.
// - Clé API gratuite : projet Google Cloud -> activer « YouTube Data API v3 »
//   -> page Identifiants -> créer une clé API. Pas de carte bancaire.
// - RÈGLE D'OR pour économiser le quota : ne JAMAIS chercher par mot-clé
//   quand on connaît déjà l'ID (extraire l'ID de l'URL, puis videos.list
//   à 1 unité). Pour lister les vidéos d'une chaîne : playlistItems.list
//   sur la playlist « uploads » (1 unité / 50 vidéos), pas search.list.
// - Données stockées via l'API : à rafraîchir ou supprimer sous 30 jours
//   (règles développeur YouTube).
// - Ce client compte les unités localement et BLOQUE avant de dépasser le
//   quota gratuit (searches 100/jour, autres méthodes 10 000 unités/jour).
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
} = require('./_commun');

const NOM = 'YouTube';
const URL_API = 'https://www.googleapis.com/youtube/v3';

const QUOTA_JOURNALIER = 10000; // unités/jour (autres méthodes)
const QUOTA_RECHERCHES_JOUR = 100; // appels search.list / jour (compartiment séparé)

/**
 * Crée un client YouTube Data API v3.
 * @param {Object} options
 * @param {string} options.apiKey - Clé API gratuite (Google Cloud).
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 */
function creerClientYouTube({ apiKey, fetchImpl } = {}) {
  validerChaine(apiKey, 'apiKey');
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('YouTube : aucune fonction fetch disponible.');
  }

  let recherchesAujourdhui = 0;
  let unitesAujourdhui = 0;

  function verifierQuota(coutUnites, estRecherche) {
    if (estRecherche && recherchesAujourdhui >= QUOTA_RECHERCHES_JOUR) {
      throw new Error(
        `YouTube : quota gratuit de recherches atteint (${QUOTA_RECHERCHES_JOUR} recherches/jour). ` +
        'Réinitialisation à minuit, heure du Pacifique.'
      );
    }
    if (unitesAujourdhui + coutUnites > QUOTA_JOURNALIER) {
      throw new Error(
        `YouTube : quota gratuit atteint (${QUOTA_JOURNALIER} unités/jour). ` +
        'Appel bloqué pour éviter le refus de l’API.'
      );
    }
  }

  async function appeler(chemin, params, coutUnites, estRecherche) {
    verifierQuota(coutUnites, estRecherche);
    const url = construireUrl(`${URL_API}${chemin}`, { ...params, key: apiKey });
    const reponse = await appel(url);
    const corps = await gererReponse(reponse, NOM);
    if (estRecherche) recherchesAujourdhui += 1;
    unitesAujourdhui += coutUnites;
    return corps;
  }

  return {
    nom: NOM,
    QUOTA_JOURNALIER,
    QUOTA_RECHERCHES_JOUR,

    /**
     * Recherche vidéos / chaînes / playlists par mot-clé.
     * COÛT : 1 unité + 1 recherche du compartiment (max 100/jour).
     */
    async rechercher({ q, type, maxResults, order, publishedAfter, publishedBefore, channelId } = {}) {
      const requete = validerChaine(q, 'q');
      const typeValide = type === undefined ? 'video' : validerChaine(type, 'type');
      if (!['video', 'channel', 'playlist'].includes(typeValide)) {
        throw new Error('YouTube : « type » doit être video, channel ou playlist.');
      }
      return appeler('/search', {
        part: 'snippet',
        q: requete,
        type: typeValide,
        maxResults: validerLimite(maxResults, 10, 1, 50, 'maxResults'),
        order: order ? validerChaine(order, 'order') : undefined,
        publishedAfter: publishedAfter ? validerChaine(publishedAfter, 'publishedAfter') : undefined,
        publishedBefore: publishedBefore ? validerChaine(publishedBefore, 'publishedBefore') : undefined,
        channelId: channelId ? validerChaine(channelId, 'channelId') : undefined,
      }, 1, true);
    },

    /** Détails d'une ou plusieurs vidéos (IDs séparés par des virgules, max 50). COÛT : 1 unité. */
    async getVideos(ids) {
      const liste = Array.isArray(ids) ? ids : [ids];
      if (liste.length === 0 || liste.length > 50) {
        throw new Error('YouTube : « ids » doit contenir entre 1 et 50 identifiants.');
      }
      liste.forEach((id) => validerId(id, 'id'));
      return appeler('/videos', {
        part: 'snippet,contentDetails,statistics',
        id: liste.join(','),
      }, 1, false);
    },

    /** Détails d'une chaîne (par ID ou par handle @...). COÛT : 1 unité. */
    async getChaine({ id, handle } = {}) {
      if (!id && !handle) {
        throw new Error('YouTube : fournissez « id » ou « handle » (ex. @SteveFame).');
      }
      if (id && handle) {
        throw new Error('YouTube : fournissez « id » OU « handle », pas les deux.');
      }
      return appeler('/channels', {
        part: 'snippet,statistics,contentDetails',
        ...(id ? { id: validerId(id, 'id') } : { forHandle: validerChaine(handle, 'handle') }),
      }, 1, false);
    },

    /** Vidéos d'une playlist (ex. playlist « uploads » d'une chaîne). COÛT : 1 unité / 50 vidéos. */
    async getVideosPlaylist({ playlistId, maxResults, pageToken } = {}) {
      return appeler('/playlistItems', {
        part: 'snippet,contentDetails',
        playlistId: validerChaine(playlistId, 'playlistId'),
        maxResults: validerLimite(maxResults, 10, 1, 50, 'maxResults'),
        pageToken: pageToken ? validerChaine(pageToken, 'pageToken') : undefined,
      }, 1, false);
    },

    /** État du quota local (compteurs de CETTE instance, pas du projet Google). */
    etatQuota() {
      return {
        recherchesAujourdhui,
        recherchesMax: QUOTA_RECHERCHES_JOUR,
        unitesAujourdhui,
        unitesMax: QUOTA_JOURNALIER,
      };
    },

    /** Pour les tests : réinitialise les compteurs locaux. */
    _reinitialiserQuota() { recherchesAujourdhui = 0; unitesAujourdhui = 0; },
  };
}

module.exports = { creerClientYouTube, URL_API, QUOTA_JOURNALIER, QUOTA_RECHERCHES_JOUR };
