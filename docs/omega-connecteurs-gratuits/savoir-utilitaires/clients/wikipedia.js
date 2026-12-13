/**
 * wikipedia.js — Connecteur savoir Wikipédia + Wikidata SPARQL pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Contenu CC BY-SA 4.0, données Wikidata CC0.
 * Règles vérifiées le 8 déc. 2026 :
 *   - User-Agent descriptif obligatoire (sinon 403 / limite 10 req/min) ; avec
 *     User-Agent conforme : ~200 req/min (Wikimedia, mars 2026).
 *   - Le navigateur ne peut pas définir User-Agent : passer par le backend
 *     (Kit1) pour les appels en production, ou accepter la limite anonyme.
 *   - WDQS (SPARQL) : 60 s max par requête, 5 requêtes parallèles max par IP.
 * Endpoints vérifiés :
 *   - Résumé : https://{lang}.wikipedia.org/api/rest_v1/page/summary/{titre}
 *   - Aléatoire : https://{lang}.wikipedia.org/api/rest_v1/page/random/summary
 *   - Recherche (Action API) : https://{lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=..&srlimit=..&format=json&origin=*
 *   - SPARQL : https://query.wikidata.org/sparql?query=..&format=json
 * Docs : https://api.wikimedia.org/ — https://www.mediawiki.org/wiki/Wikidata_Query_Service/User_Manual
 * Note : Wikipédia/Wikidata sont déjà utilisés comme moteurs par OMEGA AI ;
 * ce client est le connecteur propre et réutilisable, sans refaire le travail existant.
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
  normaliserLangue,
  USER_AGENT_OMEGA,
} = require('./_http.js');

const ID = 'wikipedia';
const SPARQL_BASE = 'https://query.wikidata.org/sparql';

function baseRest(langue) {
  return `https://${langue}.wikipedia.org/api/rest_v1`;
}
function baseAction(langue) {
  return `https://${langue}.wikipedia.org/w/api.php`;
}

/** En-têtes côté serveur (le navigateur ignore User-Agent personnalisé). */
function entetes() {
  return { 'User-Agent': USER_AGENT_OMEGA, Accept: 'application/json' };
}

function creerClientWikipedia(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Résumé d'un article Wikipédia (titre avec espaces acceptés). */
  async function resume(titre, opts) {
    exiger(titre, 'titre', ID);
    const langue = normaliserLangue(opts && opts.langue, ID, 'fr');
    const titreUrl = encodeURIComponent(String(titre).trim().replace(/\s+/g, '_'));
    const url = `${baseRest(langue)}/page/summary/${titreUrl}`;
    const d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    if (!d || !d.title) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', `Aucun résumé Wikipédia pour « ${titre} ».`, ID);
    }
    return {
      titre: d.title,
      description: d.description || null,
      extrait: d.extract || null,
      langue,
      urlArticle: (d.content_urls && d.content_urls.desktop && d.content_urls.desktop.page) || null,
      image: (d.thumbnail && d.thumbnail.source) || null,
      wikidataId: d.wikibase_item || null,
    };
  }

  /** Recherche plein texte dans Wikipédia (Action API). */
  async function rechercher(requete, opts) {
    exiger(requete, 'requete', ID);
    const o = opts || {};
    const langue = normaliserLangue(o.langue, ID, 'fr');
    const limite = o.limite === undefined ? 5 : exigerEntier(o.limite, 1, 50, 'limite', ID);
    const url = construireUrl(baseAction(langue), {
      action: 'query',
      list: 'search',
      srsearch: String(requete).trim(),
      srlimit: limite,
      format: 'json',
      origin: '*',
    });
    const d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    const resultats = (d && d.query && Array.isArray(d.query.search)) ? d.query.search : [];
    return resultats.map((r) => ({
      titre: r.title,
      extrait: (r.snippet || '').replace(/<[^>]*>/g, ''),
      mots: r.wordcount,
      horodatage: r.timestamp,
    }));
  }

  /** Résumé d'un article au hasard. */
  async function aleatoire(opts) {
    const langue = normaliserLangue(opts && opts.langue, ID, 'fr');
    const url = `${baseRest(langue)}/page/random/summary`;
    const d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    if (!d || !d.title) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'Impossible de tirer un article au hasard.', ID);
    }
    return {
      titre: d.title,
      description: d.description || null,
      extrait: d.extract || null,
      langue,
      urlArticle: (d.content_urls && d.content_urls.desktop && d.content_urls.desktop.page) || null,
    };
  }

  /**
   * Requête SPARQL brute sur Wikidata (GET, format JSON).
   * La requête doit commencer par SELECT, ASK, CONSTRUCT ou DESCRIBE.
   */
  async function sparql(requete) {
    exiger(requete, 'requete', ID);
    const q = String(requete).trim();
    if (!/^(SELECT|ASK|CONSTRUCT|DESCRIBE)\b/i.test(q)) {
      throw new ErreurConnecteur(
        'PARAMETRE_INVALIDE',
        'Requête SPARQL invalide : elle doit commencer par SELECT, ASK, CONSTRUCT ou DESCRIBE.',
        ID
      );
    }
    const url = construireUrl(SPARQL_BASE, { query: q, format: 'json' });
    const d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    if (!d || !d.results || !Array.isArray(d.results.bindings)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse SPARQL de Wikidata est incompréhensible.', ID);
    }
    return {
      variables: d.head && d.head.vars ? d.head.vars : [],
      lignes: d.results.bindings.map((ligne) => {
        const simple = {};
        for (const [cle, val] of Object.entries(ligne)) simple[cle] = val.value;
        return simple;
      }),
    };
  }

  /**
   * Fiche Wikidata d'une entité (Q...) : libellé + description en français
   * (repli anglais) + date de naissance / décès si présentes.
   */
  async function ficheEntite(qid, opts) {
    exiger(qid, 'qid', ID);
    const id = String(qid).trim().toUpperCase();
    if (!/^Q\d+$/.test(id)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Identifiant Wikidata invalide : « ${qid} ». Attendu : Q suivi de chiffres (ex. Q42).`, ID);
    }
    const langue = normaliserLangue(opts && opts.langue, ID, 'fr');
    const requete = [
      `SELECT ?libelle ?description ?naissance ?deces WHERE {`,
      `  wd:${id} rdfs:label ?libelle. FILTER(LANG(?libelle) = "${langue}")`,
      `  OPTIONAL { wd:${id} schema:description ?description. FILTER(LANG(?description) = "${langue}") }`,
      `  OPTIONAL { wd:${id} wdt:P569 ?naissance. }`,
      `  OPTIONAL { wd:${id} wdt:P570 ?deces. }`,
      `} LIMIT 1`,
    ].join(' ');
    const resultat = await sparql(requete);
    if (resultat.lignes.length === 0) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucune entité Wikidata « ${id} » avec un libellé en « ${langue} ».`, ID);
    }
    const ligne = resultat.lignes[0];
    return {
      qid: id,
      libelle: ligne.libelle || null,
      description: ligne.description || null,
      naissance: ligne.naissance || null,
      deces: ligne.deces || null,
      url: `https://www.wikidata.org/wiki/${id}`,
    };
  }

  return { id: ID, resume, rechercher, aleatoire, sparql, ficheEntite };
}

module.exports = { creerClientWikipedia };
