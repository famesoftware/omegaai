'use strict';
/**
 * github.js — GitHub REST API publique (gratuit).
 * Vérifié le 8 déc. 2026 — docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api
 *   Sans clé : 60 req/h par IP (lecture publique seulement).
 *   Avec personal access token : 5 000 req/h.
 *   GITHUB_TOKEN (Actions) : 1 000 req/h par dépôt.
 * Aucune clé en dur : le token se passe en option, jamais dans le code.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://api.github.com';
const NOM_SEGMENT = /^[A-Za-z0-9_.-]+$/;

function validerNom(valeur, nom) {
  const v = exigerChaine(valeur, nom);
  if (!NOM_SEGMENT.test(v) || v === '.' || v === '..') {
    throw erreur(`${nom} invalide : « ${v} » (lettres, chiffres, ., _ et - seulement).`);
  }
  return v;
}

function createGithubClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const token = opts.token ? String(opts.token).trim() : null;

  function entetes() {
    const h = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'omega-ai-fame-software',
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }

  function get(chemin, params) {
    return appelerJson(fetchImpl, construireUrl(BASE, chemin, params), { headers: entetes() }, 'GitHub');
  }

  return {
    id: 'github',
    /** Dépôt public : GET /repos/{owner}/{repo} */
    async getRepo(owner, repo) {
      return get(`/repos/${validerNom(owner, 'owner')}/${validerNom(repo, 'repo')}`);
    },
    /** Issues : GET /repos/{owner}/{repo}/issues */
    async listIssues(owner, repo, params) {
      const p = params || {};
      const perPage = p.per_page === undefined ? 30 : exigerEntier(p.per_page, 'per_page', 1, 100);
      const state = p.state === undefined ? 'open' : exigerChaine(p.state, 'state');
      if (!['open', 'closed', 'all'].includes(state)) {
        throw erreur('state doit être « open », « closed » ou « all ».');
      }
      return get(`/repos/${validerNom(owner, 'owner')}/${validerNom(repo, 'repo')}/issues`, { state, per_page: perPage });
    },
    /** Commits : GET /repos/{owner}/{repo}/commits */
    async listCommits(owner, repo, params) {
      const p = params || {};
      const perPage = p.per_page === undefined ? 30 : exigerEntier(p.per_page, 'per_page', 1, 100);
      return get(`/repos/${validerNom(owner, 'owner')}/${validerNom(repo, 'repo')}/commits`, { per_page: perPage });
    },
    /** Recherche de dépôts : GET /search/repositories (limite Search API distincte, plus basse). */
    async searchRepos(query, params) {
      const q = exigerChaine(query, 'query de recherche');
      const p = params || {};
      const perPage = p.per_page === undefined ? 10 : exigerEntier(p.per_page, 'per_page', 1, 100);
      return get('/search/repositories', { q, per_page: perPage });
    },
    /** Quota restant : GET /rate_limit */
    async getRateLimit() {
      return get('/rate_limit');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createGithubClient };
}
