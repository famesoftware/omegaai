// ============================================================================
// lastfm.js — Last.fm API — ⚠️ BLOQUÉ : PAYANT DEPUIS LE 1er DÉC. 2026
// Vérifié le 8 déc. 2026.
// Sources : blog.masoko.net/lastfm-api-pro-required-alternatives/ (nov. 2026),
//   portalzine.de (nov. 2026), freeapihub.com/apis/lastfm-api.
//
// CHANGEMENT MAJEUR (annoncé le 18 nov. 2026, en vigueur le 1er déc. 2026,
// assoupli le 26 nov. 2026) :
// - Créer une NOUVELLE clé API exige désormais un abonnement Last.fm Pro
//   (4,99 €/mois ou 49,99 €/an). Sans Pro, la création de clé est refusée.
// - TOUTES les méthodes de LECTURE exigent Pro : artist.getInfo,
//   track.getInfo, album.getInfo, user.getRecentTracks, user.getTopArtists,
//   user.getLovedTracks, chart.*, artist.search, etc.
// - RESTE GRATUIT (avec une clé existante) : le scrobbling uniquement —
//   track.scrobble, track.updateNowPlaying, track.removeNowPlaying,
//   auth.getToken, auth.getSession.
// - C'est le PROPRIÉTAIRE de la clé qui paie, pas les utilisateurs de l'appli.
// - Conséquence pour OMEGA AI : NE PAS construire dessus sans Pro.
//   REMPLAÇANT GRATUIT : ListenBrainz (clients/listenbrainz.js) — lectures
//   publiques sans clé, import de l'historique Last.fm possible.
// - Ce client est conservé tel quel (endpoints vérifiés, inchangés) pour le
//   jour où Steve déciderait de payer Pro, et pour le scrobbling gratuit.
//   Le registre le marque « bloque » avec statut payant.
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  construireUrl,
  gererReponse,
} = require('./_commun');

const NOM = 'Last.fm';
const URL_API = 'https://ws.audioscrobbler.com/2.0/';
const PRO_REQUIS = true; // Depuis le 1er déc. 2026 : Pro requis pour les lectures.
const PRIX_PRO = '4,99 €/mois ou 49,99 €/an';

/**
 * Crée un client Last.fm.
 * @param {Object} options
 * @param {string} options.apiKey - Clé API Last.fm (création désormais réservée Pro).
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 */
function creerClientLastFm({ apiKey, fetchImpl } = {}) {
  validerChaine(apiKey, 'apiKey');
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Last.fm : aucune fonction fetch disponible.');
  }

  async function appeler(methode, params) {
    const url = construireUrl(URL_API, {
      method: validerChaine(methode, 'method'),
      api_key: apiKey,
      format: 'json',
      ...params,
    });
    const reponse = await appel(url, {
      headers: { 'User-Agent': 'OMEGA-AI/1.0' },
    });
    const corps = await gererReponse(reponse, NOM);
    // Last.fm renvoie ses erreurs dans le JSON : { error: 10, message: "..." }
    if (corps && typeof corps.error === 'number') {
      throw new Error(`Last.fm : erreur ${corps.error} — ${corps.message || 'erreur inconnue.'}`);
    }
    return corps;
  }

  return {
    nom: NOM,
    PRO_REQUIS,
    PRIX_PRO,

    /** Infos artiste (bio, tags, artistes similaires). ⚠️ Exige Pro depuis le 1er déc. 2026. */
    async getInfoArtiste({ artiste, mbid, lang } = {}) {
      if (!artiste && !mbid) {
        throw new Error('Last.fm : fournissez « artiste » ou « mbid ».'); 
      }
      return appeler('artist.getinfo', {
        artist: artiste ? validerChaine(artiste, 'artiste') : undefined,
        mbid: mbid ? validerChaine(mbid, 'mbid') : undefined,
        lang: lang ? validerChaine(lang, 'lang') : undefined,
      });
    },

    /** Recherche d'artistes. ⚠️ Exige Pro depuis le 1er déc. 2026. */
    async rechercherArtistes({ artiste, limit, page } = {}) {
      return appeler('artist.search', {
        artist: validerChaine(artiste, 'artiste'),
        limit: validerLimite(limit, 10, 1, 1000, 'limit'),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 100000, 'page'),
      });
    },

    /** Artistes similaires. ⚠️ Exige Pro depuis le 1er déc. 2026. */
    async getArtistesSimilaires({ artiste, mbid, limit } = {}) {
      if (!artiste && !mbid) {
        throw new Error('Last.fm : fournissez « artiste » ou « mbid ».'); 
      }
      return appeler('artist.getsimilar', {
        artist: artiste ? validerChaine(artiste, 'artiste') : undefined,
        mbid: mbid ? validerChaine(mbid, 'mbid') : undefined,
        limit: validerLimite(limit, 10, 1, 1000, 'limit'),
      });
    },

    /** Infos titre. ⚠️ Exige Pro depuis le 1er déc. 2026. */
    async getInfoTitre({ artiste, titre, mbid } = {}) {
      if (!artiste && !mbid) {
        throw new Error('Last.fm : fournissez « artiste » et « titre », ou « mbid ».'); 
      }
      return appeler('track.getinfo', {
        artist: artiste ? validerChaine(artiste, 'artiste') : undefined,
        track: titre ? validerChaine(titre, 'titre') : undefined,
        mbid: mbid ? validerChaine(mbid, 'mbid') : undefined,
      });
    },

    /** Titres récents d'un utilisateur. ⚠️ Exige Pro depuis le 1er déc. 2026. */
    async getTitresRecents({ utilisateur, limit } = {}) {
      return appeler('user.getrecenttracks', {
        user: validerChaine(utilisateur, 'utilisateur'),
        limit: validerLimite(limit, 10, 1, 200, 'limit'),
      });
    },

    /** Top artistes mondiaux. ⚠️ Exige Pro depuis le 1er déc. 2026. */
    async getTopArtistes({ limit, page } = {}) {
      return appeler('chart.gettopartists', {
        limit: validerLimite(limit, 10, 1, 1000, 'limit'),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 100000, 'page'),
      });
    },
  };
}

module.exports = { creerClientLastFm, URL_API, PRO_REQUIS, PRIX_PRO };
