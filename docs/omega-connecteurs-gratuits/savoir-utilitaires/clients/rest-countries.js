/**
 * rest-countries.js — Connecteur pays REST Countries pour OMEGA AI.
 * Gratuit, sans clé, sans compte. ~250 pays, données communautaires.
 * Limites vérifiées le 8 déc. 2026 : aucune limite publiée, aucune clé.
 * /all exige un filtre ?fields= (sinon réponse énorme) — imposé ici.
 * Attention : le service n'envoie pas toujours les en-têtes CORS navigateur ;
 * en production, privilégier un appel côté serveur (Kit1) ou un cache local.
 * Endpoints vérifiés (v3.1) :
 *   - https://restcountries.com/v3.1/name/{nom}?fullText=true&fields=..
 *   - https://restcountries.com/v3.1/alpha/{code}?fields=..
 *   - https://restcountries.com/v3.1/alpha?codes=DE,FR&fields=..
 *   - https://restcountries.com/v3.1/region/{region}?fields=..
 *   - https://restcountries.com/v3.1/all?fields=..
 * Docs : https://restcountries.com/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'rest-countries';
const BASE = 'https://restcountries.com/v3.1';

/** Champs demandés par défaut (max 10 selon la doc). */
const CHAMPS_DEFAUT = 'name,cca2,cca3,capital,region,subregion,population,area,languages,currencies,flags';

const REGIONS = ['africa', 'americas', 'asia', 'europe', 'oceania', 'antarctic'];

function normaliserPays(p) {
  return {
    nomCommun: (p.name && p.name.common) || null,
    nomOfficiel: (p.name && p.name.official) || null,
    code2: p.cca2 || null,
    code3: p.cca3 || null,
    capitale: (p.capital && p.capital[0]) || null,
    region: p.region || null,
    sousRegion: p.subregion || null,
    population: p.population ?? null,
    superficieKm2: p.area ?? null,
    langues: p.languages ? Object.values(p.languages) : [],
    monnaies: p.currencies
      ? Object.entries(p.currencies).map(([code, m]) => ({ code, nom: m.name, symbole: m.symbol || null }))
      : [],
    drapeauEmoji: p.flag || null,
    drapeauImage: (p.flags && p.flags.png) || null,
  };
}

function creerClientRestCountries(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  function champs(opts) {
    return (opts && opts.champs) || CHAMPS_DEFAUT;
  }

  async function parNom(nom, opts) {
    exiger(nom, 'nom', ID);
    const o = opts || {};
    const url = construireUrl(`${BASE}/name/${encodeURIComponent(String(nom).trim())}`, {
      fullText: o.exact ? 'true' : undefined,
      fields: champs(o),
    });
    let donnees;
    try {
      donnees = await appelerJson(fetchImpl, url, ID);
    } catch (err) {
      if (err && err.code === 'HTTP_404') {
        throw new ErreurConnecteur('INTROUVABLE', `Aucun pays trouvé pour « ${nom} ».`, ID);
      }
      throw err;
    }
    if (!Array.isArray(donnees) || donnees.length === 0) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun pays trouvé pour « ${nom} ».`, ID);
    }
    return donnees.map(normaliserPays);
  }

  async function parCode(code, opts) {
    exiger(code, 'code', ID);
    const propre = String(code).trim().toUpperCase();
    if (!/^[A-Z]{2,3}$/.test(propre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Code pays invalide : « ${code} ». Attendu : 2 ou 3 lettres (ex. CA, FRA).`, ID);
    }
    const url = construireUrl(`${BASE}/alpha/${propre}`, { fields: champs(opts) });
    let donnees;
    try {
      donnees = await appelerJson(fetchImpl, url, ID);
    } catch (err) {
      if (err && err.code === 'HTTP_404') {
        throw new ErreurConnecteur('INTROUVABLE', `Aucun pays trouvé pour le code « ${propre} ».`, ID);
      }
      throw err;
    }
    const pays = Array.isArray(donnees) ? donnees[0] : donnees;
    if (!pays) throw new ErreurConnecteur('INTROUVABLE', `Aucun pays trouvé pour le code « ${propre} ».`, ID);
    return normaliserPays(pays);
  }

  async function parRegion(region, opts) {
    exiger(region, 'region', ID);
    const propre = String(region).trim().toLowerCase();
    if (!REGIONS.includes(propre)) {
      throw new ErreurConnecteur(
        'PARAMETRE_INVALIDE',
        `Région invalide : « ${region} ». Attendu : ${REGIONS.join(', ')}.`,
        ID
      );
    }
    const url = construireUrl(`${BASE}/region/${propre}`, { fields: champs(opts) });
    const donnees = await appelerJson(fetchImpl, url, ID);
    if (!Array.isArray(donnees)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse REST Countries est incompréhensible.', ID);
    }
    return donnees.map(normaliserPays);
  }

  /** Tous les pays — champs filtrés obligatoires (sinon réponse énorme). */
  async function tous(opts) {
    const url = construireUrl(`${BASE}/all`, { fields: champs(opts) });
    const donnees = await appelerJson(fetchImpl, url, ID);
    if (!Array.isArray(donnees)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse REST Countries est incompréhensible.', ID);
    }
    return donnees.map(normaliserPays);
  }

  return { id: ID, parNom, parCode, parRegion, tous };
}

module.exports = { creerClientRestCountries };
