'use strict';
/**
 * dummyimage.js — Connecteur DummyImage pour OMEGA AI.
 * Images de remplacement unies (couleur + texte) — maquettes, tests, démos.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://dummyimage.com/ — AUCUNE API JSON, tout est dans l'URL :
 *   https://dummyimage.com/{largeur}x{hauteur}/{fond}/{texte}.{format}?text=...
 *   Ex. : https://dummyimage.com/600x400/102033/eafffb.png&text=Aperçu
 *   (le « &text= » suit directement l'extension, sans « ? » initial)
 * - Auth : AUCUNE clé, AUCUN compte. Aucune limite publiée (usage raisonnable).
 * - Formats : png, jpg, gif. Réponse PNG par défaut.
 * - ⚠️ BLOQUÉ : images unies seulement, pas de photos, pas de recherche.
 * Sources : https://dummyimage.com/ , https://devresourc.es/blog/placeholder-image-services
 * (sonde 5 nov. 2026 : HTTP 200, PNG, cache 90 jours)
 *
 * Aucune clé en dur. Aucun appel réseau : ce client CONSTRUIT des URL.
 * Fonctionne directement dans le navigateur (<img src>).
 */
const { requireNonEmptyString, requireIntInRange } = require('./_common');

const BASE_URL = 'https://dummyimage.com';
const NOM = 'DummyImage';
const FORMATS = ['png', 'jpg', 'gif'];

function nettoyerHex(couleur, nom) {
  if (couleur === undefined || couleur === null || couleur === '') return null;
  const propre = String(couleur).replace(/^#/, '').trim();
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(propre)) {
    throw new Error(`Paramètre invalide : « ${nom} » doit être une couleur hexadécimale (ex. « 102033 » ou « #102033 »).`);
  }
  return propre.toLowerCase();
}

function buildUrl(opts = {}) {
  const width = requireIntInRange(opts.width, 'width', 1, 4000, 600);
  const height = requireIntInRange(opts.height, 'height', 1, 4000, 400);
  const format = opts.format || 'png';
  if (!FORMATS.includes(format)) {
    throw new Error(`Paramètre invalide : « format » doit être l'un de : ${FORMATS.join(', ')}.`);
  }
  const fond = nettoyerHex(opts.background, 'background') || 'cccccc';
  const texte = nettoyerHex(opts.foreground, 'foreground');
  let chemin = `/${width}x${height}/${fond}`;
  if (texte) chemin += `/${texte}`;
  chemin += `.${format}`;
  let url = BASE_URL + chemin;
  if (opts.text) url += `&text=${encodeURIComponent(requireNonEmptyString(opts.text, 'text'))}`;
  return url;
}

function createDummyImageClient() {
  return { nom: NOM, baseUrl: BASE_URL, buildUrl };
}

module.exports = { createDummyImageClient, buildUrl, BASE_URL };
