/**
 * google-books.js — Connecteur livres Google Books pour OMEGA AI.
 * Gratuit. Clé API OPTIONNELLE (compte Google Cloud gratuit) :
 *   - sans clé : ~1 000 requêtes/jour par IP partagée (quota vite épuisé
 *     sur IP mutualisée, erreurs 429 fréquentes) ;
 *   - avec clé gratuite : 1 000 requêtes / 100 s par utilisateur,
 *     défaut 1 000 000 requêtes/jour (docs Google, à confirmer dans la console).
 * La clé n'est JAMAIS codée en dur : elle se passe en option (serveur Kit1).
 * Endpoint vérifié le 8 déc. 2026 :
 *   - https://www.googleapis.com/books/v1/volumes?q=..&maxResults=..&key=..
 *   - https://www.googleapis.com/books/v1/volumes/{id}
 * Docs : https://developers.google.com/books/docs/v1/using
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'google-books';
const BASE = 'https://www.googleapis.com/books/v1';

function normaliserVolume(item) {
  const info = item.volumeInfo || {};
  return {
    id: item.id || null,
    titre: info.title || null,
    auteurs: info.authors || [],
    editeur: info.publisher || null,
    datePublication: info.publishedDate || null,
    description: info.description || null,
    pages: info.pageCount || null,
    categories: info.categories || [],
    langue: info.language || null,
    isbn: (info.industryIdentifiers || []).map((i) => ({ type: i.type, numero: i.identifier })),
    couverture: (info.imageLinks && (info.imageLinks.thumbnail || info.imageLinks.smallThumbnail)) || null,
    apercu: info.previewLink || null,
  };
}

function creerClientGoogleBooks(options) {
  const o = options || {};
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  const cleApi = o.cleApi || null; // option serveur uniquement, jamais en dur

  function avecCle(parametres) {
    return cleApi ? { ...parametres, key: cleApi } : parametres;
  }

  /** Recherche de volumes (q libre, ou préfixes intitle:/inauthor:/isbn:/subject:). */
  async function rechercher(requete, opts) {
    exiger(requete, 'requete', ID);
    const o2 = opts || {};
    const maxResultats = o2.maxResultats === undefined ? 10 : exigerEntier(o2.maxResultats, 1, 40, 'maxResultats', ID);
    const url = construireUrl(`${BASE}/volumes`, avecCle({
      q: String(requete).trim(),
      maxResults: maxResultats,
      startIndex: o2.debut || 0,
      langRestrict: o2.langue || undefined,
    }));
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || typeof d.totalItems !== 'number') {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Google Books est incompréhensible.', ID);
    }
    return { total: d.totalItems, livres: (d.items || []).map(normaliserVolume) };
  }

  /** Recherche exacte par ISBN. */
  async function parIsbn(isbn) {
    exiger(isbn, 'isbn', ID);
    const propre = String(isbn).replace(/[-\s]/g, '');
    if (!/^\d{10}$|^\d{13}$/.test(propre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `ISBN invalide : « ${isbn} ». Attendu : 10 ou 13 chiffres.`, ID);
    }
    const resultat = await rechercher(`isbn:${propre}`, { maxResultats: 5 });
    if (resultat.livres.length === 0) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun livre Google Books pour l'ISBN ${propre}.`, ID);
    }
    return resultat.livres[0];
  }

  /** Fiche d'un volume par son ID Google Books. */
  async function volume(id) {
    exiger(id, 'id', ID);
    const url = construireUrl(`${BASE}/volumes/${encodeURIComponent(String(id).trim())}`, avecCle({}));
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !d.id) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun volume Google Books avec l'identifiant « ${id} ».`, ID);
    }
    return normaliserVolume(d);
  }

  return { id: ID, rechercher, parIsbn, volume, avecCleApi: Boolean(cleApi) };
}

module.exports = { creerClientGoogleBooks };
