'use strict';
/**
 * airtable.js — Airtable Web API (gratuit, compte gratuit + token personnel).
 * Vérifié le 8 déc. 2026 — support.airtable.com (Managing API call limits) :
 *   Plan Free : 1 000 appels API / mois par workspace (après une seule
 *   période de grâce de 30 jours, les appels au-delà sont bloqués jusqu'au
 *   1er du mois suivant). Team : 100 000 / mois.
 *   Débit : 5 req/s par base, 50 req/s pour l'ensemble des tokens d'un
 *   même utilisateur ; 429 = attendre 30 s.
 *   Token personnel : Builder hub → Personal access tokens (airtable.com/
 *   create/tokens), scopes data.records:read/write + base ajoutée.
 *   Base : https://api.airtable.com/v0/{baseId}/{table} — max 10 enregistrements
 *   par écriture. ATTENTION : 1 000 appels/mois, c'est le plus petit quota
 *   du lot — à réserver aux petits volumes.
 * Site spécialiste (autogestion v2.2) : business-ultimum — données entreprise.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://api.airtable.com/v0';

function createAirtableClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const token = opts.token ? String(opts.token).trim() : null;
  if (!token) {
    throw erreur('Airtable bloqué : token personnel obligatoire. Le créer gratuitement dans le Builder hub Airtable (airtable.com/create/tokens, scopes data.records:read/write, base ajoutée) puis fournir token — jamais en dur.');
  }
  const baseId = exigerChaine(opts.baseId, 'baseId Airtable');
  if (!/^app[A-Za-z0-9]{14}$/.test(baseId)) {
    throw erreur(`baseId Airtable invalide : « ${baseId} » (format app + 14 caractères, ex. appXXXXXXXXXXXXXX).`);
  }

  function entetes() {
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  }
  function tableUrl(table) {
    return construireUrl(BASE, `/${baseId}/${encodeURIComponent(exigerChaine(table, 'nom de table Airtable'))}`);
  }

  return {
    id: 'airtable',
    /** GET /v0/{baseId}/{table}?maxRecords= */
    async listRecords(table, params) {
      const p = params || {};
      const query = {};
      if (p.maxRecords !== undefined) query.maxRecords = exigerEntier(p.maxRecords, 'maxRecords', 1, 100);
      if (p.view !== undefined) query.view = exigerChaine(p.view, 'view');
      if (p.filterByFormula !== undefined) query.filterByFormula = exigerChaine(p.filterByFormula, 'filterByFormula');
      return appelerJson(fetchImpl, tableUrl(table) + (Object.keys(query).length ? `?${new URLSearchParams(query)}` : ''), { headers: entetes() }, 'Airtable');
    },
    /** GET /v0/{baseId}/{table}/{recordId} */
    async getRecord(table, recordId) {
      return appelerJson(fetchImpl, `${tableUrl(table)}/${exigerChaine(recordId, 'recordId Airtable')}`, { headers: entetes() }, 'Airtable');
    },
    /** POST /v0/{baseId}/{table} {records: [{fields}]} — max 10 par appel. */
    async createRecords(table, records) {
      if (!Array.isArray(records) || records.length === 0 || records.length > 10) {
        throw erreur('createRecords Airtable : tableau de 1 à 10 enregistrements maximum par appel.');
      }
      for (const r of records) {
        if (!r || typeof r.fields !== 'object') throw erreur('createRecords Airtable : chaque enregistrement doit contenir un objet fields.');
      }
      return appelerJson(fetchImpl, tableUrl(table), {
        method: 'POST', headers: entetes(), body: JSON.stringify({ records }),
      }, 'Airtable');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createAirtableClient };
}
