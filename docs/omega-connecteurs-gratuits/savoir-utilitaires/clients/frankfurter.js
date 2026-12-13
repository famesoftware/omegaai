/**
 * frankfurter.js — Connecteur taux de change Frankfurter pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Taux de référence BCE (fixing quotidien).
 * Limites vérifiées le 8 déc. 2026 : aucun quota journalier ou mensuel,
 * aucune clé ; limitation anti-abus non chiffrée — mettre en cache
 * (les taux ne changent qu'une fois par jour ouvré, ~16 h CET).
 * La v1 est dépréciée mais disponible ; la v2 est utilisée ici.
 * Endpoints vérifiés (v2) :
 *   - https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD,CAD
 *   - https://api.frankfurter.dev/v2/rate/{de}/{vers}?date=YYYY-MM-DD
 *   - https://api.frankfurter.dev/v2/currencies
 *   - https://api.frankfurter.dev/v2/rates?from=..&to=..&base=..&quotes=..
 *   - https://api.frankfurter.dev/v2/coverage
 * Attention : taux de RÉFÉRENCE (pas de trading, pas de prix en temps réel),
 * v2 : 228 devises de 106 banques centrales et sources officielles (vérifié
 * en direct le 8 déc. 2026 : /v2/rate/EUR/USD -> {"rate":1.0842} ;
 * /v2/rates renvoie un TABLEAU de lignes {date, base, quote, rate}).
 * Historique depuis 1999 (v1) / 1948 (v2).
 * Docs : https://frankfurter.dev/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'frankfurter';
const BASE = 'https://api.frankfurter.dev/v2';

function validerDevise(code, nomParametre) {
  exiger(code, nomParametre, ID);
  const propre = String(code).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(propre)) {
    throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Code devise invalide : « ${code} ». Attendu : 3 lettres (ex. EUR, USD, CAD).`, ID);
  }
  return propre;
}

function validerDate(date, nomParametre) {
  if (date === undefined || date === null || date === '') return undefined;
  const propre = String(date).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(propre)) {
    throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Date invalide : « ${date} ». Attendu : AAAA-MM-JJ (ex. 2026-12-08).`, ID);
  }
  return propre;
}

function creerClientFrankfurter(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /**
   * Normalise la réponse /v2/rates : la v2 renvoie un TABLEAU de lignes
   * { date, base, quote, rate } (vérifié en direct le 8 déc. 2026 :
   * /v2/rates?base=EUR&quotes=USD,CAD -> [{...,"quote":"CAD","rate":1.5442},
   * {...,"quote":"USD","rate":1.0842}]). L'ancien format v1 (objet
   * { rates: { USD: ... } }) est accepté en repli, sans être promis.
   */
  function normaliserLignesTaux(d) {
    if (Array.isArray(d)) return d;
    if (d && typeof d.rates === 'object' && d.rates !== null) {
      return Object.entries(d.rates).map(([quote, rate]) => ({
        date: d.date || null, base: d.base || null, quote, rate,
      }));
    }
    return null;
  }

  /** Taux du jour (ou d'une date) pour une devise de base. */
  async function taux(opts) {
    const o = opts || {};
    const base = validerDevise(o.base || 'EUR', 'base');
    const devises = o.devises
      ? o.devises.map((d) => validerDevise(d, 'devises')).join(',')
      : undefined;
    const date = validerDate(o.date, 'date');
    const url = construireUrl(`${BASE}/rates`, { base, quotes: devises, date });
    const d = await appelerJson(fetchImpl, url, ID);
    const lignes = normaliserLignesTaux(d);
    if (!lignes || lignes.length === 0) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Frankfurter est incompréhensible.', ID);
    }
    const tauxParDevise = {};
    for (const ligne of lignes) {
      if (typeof ligne.rate !== 'number' || !ligne.quote) {
        throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Frankfurter est incompréhensible.', ID);
      }
      tauxParDevise[String(ligne.quote).toUpperCase()] = ligne.rate;
    }
    return { base: lignes[0].base || base, date: lignes[0].date || null, taux: tauxParDevise };
  }

  /** Convertit un montant d'une devise à une autre (taux de référence). */
  async function convertir(montant, de, vers, opts) {
    if (montant === undefined || montant === null || montant === '') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « montant » est obligatoire.', ID);
    }
    const valeur = Number(montant);
    if (!Number.isFinite(valeur) || valeur < 0) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Montant invalide : « ${montant} ». Attendu : un nombre positif ou nul.`, ID);
    }
    const source = validerDevise(de, 'de');
    const cible = validerDevise(vers, 'vers');
    if (source === cible) {
      return { montant: valeur, de: source, vers: cible, taux: 1, converti: valeur, date: null };
    }
    const date = validerDate(opts && opts.date, 'date');
    const url = construireUrl(`${BASE}/rate/${source}/${cible}`, { date });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || typeof d.rate !== 'number') {
      throw new ErreurConnecteur('REPONSE_INVALIDE', `Taux introuvable pour ${source} → ${cible}.`, ID);
    }
    return {
      montant: valeur,
      de: source,
      vers: cible,
      taux: d.rate,
      converti: Math.round(valeur * d.rate * 100) / 100,
      date: d.date || null,
    };
  }

  /** Liste des devises disponibles (code → nom). */
  async function devises() {
    const d = await appelerJson(fetchImpl, `${BASE}/currencies`, ID);
    if (!d || typeof d !== 'object') {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La liste des devises Frankfurter est incompréhensible.', ID);
    }
    return d;
  }

  /** Historique d'un taux sur une période (bornes incluses, AAAA-MM-JJ). */
  async function historique(de, vers, du, au) {
    const source = validerDevise(de, 'de');
    const cible = validerDevise(vers, 'vers');
    const debut = validerDate(du, 'du');
    const fin = validerDate(au, 'au');
    if (!debut || !fin) {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètres manquants : « du » et « au » (AAAA-MM-JJ) sont obligatoires.', ID);
    }
    const url = construireUrl(`${BASE}/rates`, { from: debut, to: fin, base: source, quotes: cible });
    const d = await appelerJson(fetchImpl, url, ID);
    const lignes = normaliserLignesTaux(d);
    if (!lignes || lignes.length === 0) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Frankfurter est incompréhensible.', ID);
    }
    const series = lignes
      .filter((ligne) => typeof ligne.rate === 'number' && ligne.date)
      .map((ligne) => ({ date: ligne.date, taux: ligne.rate }))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (series.length === 0) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Frankfurter est incompréhensible.', ID);
    }
    return { base: source, vers: cible, du: debut, au: fin, taux: series };
  }

  return { id: ID, taux, convertir, devises, historique };
}

module.exports = { creerClientFrankfurter };
