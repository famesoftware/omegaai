/**
 * tvmaze.js — Connecteur séries TV TVMaze pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Données CC BY-SA (crédit + lien requis).
 * Limite vérifiée le 8 déc. 2026 : au moins 20 requêtes / 10 s par IP
 * (HTTP 429 au-delà). Réponses en cache 60 min côté serveur.
 * Endpoints vérifiés :
 *   - https://api.tvmaze.com/search/shows?q=..
 *   - https://api.tvmaze.com/singlesearch/shows?q=..&embed=episodes
 *   - https://api.tvmaze.com/shows/{id}
 *   - https://api.tvmaze.com/shows/{id}/episodes
 *   - https://api.tvmaze.com/shows/{id}/cast
 *   - https://api.tvmaze.com/schedule?country=..&date=YYYY-MM-DD
 * Docs : https://www.tvmaze.com/api
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'tvmaze';
const BASE = 'https://api.tvmaze.com';

function nettoyerHtml(texte) {
  return typeof texte === 'string' ? texte.replace(/<[^>]*>/g, '').trim() : null;
}

function normaliserSerie(s) {
  return {
    id: s.id ?? null,
    nom: s.name || null,
    langue: s.language || null,
    genres: s.genres || [],
    statut: s.status || null,
    premiere: s.premiered || null,
    fin: s.ended || null,
    resume: nettoyerHtml(s.summary),
    note: (s.rating && s.rating.average) ?? null,
    image: (s.image && (s.image.medium || s.image.original)) || null,
    url: s.url || null,
    reseau: (s.network && s.network.name) || (s.webChannel && s.webChannel.name) || null,
  };
}

function creerClientTvmaze(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Recherche de séries par nom (résultats classés par score). */
  async function rechercherSeries(requete) {
    exiger(requete, 'requete', ID);
    const url = construireUrl(`${BASE}/search/shows`, { q: String(requete).trim() });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!Array.isArray(d)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse TVMaze est incompréhensible.', ID);
    }
    return d.map((r) => ({ score: r.score ?? null, serie: normaliserSerie(r.show || {}) }));
  }

  /** Une série par son ID TVMaze. */
  async function serie(id) {
    if (id === undefined || id === null || id === '') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « id » est obligatoire.', ID);
    }
    const numerique = Number(id);
    if (!Number.isInteger(numerique) || numerique <= 0) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Identifiant invalide : « ${id} ». Attendu : un entier positif.`, ID);
    }
    const d = await appelerJson(fetchImpl, `${BASE}/shows/${numerique}`, ID);
    if (!d || !d.id) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucune série TVMaze avec l'identifiant ${numerique}.`, ID);
    }
    return normaliserSerie(d);
  }

  /** Épisodes d'une série (par ID TVMaze). */
  async function episodes(id) {
    if (id === undefined || id === null || id === '') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « id » est obligatoire.', ID);
    }
    const numerique = Number(id);
    if (!Number.isInteger(numerique) || numerique <= 0) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Identifiant invalide : « ${id} ». Attendu : un entier positif.`, ID);
    }
    const d = await appelerJson(fetchImpl, `${BASE}/shows/${numerique}/episodes`, ID);
    if (!Array.isArray(d)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse TVMaze est incompréhensible.', ID);
    }
    return d.map((e) => ({
      id: e.id ?? null,
      nom: e.name || null,
      saison: e.season ?? null,
      numero: e.number ?? null,
      diffusion: e.airdate || null,
      resume: nettoyerHtml(e.summary),
      url: e.url || null,
    }));
  }

  /** Grille de diffusion d'un pays à une date (AAAA-MM-JJ, défaut aujourd'hui). */
  async function grille(pays, date) {
    exiger(pays, 'pays', ID);
    const code = String(pays).trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Code pays invalide : « ${pays} ». Attendu : 2 lettres (ex. CA, FR).`, ID);
    }
    const url = construireUrl(`${BASE}/schedule`, {
      country: code,
      date: date ? String(date).trim() : undefined,
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!Array.isArray(d)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse TVMaze est incompréhensible.', ID);
    }
    return d.map((e) => ({
      heure: e.airtime || null,
      serie: e.show ? e.show.name : null,
      episode: e.name || null,
      saison: e.season ?? null,
      numero: e.number ?? null,
    }));
  }

  return { id: ID, rechercherSeries, serie, episodes, grille };
}

module.exports = { creerClientTvmaze };
