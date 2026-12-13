/**
 * arxiv.js — Connecteur prépublications scientifiques arXiv pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Métadonnées CC0.
 * Limites vérifiées le 8 déc. 2026 (conditions d'utilisation arXiv) :
 * au plus 1 requête toutes les 3 secondes, une seule connexion à la fois ;
 * résultats par tranches (max_results), plafond 30 000 par requête.
 * Réponse en Atom XML (pas de JSON) : ce client lit le texte brut et
 * extrait les champs avec un analyseur minimal (titres, auteurs, résumé,
 * catégories, dates, DOI, liens). Mettre les résultats en cache
 * (nouveautés publiées 1 fois par jour seulement).
 * Endpoint vérifié :
 *   - https://export.arxiv.org/api/query?search_query=..&id_list=..&start=..&max_results=..&sortBy=..&sortOrder=..
 * Préfixes de recherche : ti: (titre), au: (auteur), abs: (résumé),
 * cat: (catégorie), all: (tous champs). Combinaisons AND / OR / ANDNOT.
 * Docs : https://info.arxiv.org/help/api/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerTexte,
} = require('./_http.js');

const ID = 'arxiv';
const BASE = 'https://export.arxiv.org/api/query';
/** 3 100 ms : marge au-dessus de la consigne « 1 requête / 3 s ». */
const INTERVALLE_DEFAUT_MS = 3100;

const TRI = ['relevance', 'lastUpdatedDate', 'submittedDate'];
const ORDRE = ['ascending', 'descending'];

/** Extrait le contenu d'une balise <nom>...</nom> (sans espace de noms). */
function extraireBloc(xml, nom) {
  const m = xml.match(new RegExp(`<${nom}>([\\s\\S]*?)</${nom}>`));
  return m ? m[1].trim().replace(/\s+/g, ' ') : null;
}

function extraireTous(xml, nom) {
  const trouves = [];
  const re = new RegExp(`<${nom}>([\\s\\S]*?)</${nom}>`, 'g');
  let m;
  while ((m = re.exec(xml)) !== null) trouves.push(m[1].trim().replace(/\s+/g, ' '));
  return trouves;
}

/** Analyse minimale d'un flux Atom arXiv (titres, auteurs, résumés, liens). */
function analyserAtom(xml) {
  if (typeof xml !== 'string' || !xml.includes('<feed')) {
    throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse arXiv n’est pas un flux Atom valide.', ID);
  }
  const total = extraireBloc(xml, 'opensearch:totalResults');
  const entrees = [];
  const blocs = xml.split(/<entry>/).slice(1);
  for (const bloc of blocs) {
    const partie = bloc.split('</entry>')[0];
    const auteurs = extraireTous(partie, 'author').map((a) => extraireBloc(a, 'name')).filter(Boolean);
    const liens = [];
    const reLien = /<link[^>]*href="([^"]+)"[^>]*>/g;
    let lm;
    while ((lm = reLien.exec(partie)) !== null) liens.push(lm[1]);
    const doi = extraireBloc(partie, 'arxiv:doi');
    entrees.push({
      id: extraireBloc(partie, 'id'),
      titre: extraireBloc(partie, 'title'),
      resume: extraireBloc(partie, 'summary'),
      auteurs,
      publieLe: extraireBloc(partie, 'published'),
      misAJourLe: extraireBloc(partie, 'updated'),
      categoriePrincipale: (partie.match(/<arxiv:primary_category[^>]*term="([^"]+)"/) || [])[1] || null,
      categories: extraireTous(partie, 'category').map((c) => (c.match(/term="([^"]+)"/) || [])[1]).filter(Boolean),
      doi: doi || null,
      liens,
    });
  }
  return { total: total ? Number(total) : entrees.length, articles: entrees };
}

function creerClientArxiv(options) {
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
   * Recherche de prépublications.
   * @param {string} requete — ex. « ti:deep learning AND au:hinton », « all:quantum computing »
   */
  async function rechercher(requete, opts) {
    exiger(requete, 'requete', ID);
    const o2 = opts || {};
    const max = o2.max === undefined ? 10 : exigerEntier(o2.max, 1, 2000, 'max', ID);
    if (o2.tri !== undefined && !TRI.includes(o2.tri)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Tri invalide : « ${o2.tri} ». Attendu : ${TRI.join(', ')}.`, ID);
    }
    if (o2.ordre !== undefined && !ORDRE.includes(o2.ordre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Ordre invalide : « ${o2.ordre} ». Attendu : ${ORDRE.join(', ')}.`, ID);
    }
    const url = construireUrl(BASE, {
      search_query: String(requete).trim(),
      start: o2.debut || 0,
      max_results: max,
      sortBy: o2.tri || 'relevance',
      sortOrder: o2.ordre || 'descending',
    });
    await attendreSonTour();
    const texte = await appelerTexte(fetchImpl, url, ID, { headers: { Accept: 'application/atom+xml' } });
    return analyserAtom(texte);
  }

  /** Fiche d'un article par son ID arXiv (ex. 2301.00001) ou plusieurs (virgules). */
  async function parId(ids) {
    exiger(ids, 'ids', ID);
    const liste = String(ids).split(',').map((s) => s.trim()).filter(Boolean);
    if (liste.length === 0) {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « ids » est obligatoire.', ID);
    }
    if (!liste.every((s) => /^\d{4}\.\d{4,5}(v\d+)?$/.test(s) || /^[a-z-]+\/\d{7}$/.test(s))) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `ID arXiv invalide : « ${ids} ». Attendu : 2301.00001 ou hep-th/9711200.`, ID);
    }
    const url = construireUrl(BASE, { id_list: liste.join(','), max_results: liste.length });
    await attendreSonTour();
    const texte = await appelerTexte(fetchImpl, url, ID, { headers: { Accept: 'application/atom+xml' } });
    const resultat = analyserAtom(texte);
    if (resultat.articles.length === 0) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun article arXiv pour « ${ids} ».`, ID);
    }
    return resultat.articles;
  }

  return { id: ID, rechercher, parId, analyserAtom, INTERVALLE_DEFAUT_MS };
}

module.exports = { creerClientArxiv, analyserAtom, INTERVALLE_DEFAUT_MS };
