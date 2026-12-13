/**
 * dictionnaire.js — Connecteur dictionnaire pour OMEGA AI.
 * Deux sources gratuites, sans clé, sans compte :
 *   1. Free Dictionary API (dictionaryapi.dev, données Wiktionary, CC BY-SA 3.0)
 *      Endpoint vérifié le 8 déc. 2026 :
 *        https://api.dictionaryapi.dev/api/v2/entries/{langue}/{mot}
 *      Limite : 450 requêtes / 5 min par IP (code source officiel, app.js).
 *      Anglais (« en ») uniquement — les autres langues renvoient 404.
 *   2. Wiktionary direct (repli multilingue, Action API MediaWiki)
 *      Endpoint vérifié le 8 déc. 2026 :
 *        https://{langue}.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext&titles={mot}&format=json&origin=*
 * Docs : https://dictionaryapi.dev/ — https://en.wiktionary.org/wiki/Wiktionary:API
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  construireUrl,
  appelerJson,
  normaliserLangue,
} = require('./_http.js');

const ID = 'dictionnaire';
const DICT_BASE = 'https://api.dictionaryapi.dev/api/v2/entries';

function baseWiktionary(langue) {
  return `https://${langue}.wiktionary.org/w/api.php`;
}

function creerClientDictionnaire(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /**
   * Définitions d'un mot via Free Dictionary API (anglais uniquement).
   * Renvoie 404 si le mot est introuvable — traduit en erreur claire.
   */
  async function definir(mot, opts) {
    exiger(mot, 'mot', ID);
    const langue = normaliserLangue(opts && opts.langue, ID, 'en');
    if (langue !== 'en') {
      throw new ErreurConnecteur(
        'LANGUE_NON_SUPPORTEE',
        `Free Dictionary API ne gère que l'anglais (« en »). Pour « ${langue} », utilisez wiktionnaire().`,
        ID
      );
    }
    const motPropre = String(mot).trim();
    if (/^\d+$/.test(motPropre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Mot invalide : « ${mot} » n'est pas un mot.`, ID);
    }
    const url = `${DICT_BASE}/en/${encodeURIComponent(motPropre)}`;
    let donnees;
    try {
      donnees = await appelerJson(fetchImpl, url, ID);
    } catch (err) {
      if (err && err.code === 'HTTP_404') {
        throw new ErreurConnecteur('INTROUVABLE', `Aucune définition trouvée pour « ${motPropre} » en anglais.`, ID);
      }
      throw err;
    }
    if (!Array.isArray(donnees) || donnees.length === 0) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucune définition trouvée pour « ${motPropre} » en anglais.`, ID);
    }
    return donnees.map((entree) => ({
      mot: entree.word || motPropre,
      phonetique: entree.phonetic || (entree.phonetics && entree.phonetics[0] && entree.phonetics[0].text) || null,
      audio: (entree.phonetics || []).map((p) => p.audio).filter(Boolean)[0] || null,
      langue: 'en',
      significations: (entree.meanings || []).map((m) => ({
        nature: m.partOfSpeech || null,
        definitions: (m.definitions || []).map((d) => ({
          definition: d.definition,
          exemple: d.example || null,
          synonymes: d.synonyms || [],
          antonymes: d.antonyms || [],
        })),
        synonymes: m.synonyms || [],
        antonymes: m.antonyms || [],
      })),
      source: (entree.sourceUrls && entree.sourceUrls[0]) || null,
    }));
  }

  /**
   * Définition brute via Wiktionary (multilingue, repli quand dictionaryapi.dev
   * ne couvre pas la langue ou le mot). Renvoie le texte d'introduction.
   */
  async function wiktionnaire(mot, opts) {
    exiger(mot, 'mot', ID);
    const langue = normaliserLangue(opts && opts.langue, ID, 'fr');
    const motPropre = String(mot).trim();
    const url = construireUrl(baseWiktionary(langue), {
      action: 'query',
      prop: 'extracts',
      explaintext: '1',
      titles: motPropre,
      format: 'json',
      origin: '*',
    });
    const d = await appelerJson(fetchImpl, url, ID);
    const pages = (d && d.query && d.query.pages) || {};
    const page = Object.values(pages)[0];
    if (!page || page.missing !== undefined || !page.extract) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucune entrée Wiktionary pour « ${motPropre} » en « ${langue} ».`, ID);
    }
    return {
      mot: page.title,
      langue,
      texte: page.extract,
      url: `https://${langue}.wiktionary.org/wiki/${encodeURIComponent(motPropre.replace(/\s+/g, '_'))}`,
    };
  }

  return { id: ID, definir, wiktionnaire };
}

module.exports = { creerClientDictionnaire };
