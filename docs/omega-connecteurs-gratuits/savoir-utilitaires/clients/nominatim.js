/**
 * nominatim.js — Connecteur géocodage OpenStreetMap Nominatim pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Données OpenStreetMap (ODbL).
 * POLITIQUE D'USAGE STRICTE, vérifiée le 8 déc. 2026 :
 *   - Maximum absolu : 1 requête / seconde (tous les utilisateurs confondus).
 *   - User-Agent ou Referer identifiant l'application — OBLIGATOIRE.
 *     Le navigateur ne peut pas définir User-Agent : l'appel doit passer
 *     par le backend (Kit1) ou s'appuyer sur le Referer du site.
 *   - Résultats à mettre en cache ; pas d'autocomplétion (1 requête par frappe
 *     interdite) ; pas de géocodage en masse ; scripts planifiés : 4 req/min.
 *   - Violation = 429 / 403 puis blocage IP.
 * Ce client applique la limite par construction (file d'attente, 1 100 ms
 * minimum entre deux appels) et un cache mémoire des résultats.
 * Endpoints vérifiés :
 *   - https://nominatim.openstreetmap.org/search?format=jsonv2&q=..&limit=..&addressdetails=1&accept-language=..
 *   - https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=..&lon=..&zoom=..
 * Docs : https://nominatim.org/release-docs/develop/api/Search/
 * Politique : https://operations.osmfoundation.org/policies/nominatim/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerIntervalle,
  exigerEntier,
  construireUrl,
  appelerJson,
  USER_AGENT_OMEGA,
} = require('./_http.js');

const ID = 'nominatim';
const BASE = 'https://nominatim.openstreetmap.org';
/** 1 100 ms : marge au-dessus du maximum de 1 req/s (gigue réseau). */
const INTERVALLE_DEFAUT_MS = 1100;

function normaliserLieu(r) {
  return {
    nomAffiche: r.display_name || null,
    latitude: r.lat !== undefined ? Number(r.lat) : null,
    longitude: r.lon !== undefined ? Number(r.lon) : null,
    type: r.type || null,
    categorie: r.category || null,
    importance: r.importance ?? null,
    adresse: r.address || null,
  };
}

function creerClientNominatim(options) {
  const o = options || {};
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  const intervalleMs = o.intervalleMs === undefined ? INTERVALLE_DEFAUT_MS : o.intervalleMs;
  const cacheActif = o.cache !== false;
  const cache = new Map();
  let derniereRequete = 0;
  let file = Promise.resolve();

  /** File d'attente : garantit l'intervalle minimum entre deux appels réseau. */
  function attendreSonTour() {
    const tour = file.then(async () => {
      const maintenant = Date.now();
      const attente = intervalleMs - (maintenant - derniereRequete);
      if (attente > 0) await new Promise((res) => setTimeout(res, attente));
      derniereRequete = Date.now();
    });
    file = tour.catch(() => {});
    return tour;
  }

  async function appeler(url) {
    const cleCache = url;
    if (cacheActif && cache.has(cleCache)) return cache.get(cleCache);
    await attendreSonTour();
    const donnees = await appelerJson(fetchImpl, url, ID, {
      headers: { 'User-Agent': USER_AGENT_OMEGA, Accept: 'application/json' },
    });
    if (cacheActif) cache.set(cleCache, donnees);
    return donnees;
  }

  /** Recherche d'un lieu par nom / adresse (géocodage direct). */
  async function rechercher(requete, opts) {
    exiger(requete, 'requete', ID);
    const o2 = opts || {};
    const limite = o2.limite === undefined ? 5 : exigerEntier(o2.limite, 1, 40, 'limite', ID);
    const url = construireUrl(`${BASE}/search`, {
      format: 'jsonv2',
      q: String(requete).trim(),
      limit: limite,
      addressdetails: '1',
      'accept-language': o2.langue || 'fr',
    });
    const donnees = await appeler(url);
    if (!Array.isArray(donnees)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse Nominatim est incompréhensible.', ID);
    }
    if (donnees.length === 0) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun lieu trouvé pour « ${requete} ».`, ID);
    }
    return donnees.map(normaliserLieu);
  }

  /** Adresse d'un point (géocodage inverse). zoom 18 = bâtiment, 10 = ville. */
  async function inverse(coords, opts) {
    if (!coords || typeof coords !== 'object') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « coords » (latitude, longitude) est obligatoire.', ID);
    }
    const latitude = exigerIntervalle(coords.latitude, -90, 90, 'latitude', ID);
    const longitude = exigerIntervalle(coords.longitude, -180, 180, 'longitude', ID);
    const zoom = (opts && opts.zoom) === undefined ? 18 : exigerEntier(opts.zoom, 0, 18, 'zoom', ID);
    const url = construireUrl(`${BASE}/reverse`, {
      format: 'jsonv2',
      lat: latitude,
      lon: longitude,
      zoom,
      addressdetails: '1',
      'accept-language': (opts && opts.langue) || 'fr',
    });
    const donnees = await appeler(url);
    if (!donnees || donnees.error) {
      throw new ErreurConnecteur('INTROUVABLE', 'Aucune adresse trouvée pour ces coordonnées.', ID);
    }
    return normaliserLieu(donnees);
  }

  return { id: ID, rechercher, inverse };
}

module.exports = { creerClientNominatim, INTERVALLE_DEFAUT_MS };
