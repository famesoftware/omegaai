'use strict';
/**
 * todoist.js — Todoist API v1 unifiée (gratuit, compte gratuit + token personnel).
 * Vérifié le 8 déc. 2026 — developer.todoist.com/api/v1 :
 *   L'API v1 (api.todoist.com/api/v1) remplace REST v2 + Sync v9, fermées
 *   en fév. 2026. Gratuite, sans frais par appel.
 *   Limite : 1 000 requêtes / 15 min par utilisateur. 429 au-delà.
 *   Token personnel : Todoist → Réglages > Intégrations > Développeur.
 *   (OAuth seulement si l'app agit pour d'autres utilisateurs.)
 *   En-tête Authorization: Bearer <token>. Le token = mot de passe.
 * Site spécialiste (autogestion v2.2) : business-ultimum — gestion/tâches.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://api.todoist.com/api/v1';

function createTodoistClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const token = opts.token ? String(opts.token).trim() : null;
  if (!token) {
    throw erreur('Todoist bloqué : token personnel obligatoire. Le copier gratuitement dans Todoist (Réglages > Intégrations > Développeur) puis fournir token — jamais en dur.');
  }

  function entetes() {
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  }
  function get(chemin, params) {
    return appelerJson(fetchImpl, construireUrl(BASE, chemin, params), { headers: entetes() }, 'Todoist');
  }

  return {
    id: 'todoist',
    /** GET /tasks */
    async listTasks(params) {
      const p = params || {};
      const query = {};
      if (p.project_id !== undefined) query.project_id = exigerChaine(p.project_id, 'project_id');
      if (p.filter !== undefined) query.filter = exigerChaine(p.filter, 'filter');
      if (p.limit !== undefined) query.limit = exigerEntier(p.limit, 'limit', 1, 200);
      return get('/tasks', query);
    },
    /** GET /tasks/{id} */
    async getTask(id) {
      return get(`/tasks/${exigerChaine(id, 'id de tâche Todoist')}`);
    },
    /** POST /tasks {content, ...} */
    async createTask(params) {
      const p = params || {};
      const corps = { content: exigerChaine(p.content, 'content (titre de la tâche)') };
      if (p.description !== undefined) corps.description = exigerChaine(p.description, 'description');
      if (p.project_id !== undefined) corps.project_id = exigerChaine(p.project_id, 'project_id');
      if (p.due_string !== undefined) corps.due_string = exigerChaine(p.due_string, 'due_string');
      if (p.priority !== undefined) corps.priority = exigerEntier(p.priority, 'priority', 1, 4);
      return appelerJson(fetchImpl, construireUrl(BASE, '/tasks'), {
        method: 'POST', headers: entetes(), body: JSON.stringify(corps),
      }, 'Todoist');
    },
    /** POST /tasks/{id}/close */
    async closeTask(id) {
      return appelerJson(fetchImpl, construireUrl(BASE, `/tasks/${exigerChaine(id, 'id de tâche Todoist')}/close`), {
        method: 'POST', headers: entetes(),
      }, 'Todoist');
    },
    /** GET /projects */
    async listProjects() {
      return get('/projects');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createTodoistClient };
}
