'use strict';
/**
 * dicebear.js — Connecteur DiceBear Avatars pour OMEGA AI.
 * Avatars illustrés déterministes (même seed = même avatar) — profils XchanGe.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://api.dicebear.com/9.x/{style}/{format}?seed={seed}
 *   Ex. : https://api.dicebear.com/9.x/avataaars/svg?seed=Jane
 *   (l'ancien hôte avatars.dicebear.com répond 410 Gone — ne pas l'utiliser)
 * - Auth : AUCUNE clé, AUCUN compte. API hébergée gratuite pour un usage
 *   NON commercial ; une application commerciale doit s'auto-héberger
 *   (bibliothèques libres). Limite de débit par seconde (chiffre non publié).
 * - Styles (exemples vérifiés) : avataaars, bottts-neutral, pixel-art,
 *   lorelei, initials, adventurer, personas, micah — des dizaines existent,
 *   vérifiez le style dans la doc avant usage. Formats : svg, png, jpg, webp, avif.
 * - ⚠️ BLOQUÉ : usage commercial de l'API hébergée = auto-hébergement requis.
 * Sources : https://www.dicebear.com/ , https://avatars.dicebear.com/docs/http-api ,
 * https://mockbird.mockbird.workers.dev/status (9.x en 200 le 8 déc. 2026),
 * https://www.avatarsapi.com/blog/avatar-placeholder-generators
 *
 * Aucune clé en dur. Aucun appel réseau : ce client CONSTRUIT des URL.
 * Fonctionne directement dans le navigateur (<img src>).
 */
const { requireNonEmptyString } = require('./_common');

const BASE_URL = 'https://api.dicebear.com/9.x';
const NOM = 'DiceBear';
const FORMATS = ['svg', 'png', 'jpg', 'webp', 'avif'];
const STYLES_EXEMPLES = ['avataaars', 'bottts-neutral', 'pixel-art', 'lorelei', 'initials', 'adventurer', 'personas', 'micah'];

function buildUrl(opts = {}) {
  const seed = requireNonEmptyString(opts.seed, 'seed');
  const style = opts.style ? requireNonEmptyString(opts.style, 'style') : 'avataaars';
  const format = opts.format || 'svg';
  if (!FORMATS.includes(format)) {
    throw new Error(`Paramètre invalide : « format » doit être l'un de : ${FORMATS.join(', ')}.`);
  }
  const url = new URL(`${BASE_URL}/${encodeURIComponent(style)}/${format}`);
  url.searchParams.set('seed', seed);
  if (opts.backgroundColor) url.searchParams.set('backgroundColor', String(opts.backgroundColor).replace(/^#/, ''));
  return url.toString();
}

function createDiceBearClient() {
  return { nom: NOM, baseUrl: BASE_URL, buildUrl, stylesExemples: STYLES_EXEMPLES };
}

module.exports = { createDiceBearClient, buildUrl, BASE_URL, STYLES_EXEMPLES };
