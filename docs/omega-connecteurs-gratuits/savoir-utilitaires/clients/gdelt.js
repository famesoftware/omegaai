/**
 * gdelt.js — Connecteur actualités mondiales GDELT DOC 2.0 pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Surveille la presse de 100+ pays,
 * 65+ langues, mise à jour toutes les 15 min, ~3 derniers mois.
 * Limites vérifiées le 8 déc. 2026 : GDELT demande au plus 1 requête
 * toutes les 5 secondes ; au-delà, réponses 429 ou texte brut
 * « Please limit requests to one every 5 seconds ». maxrecords 1-250
 * (défaut 75). Ce client applique 5 s minimum entre deux appels.
 * La liste d'articles ne donne que des métadonnées (titre, URL, domaine,
 * langue, date vue) — pas le texte de l'article.
 * Endpoint vérifié :
 *   - https://api.gdeltproject.org/api/v2/doc/doc?query=..&mode=artlist&format=json&maxrecords=..&timespan=..&sort=datedesc
 * Docs : https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'gdelt';
const BASE = 'https://api.gdeltproject.org/api/v2/doc/doc';
/** 5 100 ms : marge au-dessus de la consigne « 1 requête / 5 s ». */
const INTERVALLE_DEFAUT_MS = 5100;

function creerClientGdelt(options) {
  const o = options || {};
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  const intervalleMs = o.intervalleMs === undefined ? INTERVALLE_DEFAUT_MS : o.intervalleMs;
  let derniereRequete = 0;
  let file = Promise.resolve();

  function attendreSonTour() {
    const tour = file.then(async () => {
      const attente = intervalleMs - (Date.now() - derniereRequete);
      if (attente > 0) await new Promise((res) => setTimeout(res, attente));
      derniereRequete = Date.now();
    });
    file = tour.catch(() => {});
    return tour;
  }

  /**
   * Recherche d'articles. requete : mots-clés (guillemets pour une phrase,
   * opérateurs sourcelang:, sourcecountry:, domain:, theme:, tone<).
   * @param {string} requete
   * @param {object} [opts] — { max (1-250, défaut 25), periode ('24h', '1w'...), langue ('eng'...) }
   */
  async function rechercher(requete, opts) {
    exiger(requete, 'requete', ID);
    const o2 = opts || {};
    const max = o2.max === undefined ? 25 : exigerEntier(o2.max, 1, 250, 'max', ID);
    let q = String(requete).trim();
    if (o2.langue) q += ` sourcelang:${String(o2.langue).trim()}`;
    const url = construireUrl(BASE, {
      query: q,
      mode: 'artlist',
      format: 'json',
      maxrecords: max,
      timespan: o2.periode || '24h',
      sort: 'datedesc',
    });
    await attendreSonTour();
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !Array.isArray(d.articles)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse GDELT est incompréhensible (peut-être une limitation de débit : réessayez après 5 s).', ID);
    }
    return d.articles.map((a) => ({
      titre: a.title || null,
      url: a.url || null,
      domaine: a.domain || null,
      langue: a.language || null,
      paysSource: a.sourcecountry || null,
      vuLe: a.seendate || null,
      image: a.socialimage || null,
    }));
  }

  return { id: ID, rechercher, INTERVALLE_DEFAUT_MS };
}

module.exports = { creerClientGdelt, INTERVALLE_DEFAUT_MS };
