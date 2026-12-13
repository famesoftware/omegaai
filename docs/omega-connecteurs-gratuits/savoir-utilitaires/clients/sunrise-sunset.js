/**
 * sunrise-sunset.js — Connecteur lever/coucher du soleil (sunrise-sunset.org).
 * Gratuit, sans clé, sans compte. Attribution requise (lien vers le site).
 * Limite vérifiée le 8 déc. 2026 : aucune limite chiffrée publiée
 * (usage raisonnable). Horaires en UTC par défaut : passer formatted=0
 * (ISO 8601) et convertir côté OMEGA AI, ou tzid (fuseau IANA).
 * Endpoint vérifié (v1, supportée indéfiniment) :
 *   - https://api.sunrise-sunset.org/json?lat=..&lng=..&date=..&formatted=0
 * Une v2 existe (https://api.sunrise-sunset.org/v2) avec fuseau local
 * automatique et heures dorées/bleues — migration possible plus tard.
 * Docs : https://sunrise-sunset.org/api
 */

'use strict';

const {
  ErreurConnecteur,
  exigerIntervalle,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'sunrise-sunset';
const BASE = 'https://api.sunrise-sunset.org/json';

function validerDate(date) {
  if (date === undefined || date === null || date === '') return undefined;
  const propre = String(date).trim();
  if (propre !== 'today' && propre !== 'tomorrow' && !/^\d{4}-\d{2}-\d{2}$/.test(propre)) {
    throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Date invalide : « ${date} ». Attendu : AAAA-MM-JJ, « today » ou « tomorrow ».`, ID);
  }
  return propre;
}

function creerClientSunriseSunset(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Lever/coucher du soleil + crépuscules pour des coordonnées et une date. */
  async function soleil(coords, opts) {
    if (!coords || typeof coords !== 'object') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « coords » (latitude, longitude) est obligatoire.', ID);
    }
    const latitude = exigerIntervalle(coords.latitude, -90, 90, 'latitude', ID);
    const longitude = exigerIntervalle(coords.longitude, -180, 180, 'longitude', ID);
    const o = opts || {};
    const url = construireUrl(BASE, {
      lat: latitude,
      lng: longitude,
      date: validerDate(o.date),
      formatted: '0',
      tzid: o.fuseau || undefined,
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || d.status !== 'OK' || !d.results) {
      throw new ErreurConnecteur(
        'REPONSE_INVALIDE',
        `Sunrise-Sunset : ${d && d.status ? `statut « ${d.status} »` : 'réponse incompréhensible.'} Vérifiez les coordonnées.`,
        ID
      );
    }
    const r = d.results;
    return {
      lever: r.sunrise || null,
      coucher: r.sunset || null,
      midiSolaire: r.solar_noon || null,
      dureeJourSecondes: r.day_length ?? null,
      crepusculeCivilDebut: r.civil_twilight_begin || null,
      crepusculeCivilFin: r.civil_twilight_end || null,
      crepusculeNautiqueDebut: r.nautical_twilight_begin || null,
      crepusculeNautiqueFin: r.nautical_twilight_end || null,
      crepusculeAstroDebut: r.astronomical_twilight_begin || null,
      crepusculeAstroFin: r.astronomical_twilight_end || null,
    };
  }

  return { id: ID, soleil };
}

module.exports = { creerClientSunriseSunset };
