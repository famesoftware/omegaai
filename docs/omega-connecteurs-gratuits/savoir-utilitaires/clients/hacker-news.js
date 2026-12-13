/**
 * hacker-news.js — Connecteur actualités tech Hacker News pour OMEGA AI.
 * Gratuit, sans clé, sans compte. API officielle sur Firebase.
 * Limites vérifiées le 8 déc. 2026 : aucune limite de débit officielle
 * (« There is currently no rate limit », README officiel) ; rester raisonnable
 * (~1 req/s). /topstories.json renvoie jusqu'à 500 ID — il faut ensuite
 * un appel /item/{id}.json par article : limiter à 10-30 et mettre en cache.
 * Recherche plein texte : API Algolia HN, gratuite sans clé,
 * 10 000 requêtes/heure par IP (https://hn.algolia.com/api/v1/search).
 * Endpoints vérifiés :
 *   - https://hacker-news.firebaseio.com/v0/topstories.json
 *   - https://hacker-news.firebaseio.com/v0/newstories.json
 *   - https://hacker-news.firebaseio.com/v0/beststories.json
 *   - https://hacker-news.firebaseio.com/v0/askstories.json
 *   - https://hacker-news.firebaseio.com/v0/showstories.json
 *   - https://hacker-news.firebaseio.com/v0/item/{id}.json
 *   - https://hacker-news.firebaseio.com/v0/user/{nom}.json
 *   - https://hn.algolia.com/api/v1/search?query=..&hitsPerPage=..
 * Docs : https://github.com/HackerNews/API
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'hacker-news';
const BASE = 'https://hacker-news.firebaseio.com/v0';
const ALGOLIA_BASE = 'https://hn.algolia.com/api/v1/search';

/** Limite prudente : 30 articles max par liste (1 appel liste + N appels item). */
const LIMITE_MAX = 30;

const LISTES = {
  top: 'topstories',
  nouveautes: 'newstories',
  meilleures: 'beststories',
  demander: 'askstories',
  montrer: 'showstories',
  emplois: 'jobstories',
};

function normaliserArticle(item, rang) {
  if (!item || typeof item !== 'object') return null;
  return {
    id: item.id,
    rang: rang === undefined ? null : rang,
    titre: item.title || null,
    url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
    auteur: item.by || null,
    score: item.score ?? null,
    commentaires: item.descendants ?? null,
    horodatage: item.time ? new Date(item.time * 1000).toISOString() : null,
    type: item.type || null,
  };
}

function creerClientHackerNews(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Détail d'un article / commentaire par son ID numérique. */
  async function article(id) {
    if (id === undefined || id === null || id === '') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « id » est obligatoire.', ID);
    }
    const numerique = Number(id);
    if (!Number.isInteger(numerique) || numerique <= 0) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Identifiant invalide : « ${id} ». Attendu : un entier positif.`, ID);
    }
    const donnees = await appelerJson(fetchImpl, `${BASE}/item/${numerique}.json`, ID);
    if (!donnees) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun article Hacker News avec l'identifiant ${numerique} (supprimé ou inexistant).`, ID);
    }
    return normaliserArticle(donnees);
  }

  /** Une liste d'articles (top, nouveautés, meilleures, demander, montrer, emplois). */
  async function liste(nomListe, opts) {
    exiger(nomListe, 'nomListe', ID);
    const cle = String(nomListe).trim().toLowerCase();
    const endpoint = LISTES[cle];
    if (!endpoint) {
      throw new ErreurConnecteur(
        'PARAMETRE_INVALIDE',
        `Liste invalide : « ${nomListe} ». Attendu : ${Object.keys(LISTES).join(', ')}.`,
        ID
      );
    }
    const limite = (opts && opts.limite) === undefined ? 10 : exigerEntier(opts.limite, 1, LIMITE_MAX, 'limite', ID);
    const ids = await appelerJson(fetchImpl, `${BASE}/${endpoint}.json`, ID);
    if (!Array.isArray(ids)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La liste Hacker News est incompréhensible.', ID);
    }
    const selection = ids.slice(0, limite);
    const articles = await Promise.all(selection.map((id) => article(id).catch(() => null)));
    return articles
      .filter(Boolean)
      .map((a, i) => ({ ...a, rang: i + 1 }));
  }

  /** Profil public d'un utilisateur Hacker News. */
  async function utilisateur(nom) {
    exiger(nom, 'nom', ID);
    const donnees = await appelerJson(fetchImpl, `${BASE}/user/${encodeURIComponent(String(nom).trim())}.json`, ID);
    if (!donnees) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun utilisateur Hacker News nommé « ${nom} ».`, ID);
    }
    return {
      nom: donnees.id,
      karma: donnees.karma ?? null,
      creeLe: donnees.created ? new Date(donnees.created * 1000).toISOString() : null,
      presentation: donnees.about || null,
    };
  }

  /** Recherche plein texte via Algolia (10 000 req/h/IP, sans clé). */
  async function rechercher(requete, opts) {
    exiger(requete, 'requete', ID);
    const limite = (opts && opts.limite) === undefined ? 10 : exigerEntier(opts.limite, 1, 50, 'limite', ID);
    const url = construireUrl(ALGOLIA_BASE, { query: String(requete).trim(), hitsPerPage: limite });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !Array.isArray(d.hits)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La recherche Hacker News (Algolia) est incompréhensible.', ID);
    }
    return d.hits.map((h) => ({
      id: h.objectID ? Number(h.objectID) : null,
      titre: h.title || null,
      url: h.url || (h.objectID ? `https://news.ycombinator.com/item?id=${h.objectID}` : null),
      auteur: h.author || null,
      score: h.points ?? null,
      commentaires: h.num_comments ?? null,
      horodatage: h.created_at || null,
    }));
  }

  return { id: ID, article, liste, utilisateur, rechercher };
}

module.exports = { creerClientHackerNews };
