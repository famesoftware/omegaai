/**
 * nasa.js — Connecteur NASA Open APIs (APOD) pour OMEGA AI.
 * Gratuit. Clé gratuite obligatoire, obtenue en 10 s sur https://api.nasa.gov
 * (nom + courriel, aucune carte) :
 *   - DEMO_KEY (clé publique de démonstration, utilisable pour les tests) :
 *     ~30 req/h, ~50 req/jour par IP (en pratique ~10 req/h) ;
 *   - clé personnelle gratuite : 1 000 req/h.
 * La clé se passe en option (serveur Kit1) — JAMAIS codée en dur, sauf
 * DEMO_KEY qui est la clé publique de démonstration de la NASA.
 * Endpoint vérifié le 8 déc. 2026 :
 *   - https://api.nasa.gov/planetary/apod?api_key=..&date=YYYY-MM-DD
 *   - &start_date=..&end_date=.. (plage) ou &count=N (aléatoire) ou &thumbs=true
 * Docs : https://api.nasa.gov/
 */

'use strict';

const {
  ErreurConnecteur,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'nasa';
const BASE = 'https://api.nasa.gov/planetary/apod';
/** Clé publique de démonstration de la NASA (limites très basses, tests seulement). */
const CLE_DEMO = 'DEMO_KEY';
/** Premier jour d'APOD : toute date antérieure renvoie HTTP 400. */
const PREMIERE_DATE = '1995-06-16';

function validerDate(date, nomParametre) {
  if (date === undefined || date === null || date === '') return undefined;
  const propre = String(date).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(propre) || propre < PREMIERE_DATE) {
    throw new ErreurConnecteur(
      'PARAMETRE_INVALIDE',
      `Date invalide : « ${date} ». Attendu : AAAA-MM-JJ, à partir du ${PREMIERE_DATE} (premier APOD).`,
      ID
    );
  }
  return propre;
}

function normaliserApod(d) {
  return {
    date: d.date || null,
    titre: d.title || null,
    explication: d.explanation || null,
    type: d.media_type || null,
    url: d.url || null,
    urlHd: d.hdurl || null,
    miniature: d.thumbnail_url || null,
    copyright: d.copyright || null,
  };
}

function creerClientNasa(options) {
  const o = options || {};
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  const cleApi = o.cleApi || CLE_DEMO;

  /** Photo astronomique du jour (ou d'une date, ou N au hasard, ou une plage). */
  async function apod(opts) {
    const o2 = opts || {};
    const date = validerDate(o2.date, 'date');
    const debut = validerDate(o2.debut, 'debut');
    const fin = validerDate(o2.fin, 'fin');
    const nombre = o2.nombre === undefined ? undefined : exigerEntier(o2.nombre, 1, 100, 'nombre', ID);
    if (date && (debut || fin || nombre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', 'APOD : « date » ne se combine pas avec « debut »/« fin »/« nombre ». Choisissez un seul mode.', ID);
    }
    if ((debut && !fin) || (fin && !debut)) {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'APOD : « debut » et « fin » doivent être fournis ensemble.', ID);
    }
    const url = construireUrl(BASE, {
      api_key: cleApi,
      date,
      start_date: debut,
      end_date: fin,
      count: nombre,
      thumbs: o2.miniatures ? 'true' : undefined,
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (Array.isArray(d)) return d.map(normaliserApod);
    if (!d || !d.title) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse APOD de la NASA est incompréhensible.', ID);
    }
    return normaliserApod(d);
  }

  return { id: ID, apod, avecClePerso: cleApi !== CLE_DEMO, CLE_DEMO, PREMIERE_DATE };
}

module.exports = { creerClientNasa, CLE_DEMO, PREMIERE_DATE };
