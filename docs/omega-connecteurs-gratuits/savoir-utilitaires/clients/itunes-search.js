/**
 * itunes-search.js — Connecteur catalogue Apple (iTunes Search API).
 * Gratuit, sans clé, sans compte. Musique, podcasts, apps, films, livres.
 * Limite vérifiée le 8 déc. 2026 : ~20 appels / minute par IP
 * (documentation Apple). Contenu (aperçus 30 s, pochettes) réservé à
 * la promotion du contenu du Store, avec lien/badge vers le Store.
 * Endpoints vérifiés :
 *   - https://itunes.apple.com/search?term=..&country=..&media=..&entity=..&limit=..&lang=..
 *   - https://itunes.apple.com/lookup?id=..&entity=..&country=..
 * Docs : https://performance-partners.apple.com/search-api
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'itunes-search';
const BASE = 'https://itunes.apple.com';

const ENTITES = ['song', 'album', 'musicVideo', 'musicArtist', 'podcast', 'movie', 'tvEpisode', 'audiobook', 'ebook', 'software'];

function normaliserResultat(r) {
  return {
    id: r.trackId ?? r.collectionId ?? r.artistId ?? null,
    nom: r.trackName || r.collectionName || null,
    artiste: r.artistName || null,
    album: r.collectionName || null,
    genre: r.primaryGenreName || null,
    prix: r.trackPrice ?? r.collectionPrice ?? null,
    devise: r.currency || null,
    dateSortie: r.releaseDate || null,
    dureeMs: r.trackTimeMillis ?? null,
    apercuAudio: r.previewUrl || null,
    pochette: r.artworkUrl100 || null,
    urlStore: r.trackViewUrl || r.collectionViewUrl || r.artistViewUrl || null,
    type: r.wrapperType || r.kind || null,
  };
}

function creerClientItunesSearch(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Recherche dans le catalogue (entité : song, album, podcast, movie...). */
  async function rechercher(terme, opts) {
    exiger(terme, 'terme', ID);
    const o = opts || {};
    const limite = o.limite === undefined ? 10 : exigerEntier(o.limite, 1, 200, 'limite', ID);
    if (o.entite !== undefined && !ENTITES.includes(o.entite)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Entité invalide : « ${o.entite} ». Attendu : ${ENTITES.join(', ')}.`, ID);
    }
    const url = construireUrl(`${BASE}/search`, {
      term: String(terme).trim(),
      country: o.pays || 'CA',
      media: o.media || undefined,
      entity: o.entite || undefined,
      attribute: o.attribut || undefined,
      limit: limite,
      lang: o.langue || 'fr_ca',
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !Array.isArray(d.results)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse iTunes Search est incompréhensible.', ID);
    }
    return { total: d.resultCount ?? d.results.length, resultats: d.results.map(normaliserResultat) };
  }

  /** Fiche par ID iTunes (chanson, album, app, artiste...). */
  async function parId(id, opts) {
    if (id === undefined || id === null || id === '') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « id » est obligatoire.', ID);
    }
    const numerique = Number(id);
    if (!Number.isInteger(numerique) || numerique <= 0) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Identifiant invalide : « ${id} ». Attendu : un entier positif (ID iTunes).`, ID);
    }
    const o = opts || {};
    const url = construireUrl(`${BASE}/lookup`, {
      id: numerique,
      entity: o.entite || undefined,
      country: o.pays || 'CA',
      limit: o.limite || undefined,
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !Array.isArray(d.results) || d.results.length === 0) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun élément iTunes avec l'identifiant ${numerique}.`, ID);
    }
    return d.results.map(normaliserResultat);
  }

  return { id: ID, rechercher, parId };
}

module.exports = { creerClientItunesSearch };
