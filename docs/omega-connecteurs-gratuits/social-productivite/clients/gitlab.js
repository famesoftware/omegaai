'use strict';
/**
 * gitlab.js — GitLab API v4 publique (gratuit, sans clé pour le public).
 * Vérifié le 8 déc. 2026 — docs GitLab + annonce du 17 sept. 2026 :
 *   Depuis le 19 oct. 2026, GitLab.com limite le trafic NON authentifié
 *   à 60 requêtes / heure par IP (429 ensuite, RateLimit-Name:
 *   unauthenticated_traffic_per_ip). Compte Free + token : 5 000 req/h.
 *   Base : https://gitlab.com/api/v4 — projets publics lisibles sans token.
 *   GET /projects?visibility=public, /projects/:id, /projects/:id/issues,
 *   /projects/:id/repository/commits. :id = nombre ou chemin encodé
 *   (ex. groupe%2Fprojet).
 * Site spécialiste (autogestion v2.2) : famesoftware — écosystème / code.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://gitlab.com/api/v4';

function createGitlabClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const token = opts.token ? String(opts.token).trim() : null;

  function entetes() {
    const h = {};
    if (token) h['PRIVATE-TOKEN'] = token;
    return h;
  }
  function get(chemin, params) {
    return appelerJson(fetchImpl, construireUrl(BASE, chemin, params), { headers: entetes() }, 'GitLab');
  }
  function validerId(valeur, nom) {
    const v = exigerChaine(valeur, nom);
    if (!/^[A-Za-z0-9_.\-/%]+$/.test(v)) throw erreur(`${nom} invalide : « ${v} » (id numérique ou chemin groupe/projet).`);
    return encodeURIComponent(v).replace(/%2F/g, '%2F');
  }

  return {
    id: 'gitlab',
    /** GET /projects?visibility=public */
    async listPublicProjects(params) {
      const p = params || {};
      const perPage = p.per_page === undefined ? 20 : exigerEntier(p.per_page, 'per_page', 1, 100);
      return get('/projects', { visibility: 'public', per_page: perPage });
    },
    /** GET /projects/:id */
    async getProject(id) {
      return get(`/projects/${validerId(id, 'id de projet GitLab')}`);
    },
    /** GET /projects/:id/issues */
    async listIssues(id, params) {
      const p = params || {};
      const perPage = p.per_page === undefined ? 20 : exigerEntier(p.per_page, 'per_page', 1, 100);
      return get(`/projects/${validerId(id, 'id de projet GitLab')}/issues`, { per_page: perPage });
    },
    /** GET /projects/:id/repository/commits */
    async listCommits(id, params) {
      const p = params || {};
      const perPage = p.per_page === undefined ? 20 : exigerEntier(p.per_page, 'per_page', 1, 100);
      return get(`/projects/${validerId(id, 'id de projet GitLab')}/repository/commits`, { per_page: perPage });
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createGitlabClient };
}
