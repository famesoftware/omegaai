/**
 * wayback.js — Connecteur archives web Wayback Machine (Internet Archive).
 * Gratuit, sans clé, sans compte. 800+ milliards de pages depuis 1996.
 * Limites vérifiées le 8 déc. 2026 : aucune clé ; politesse demandée
 * (1-2 req/s, surtout pour CDX qui renvoie 429 en cas d'abus).
 * Endpoints vérifiés :
 *   - Disponibilité : https://archive.org/wayback/available?url=..&timestamp=YYYYMMDDhhmmss
 *   - Index CDX : https://web.archive.org/cdx/search/cdx?url=..&output=json&limit=..&from=..&to=..&filter=statuscode:200
 * Docs : https://archive.org/help/wayback_api.php
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'wayback';
const DISPONIBILITE_BASE = 'https://archive.org/wayback/available';
const CDX_BASE = 'https://web.archive.org/cdx/search/cdx';

function validerUrl(url) {
  exiger(url, 'url', ID);
  const propre = String(url).trim();
  if (!/^https?:\/\/.+/.test(propre)) {
    throw new ErreurConnecteur('PARAMETRE_INVALIDE', `URL invalide : « ${url} ». Attendu : une URL complète commençant par http:// ou https://.`, ID);
  }
  return propre;
}

function creerClientWayback(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /**
   * Capture la plus proche d'une URL (et d'une date cible optionnelle,
   * format AAAA-MM-JJ ou AAAA-MM-JJ-hh-mm-ss).
   */
  async function disponible(url, opts) {
    const propre = validerUrl(url);
    let horodatage;
    if (opts && opts.date) {
      const d = String(opts.date).trim().replace(/[-:T ]/g, '');
      if (!/^\d{8,14}$/.test(d)) {
        throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Date invalide : « ${opts.date} ». Attendu : AAAA-MM-JJ (ou avec heure).`, ID);
      }
      horodatage = d;
    }
    const u = construireUrl(DISPONIBILITE_BASE, { url: propre, timestamp: horodatage });
    const donnees = await appelerJson(fetchImpl, u, ID);
    const proche = donnees && donnees.archived_snapshots && donnees.archived_snapshots.closest;
    if (!proche || !proche.available) {
      return { archive: false, url: propre, capture: null };
    }
    return {
      archive: true,
      url: propre,
      capture: {
        url: proche.url,
        horodatage: proche.timestamp,
        statut: proche.status,
      },
    };
  }

  /** Liste des captures d'une URL (index CDX, plus puissante, à utiliser avec modération). */
  async function captures(url, opts) {
    const propre = validerUrl(url);
    const o = opts || {};
    const limite = o.limite === undefined ? 10 : exigerEntier(o.limite, 1, 1000, 'limite', ID);
    const u = construireUrl(CDX_BASE, {
      url: propre,
      output: 'json',
      limit: limite,
      from: o.debut || undefined,
      to: o.fin || undefined,
      filter: 'statuscode:200',
      collapse: 'timestamp:8',
    });
    const donnees = await appelerJson(fetchImpl, u, ID);
    if (!Array.isArray(donnees)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse CDX de la Wayback Machine est incompréhensible.', ID);
    }
    return donnees
      .filter((ligne) => Array.isArray(ligne) && ligne.length >= 7)
      .map((ligne) => ({
        horodatage: ligne[1],
        urlOriginale: ligne[2],
        typeMime: ligne[3],
        statut: Number(ligne[4]),
        urlArchive: `https://web.archive.org/web/${ligne[1]}/${ligne[2]}`,
      }));
  }

  return { id: ID, disponible, captures };
}

module.exports = { creerClientWayback };
