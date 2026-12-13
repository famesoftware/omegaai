/**
 * _http.js — utilitaires partagés des connecteurs OMEGA AI (savoir & utilitaires).
 * Écosystème Fame Software — The Fame Corporation.
 * Zéro clé en dur. fetch injectable pour les tests. Messages d'erreur en français.
 * Usage Node : const { ... } = require('./_http.js');
 * Usage navigateur : à intégrer via le bundle OMEGA AI (Kit1).
 */

'use strict';

/** Erreur de connecteur avec code machine + message français lisible. */
class ErreurConnecteur extends Error {
  /**
   * @param {string} code — code machine (ex. 'PARAMETRE_MANQUANT', 'HTTP_404', 'RESEAU')
   * @param {string} message — message en français
   * @param {string} [connecteur] — id du connecteur concerné
   */
  constructor(code, message, connecteur) {
    super(message);
    this.name = 'ErreurConnecteur';
    this.code = code;
    if (connecteur) this.connecteur = connecteur;
  }
}

/** Vérifie qu'une valeur obligatoire est présente (chaîne non vide, nombre, etc.). */
function exiger(valeur, nomParametre, connecteur) {
  const vide =
    valeur === undefined ||
    valeur === null ||
    (typeof valeur === 'string' && valeur.trim() === '') ||
    (Array.isArray(valeur) && valeur.length === 0);
  if (vide) {
    throw new ErreurConnecteur(
      'PARAMETRE_MANQUANT',
      `Paramètre manquant : « ${nomParametre} » est obligatoire.`,
      connecteur
    );
  }
  return valeur;
}

/** Vérifie qu'un nombre est dans un intervalle. */
function exigerIntervalle(valeur, min, max, nomParametre, connecteur) {
  if (typeof valeur !== 'number' || Number.isNaN(valeur) || valeur < min || valeur > max) {
    throw new ErreurConnecteur(
      'PARAMETRE_INVALIDE',
      `Paramètre invalide : « ${nomParametre} » doit être un nombre entre ${min} et ${max}.`,
      connecteur
    );
  }
  return valeur;
}

/** Vérifie qu'un entier est dans un intervalle. */
function exigerEntier(valeur, min, max, nomParametre, connecteur) {
  if (!Number.isInteger(valeur) || valeur < min || valeur > max) {
    throw new ErreurConnecteur(
      'PARAMETRE_INVALIDE',
      `Paramètre invalide : « ${nomParametre} » doit être un entier entre ${min} et ${max}.`,
      connecteur
    );
  }
  return valeur;
}

/**
 * Construit une URL avec paramètres de requête encodés.
 * Les paramètres undefined / null / '' sont ignorés.
 */
function construireUrl(base, parametres) {
  const url = new URL(base);
  if (parametres) {
    for (const [cle, valeur] of Object.entries(parametres)) {
      if (valeur === undefined || valeur === null || valeur === '') continue;
      url.searchParams.set(cle, String(valeur));
    }
  }
  return url.toString();
}

/**
 * Appelle fetch et lit la réponse JSON.
 * @param {Function} fetchImpl — fonction fetch (injectée, ou globalThis.fetch)
 * @param {string} url — URL complète
 * @param {string} connecteur — id du connecteur (pour les messages)
 * @param {object} [optionsFetch] — options passées à fetch (headers, etc.)
 * @returns {Promise<any>} corps JSON décodé
 * @throws {ErreurConnecteur} HTTP non-2xx, corps non JSON, ou erreur réseau
 */
