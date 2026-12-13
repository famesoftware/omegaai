/**
 * open-library.js — Connecteur livres Open Library (Internet Archive) pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Données du catalogue réutilisables librement.
 * Limites vérifiées le 8 déc. 2026 : 1 req/s sans User-Agent identifiant,
 * 3 req/s avec un User-Agent nommant l'application + un contact.
 * Ne pas utiliser comme backend de service tiers à fort trafic ; mettre en cache.
 * Endpoints vérifiés :
 *   - Recherche : https://openlibrary.org/search.json?q=..&title=..&author=..&subject=..&limit=..&page=..
 *   - ISBN : https://openlibrary.org/isbn/{isbn}.json
 *   - Œuvre : https://openlibrary.org/works/{cle}.json
 *   - Auteur : https://openlibrary.org/authors/{cle}.json
 *   - Couvertures : https://covers.openlibrary.org/b/isbn/{isbn}-{S|M|L}.jpg
 * Docs : https://openlibrary.org/dev/docs/api/search — https://openlibrary.org/developers/api
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
  USER_AGENT_OMEGA,
} = require('./_http.js');

const ID = 'open-library';
const BASE = 'https://openlibrary.org';
const COUVERTURES_BASE = 'https://covers.openlibrary.org';

function entetes() {
  return { 'User-Agent': USER_AGENT_OMEGA, Accept: 'application/json' };
}

function normaliserLivre(doc) {
  return {
    cle: doc.key || null,
    titre: doc.title || null,
    auteurs: doc.author_name || [],
    premiereAnnee: doc.first_publish_year || null,
    isbn: (doc.isbn && doc.isbn[0]) || null,
    couvertureId: doc.cover_i || null,
    urlCouverture: doc.cover_i ? `${COUVERTURES_BASE}/b/id/${doc.cover_i}-M.jpg` : null,
    sujets: (doc.subject || []).slice(0, 5),
  };
}

function creerClientOpenLibrary(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /**
   * Recherche de livres. Au moins un critère requis.
   * @param {object} criteres — { q, titre, auteur, sujet, limite, page }
   */
  async function rechercher(criteres) {
    if (!criteres || typeof criteres !== 'object') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : fournissez au moins un critère de recherche (q, titre, auteur ou sujet).', ID);
    }
    const { q, titre, auteur, sujet } = criteres;
    if (!q && !titre && !auteur && !sujet) {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : fournissez au moins un critère de recherche (q, titre, auteur ou sujet).', ID);
    }
    const limite = criteres.limite === undefined ? 10 : exigerEntier(criteres.limite, 1, 100, 'limite', ID);
    const page = criteres.page === undefined ? 1 : exigerEntier(criteres.page, 1, 10000, 'page', ID);
    const url = construireUrl(`${BASE}/search.json`, {
      q: q ? String(q).trim() : undefined,
      title: titre ? String(titre).trim() : undefined,
      author: auteur ? String(auteur).trim() : undefined,
      subject: sujet ? String(sujet).trim() : undefined,
      limit: limite,
      page,
    });
    const d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    if (!d || !Array.isArray(d.docs)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La recherche Open Library a renvoyé une réponse incompréhensible.', ID);
    }
    return { total: d.numFound || 0, livres: d.docs.map(normaliserLivre) };
  }

  /** Fiche d'un livre par ISBN (10 ou 13 chiffres, tirets acceptés). */
  async function parIsbn(isbn) {
    exiger(isbn, 'isbn', ID);
    const propre = String(isbn).replace(/[-\s]/g, '');
    if (!/^\d{10}$|^\d{13}$/.test(propre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `ISBN invalide : « ${isbn} ». Attendu : 10 ou 13 chiffres.`, ID);
    }
    const url = `${BASE}/isbn/${propre}.json`;
    const d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    return {
      titre: d.title || null,
      isbn: propre,
      editeurs: d.publishers || [],
      datePublication: d.publish_date || null,
      nombrePages: d.number_of_pages || null,
      cle: d.key || null,
      urlCouverture: `${COUVERTURES_BASE}/b/isbn/${propre}-M.jpg`,
    };
  }

  /** Fiche d'une œuvre par sa clé Open Library (ex. OL45804W). */
  async function oeuvre(cle) {
    exiger(cle, 'cle', ID);
    const propre = String(cle).trim();
    if (!/^OL\d+W$/.test(propre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Clé d'œuvre invalide : « ${cle} ». Attendu : OL suivi de chiffres et de W (ex. OL45804W).`, ID);
    }
    const url = `${BASE}/works/${propre}.json`;
    const d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    const description = typeof d.description === 'string' ? d.description : (d.description && d.description.value) || null;
    return { cle: d.key || propre, titre: d.title || null, description, sujets: d.subjects || [] };
  }

  /** URL de couverture par ISBN — ne fait aucun appel réseau. */
  function urlCouvertureIsbn(isbn, taille) {
    exiger(isbn, 'isbn', ID);
    const propre = String(isbn).replace(/[-\s]/g, '');
    if (!/^\d{10}$|^\d{13}$/.test(propre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `ISBN invalide : « ${isbn} ». Attendu : 10 ou 13 chiffres.`, ID);
    }
    const t = (taille || 'M').toUpperCase();
    if (!['S', 'M', 'L'].includes(t)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Taille de couverture invalide : « ${taille} ». Attendu : S, M ou L.`, ID);
    }
    return `${COUVERTURES_BASE}/b/isbn/${propre}-${t}.jpg`;
  }

  return { id: ID, rechercher, parIsbn, oeuvre, urlCouvertureIsbn };
}

module.exports = { creerClientOpenLibrary };
