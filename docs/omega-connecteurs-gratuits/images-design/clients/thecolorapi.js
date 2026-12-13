'use strict';
/**
 * thecolorapi.js — Connecteur The Color API pour OMEGA AI.
 * Couleurs : nom, conversions, palettes — design, thèmes, pochettes.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://www.thecolorapi.com
 *   - GET /id?hex=0047AB : nom + hex/rgb/hsl/hsv/cmyk/XYZ + contraste
 *   - GET /scheme?hex=0047AB&mode=triad&count=5 : palette harmonieuse
 *   Modes : monochrome, monochrome-dark, monochrome-light, analogic,
 *   complement, analogic-complement, triad, quad.
 * - Auth : AUCUNE clé, AUCUN compte. Aucune limite publiée (usage raisonnable).
 *   CORS ouvert — appelable depuis le navigateur. Service communautaire
 *   gratuit, disponibilité « best effort » : mettez les résultats en cache.
 * - ⚠️ BLOQUÉ : aucune génération d'image, couleurs seulement.
 * Sources : https://www.thecolorapi.com/ , https://bytetools.bytevancer.com/public-apis/utility/the-color-api
 * (testé 20 août 2026 : HTTP 200), https://freeapihub.com/apis/thecolorapi
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur.
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://www.thecolorapi.com';
const NOM = 'The Color API';
const LIMITE_MSG = 'aucune limite publiée (usage raisonnable ; mettez les résultats en cache).';
const MODES = ['monochrome', 'monochrome-dark', 'monochrome-light', 'analogic', 'complement', 'analogic-complement', 'triad', 'quad'];

function nettoyerHex(hex) {
  const propre = requireNonEmptyString(hex, 'hex').replace(/^#/, '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(propre)) {
    throw new Error('Paramètre invalide : « hex » doit être une couleur hexadécimale à 6 chiffres (ex. « 0047AB » ou « #0047AB »).');
  }
  return propre.toUpperCase();
}

function normaliserCouleur(c) {
  if (!c || typeof c !== 'object') return null;
  return {
    hex: c.hex ? c.hex.value : null,
    hexPropre: c.hex ? c.hex.clean : null,
    nom: c.name ? c.name.value : null,
    rgb: c.rgb ? c.rgb.value : null,
    hsl: c.hsl ? c.hsl.value : null,
    hsv: c.hsv ? c.hsv.value : null,
    cmyk: c.cmyk ? c.cmyk.value : null,
    contraste: c.contrast ? c.contrast.value : null,
    source: 'thecolorapi',
  };
}

function createColorApiClient(options = {}) {
  const fetchImpl = resolveFetch(options.fetchImpl);

  async function appeler(chemin, params) {
    const url = new URL(BASE_URL + chemin);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url.toString());
    await verifierReponse(NOM, res, LIMITE_MSG);
    return res.json();
  }

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Identifie une couleur : nom, formats, contraste. */
    async identify(hex) {
      const data = await appeler('/id', { hex: nettoyerHex(hex) });
      return normaliserCouleur(data);
    },

    /** Génère une palette. mode : voir MODES. count : 1 à 10. */
    async scheme(hex, opts = {}) {
      const propre = nettoyerHex(hex);
      const mode = opts.mode || 'analogic';
      if (!MODES.includes(mode)) {
        throw new Error(`Paramètre invalide : « mode » doit être l'un de : ${MODES.join(', ')}.`);
      }
      const count = requireIntInRange(opts.count, 'count', 1, 10, 5);
      const data = await appeler('/scheme', { hex: propre, mode, count });
      const couleurs = Array.isArray(data.colors) ? data.colors.map(normaliserCouleur).filter(Boolean) : [];
      return { source: 'thecolorapi', seed: `#${propre}`, mode, couleurs };
    },
  };
}

module.exports = { createColorApiClient, BASE_URL, MODES, normaliserCouleur };
