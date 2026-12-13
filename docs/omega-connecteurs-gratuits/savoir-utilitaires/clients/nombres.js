/**
 * nombres.js — Connecteur faits sur les nombres (Numbers API) pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Aucune limite publiée (usage équitable).
 * CONTRAINTE : le service ne répond qu'en HTTP (pas de HTTPS) et n'envoie
 * pas d'en-têtes CORS — impossible à appeler directement depuis une page
 * HTTPS. Activation : passer par le backend (Kit1) ou un proxy same-origin.
 * Endpoints vérifiés le 8 déc. 2026 :
 *   - http://numbersapi.com/{nombre}?json
 *   - http://numbersapi.com/{nombre}/trivia|math|year?json
 *   - http://numbersapi.com/{mois}/{jour}/date?json
 *   - http://numbersapi.com/random/trivia|math|year?json
 * Docs : http://numbersapi.com/
 */

'use strict';

const {
  ErreurConnecteur,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'nombres';
const BASE = 'http://numbersapi.com';

const TYPES = ['trivia', 'math', 'year'];

function normaliserFait(d) {
  return {
    texte: d.text || null,
    nombre: d.number ?? null,
    trouve: d.found === true,
    type: d.type || null,
  };
}

function creerClientNombres(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Fait sur un nombre (trivia, math ou year). */
  async function fait(nombre, type) {
    if (nombre === undefined || nombre === null || nombre === '') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « nombre » est obligatoire.', ID);
    }
    const n = Number(nombre);
    if (!Number.isInteger(n)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Nombre invalide : « ${nombre} ». Attendu : un entier.`, ID);
    }
    const t = (type || 'trivia').toLowerCase();
    if (!TYPES.includes(t)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Type invalide : « ${type} ». Attendu : ${TYPES.join(', ')}.`, ID);
    }
    const url = construireUrl(`${BASE}/${n}/${t}`, { json: 'true' });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || typeof d.text !== 'string') {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Numbers API est incompréhensible.', ID);
    }
    return normaliserFait(d);
  }

  /** Fait sur une date (mois 1-12, jour 1-31). */
  async function faitDate(mois, jour) {
    const m = exigerEntier(mois, 1, 12, 'mois', ID);
    const j = exigerEntier(jour, 1, 31, 'jour', ID);
    const url = construireUrl(`${BASE}/${m}/${j}/date`, { json: 'true' });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || typeof d.text !== 'string') {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Numbers API est incompréhensible.', ID);
    }
    return normaliserFait(d);
  }

  /** Fait au hasard (trivia, math ou year). */
  async function hasard(type) {
    const t = (type || 'trivia').toLowerCase();
    if (!TYPES.includes(t)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Type invalide : « ${type} ». Attendu : ${TYPES.join(', ')}.`, ID);
    }
    const url = construireUrl(`${BASE}/random/${t}`, { json: 'true' });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || typeof d.text !== 'string') {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Numbers API est incompréhensible.', ID);
    }
    return normaliserFait(d);
  }

  return { id: ID, fait, faitDate, hasard };
}

module.exports = { creerClientNombres };
