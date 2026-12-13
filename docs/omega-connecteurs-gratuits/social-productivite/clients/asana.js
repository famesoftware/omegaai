'use strict';
/**
 * asana.js — Asana REST API v1 (gratuit, compte gratuit + token personnel).
 * Vérifié le 8 déc. 2026 — developers.asana.com/docs/rate-limits :
 *   API disponible sur tous les plans, y compris Free (Personal, 15 users).
 *   Token personnel (PAT) : app.asana.com/0/my-apps → New Access Token.
 *   Limites par token, fenêtres d'1 min : 150 req/min (domaine Free),
 *   1 500 req/min (domaine payant) ; recherche 60 req/min ; 429 avec
 *   Retry-After. Base : https://app.asana.com/api/1.0
 *   En-tête Authorization: Bearer <token>. (OAuth pour les apps multi-users.)
 * Site spécialiste (autogestion v2.2) : business-ultimum — gestion/projets.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://app.asana.com/api/1.0';

function createAsanaClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const token = opts.token ? String(opts.token).trim() : null;
  if (!token) {
    throw erreur('Asana bloqué : token personnel obligatoire. Le créer gratuitement sur app.asana.com/0/my-apps puis fournir token — jamais en dur.');
  }

  function entetes() {
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  }
  function get(chemin, params) {
    return appelerJson(fetchImpl, construireUrl(BASE, chemin, params), { headers: entetes() }, 'Asana');
  }

  return {
    id: 'asana',
    /** GET /users/me */
    async getMe() {
      return get('/users/me');
    },
    /** GET /projects?workspace= */
    async listProjects(params) {
      const p = params || {};
      const query = {};
      if (p.workspace !== undefined) query.workspace = exigerChaine(p.workspace, 'workspace');
      if (p.limit !== undefined) query.limit = exigerEntier(p.limit, 'limit', 1, 100);
      return get('/projects', query);
    },
    /** GET /tasks?project= */
    async listTasks(params) {
      const p = params || {};
      const query = {};
      if (p.project !== undefined) query.project = exigerChaine(p.project, 'project');
      if (p.workspace !== undefined) query.workspace = exigerChaine(p.workspace, 'workspace');
      if (p.completed !== undefined) query.completed = p.completed === true ? 'true' : 'false';
      if (p.limit !== undefined) query.limit = exigerEntier(p.limit, 'limit', 1, 100);
      return get('/tasks', query);
    },
    /** POST /tasks {data: {name, ...}} */
    async createTask(params) {
      const p = params || {};
      const data = { name: exigerChaine(p.name, 'name (titre de la tâche)') };
      if (p.notes !== undefined) data.notes = exigerChaine(p.notes, 'notes');
      if (p.projects !== undefined) {
        if (!Array.isArray(p.projects) || p.projects.length === 0) throw erreur('projects Asana : tableau non vide d\'IDs de projets.');
        data.projects = p.projects;
      }
      if (p.due_on !== undefined) data.due_on = exigerChaine(p.due_on, 'due_on (AAAA-MM-JJ)');
      return appelerJson(fetchImpl, construireUrl(BASE, '/tasks'), {
        method: 'POST', headers: entetes(), body: JSON.stringify({ data }),
      }, 'Asana');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createAsanaClient };
}
