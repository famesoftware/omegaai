/**
 * open-meteo.js — Connecteur météo Open-Meteo pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Usage non commercial, données CC BY 4.0.
 * Limite d'usage équitable : ~10 000 requêtes/jour (source : docs Open-Meteo).
 * Endpoints vérifiés le 8 déc. 2026 :
 *   - Géocodage : https://geocoding-api.open-meteo.com/v1/search?name=...&count=..&language=..&format=json
 *   - Prévisions : https://api.open-meteo.com/v1/forecast?latitude=..&longitude=..&current=..&daily=..&forecast_days=..&timezone=auto
 * Docs : https://open-meteo.com/en/docs
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerIntervalle,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'open-meteo';
const GEO_BASE = 'https://geocoding-api.open-meteo.com/v1/search';
const PREVISION_BASE = 'https://api.open-meteo.com/v1/forecast';

/** Codes météo WMO 4677 → libellé français. */
const CODES_WMO_FR = {
  0: 'Ciel dégagé', 1: 'Presque dégagé', 2: 'Partiellement nuageux', 3: 'Couvert',
  45: 'Brouillard', 48: 'Brouillard givrant',
  51: 'Bruine légère', 53: 'Bruine modérée', 55: 'Bruine dense',
  56: 'Bruine verglaçante légère', 57: 'Bruine verglaçante dense',
  61: 'Pluie faible', 63: 'Pluie modérée', 65: 'Pluie forte',
  66: 'Pluie verglaçante légère', 67: 'Pluie verglaçante forte',
  71: 'Neige faible', 73: 'Neige modérée', 75: 'Neige forte', 77: 'Grains de neige',
  80: 'Averses faibles', 81: 'Averses modérées', 82: 'Averses violentes',
  85: 'Averses de neige faibles', 86: 'Averses de neige fortes',
  95: 'Orage', 96: 'Orage avec grêle légère', 99: 'Orage avec grêle forte',
};

function libelleMeteo(code) {
  return CODES_WMO_FR[code] || 'Conditions inconnues';
}

function creerClientOpenMeteo(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Convertit un nom de lieu en coordonnées (géocodage). */
  async function geocoder(lieu, opts) {
    exiger(lieu, 'lieu', ID);
    const o = opts || {};
    const nombre = o.nombre === undefined ? 5 : exigerEntier(o.nombre, 1, 100, 'nombre', ID);
    const langue = o.langue || 'fr';
    const url = construireUrl(GEO_BASE, {
      name: String(lieu).trim(),
      count: nombre,
      language: langue,
      format: 'json',
    });
    const donnees = await appelerJson(fetchImpl, url, ID);
    if (!donnees || !Array.isArray(donnees.results) || donnees.results.length === 0) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun lieu trouvé pour « ${lieu} ». Essayez un nom de ville plus simple.`, ID);
    }
    return donnees.results.map((r) => ({
      nom: r.name,
      pays: r.country || null,
      region: r.admin1 || null,
      latitude: r.latitude,
      longitude: r.longitude,
      fuseauHoraire: r.timezone || null,
    }));
  }

  /** Météo actuelle + prévisions quotidiennes pour des coordonnées. */
  async function meteo(coords, opts) {
    if (!coords || typeof coords !== 'object') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « coords » (latitude, longitude) est obligatoire.', ID);
    }
    const latitude = exigerIntervalle(coords.latitude, -90, 90, 'latitude', ID);
    const longitude = exigerIntervalle(coords.longitude, -180, 180, 'longitude', ID);
    const o = opts || {};
    const jours = o.jours === undefined ? 7 : exigerEntier(o.jours, 1, 16, 'jours', ID);
    const url = construireUrl(PREVISION_BASE, {
      latitude,
      longitude,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      forecast_days: jours,
      timezone: 'auto',
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !d.current) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La météo est indisponible pour ces coordonnées.', ID);
    }
    return {
      latitude: d.latitude,
      longitude: d.longitude,
      fuseauHoraire: d.timezone || null,
      actuel: {
        temperature: d.current.temperature_2m,
        ressenti: d.current.apparent_temperature,
        humidite: d.current.relative_humidity_2m,
        ventKmh: d.current.wind_speed_10m,
        code: d.current.weather_code,
        conditions: libelleMeteo(d.current.weather_code),
        heure: d.current.time,
      },
      jours: (d.daily && Array.isArray(d.daily.time) ? d.daily.time : []).map((date, i) => ({
        date,
        tempMax: d.daily.temperature_2m_max[i],
        tempMin: d.daily.temperature_2m_min[i],
        probabilitePluie: d.daily.precipitation_probability_max[i],
        code: d.daily.weather_code[i],
        conditions: libelleMeteo(d.daily.weather_code[i]),
      })),
    };
  }

  /** Météo complète à partir d'un nom de lieu (géocodage + prévisions). */
  async function meteoParLieu(lieu, opts) {
    const lieux = await geocoder(lieu, { langue: (opts && opts.langue) || 'fr', nombre: 1 });
    const premier = lieux[0];
    const resultat = await meteo({ latitude: premier.latitude, longitude: premier.longitude }, opts);
    resultat.lieu = premier;
    return resultat;
  }

  return { id: ID, geocoder, meteo, meteoParLieu, libelleMeteo };
}

module.exports = { creerClientOpenMeteo, libelleMeteo, CODES_WMO_FR };
