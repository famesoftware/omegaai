'use strict';
/**
 * _common.js — helpers partagés des connecteurs IMAGES, DESIGN & VIDÉO (OMEGA AI).
 * Écosystème Fame Software — The Fame Corporation.
 * Aucune clé en dur. Aucun appel réseau réel ici : le `fetch` est injecté.
 */

function resolveFetch(fetchImpl) {
  if (fetchImpl) {
    if (typeof fetchImpl !== 'function') throw new Error('Le fetch fourni doit être une fonction.');
    return fetchImpl;
  }
  if (typeof fetch === 'function') return fetch;
  throw new Error('Aucun fetch disponible : fournissez `fetchImpl` (navigateur ou Node 18+).');
}

function requireApiKey(apiKey, nomService) {
  if (typeof apiKey !== 'string' || apiKey.trim() === '') {
    throw new Error(
      `Clé API ${nomService} manquante : fournissez-la via l'option \`apiKey\` (variable d'environnement côté serveur, jamais en dur dans le code ni dans le navigateur).`
    );
  }
  return apiKey.trim();
}

function requireNonEmptyString(value, nom) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Paramètre manquant ou vide : « ${nom} » doit être une chaîne non vide.`);
  }
  return value.trim();
}

function requireIntInRange(value, nom, min, max, defaut) {
  if (value === undefined || value === null) return defaut;
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Paramètre invalide : « ${nom} » doit être un entier entre ${min} et ${max}.`);
  }
  return value;
}

function requirePage(value, defaut) {
  if (value === undefined || value === null) return defaut;
  if (!Number.isInteger(value) || value < 0) {
    throw new Error('Paramètre invalide : « page » doit être un entier positif ou nul.');
  }
  return value;
}

/** Erreur FR lisible selon le statut HTTP, avec le contexte du service. */
function erreurHttp(nomService, res, detailsLimite) {
  const statut = res && res.status;
  if (statut === 401 || statut === 403) {
    return new Error(
      `${nomService} : accès refusé (HTTP ${statut}) — clé API invalide, expirée ou sans les droits requis. Vérifiez la clé côté serveur.`
    );
  }
  if (statut === 402) {
    return new Error(
      `${nomService} : limite gratuite atteinte (HTTP 402) — ${detailsLimite || 'attendez avant de réessayer.'}`
    );
  }
  if (statut === 429) {
    return new Error(
      `${nomService} : limite de requêtes dépassée (HTTP 429) — ${detailsLimite || 'trop de requêtes, attendez avant de réessayer.'}`
    );
  }
  if (statut === 404) {
    return new Error(`${nomService} : ressource introuvable (HTTP 404) — vérifiez l'identifiant ou la requête.`);
  }
  return new Error(`${nomService} : la requête a échoué (HTTP ${statut || 'inconnu'}). Réessayez plus tard.`);
}

async function verifierReponse(nomService, res, detailsLimite) {
  if (!res || typeof res.ok !== 'boolean') {
    throw new Error(`${nomService} : réponse invalide reçue (pas de réponse HTTP exploitable).`);
  }
  if (!res.ok) throw erreurHttp(nomService, res, detailsLimite);
  return res;
}

function nettoyerHtml(texte) {
  if (typeof texte !== 'string') return '';
  return texte.replace(/<[^>]*>/g, '').trim();
}

module.exports = {
  resolveFetch,
  requireApiKey,
  requireNonEmptyString,
  requireIntInRange,
  requirePage,
  erreurHttp,
  verifierReponse,
  nettoyerHtml,
};
