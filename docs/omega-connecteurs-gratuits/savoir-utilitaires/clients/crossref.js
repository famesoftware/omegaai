/**
 * crossref.js — Connecteur métadonnées scientifiques Crossref (DOI).
 * Gratuit, sans clé, sans compte. 150M+ travaux (articles, livres, actes).
 * Limites vérifiées le 8 déc. 2026 : 50 req/s en pool public ; le
 * « polite pool » (plus rapide et plus fiable) s'obtient en ajoutant
 * un courriel de contact (paramètre mailto) et un User-Agent identifiant.
 * Ce client envoie mailto seulement si un courriel est fourni en option
 * (serveur Kit1) — sinon pool public.
 * Endpoints vérifiés :
 *   - https://api.crossref.org/works?query=..&query.bibliographic=..&rows=..&select=..&filter=..
 *   - https://api.crossref.org/works/{doi}
 * Docs : https://api.crossref.org/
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

const ID = 'crossref';
const BASE = 'https://api.crossref.org/works';

function normaliserTravail(item) {
  return {
    doi: item.DOI || null,
    titre: (item.title && item.title[0]) || null,
    auteurs: (item.author || []).map((a) => `${a.given || ''} ${a.family || ''}`.trim()),
    revue: (item['container-title'] && item['container-title'][0]) || null,
    editeur: item.publisher || null,
    type: item.type || null,
    datePublication: (item.published && item.published['date-parts'] && item.published['date-parts'][0]) || null,
    citations: item['is-referenced-by-count'] ?? null,
    url: item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : null),
    resume: item.abstract || null,
  };
}

function creerClientCrossref(options) {
  const o = options || {};
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  const courriel = o.courriel || null; // option serveur uniquement

  function entetes() {
    return { 'User-Agent': USER_AGENT_OMEGA, Accept: 'application/json' };
  }

  /** Recherche de travaux par mots-clés (ou référence bibliographique libre). */
  async function rechercher(requete, opts) {
    exiger(requete, 'requete', ID);
    const o2 = opts || {};
    const lignes = o2.lignes === undefined ? 10 : exigerEntier(o2.lignes, 1, 1000, 'lignes', ID);
    const parametres = {
      query: String(requete).trim(),
      rows: lignes,
      select: 'DOI,title,author,container-title,publisher,type,published,is-referenced-by-count,URL',
    };
    if (courriel) parametres.mailto = courriel;
    if (o2.filtre) parametres.filter = o2.filtre;
    const url = construireUrl(BASE, parametres);
    const d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    if (!d || !d.message || !Array.isArray(d.message.items)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Crossref est incompréhensible.', ID);
    }
    return { total: d.message['total-results'] ?? d.message.items.length, travaux: d.message.items.map(normaliserTravail) };
  }

  /** Métadonnées d'un travail par son DOI (ex. 10.1038/nature12373). */
  async function parDoi(doi) {
    exiger(doi, 'doi', ID);
    const propre = String(doi).trim();
    if (!/^10\.\d{4,9}\/\S+$/.test(propre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `DOI invalide : « ${doi} ». Attendu : 10.xxxx/... (ex. 10.1038/nature12373).`, ID);
    }
    const parametres = courriel ? { mailto: courriel } : {};
    const url = construireUrl(`${BASE}/${encodeURIComponent(propre)}`, parametres);
    let d;
    try {
      d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    } catch (err) {
      if (err && err.code === 'HTTP_404') {
        throw new ErreurConnecteur('INTROUVABLE', `Aucun travail Crossref pour le DOI « ${propre} ».`, ID);
      }
      throw err;
    }
    if (!d || !d.message) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Crossref est incompréhensible.', ID);
    }
    return normaliserTravail(d.message);
  }

  return { id: ID, rechercher, parDoi, politePool: Boolean(courriel) };
}

module.exports = { creerClientCrossref };
