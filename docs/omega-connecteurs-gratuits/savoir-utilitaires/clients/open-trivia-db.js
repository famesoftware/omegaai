/**
 * open-trivia-db.js — Connecteur quiz Open Trivia Database pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Données CC BY-SA 4.0 (attribution requise).
 * Limite vérifiée le 8 déc. 2026 : 1 requête / 5 s par IP (HTTP 429 sinon,
 * response_code 5). Maximum 50 questions par appel.
 * Endpoints vérifiés :
 *   - https://opentdb.com/api.php?amount=..&category=..&difficulty=..&type=..&token=..
 *   - https://opentdb.com/api_category.php
 *   - https://opentdb.com/api_token.php?command=request|reset&token=..
 * Les questions/réponses sont encodées en entités HTML par défaut ;
 * ce client les décode.
 * Docs : https://opentdb.com/api_config.php
 */

'use strict';

const {
  ErreurConnecteur,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'open-trivia-db';
const BASE = 'https://opentdb.com';

const DIFFICULTES = ['easy', 'medium', 'hard'];
const TYPES = ['multiple', 'boolean'];

const CODES_REPONSE = {
  0: 'Succès',
  1: 'Aucun résultat pour ces critères.',
  2: 'Paramètre invalide.',
  3: 'Jeton de session introuvable.',
  4: 'Jeton de session épuisé : toutes les questions ont été vues.',
  5: 'Trop de requêtes : 1 appel toutes les 5 secondes par IP.',
};

/** Décode les entités HTML (&quot; &amp; &#039; ...) de l'API. */
function decoderHtml(texte) {
  if (typeof texte !== 'string') return texte;
  return texte
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function creerClientOpenTriviaDb(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Questions de quiz. amount 1-50, category 9-32 (voir categories()). */
  async function questions(opts) {
    const o = opts || {};
    const nombre = o.nombre === undefined ? 10 : exigerEntier(o.nombre, 1, 50, 'nombre', ID);
    if (o.categorie !== undefined) exigerEntier(o.categorie, 9, 32, 'categorie', ID);
    if (o.difficulte !== undefined && !DIFFICULTES.includes(o.difficulte)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Difficulté invalide : « ${o.difficulte} ». Attendu : ${DIFFICULTES.join(', ')}.`, ID);
    }
    if (o.type !== undefined && !TYPES.includes(o.type)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Type invalide : « ${o.type} ». Attendu : ${TYPES.join(', ')}.`, ID);
    }
    const url = construireUrl(`${BASE}/api.php`, {
      amount: nombre,
      category: o.categorie,
      difficulty: o.difficulte,
      type: o.type,
      token: o.jeton || undefined,
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || typeof d.response_code !== 'number') {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Open Trivia DB est incompréhensible.', ID);
    }
    if (d.response_code !== 0) {
      throw new ErreurConnecteur(
        'REPONSE_' + d.response_code,
        `Open Trivia DB : ${CODES_REPONSE[d.response_code] || 'erreur inconnue.'}`,
        ID
      );
    }
    return (d.results || []).map((q) => ({
      categorie: decoderHtml(q.category),
      difficulte: q.difficulty,
      type: q.type,
      question: decoderHtml(q.question),
      bonneReponse: decoderHtml(q.correct_answer),
      mauvaisesReponses: (q.incorrect_answers || []).map(decoderHtml),
    }));
  }

  /** Liste des 24 catégories (id 9 à 32). */
  async function categories() {
    const d = await appelerJson(fetchImpl, `${BASE}/api_category.php`, ID);
    if (!d || !Array.isArray(d.trivia_categories)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La liste des catégories Open Trivia DB est incompréhensible.', ID);
    }
    return d.trivia_categories.map((c) => ({ id: c.id, nom: c.name }));
  }

  /** Nouveau jeton de session (évite les questions déjà vues, 6 h d'inactivité max). */
  async function nouveauJeton() {
    const d = await appelerJson(fetchImpl, `${BASE}/api_token.php?command=request`, ID);
    if (!d || d.response_code !== 0 || !d.token) {
      throw new ErreurConnecteur('JETON_IMPOSSIBLE', 'Impossible d’obtenir un jeton de session Open Trivia DB.', ID);
    }
    return d.token;
  }

  return { id: ID, questions, categories, nouveauJeton, decoderHtml };
}

module.exports = { creerClientOpenTriviaDb, decoderHtml };
