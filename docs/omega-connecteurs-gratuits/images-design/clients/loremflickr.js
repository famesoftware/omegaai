'use strict';
/**
 * loremflickr.js — Connecteur LoremFlickr pour OMEGA AI.
 * Photos réelles par mot-clé (Flickr) — maquettes, prototypes.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://loremflickr.com/ — AUCUNE API JSON, tout est dans l'URL :
 *   https://loremflickr.com/{largeur}/{hauteur}/{mot-clé}
 *   Ex. : https://loremflickr.com/320/240/dog — plusieurs mots-clés séparés
 *   par des virgules ; préfixe /g/ pour le noir et blanc.
 * - Auth : AUCUNE clé, AUCUN compte. Aucune limite publiée.
 * - ⚠️ FIABILITÉ DOUTEUSE : testé HTTP 200 le 21 août 2026, mais une sonde
 *   indépendante a obtenu HTTP 500 (corps vide) le 5 nov. 2026. À RETESTER
 *   avant tout usage ; Picsum est le repli fiable.
 * - ⚠️ LICENCE : vraies photos Flickr sous licences individuelles —
 *   PROTOTYPE SEULEMENT. Vérifiez la licence de chaque photo sur Flickr
 *   avant toute publication.
 * Sources : https://loremflickr.com/ , https://bytetools.bytevancer.com/public-apis/photography/loremflickr-api
 * (200 le 21 août 2026), https://devresourc.es/blog/placeholder-image-services (500 le 5 nov. 2026)
 *
 * Aucune clé en dur. Aucun appel réseau : ce client CONSTRUIT des URL.
 * Fonctionne directement dans le navigateur (<img src>, suit la redirection 302).
 */
const { requireNonEmptyString, requireIntInRange } = require('./_common');

const BASE_URL = 'https://loremflickr.com';
const NOM = 'LoremFlickr';

function buildUrl(opts = {}) {
  const width = requireIntInRange(opts.width, 'width', 1, 4000, 600);
  const height = requireIntInRange(opts.height, 'height', 1, 4000, 400);
  let chemin = '';
  if (opts.grayscale) chemin += '/g';
  chemin += `/${width}/${height}`;
  if (opts.keywords) {
    const mots = requireNonEmptyString(opts.keywords, 'keywords');
    chemin += `/${mots.split(',').map((m) => encodeURIComponent(m.trim())).filter(Boolean).join(',')}`;
  }
  return BASE_URL + chemin;
}

function createLoremFlickrClient() {
  return { nom: NOM, baseUrl: BASE_URL, buildUrl };
}

module.exports = { createLoremFlickrClient, buildUrl, BASE_URL };
