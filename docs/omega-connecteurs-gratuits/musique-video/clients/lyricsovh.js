// ============================================================================
// lyricsovh.js — Lyrics.ovh (gratuit, sans clé, paroles intégrales)
// Vérifié le 8 déc. 2026.
// Sources : github.com/NTag/lyrics.ovh (dépôt officiel, seule référence),
//   bytetools.bytevancer.com (19 août 2026), dev.to/0012303 (12 juil. 2026),
//   freeapi.watch (vérifié 7 déc. 2026 : en ligne, 100 % des contrôles horaires).
//
// PLAN GRATUIT :
// - Aucune clé, aucun compte : GET https://api.lyrics.ovh/v1/{artiste}/{titre}
//   renvoie { lyrics: "..." } (texte intégral) ou { error: "..." } si introuvable.
// - Suggestion (recherche) : GET https://api.lyrics.ovh/suggest/{terme}
//   (résultats Deezer : titres, IDs, ISRC, pochettes, extraits 30 s).
// - Aucune limite publiée, aucun quota, aucun tableau de bord.
// - CORS : Access-Control-Allow-Origin: * — appelable depuis le navigateur.
// - FRAGILITÉ : petit service communautaire sans SLA, hébergé par un
//   bénévole ; l'hôte « flappe » certains jours (timeouts / 500). Toujours
//   appeler avec timeout court + repli (Genius / Musixmatch / LRCLIB).
// - DROITS : les paroles sont des œuvres protégées ; ce service les reprend
//   de sources tierces sans licence propre. Usage personnel / démo OK ;
//   pour un usage commercial ou public, passer par un fournisseur licencié
//   (Musixmatch). Ne pas afficher les paroles en production sans vérifier.
// ============================================================================
'use strict';

const {
  validerChaine,
  construireUrl,
  gererReponse,
} = require('./_commun');

const NOM = 'Lyrics.ovh';
const URL_API = 'https://api.lyrics.ovh';

/**
 * Crée un client Lyrics.ovh (sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 */
function creerClientLyricsOvh({ fetchImpl } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Lyrics.ovh : aucune fonction fetch disponible.');
  }

  async function appeler(url) {
    const reponse = await appel(url);
    const corps = await gererReponse(reponse, NOM);
    if (corps && typeof corps.error === 'string') {
      throw new Error(`Lyrics.ovh : ${corps.error}`);
    }
    return corps;
  }

  return {
    nom: NOM,

    /**
     * Paroles intégrales d'un titre (artiste + titre exacts).
     * @param {Object} options
     * @param {string} options.artiste - Nom de l'artiste.
     * @param {string} options.titre - Titre du morceau.
     */
    async getParoles({ artiste, titre } = {}) {
      const a = encodeURIComponent(validerChaine(artiste, 'artiste'));
      const t = encodeURIComponent(validerChaine(titre, 'titre'));
      return appeler(`${URL_API}/v1/${a}/${t}`);
    },

    /**
     * Suggestions de titres (recherche floue, résultats Deezer).
     * Utile pour désambiguïser artiste/titre avant l'appel paroles.
     */
    async suggerer({ terme } = {}) {
      const q = encodeURIComponent(validerChaine(terme, 'terme'));
      return appeler(`${URL_API}/suggest/${q}`);
    },
  };
}

module.exports = { creerClientLyricsOvh, URL_API };
