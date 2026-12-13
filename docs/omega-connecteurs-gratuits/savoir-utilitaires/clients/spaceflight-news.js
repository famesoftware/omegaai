/**
 * spaceflight-news.js — Connecteur actualités spatiales (The Space Devs).
 * Gratuit, sans clé, sans compte. 36 000+ articles (NASA, ESA, SpaceX...).
 * Limite vérifiée le 8 déc. 2026 : aucune limite publiée (projet
 * communautaire sur dons — mettre en cache, usage raisonnable).
 * Endpoints vérifiés (v4) :
 *   - https://api.spaceflightnewsapi.net/v4/articles/?limit=..&offset=..&search=..&ordering=-published_at
 *   - https://api.spaceflightnewsapi.net/v4/articles/{id}/
 *   - https://api.spaceflightnewsapi.net/v4/blogs/?limit=..
 *   - https://api.spaceflightnewsapi.net/v4/reports/?limit=..
 * Docs : https://api.spaceflightnewsapi.net/v4/docs/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'spaceflight-news';
const BASE = 'https://api.spaceflightnewsapi.net/v4';

function normaliserArticle(a) {
  return {
    id: a.id ?? null,
    titre: a.title || null,
    resume: a.summary || null,
    url: a.url || null,
    image: a.image_url || null,
    site: a.news_site || null,
    publieLe: a.published_at || null,
    misAJourLe: a.updated_at || null,
    vedette: a.featured === true,
  };
}

function creerClientSpaceflightNews(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  async function liste(type, opts) {
    const o = opts || {};
    const limite = o.limite === undefined ? 10 : exigerEntier(o.limite, 1, 100, 'limite', ID);
    const url = construireUrl(`${BASE}/${type}/`, {
      limit: limite,
      offset: o.decalage || 0,
      search: o.recherche ? String(o.recherche).trim() : undefined,
      ordering: o.tri || '-published_at',
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !Array.isArray(d.results)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Spaceflight News est incompréhensible.', ID);
    }
    return { total: d.count ?? d.results.length, articles: d.results.map(normaliserArticle) };
  }

  /** Derniers articles spatiaux (recherche plein texte possible). */
  async function articles(opts) {
    return liste('articles', opts);
  }

  /** Derniers billets de blogue spatiaux. */
  async function blogues(opts) {
    return liste('blogs', opts);
  }

  /** Derniers rapports spatiaux. */
  async function rapports(opts) {
    return liste('reports', opts);
  }

  /** Un article par son ID. */
  async function article(id) {
    if (id === undefined || id === null || id === '') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « id » est obligatoire.', ID);
    }
    const numerique = Number(id);
    if (!Number.isInteger(numerique) || numerique <= 0) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Identifiant invalide : « ${id} ». Attendu : un entier positif.`, ID);
    }
    const d = await appelerJson(fetchImpl, `${BASE}/articles/${numerique}/`, ID);
    if (!d || !d.id) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun article avec l'identifiant ${numerique}.`, ID);
    }
    return normaliserArticle(d);
  }

  return { id: ID, articles, blogues, rapports, article };
}

module.exports = { creerClientSpaceflightNews };
