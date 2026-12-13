/**
 * mymemory.js — Connecteur traduction MyMemory pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Mémoire de traduction + traduction
 * automatique, 100+ paires de langues. Idéal FR ↔ EN pour XchanGe.
 * Limites vérifiées le 8 déc. 2026 :
 *   - anonyme : 5 000 caractères / jour par IP ;
 *   - avec un courriel valide (paramètre de, sans inscription ni
 *     vérification) : 50 000 caractères / jour ;
 *   - 500 octets maximum par requête (découper les longs textes).
 * Le quota épuisé renvoie HTTP 200 avec responseStatus ≠ 200 et
 * translatedText = message d'erreur — ce client le détecte.
 * Endpoint vérifié :
 *   - https://api.mymemory.translated.net/get?q=..&langpair=en|fr&de=..
 * Docs : https://mymemory.translated.net/doc/spec.php
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  construireUrl,
  appelerJson,
  normaliserLangue,
} = require('./_http.js');

const ID = 'mymemory';
const BASE = 'https://api.mymemory.translated.net/get';
/** 500 octets par requête (UTF-8) — on coupe à 450 caractères par prudence. */
const MAX_CARACTERES = 450;

function creerClientMymemory(options) {
  const o = options || {};
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  const courriel = o.courriel || null; // option serveur uniquement (quota x10)

  /**
   * Traduit un court texte (≤ 500 octets).
   * @param {string} texte — texte source
   * @param {string} de — langue source (ex. 'fr', 'en')
   * @param {string} vers — langue cible (ex. 'en', 'fr')
   */
  async function traduire(texte, de, vers) {
    exiger(texte, 'texte', ID);
    const source = normaliserLangue(de, ID, 'fr');
    const cible = normaliserLangue(vers, ID, 'en');
    const propre = String(texte).trim();
    if (Buffer.byteLength(propre, 'utf8') > 500) {
      throw new ErreurConnecteur(
        'PARAMETRE_INVALIDE',
        `Texte trop long : ${Buffer.byteLength(propre, 'utf8')} octets. MyMemory accepte 500 octets maximum par requête — découpez le texte.`,
        ID
      );
    }
    const url = construireUrl(BASE, {
      q: propre,
      langpair: `${source}|${cible}`,
      de: courriel || undefined,
    });
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !d.responseData) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse MyMemory est incompréhensible.', ID);
    }
    if (d.responseStatus !== 200) {
      const detail = d.responseDetails || '';
      const quota = /quota/i.test(detail) ? ' Quota journalier atteint (5 000 caractères anonymes, 50 000 avec courriel).' : '';
      throw new ErreurConnecteur('TRADUCTION_IMPOSSIBLE', `MyMemory : ${detail || 'traduction impossible.'}${quota}`, ID);
    }
    return {
      original: propre,
      traduction: d.responseData.translatedText,
      de: source,
      vers: cible,
      correspondance: d.responseData.match ?? null,
      alternatives: (d.matches || [])
        .filter((m) => m.translation && m.translation !== d.responseData.translatedText)
        .slice(0, 3)
        .map((m) => ({ traduction: m.translation, qualite: m.quality, source: m['created-by'] || null })),
    };
  }

  return { id: ID, traduire, MAX_CARACTERES };
}

module.exports = { creerClientMymemory, MAX_CARACTERES };
