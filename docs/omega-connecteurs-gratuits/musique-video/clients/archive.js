// ============================================================================
// archive.js — Internet Archive API (gratuit, sans clé, domaine public)
// Vérifié le 8 déc. 2026.
// Sources : archive.org/developers (portail développeur officiel),
//   agentapilist.com (vérifié 2 nov. 2026),
//   endtime-instruments.org (vérifié 11 nov. 2026),
//   greatapis.com (vérifié nov. 2026).
//
// PLAN GRATUIT :
// - Lectures SANS clé, SANS compte : recherche avancée (Solr) et métadonnées
//   d'item. 40 à 124 millions d'items (livres, audio, vidéo, logiciels).
// - Endpoints :
//   GET https://archive.org/advancedsearch.php?q=...&fl[]=identifier&fl[]=title&rows=10&output=json
//     (ATTENTION : le paramètre s'écrit output=json ; sans lui, la réponse
//     est une page HTML. format=json est REJETÉ.)
//   GET https://archive.org/metadata/{identifier} (métadonnées + liste fichiers)
//   GET https://archive.org/download/{identifier}/{fichier} (fichier direct)
// - Médias pertinents : mediatype=audio (concerts live, disques 78 tours),
//   movies (films du domaine public, Prelinger), etree (concerts).
// - Limite : aucun chiffre publié ; usage raisonnable, User-Agent descriptif
//   recommandé, 429 possible sur requêtes lourdes (CDX).
// - CORS : Access-Control-Allow-Origin: * — appelable depuis le navigateur.
// - Licence : par item (beaucoup domaine public ou Creative Commons) —
//   à lire dans les métadonnées de chaque item. Écriture / mise en ligne :
//   clés IA-S3 d'un compte archive.org (hors périmètre lecture).
// ============================================================================
'use strict';

const {
  validerChaine,
  validerLimite,
  validerId,
  gererReponse,
} = require('./_commun');

const NOM = 'Internet Archive';
const URL_BASE = 'https://archive.org';

const CHAMPS_DEFAUT = ['identifier', 'title', 'creator', 'mediatype', 'date', 'downloads'];

/**
 * Crée un client Internet Archive (lecture, sans clé).
 * @param {Object} options
 * @param {Function} [options.fetchImpl] - fetch injectable (tests Node).
 */
function creerClientArchive({ fetchImpl } = {}) {
  const appel = fetchImpl || fetch;
  if (typeof appel !== 'function') {
    throw new Error('Internet Archive : aucune fonction fetch disponible.');
  }

  async function appeler(url) {
    const reponse = await appel(url, {
      headers: { 'User-Agent': 'OMEGA-AI/1.0 (https://thefamecorporation.github.io/)' },
    });
    return gererReponse(reponse, NOM);
  }

  return {
    nom: NOM,

    /**
     * Recherche avancée (syntaxe Lucene / Solr).
     * Ex. q : 'mediatype:audio AND creator:"Grateful Dead"'.
     * @param {Object} options
     * @param {string} options.q - Requête (obligatoire).
     * @param {string[]} [options.champs] - Champs à retourner (fl[]).
     * @param {number} [options.rows] - Nombre de résultats (1 à 100, défaut 10).
     * @param {number} [options.page] - Page (défaut 1).
     * @param {string} [options.sort] - Tri, ex. 'downloads desc'.
     */
    async rechercher({ q, champs, rows, page, sort } = {}) {
      const requete = validerChaine(q, 'q');
      const url = new URL(`${URL_BASE}/advancedsearch.php`);
      url.searchParams.set('q', requete);
      const listeChamps = Array.isArray(champs) && champs.length > 0 ? champs : CHAMPS_DEFAUT;
      for (const c of listeChamps) url.searchParams.append('fl[]', validerChaine(c, 'champ'));
      url.searchParams.set('rows', String(validerLimite(rows, 10, 1, 100, 'rows')));
      url.searchParams.set('page', String(validerLimite(page, 1, 1, 100000, 'page')));
      url.searchParams.set('output', 'json');
      if (sort) url.searchParams.append('sort[]', validerChaine(sort, 'sort'));
      return appeler(url.toString());
    },

    /** Recherche audio (concerts, disques, musique libre). */
    async rechercherAudio({ q, rows, page } = {}) {
      return this.rechercher({
        q: `mediatype:audio AND (${validerChaine(q, 'q')})`,
        rows, page, sort: 'downloads desc',
      });
    },

    /** Recherche vidéo / films (domaine public, Prelinger...). */
    async rechercherVideos({ q, rows, page } = {}) {
      return this.rechercher({
        q: `mediatype:movies AND (${validerChaine(q, 'q')})`,
        rows, page, sort: 'downloads desc',
      });
    },

    /** Métadonnées complètes + liste des fichiers d'un item. */
    async getMetadonnees(identifier) {
      const id = validerId(identifier, 'identifier');
      return appeler(`${URL_BASE}/metadata/${encodeURIComponent(id)}`);
    },

    /** URL de téléchargement direct d'un fichier d'un item. */
    urlTelechargement(identifier, fichier) {
      const id = validerId(identifier, 'identifier');
      const f = validerChaine(fichier, 'fichier');
      return `${URL_BASE}/download/${encodeURIComponent(id)}/${encodeURIComponent(f)}`;
    },
  };
}

module.exports = { creerClientArchive, URL_BASE, CHAMPS_DEFAUT };
