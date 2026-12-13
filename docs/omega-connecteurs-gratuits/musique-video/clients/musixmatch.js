// ============================================================================
// musixmatch.js — Musixmatch API v1.1 (gratuit, clé gratuite, paroles 30 %)
// Vérifié le 8 déc. 2026.
// Sources : developer.musixmatch.com/documentation (docs officielles),
//   publicapis.io/musixmatch-api, freeapihub.com/apis/musixmatch (nov. 2026),
//   freeapi.watch/free-music-apis/ (nov. 2026).
//
// PLAN GRATUIT (Developer plan) :
// - Compte gratuit sur developer.musixmatch.com -> clé API générée
//   instantanément, à passer en paramètre apikey sur chaque appel.
// - Limite : 2 000 appels/jour.
// - LIMITE DE CONTENU : le plan gratuit ne renvoie que les 30 PREMIERS %
//   de chaque parole (aperçu) + un extrait. Paroles complètes et paroles
//   synchronisées = plans commerciaux licenciés (à partir d'environ 79 $/mois).
//   Usage commercial du plan gratuit : non couvert.
// - Base : https://api.musixmatch.com/ws/1.1
// - Enveloppe de réponse : { message: { header: { status_code }, body: {...} } }
//   status_code 200 = OK ; 401 = clé invalide ; 402 = limite atteinte ;
//   403 = interdit ; 404 = introuvable.
// - La clé doit rester CÔTÉ SERVEUR (jamais dans le navigateur).
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  creerGardeQuota,
} = require('./_commun');

const NOM = 'Musixmatch';
const URL_API = 'https://api.musixmatch.com/ws/1.1';
const LIMITE_JOUR = 2000; // appels / jour (plan gratuit)

/**
 * Crée un client Musixmatch (clé gratuite).
 * @param {Object} options
 * @param {string} options.apiKey - Clé API gratuite (developer.musixmatch.com).
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 * @param {number} [options.limiteJour] - Plafond local (défaut 2000).
 */
function creerClientMusixmatch({ apiKey, fetchImpl, limiteJour } = {}) {
  validerChaine(apiKey, 'apiKey');
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Musixmatch : aucune fonction fetch disponible.');
  }
  const plafond = limiteJour === undefined ? LIMITE_JOUR : limiteJour;
  const gardeJour = creerGardeQuota(plafond, 24 * 60 * 60 * 1000, NOM);

  async function appeler(methode, params) {
    gardeJour.verifier();
    const url = construireUrl(`${URL_API}/${methode}`, { apikey: apiKey, ...params });
    const reponse = await appel(url);
    let corps = null;
    try { corps = await reponse.json(); } catch (_e) { corps = null; }
    const code = corps && corps.message && corps.message.header
      ? corps.message.header.status_code : reponse.status;
    if (!reponse.ok || code !== 200) {
      if (code === 401) throw new Error('Musixmatch : clé API invalide (401). Vérifiez la clé gratuite.');
      if (code === 402) throw new Error('Musixmatch : limite du plan gratuit atteinte (2 000 appels/jour).');
      if (code === 403) throw new Error('Musixmatch : accès interdit (403).');
      if (code === 404) throw new Error('Musixmatch : introuvable (404).');
      throw new Error(`Musixmatch : erreur ${code || reponse.status}.`);
    }
    return corps.message.body;
  }

  return {
    nom: NOM,
    LIMITE_JOUR: plafond,

    /** Recherche de titres (par titre et/ou artiste). */
    async rechercherTitres({ qTrack, qArtist, pageSize, page } = {}) {
      if (!qTrack && !qArtist) {
        throw new Error('Musixmatch : fournissez « qTrack » ou « qArtist ».'); 
      }
      return appeler('track.search', {
        q_track: qTrack ? validerChaine(qTrack, 'qTrack') : undefined,
        q_artist: qArtist ? validerChaine(qArtist, 'qArtist') : undefined,
        page_size: validerLimite(pageSize, 10, 1, 100, 'pageSize'),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 100000, 'page'),
      });
    },

    /** Recherche d'artistes. */
    async rechercherArtistes({ qArtist, pageSize, page } = {}) {
      return appeler('artist.search', {
        q_artist: validerChaine(qArtist, 'qArtist'),
        page_size: validerLimite(pageSize, 10, 1, 100, 'pageSize'),
        page: page === undefined ? undefined : validerLimite(page, 1, 1, 100000, 'page'),
      });
    },

    /**
     * Aperçu des paroles d'un titre (30 % sur le plan gratuit).
     * Par track_id Musixmatch ou commontrack_id.
     */
    async getParoles({ trackId, commontrackId } = {}) {
      if (!trackId && !commontrackId) {
        throw new Error('Musixmatch : fournissez « trackId » ou « commontrackId ».'); 
      }
      return appeler('track.lyrics.get', {
        track_id: trackId ? validerId(trackId, 'trackId') : undefined,
        commontrack_id: commontrackId ? validerId(commontrackId, 'commontrackId') : undefined,
      });
    },

    /** Trouve le bon titre (artiste + titre) puis renvoie son aperçu de paroles. */
    async matcherParoles({ qTrack, qArtist } = {}) {
      return appeler('matcher.lyrics.get', {
        q_track: validerChaine(qTrack, 'qTrack'),
        q_artist: validerChaine(qArtist, 'qArtist'),
      });
    },

    /** Trouve le bon titre (artiste + titre) et renvoie ses métadonnées. */
    async matcherTitre({ qTrack, qArtist } = {}) {
      return appeler('matcher.track.get', {
        q_track: validerChaine(qTrack, 'qTrack'),
        q_artist: validerChaine(qArtist, 'qArtist'),
      });
    },

    /** Pour les tests : réinitialise le compteur journalier local. */
    _reinitialiserGarde() { gardeJour.reset(); },
  };
}

module.exports = { creerClientMusixmatch, URL_API, LIMITE_JOUR };
