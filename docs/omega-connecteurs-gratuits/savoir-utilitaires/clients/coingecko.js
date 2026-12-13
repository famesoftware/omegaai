/**
 * coingecko.js — Connecteur prix crypto CoinGecko pour OMEGA AI.
 * Gratuit, sans clé (mode public sans clé) ; clé démo gratuite possible.
 * Limites vérifiées le 8 déc. 2026 (docs CoinGecko) :
 *   - sans clé : ~5 appels / minute par IP partagée (test = 429 au 6e
 *     appel) — réservé aux tests, PAS à la production ;
 *   - clé démo gratuite (compte CoinGecko, sans carte) : 100 appels/min
 *     + 10 000 crédits/mois (1 crédit par HTTP 200).
 * La clé démo se passe en option (en-tête x-cg-demo-api-key, serveur
 * Kit1) — JAMAIS en dur, JAMAIS dans l'URL.
 * Historique limité aux 365 derniers jours en gratuit.
 * Endpoint vérifié :
 *   - https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd,cad&include_24hr_change=true
 * Docs : https://docs.coingecko.com/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'coingecko';
const BASE = 'https://api.coingecko.com/api/v3';

function creerClientCoingecko(options) {
  const o = options || {};
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  const cleDemo = o.cleDemo || null; // option serveur uniquement

  function entetes() {
    return cleDemo ? { 'x-cg-demo-api-key': cleDemo, Accept: 'application/json' } : { Accept: 'application/json' };
  }

  /**
   * Prix actuels d'une ou plusieurs cryptos (IDs CoinGecko, ex. bitcoin).
   * @param {string|string[]} ids — ex. 'bitcoin' ou ['bitcoin','ethereum']
   * @param {string|string[]} devises — ex. 'usd' ou ['usd','cad']
   */
  async function prix(ids, devises, opts) {
    exiger(ids, 'ids', ID);
    const listeIds = (Array.isArray(ids) ? ids : [ids]).map((s) => String(s).trim().toLowerCase()).filter(Boolean);
    if (listeIds.length === 0) {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « ids » est obligatoire (ex. bitcoin).', ID);
    }
    if (listeIds.some((s) => !/^[a-z0-9-]+$/.test(s))) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', 'ID de crypto invalide : utilisez l’ID CoinGecko en minuscules (ex. bitcoin, ethereum), pas le symbole.', ID);
    }
    const listeDevises = devises === undefined
      ? ['usd']
      : (Array.isArray(devises) ? devises : [devises]).map((s) => String(s).trim().toLowerCase()).filter(Boolean);
    if (listeDevises.length === 0) {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « devises » est obligatoire (ex. usd, cad).', ID);
    }
    const o2 = opts || {};
    const url = construireUrl(`${BASE}/simple/price`, {
      ids: listeIds.join(','),
      vs_currencies: listeDevises.join(','),
      include_market_cap: o2.capitalisation ? 'true' : undefined,
      include_24hr_vol: o2.volume24h ? 'true' : undefined,
      include_24hr_change: o2.variation24h ? 'true' : undefined,
    });
    const d = await appelerJson(fetchImpl, url, ID, { headers: entetes() });
    if (!d || typeof d !== 'object') {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse CoinGecko est incompréhensible.', ID);
    }
    const resultat = {};
    for (const [id, valeurs] of Object.entries(d)) {
      resultat[id] = {};
      for (const devise of listeDevises) {
        if (valeurs[devise] !== undefined) {
          resultat[id][devise] = {
            prix: valeurs[devise],
            capitalisation: valeurs[`${devise}_market_cap`] ?? null,
            volume24h: valeurs[`${devise}_24h_vol`] ?? null,
            variation24h: valeurs[`${devise}_24h_change`] ?? null,
          };
        }
      }
    }
    return resultat;
  }

  return { id: ID, prix, avecCleDemo: Boolean(cleDemo) };
}

module.exports = { creerClientCoingecko };
