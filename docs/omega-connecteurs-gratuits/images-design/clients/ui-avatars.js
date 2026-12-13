'use strict';
/**
 * ui-avatars.js — Connecteur UI Avatars pour OMEGA AI.
 * Avatars avec initiales — photos de profil par défaut (XchanGe, comptes).
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://ui-avatars.com/api/?name=Prénom+Nom&background=&color=&size=&format=
 *   Ex. : https://ui-avatars.com/api/?name=Jane+Doe&background=d95207&color=fff
 * - Auth : AUCUNE clé, AUCUN compte. Aucune limite annoncée (« no limiting,
 *   no login, no usage tracking » selon la page du service).
 * - Taille : 16 à 512 px. Formats : svg ou png. Options : background, color,
 *   bold, rounded, uppercase, length, font-size.
 * - ⚠️ BLOQUÉ : initiales seulement, pas de visage, pas de photo réelle.
 * Sources : https://ui-avatars.com/ , https://www.lilachbullock.com/best-avatar-generator-apis/
 * (vérifié 3 déc. 2026), https://mockbird.mockbird.workers.dev/status (200 le 8 déc. 2026)
 *
 * Aucune clé en dur. Aucun appel réseau : ce client CONSTRUIT des URL.
 * Fonctionne directement dans le navigateur (<img src>).
 */
const { requireNonEmptyString, requireIntInRange } = require('./_common');

const BASE_URL = 'https://ui-avatars.com/api/';
const NOM = 'UI Avatars';
const FORMATS = ['svg', 'png'];

function nettoyerHex(couleur, nom) {
  if (couleur === undefined || couleur === null || couleur === '') return null;
  const propre = String(couleur).replace(/^#/, '').trim();
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(propre)) {
    throw new Error(`Paramètre invalide : « ${nom} » doit être une couleur hexadécimale (ex. « d95207 » ou « #d95207 »).`);
  }
  return propre.toLowerCase();
}

function buildUrl(opts = {}) {
  const name = requireNonEmptyString(opts.name, 'name');
  const size = requireIntInRange(opts.size, 'size', 16, 512, 128);
  const format = opts.format || 'png';
  if (!FORMATS.includes(format)) {
    throw new Error(`Paramètre invalide : « format » doit être l'un de : ${FORMATS.join(', ')}.`);
  }
  const url = new URL(BASE_URL);
  url.searchParams.set('name', name);
  url.searchParams.set('size', String(size));
  url.searchParams.set('format', format);
  const fond = nettoyerHex(opts.background, 'background');
  const couleur = nettoyerHex(opts.color, 'color');
  if (fond) url.searchParams.set('background', fond);
  if (couleur) url.searchParams.set('color', couleur);
  if (opts.bold === true) url.searchParams.set('bold', 'true');
  if (opts.rounded === true) url.searchParams.set('rounded', 'true');
  if (opts.uppercase === false) url.searchParams.set('uppercase', 'false');
  if (opts.length !== undefined) {
    const length = requireIntInRange(opts.length, 'length', 1, 2, 2);
    url.searchParams.set('length', String(length));
  }
  return url.toString();
}

function createUiAvatarsClient() {
  return { nom: NOM, baseUrl: BASE_URL, buildUrl };
}

module.exports = { createUiAvatarsClient, buildUrl, BASE_URL };