async function appelerJson(fetchImpl, url, connecteur, optionsFetch) {
  if (typeof fetchImpl !== 'function') {
    throw new ErreurConnecteur(
      'FETCH_INDISPONIBLE',
      `Le connecteur « ${connecteur} » n'a pas accès à fetch. Fournissez fetchImpl ou utilisez un environnement avec fetch.`,
      connecteur
    );
  }
  let reponse;
  try {
    reponse = await fetchImpl(url, optionsFetch);
  } catch (cause) {
    throw new ErreurConnecteur(
      'RESEAU',
      `Le service « ${connecteur} » est injoignable (erreur réseau). Vérifiez la connexion puis réessayez.`,
      connecteur
    );
  }
  if (!reponse || typeof reponse.ok !== 'boolean') {
    throw new ErreurConnecteur(
      'REPONSE_INVALIDE',
      `Le service « ${connecteur} » a renvoyé une réponse incompréhensible.`,
      connecteur
    );
  }
  if (!reponse.ok) {
    const statut = reponse.status || '?';
    let detail = '';
    try {
      const texte = await reponse.text();
      if (texte) detail = ` — ${texte.slice(0, 200)}`;
    } catch (_) { /* ignorer */ }
    if (reponse.status === 404) {
      throw new ErreurConnecteur('HTTP_404', `« ${connecteur} » : introuvable (HTTP 404).${detail}`, connecteur);
    }
    if (reponse.status === 429) {
      throw new ErreurConnecteur('LIMITE_ATTEINTE', `« ${connecteur} » : limite de requêtes atteinte (HTTP 429). Attendez puis réessayez.`, connecteur);
    }
    throw new ErreurConnecteur('HTTP_' + statut, `« ${connecteur} » : erreur HTTP ${statut}.${detail}`, connecteur);
  }
  try {
    return await reponse.json();
  } catch (_) {
    throw new ErreurConnecteur(
      'JSON_INVALIDE',
      `« ${connecteur} » : la réponse du service n'est pas du JSON valide.`,
      connecteur
    );
  }
}

/** En-tête User-Agent recommandé (côté serveur uniquement — le navigateur bloque sa modification). */
const USER_AGENT_OMEGA = 'OMEGA-AI/1.0 (The Fame Corporation; Fame Software)';

/**
 * Normalise un code langue (fr, en...) : minuscules, 2 à 3 lettres.
 * @throws {ErreurConnecteur} si le format est invalide
 */
function normaliserLangue(langue, connecteur, defaut) {
  const code = (langue === undefined || langue === null || langue === '') ? defaut : String(langue).trim().toLowerCase();
  if (!/^[a-z]{2,3}(-[a-z]{2})?$/.test(code)) {
    throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Code de langue invalide : « ${langue} ». Utilisez par exemple « fr » ou « en ».`, connecteur);
  }
  return code;
}

/**
 * Appelle fetch et lit la réponse en texte brut (ex. Atom XML d'arXiv).
 * Mêmes règles d'erreur que appelerJson.
 */
async function appelerTexte(fetchImpl, url, connecteur, optionsFetch) {
  if (typeof fetchImpl !== 'function') {
    throw new ErreurConnecteur(
      'FETCH_INDISPONIBLE',
      `Le connecteur « ${connecteur} » n'a pas accès à fetch. Fournissez fetchImpl ou utilisez un environnement avec fetch.`,
      connecteur
    );
  }
  let reponse;
  try {
    reponse = await fetchImpl(url, optionsFetch);
  } catch (cause) {
    throw new ErreurConnecteur(
      'RESEAU',
      `Le service « ${connecteur} » est injoignable (erreur réseau). Vérifiez la connexion puis réessayez.`,
      connecteur
    );
  }
  if (!reponse || typeof reponse.ok !== 'boolean') {
    throw new ErreurConnecteur(
      'REPONSE_INVALIDE',
      `Le service « ${connecteur} » a renvoyé une réponse incompréhensible.`,
      connecteur
    );
  }
  if (!reponse.ok) {
    const statut = reponse.status || '?';
    if (reponse.status === 404) {
      throw new ErreurConnecteur('HTTP_404', `« ${connecteur} » : introuvable (HTTP 404).`, connecteur);
    }
    if (reponse.status === 429) {
      throw new ErreurConnecteur('LIMITE_ATTEINTE', `« ${connecteur} » : limite de requêtes atteinte (HTTP 429). Attendez puis réessayez.`, connecteur);
    }
    throw new ErreurConnecteur('HTTP_' + statut, `« ${connecteur} » : erreur HTTP ${statut}.`, connecteur);
  }
  return reponse.text();
}

module.exports = {
  ErreurConnecteur,
  exiger,
  exigerIntervalle,
  exigerEntier,
  construireUrl,
  appelerJson,
  appelerTexte,
  normaliserLangue,
  USER_AGENT_OMEGA,
};
