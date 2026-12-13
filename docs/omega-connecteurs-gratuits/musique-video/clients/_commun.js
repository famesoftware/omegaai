// ============================================================================
// _commun.js — Utilitaires partagés des connecteurs MUSIQUE & VIDÉO (OMEGA AI)
// Écosystème Fame Software — Steve Pronovost
// Vérifié le 8 déc. 2026. Zéro clé en dur : les secrets arrivent par paramètres
// (variables d'environnement côté serveur Kit1), jamais dans ce code.
// ============================================================================
'use strict';

/**
 * Valide qu'une valeur est une chaîne non vide.
 * @throws {Error} Message en français si invalide.
 */
function validerChaine(valeur, nom) {
  if (typeof valeur !== 'string' || valeur.trim() === '') {
    throw new Error(`Paramètre manquant ou invalide : « ${nom} » doit être une chaîne non vide.`);
  }
  return valeur.trim();
}

/**
 * Valide une limite de résultats (entier entre min et max inclus).
 */
function validerLimite(limite, defaut, min, max, nom) {
  if (limite === undefined || limite === null) return defaut;
  const n = Number(limite);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`Paramètre invalide : « ${nom} » doit être un entier entre ${min} et ${max}.`);
  }
  return n;
}

/**
 * Valide un identifiant (pas d'espaces, pas de caractères dangereux pour une URL).
 */
function validerId(id, nom) {
  const v = validerChaine(id, nom);
  if (!/^[A-Za-z0-9._\-:]+$/.test(v)) {
    throw new Error(`Paramètre invalide : « ${nom} » contient des caractères non autorisés.`);
  }
  return v;
}

/**
 * Construit une URL avec paramètres de requête encodés.
 */
function construireUrl(base, params) {
  const url = new URL(base);
  for (const [cle, valeur] of Object.entries(params)) {
    if (valeur !== undefined && valeur !== null && valeur !== '') {
      url.searchParams.set(cle, String(valeur));
    }
  }
  return url.toString();
}

/**
 * Gère une réponse HTTP : succès -> JSON ; erreur -> Error en français.
 * @param {Response} reponse - Réponse fetch.
 * @param {string} nomConnecteur - Nom affiché dans les messages.
 */
async function gererReponse(reponse, nomConnecteur) {
  let corps = null;
  try { corps = await reponse.json(); } catch (_e) { corps = null; }

  if (reponse.ok) return corps;

  if (reponse.status === 429) {
    const attente = reponse.headers && typeof reponse.headers.get === 'function'
      ? reponse.headers.get('Retry-After') : null;
    throw new Error(
      `${nomConnecteur} : quota / limite de débit dépassé (HTTP 429).` +
      (attente ? ` Réessayez après ${attente} seconde(s).` : ' Attendez avant de réessayer.')
    );
  }
  if (reponse.status === 401 || reponse.status === 403) {
    throw new Error(
      `${nomConnecteur} : accès refusé (HTTP ${reponse.status}). ` +
      'Vérifiez la clé / le jeton et les droits du compte.'
    );
  }
  const detail = corps && (corps.error && (corps.error.message || corps.error)) || corps.message || '';
  throw new Error(
    `${nomConnecteur} : erreur HTTP ${reponse.status}` +
    (detail ? ` — ${detail}` : '.')
  );
}

/**
 * Garde-fou de quota côté client : compte les appels dans une fenêtre glissante.
 * Ne remplace JAMAIS le quota serveur : il évite seulement de gaspiller des appels.
 * @param {number} maxAppels - Nombre max d'appels autorisés dans la fenêtre.
 * @param {number} fenetreMs - Durée de la fenêtre en millisecondes.
 * @param {string} nomConnecteur - Nom affiché dans le message de blocage.
 * @returns {{ verifier: Function, reset: Function, etat: Function }}
 */
function creerGardeQuota(maxAppels, fenetreMs, nomConnecteur) {
  let horodatages = [];
  return {
    verifier() {
      const maintenant = Date.now();
      horodatages = horodatages.filter((t) => maintenant - t < fenetreMs);
      if (horodatages.length >= maxAppels) {
        throw new Error(
          `${nomConnecteur} : limite locale atteinte (${maxAppels} appels / ` +
          `${Math.round(fenetreMs / 1000)} s). Appel bloqué pour préserver le quota gratuit.`
        );
      }
      horodatages.push(maintenant);
    },
    reset() { horodatages = []; },
    etat() {
      const maintenant = Date.now();
      horodatages = horodatages.filter((t) => maintenant - t < fenetreMs);
      return { appelsDansFenetre: horodatages.length, maxAppels, fenetreMs };
    },
  };
}

/**
 * Garde-fou « 1 appel par seconde » (MusicBrainz, ListenBrainz) : bloque
 * l'appel si le précédent est trop récent, au lieu d'attendre.
 */
function creerGardeUneParSeconde(nomConnecteur, delaiMs) {
  let dernierAppel = 0;
  return {
    verifier() {
      const maintenant = Date.now();
      if (maintenant - dernierAppel < delaiMs) {
        const reste = Math.ceil((delaiMs - (maintenant - dernierAppel)) / 1000);
        throw new Error(
          `${nomConnecteur} : trop rapide — attendez encore ${reste} seconde(s) ` +
          `(limite : 1 appel par seconde, sinon l'adresse IP peut être bloquée).`
        );
      }
      dernierAppel = maintenant;
    },
    reset() { dernierAppel = 0; },
  };
}

module.exports = {
  validerChaine,
  validerLimite,
  validerId,
  construireUrl,
  gererReponse,
  creerGardeQuota,
  creerGardeUneParSeconde,
};
