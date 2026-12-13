/**
 * nager-date.js — Connecteur jours fériés Nager.Date pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Open source (MIT). 100+ pays.
 * Limite vérifiée le 8 déc. 2026 : aucune limite publiée (usage équitable,
 * mettre en cache — les données ne changent qu'une fois par an).
 * Endpoints vérifiés (v3) :
 *   - https://date.nager.at/api/v3/PublicHolidays/{annee}/{codePays}
 *   - https://date.nager.at/api/v3/AvailableCountries
 *   - https://date.nager.at/api/v3/NextPublicHolidays/{codePays}
 *   - https://date.nager.at/api/v3/IsTodayPublicHoliday/{codePays}
 *   - https://date.nager.at/api/v3/LongWeekend/{annee}/{codePays}
 * Docs : https://date.nager.at/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  appelerJson,
} = require('./_http.js');

const ID = 'nager-date';
const BASE = 'https://date.nager.at/api/v3';

function validerCodePays(code) {
  exiger(code, 'codePays', ID);
  const propre = String(code).trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(propre)) {
    throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Code pays invalide : « ${code} ». Attendu : 2 lettres (ex. CA, FR).`, ID);
  }
  return propre;
}

function normaliserFerie(h) {
  return {
    date: h.date || null,
    nomLocal: h.localName || null,
    nom: h.name || null,
    codePays: h.countryCode || null,
    fixe: h.fixed === true,
    mondial: h.global === true,
    regions: h.counties || null,
    types: h.types || [],
  };
}

function creerClientNagerDate(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Jours fériés d'un pays pour une année. */
  async function feries(annee, codePays) {
    const a = exigerEntier(annee, 1900, 2099, 'annee', ID);
    const code = validerCodePays(codePays);
    let donnees;
    try {
      donnees = await appelerJson(fetchImpl, `${BASE}/PublicHolidays/${a}/${code}`, ID);
    } catch (err) {
      if (err && err.code === 'HTTP_404') {
        throw new ErreurConnecteur('INTROUVABLE', `Aucun jour férié pour le pays « ${code} » en ${a} (pays non couvert ou année hors plage).`, ID);
      }
      throw err;
    }
    if (!Array.isArray(donnees)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Nager.Date est incompréhensible.', ID);
    }
    return donnees.map(normaliserFerie);
  }

  /** Prochains jours fériés d'un pays (à partir d'aujourd'hui). */
  async function prochains(codePays) {
    const code = validerCodePays(codePays);
    const donnees = await appelerJson(fetchImpl, `${BASE}/NextPublicHolidays/${code}`, ID);
    if (!Array.isArray(donnees)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Nager.Date est incompréhensible.', ID);
    }
    return donnees.map(normaliserFerie);
  }

  /** Vrai si aujourd'hui est un jour férié dans ce pays (204 = non, 200 = oui). */
  async function estFerieAujourdhui(codePays) {
    const code = validerCodePays(codePays);
    const reponse = await fetchImpl(`${BASE}/IsTodayPublicHoliday/${code}`);
    if (!reponse) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Nager.Date est incompréhensible.', ID);
    }
    if (reponse.status === 200) return true;
    if (reponse.status === 204) return false;
    if (reponse.status === 404) {
      throw new ErreurConnecteur('INTROUVABLE', `Pays « ${code} » non couvert par Nager.Date.`, ID);
    }
    throw new ErreurConnecteur('HTTP_' + reponse.status, `Nager.Date : erreur HTTP ${reponse.status}.`, ID);
  }

  /** Liste des pays couverts (code + nom anglais). */
  async function paysDisponibles() {
    const donnees = await appelerJson(fetchImpl, `${BASE}/AvailableCountries`, ID);
    if (!Array.isArray(donnees)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Nager.Date est incompréhensible.', ID);
    }
    return donnees.map((p) => ({ code: p.countryCode, nom: p.name }));
  }

  return { id: ID, feries, prochains, estFerieAujourdhui, paysDisponibles };
}

module.exports = { creerClientNagerDate };
