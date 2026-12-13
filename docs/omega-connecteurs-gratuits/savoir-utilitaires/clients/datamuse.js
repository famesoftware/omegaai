/**
 * datamuse.js — Connecteur mots Datamuse pour OMEGA AI.
 * Gratuit, sans clé (jusqu'au 1er janv. 2027), sans compte.
 * Limite vérifiée le 8 déc. 2026 : 100 000 requêtes/jour sans clé.
 * ATTENTION : la page d'accueil de Datamuse annonce qu'à partir du
 * 1er janvier 2027, une clé API sera exigée pour chaque requête
 * (plafond identique : 100 000 req/jour par clé). Prévoir la demande
 * de clé gratuite avant cette date (activation : compte Datamuse).
 * Endpoints vérifiés :
 *   - https://api.datamuse.com/words?ml=..&rel_syn=..&rel_rhy=..&sl=..&sp=..&max=..
 *   - https://api.datamuse.com/sug?s=..&max=..
 * Docs : https://www.datamuse.com/api/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'datamuse';
const BASE = 'https://api.datamuse.com';

function normaliserMots(liste) {
  if (!Array.isArray(liste)) return [];
  return liste.map((m) => ({
    mot: m.word,
    score: m.score ?? null,
    syllabes: m.numSyllables ?? null,
    definitions: (m.defs || []).map((d) => d.replace(/^[a-z]+\t/, '')),
    nature: (m.tags || []).filter((t) => /^[a-z]+$/.test(t)),
  }));
}

function creerClientDatamuse(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  async function mots(parametres, max) {
    const limite = max === undefined ? 10 : exigerEntier(max, 1, 1000, 'max', ID);
    const url = construireUrl(`${BASE}/words`, { ...parametres, max: limite });
    const d = await appelerJson(fetchImpl, url, ID);
    return normaliserMots(d);
  }

  function validerMot(mot) {
    exiger(mot, 'mot', ID);
    return String(mot).trim();
  }

  /** Mots de sens proche (synonymes / associés). */
  async function similaires(mot, opts) {
    return mots({ ml: validerMot(mot), md: 'd' }, opts && opts.max);
  }

  /** Synonymes stricts (WordNet). */
  async function synonymes(mot, opts) {
    return mots({ rel_syn: validerMot(mot) }, opts && opts.max);
  }

  /** Antonymes. */
  async function antonymes(mot, opts) {
    return mots({ rel_ant: validerMot(mot) }, opts && opts.max);
  }

  /** Rimes parfaites. */
  async function rimes(mot, opts) {
    return mots({ rel_rhy: validerMot(mot) }, opts && opts.max);
  }

  /** Rimes approchées. */
  async function rimesApprochees(mot, opts) {
    return mots({ rel_nry: validerMot(mot) }, opts && opts.max);
  }

  /** Mots qui sonnent comme le mot donné. */
  async function sonnentComme(mot, opts) {
    return mots({ sl: validerMot(mot) }, opts && opts.max);
  }

  /** Suggestions d'autocomplétion pour un début de mot. */
  async function suggestions(debut, opts) {
    exiger(debut, 'debut', ID);
    const limite = (opts && opts.max) === undefined ? 10 : exigerEntier(opts.max, 1, 1000, 'max', ID);
    const url = construireUrl(`${BASE}/sug`, { s: String(debut).trim(), max: limite });
    const d = await appelerJson(fetchImpl, url, ID);
    return normaliserMots(d);
  }

  return { id: ID, similaires, synonymes, antonymes, rimes, rimesApprochees, sonnentComme, suggestions };
}

module.exports = { creerClientDatamuse };
