/**
 * openalex.js — Connecteur recherche académique OpenAlex pour OMEGA AI.
 * Gratuit, sans clé obligatoire. Catalogue ouvert (250M+ travaux).
 * Limites vérifiées le 8 déc. 2026 (docs officielles) : 100 000 req/jour,
 * 10 req/s ; le « polite pool » (priorité) s'obtient en ajoutant un
 * courriel (paramètre mailto). Une clé gratuite (compte OpenAlex) augmente
 * les limites et est requise pour la pagination par curseur au-delà de
 * la 1re page. Note : une source tierce (déc. 2026) signale un budget
 * journalier compté en dollars pour les appels sans clé — à surveiller ;
 * en cas de 429 persistant, créer la clé gratuite.
 * Endpoints vérifiés :
 *   - https://api.openalex.org/works?search=..&per-page=..&filter=..&mailto=..
 *   - https://api.openalex.org/works/{id} (W... ou https://doi.org/...)
 *   - https://api.openalex.org/authors?search=..
 * Docs : https://docs.openalex.org/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'openalex';
const BASE = 'https://api.openalex.org';

function normaliserTravail(w) {
  return {
    id: w.id || null,
    doi: w.doi || null,
    titre: w.title || null,
    auteurs: (w.authorships || []).map((a) => (a.author && a.author.display_name) || null).filter(Boolean),
    annee: w.publication_year ?? null,
    revue: (w.primary_location && w.primary_location.source && w.primary_location.source.display_name) || null,
    citations: w.cited_by_count ?? null,
    libreAcces: Boolean(w.open_access && w.open_access.is_oa),
    urlLibre: (w.open_access && w.open_access.oa_url) || null,
    url: w.id || null,
    resume: w.abstract_inverted_index ? '[résumé disponible en index inversé — voir API]' : null,
  };
}

function creerClientOpenAlex(options) {
  const o = options || {};
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  const courriel = o.courriel || null; // option serveur uniquement (polite pool)
  const cleApi = o.cleApi || null; // option serveur uniquement, jamais en dur

  function base(parametres) {
    if (courriel) parametres.mailto = courriel;
    if (cleApi) parametres.api_key = cleApi;
    return parametres;
  }

  /** Recherche de travaux scientifiques par mots-clés. */
  async function rechercherTravaux(requete, opts) {
    exiger(requete, 'requete', ID);
    const o2 = opts || {};
    const parPage = o2.parPage === undefined ? 10 : exigerEntier(o2.parPage, 1, 200, 'parPage', ID);
    const url = construireUrl(`${BASE}/works`, base({
      search: String(requete).trim(),
      'per-page': parPage,
      filter: o2.filtre || undefined,
      select: 'id,doi,title,authorships,publication_year,primary_location,cited_by_count,open_access',
    }));
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !Array.isArray(d.results)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse OpenAlex est incompréhensible.', ID);
    }
    return { total: d.meta ? d.meta.count : d.results.length, travaux: d.results.map(normaliserTravail) };
  }

  /** Un travail par son ID OpenAlex (W...) ou son DOI. */
  async function travail(id) {
    exiger(id, 'id', ID);
    const propre = String(id).trim();
    const chemin = propre.startsWith('http') ? propre : `${BASE}/works/${encodeURIComponent(propre)}`;
    const url = construireUrl(chemin, base({
      select: 'id,doi,title,authorships,publication_year,primary_location,cited_by_count,open_access',
    }));
    let d;
    try {
      d = await appelerJson(fetchImpl, url, ID);
    } catch (err) {
      if (err && err.code === 'HTTP_404') {
        throw new ErreurConnecteur('INTROUVABLE', `Aucun travail OpenAlex pour « ${propre} ».`, ID);
      }
      throw err;
    }
    if (!d || !d.id) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse OpenAlex est incompréhensible.', ID);
    }
    return normaliserTravail(d);
  }

  /** Recherche d'auteurs (chercheurs) par nom. */
  async function rechercherAuteurs(nom, opts) {
    exiger(nom, 'nom', ID);
    const o2 = opts || {};
    const parPage = o2.parPage === undefined ? 10 : exigerEntier(o2.parPage, 1, 200, 'parPage', ID);
    const url = construireUrl(`${BASE}/authors`, base({ search: String(nom).trim(), 'per-page': parPage }));
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !Array.isArray(d.results)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse OpenAlex est incompréhensible.', ID);
    }
    return (d.results || []).map((a) => ({
      id: a.id || null,
      nom: a.display_name || null,
      orcid: a.orcid || null,
      travaux: a.works_count ?? null,
      citations: a.cited_by_count ?? null,
      derniereInstitution: (a.last_known_institutions && a.last_known_institutions[0] && a.last_known_institutions[0].display_name) || null,
    }));
  }

  return { id: ID, rechercherTravaux, travail, rechercherAuteurs, politePool: Boolean(courriel) };
}

module.exports = { creerClientOpenAlex };
