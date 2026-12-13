'use strict';
/**
 * notion.js — Notion API (gratuit, compte gratuit + token d'intégration).
 * Vérifié le 8 déc. 2026 — developers.notion.com/reference/request-limits
 * (via recoupements du 7 déc. 2026) :
 *   API incluse dans tous les plans, y compris Free (0 $).
 *   Depuis le 9 sept. 2026 : 180 req/min par connexion (Free et Plus),
 *   600 req/min (Business/Enterprise) ; requêtes de data source ~3 req/s.
 *   429 avec Retry-After. Version d'API épinglée ici : 2022-06-28
 *   (version stable historique ; des versions plus récentes existent,
 *   ex. 2026-12-01 — à re-vérifier avant de changer l'épinglage).
 *   Token : créer une intégration interne (notion.so/my-integrations),
 *   partager la page / base avec l'intégration, copier le secret.
 *   Jamais en dur : passer en option token.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://api.notion.com/v1';
const ID_NOTION = /^[0-9a-f-]{32,36}$/i;

function createNotionClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const token = opts.token ? String(opts.token).trim() : null;
  if (!token) {
    throw erreur('Notion bloqué : token d\'intégration obligatoire. Créer une intégration gratuite sur notion.so/my-integrations, partager la page avec elle, puis fournir token — jamais en dur.');
  }
  const version = opts.version || '2022-06-28';

  function entetes() {
    return {
      Authorization: `Bearer ${token}`,
      'Notion-Version': version,
      'Content-Type': 'application/json',
    };
  }
  function validerId(valeur, nom) {
    const v = exigerChaine(valeur, nom).replace(/-/g, '');
    if (!/^[0-9a-f]{32}$/i.test(v)) throw erreur(`${nom} invalide : identifiant Notion attendu (32 caractères hexadécimaux, avec ou sans tirets).`);
    return v;
  }

  return {
    id: 'notion',
    /** GET /pages/{page_id} */
    async getPage(pageId) {
      return appelerJson(fetchImpl, construireUrl(BASE, `/pages/${validerId(pageId, 'pageId')}`), { headers: entetes() }, 'Notion');
    },
    /** POST /databases/{database_id}/query */
    async queryDatabase(databaseId, params) {
      const p = params || {};
      const corps = { page_size: p.page_size === undefined ? 10 : exigerEntier(p.page_size, 'page_size', 1, 100) };
      if (p.filter !== undefined) corps.filter = p.filter;
      if (p.sorts !== undefined) corps.sorts = p.sorts;
      if (p.start_cursor !== undefined) corps.start_cursor = exigerChaine(p.start_cursor, 'start_cursor');
      return appelerJson(fetchImpl, construireUrl(BASE, `/databases/${validerId(databaseId, 'databaseId')}/query`), {
        method: 'POST', headers: entetes(), body: JSON.stringify(corps),
      }, 'Notion');
    },
    /** POST /search */
    async search(requete, params) {
      const q = exigerChaine(requete, 'requête de recherche Notion');
      const p = params || {};
      const corps = { query: q, page_size: p.page_size === undefined ? 10 : exigerEntier(p.page_size, 'page_size', 1, 100) };
      if (p.filter !== undefined) corps.filter = p.filter;
      return appelerJson(fetchImpl, construireUrl(BASE, '/search'), {
        method: 'POST', headers: entetes(), body: JSON.stringify(corps),
      }, 'Notion');
    },
    /** POST /pages — crée une page sous une page parente (parentPageId) ou dans une base. */
    async createPage(params) {
      const p = params || {};
      const titre = exigerChaine(p.titre, 'titre de la page Notion');
      let parent;
      if (p.parentPageId) parent = { type: 'page_id', page_id: validerId(p.parentPageId, 'parentPageId') };
      else if (p.databaseId) parent = { type: 'database_id', database_id: validerId(p.databaseId, 'databaseId') };
      else throw erreur('createPage Notion : fournir parentPageId ou databaseId.');
      return appelerJson(fetchImpl, construireUrl(BASE, '/pages'), {
        method: 'POST', headers: entetes(),
        body: JSON.stringify({ parent, properties: { title: [{ type: 'text', text: { content: titre } }] } }),
      }, 'Notion');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createNotionClient };
}
