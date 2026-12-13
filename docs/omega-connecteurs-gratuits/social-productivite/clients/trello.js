'use strict';
/**
 * trello.js — Trello REST API (gratuit, compte gratuit + clé + token).
 * Vérifié le 8 déc. 2026 — developer.atlassian.com (via recoupements) :
 *   API incluse dans tous les plans, y compris Free, sans frais par appel.
 *   Limites : 300 requêtes / 10 s par clé API, 100 / 10 s par token ;
 *   /1/members : 100 requêtes / 900 s. 429 avec Retry-After.
 *   Clé : créer un Power-Up sur trello.com/power-ups/admin → onglet API Key.
 *   Token : URL d'autorisation trello.com/1/authorize?expiration=never&
 *   scope=read,write&response_type=token&name=...&key=<CLE>.
 *   Auth par paramètres d'URL ?key=...&token=... (pas d'en-tête).
 *   La clé seule ne donne accès à rien ; le token, lui, est un mot de passe.
 */
const { erreur, exigerChaine, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://api.trello.com/1';

function createTrelloClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const key = opts.key ? String(opts.key).trim() : null;
  const token = opts.token ? String(opts.token).trim() : null;
  if (!key || !token) {
    throw erreur('Trello bloqué : clé API (Power-Up) + token utilisateur obligatoires. Créer un Power-Up gratuit sur trello.com/power-ups/admin pour la clé, puis générer le token via la page d\'autorisation Trello — jamais en dur.');
  }

  function url(chemin, params) {
    return construireUrl(BASE, chemin, { ...(params || {}), key, token });
  }

  return {
    id: 'trello',
    /** GET /members/me/boards */
    async getBoards() {
      return appelerJson(fetchImpl, url('/members/me/boards'), {}, 'Trello');
    },
    /** GET /boards/{id}/lists */
    async getBoardLists(boardId) {
      return appelerJson(fetchImpl, url(`/boards/${exigerChaine(boardId, 'boardId')}/lists`), {}, 'Trello');
    },
    /** GET /lists/{id}/cards */
    async getListCards(listId) {
      return appelerJson(fetchImpl, url(`/lists/${exigerChaine(listId, 'listId')}/cards`), {}, 'Trello');
    },
    /** POST /cards?idList=...&name=... (Trello passe les champs en query). */
    async createCard(listId, nom, params) {
      const p = params || {};
      const query = { idList: exigerChaine(listId, 'listId'), name: exigerChaine(nom, 'nom de la carte') };
      if (p.desc !== undefined) query.desc = exigerChaine(p.desc, 'desc');
      if (p.due !== undefined) query.due = exigerChaine(p.due, 'due (date ISO)');
      return appelerJson(fetchImpl, url('/cards', query), { method: 'POST' }, 'Trello');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createTrelloClient };
}
