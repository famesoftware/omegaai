'use strict';
/**
 * google-fonts.js — Connecteur Google Fonts (CSS2) pour OMEGA AI.
 * Typographie libre — design des sites, pochettes, posts.
 *
 * Vérifié le 8 déc. 2026 :
 * - Endpoint public CSS2 : https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap
 *   Une paramètre `family` par police, espaces en `+`, poids après `wght@`.
 * - Auth : AUCUNE clé pour le CSS2 (le lien de feuille de style est anonyme).
 *   ⚠️ L'API Developer du catalogue (www.googleapis.com/webfonts/v1/webfonts,
 *   liste des familles en JSON) exige, elle, une clé Google Cloud — elle
 *   n'est PAS couverte par ce client.
 * - Limite : aucune limite publiée pour le CSS2. Les polices sont libres
 *   (licences SIL OFL / Apache, selon la famille).
 * - ⚠️ BLOQUÉ : pas de liste du catalogue sans clé ; ce client construit
 *   l'URL à partir de noms de familles connus (ex. Inter, Playfair Display).
 * Sources : https://fonts.google.com/ , https://www.lizecheng.net/color/guides/font-pairing-generator-link-do-you-need-an-api-key/
 *
 * Aucune clé en dur. Aucun appel réseau pour buildCssUrl/linkTag.
 * Fonctionne directement dans le navigateur (<link> stylesheet).
 */
const { requireNonEmptyString, requireIntInRange, resolveFetch, verifierReponse } = require('./_common');

const BASE_URL = 'https://fonts.googleapis.com/css2';
const NOM = 'Google Fonts (CSS2)';
const LIMITE_MSG = 'aucune limite publiée pour le CSS2.';

function validerFamille(f) {
  if (!f || typeof f !== 'object') throw new Error('Paramètre invalide : chaque famille doit être un objet { family, weights }.');
  const family = requireNonEmptyString(f.family, 'family');
  const weights = Array.isArray(f.weights) && f.weights.length ? f.weights : [400];
  for (const w of weights) requireIntInRange(w, 'weights', 100, 1000, 400);
  return { family, weights: weights.slice().sort((a, b) => a - b), italic: f.italic === true };
}

function buildCssUrl(familles, opts = {}) {
  if (!Array.isArray(familles) || familles.length === 0) {
    throw new Error('Paramètre manquant : fournissez au moins une famille, ex. [{ family: "Inter", weights: [400, 700] }].');
  }
  const validees = familles.map(validerFamille);
  const params = [];
  for (const f of validees) {
    const nom = f.family.trim().replace(/\s+/g, '+');
    const axe = f.italic ? 'ital,wght' : 'wght';
    const valeurs = f.italic
      ? f.weights.map((w) => `0,${w}`).join(';')
      : f.weights.join(';');
    params.push(`family=${nom}:${axe}@${valeurs}`);
  }
  params.push(`display=${opts.display || 'swap'}`);
  return `${BASE_URL}?${params.join('&')}`;
}

function linkTag(familles, opts = {}) {
  const url = buildCssUrl(familles, opts);
  return `<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="${url}" rel="stylesheet">`;
}

function createGoogleFontsClient(options = {}) {
  const fetchImpl = options.fetchImpl ? resolveFetch(options.fetchImpl) : null;
  return {
    nom: NOM,
    baseUrl: BASE_URL,
    buildCssUrl,
    linkTag,

    /** Télécharge la feuille CSS (utile côté serveur pour extraire les URLs woff2/ttf). */
    async fetchCss(familles, opts = {}) {
      const fetchFn = fetchImpl || resolveFetch(null);
      const url = buildCssUrl(familles, opts);
      const res = await fetchFn(url, { headers: { 'User-Agent': 'OMEGA-AI-Fame-Software/1.0' } });
      await verifierReponse(NOM, res, LIMITE_MSG);
      return { source: 'google-fonts', url, css: await res.text() };
    },
  };
}

module.exports = { createGoogleFontsClient, buildCssUrl, linkTag, BASE_URL };
