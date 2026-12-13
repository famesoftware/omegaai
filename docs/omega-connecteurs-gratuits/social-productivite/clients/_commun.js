'use strict';
/**
 * _commun.js — helpers partagés des connecteurs gratuits OMEGA AI.
 * Zéro clé en dur. fetch injectable (tests Node sans réseau).
 * Toutes les erreurs sont en français.
 */

function erreur(message) {
  return new Error(message);
}

function exigerChaine(valeur, nom) {
  if (typeof valeur !== 'string' || valeur.trim() === '') {
    throw erreur(`${nom} est obligatoire : fournir une chaîne non vide.`);
  }
  return valeur.trim();
}

function exigerEntier(valeur, nom, min, max) {
  if (!Number.isInteger(valeur) || valeur < min || valeur > max) {
    throw erreur(`${nom} doit être un entier entre ${min} et ${max}.`);
  }
  return valeur;
}

function exigerFetch(fetchImpl) {
  const f = fetchImpl || (typeof globalThis.fetch === 'function' ? globalThis.fetch : null);
  if (typeof f !== 'function') {
    throw erreur('Aucune fonction fetch disponible : en injecter une (fetchImpl) ou utiliser Node 18+ / navigateur.');
  }
  return f;
}

function construireUrl(base, chemin, params) {
  // Ne pas laisser le '/' initial de `chemin` écraser le chemin de `base`
  // (new URL('/pages/x', 'https://api.notion.com/v1/') donnerait
  // https://api.notion.com/pages/x — le /v1 serait perdu).
  const basePropre = base.endsWith('/') ? base : base + '/';
  const cheminPropre = String(chemin).replace(/^\/+/, '');
  const url = new URL(cheminPropre, basePropre);
  if (params) {
    for (const [cle, valeur] of Object.entries(params)) {
      if (valeur === undefined || valeur === null || valeur === '') continue;
      url.searchParams.set(cle, String(valeur));
    }
  }
  return url.toString();
}

/**
 * Appelle fetch, vérifie le statut HTTP et parse le JSON.
 * @param {Function} fetchImpl
 * @param {string} url
 * @param {object} options fetch
 * @param {string} contexte nom du connecteur / de l'opération, pour le message d'erreur
 */
async function appelerJson(fetchImpl, url, options, contexte) {
  const fetchFn = exigerFetch(fetchImpl);
  let reponse;
  try {
    reponse = await fetchFn(url, options || {});
  } catch (e) {
    throw erreur(`${contexte} : requête impossible (${e.message}). Vérifier la connexion / l'URL.`);
  }
  if (!reponse || typeof reponse.ok !== 'boolean') {
    throw erreur(`${contexte} : réponse invalide reçue (pas de statut HTTP).`);
  }
  if (reponse.status === 429) {
    const delai = reponse.headers && typeof reponse.headers.get === 'function'
      ? reponse.headers.get('retry-after') : null;
    throw erreur(`${contexte} : limite de débit atteinte (HTTP 429).${delai ? ` Réessayer après ${delai} s.` : ' Attendre avant de réessayer.'}`);
  }
  if (reponse.status === 401) {
    throw erreur(`${contexte} : non autorisé (HTTP 401). Clé / jeton manquant, expiré ou invalide.`);
  }
  if (reponse.status === 403) {
    throw erreur(`${contexte} : accès refusé (HTTP 403). Droits insuffisants ou accès public fermé par la plateforme.`);
  }
  if (reponse.status === 404) {
    throw erreur(`${contexte} : ressource introuvable (HTTP 404). Vérifier l'identifiant / le nom.`);
  }
  if (!reponse.ok) {
    throw erreur(`${contexte} : erreur HTTP ${reponse.status}.`);
  }
  let donnees;
  try {
    donnees = await reponse.json();
  } catch (e) {
    throw erreur(`${contexte} : réponse non-JSON reçue (${e.message}).`);
  }
  return donnees;
}

/** Même chose mais pour une réponse texte (RSS, etc.). */
async function appelerTexte(fetchImpl, url, options, contexte) {
  const fetchFn = exigerFetch(fetchImpl);
  let reponse;
  try {
    reponse = await fetchFn(url, options || {});
  } catch (e) {
    throw erreur(`${contexte} : requête impossible (${e.message}). Vérifier la connexion / l'URL.`);
  }
  if (!reponse || typeof reponse.ok !== 'boolean') {
    throw erreur(`${contexte} : réponse invalide reçue (pas de statut HTTP).`);
  }
  if (reponse.status === 429) {
    throw erreur(`${contexte} : limite de débit atteinte (HTTP 429). Attendre avant de réessayer.`);
  }
  if (!reponse.ok) {
    throw erreur(`${contexte} : erreur HTTP ${reponse.status}.`);
  }
  try {
    return await reponse.text();
  } catch (e) {
    throw erreur(`${contexte} : impossible de lire la réponse (${e.message}).`);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { erreur, exigerChaine, exigerEntier, exigerFetch, construireUrl, appelerJson, appelerTexte };
}
