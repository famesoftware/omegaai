/**
 * ip-api.js — Connecteur géolocalisation IP (ip-api.com) pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Usage NON COMMERCIAL sur le plan gratuit.
 * Limites vérifiées le 8 déc. 2026 : 45 requêtes / minute par IP
 * (dépassement répété = bannissement 1 h) ; 15 req/min pour les lots.
 * CONTRAINTE : le plan gratuit ne répond qu'en HTTP (pas de HTTPS, 403 en
 * HTTPS) et n'envoie pas CORS utilisable depuis une page HTTPS.
 * Activation : passer par le backend (Kit1). Le plan Pro (payant, dès
 * ~13,30 €/mois) débloque HTTPS + usage commercial + requêtes illimitées.
 * Endpoint vérifié :
 *   - http://ip-api.com/json/{ip-ou-domaine}?fields=..&lang=..
 *   - sans {query} : géolocalise l'IP appelante.
 * Docs : https://ip-api.com/docs/api:json
 */

'use strict';

const {
  ErreurConnecteur,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'ip-api';
const BASE = 'http://ip-api.com/json';

/** Champs demandés par défaut (évite les données superflues). */
const CHAMPS_DEFAUT = 'status,message,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,query';

function creerClientIpApi(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /**
   * Géolocalise une IP, un domaine, ou l'IP appelante (sans argument).
   * La réponse porte status=fail + message en cas d'IP invalide.
   */
  async function localiser(cible, opts) {
    const o = opts || {};
    const chemin = cible ? `/${encodeURIComponent(String(cible).trim())}` : '';
    const url = construireUrl(`${BASE}${chemin}`, {
      fields: o.champs || CHAMPS_DEFAUT,
      lang: o.langue || undefined,
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || d.status !== 'success') {
      throw new ErreurConnecteur(
        'INTROUVABLE',
        `Géolocalisation impossible${cible ? ` pour « ${cible} »` : ''} : ${d && d.message ? d.message : 'réponse incompréhensible.'}`,
        ID
      );
    }
    return {
      ip: d.query || null,
      pays: d.country || null,
      codePays: d.countryCode || null,
      region: d.regionName || null,
      ville: d.city || null,
      codePostal: d.zip || null,
      latitude: d.lat ?? null,
      longitude: d.lon ?? null,
      fuseau: d.timezone || null,
      fai: d.isp || null,
      organisation: d.org || null,
      as: d.as || null,
    };
  }

  return { id: ID, localiser };
}

module.exports = { creerClientIpApi };
