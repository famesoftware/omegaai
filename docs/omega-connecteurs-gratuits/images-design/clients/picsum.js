'use strict';
/**
 * picsum.js — Connecteur Lorem Picsum pour OMEGA AI.
 * Photos de remplacement (placeholders réalistes) — maquettes, tests, démos.
 *
 * Vérifié le 8 déc. 2026 :
 * - Base : https://picsum.photos/
 *   - GET /{largeur}/{hauteur} : photo aléatoire (302 vers fastly.picsum.photos)
 *   - GET /id/{id}/{largeur}/{hauteur} : photo précise
 *   - GET /seed/{seed}/{largeur}/{hauteur} : même photo pour le même seed
 *   - GET /v2/list?page=&limit= : catalogue JSON (30 par page par défaut)
 *   - GET /id/{id}/info et /seed/{seed}/info : métadonnées d'une photo
 *   - Effets : ?grayscale et ?blur=1 à 10 ; formats .jpg / .webp
 * - Auth : AUCUNE clé, AUCUN compte. Aucune limite publiée (usage raisonnable).
 * - ⚠️ BLOQUÉ : pas de recherche par mot-clé, photos aléatoires seulement.
 *   Photos issues de la bibliothèque Unsplash, auteur à créditer si possible.
 * Sources : https://picsum.photos/ , https://openpublicapis.com/api/lorempicsum ,
 * https://devresourc.es/blog/placeholder-image-services (sonde 5 nov. 2026 : 200)
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur (<img src>).
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://picsum.photos';
const NOM = 'Lorem Picsum';
const LIMITE_MSG = 'aucune limite publiée (usage raisonnable).';

function validerDimensions(width, height) {
  const w = requireIntInRange(width, 'width', 1, 5000, 800);
  const h = requireIntInRange(height, 'height', 1, 5000, 600);
  return { w, h };
}

function imageUrl(opts = {}) {
  const { w, h } = validerDimensions(opts.width, opts.height);
  let chemin = '';
  if (opts.id !== undefined && opts.id !== null && opts.id !== '') {
    const id = requireNonEmptyString(String(opts.id), 'id');
    chemin = `/id/${encodeURIComponent(id)}/${w}/${h}`;
  } else if (opts.seed) {
    const seed = requireNonEmptyString(String(opts.seed), 'seed');
    chemin = `/seed/${encodeURIComponent(seed)}/${w}/${h}`;
  } else {
    chemin = `/${w}/${h}`;
  }
  const url = new URL(BASE_URL + chemin);
  if (opts.grayscale) url.searchParams.set('grayscale', '');
  if (opts.blur !== undefined && opts.blur !== null) {
    const blur = requireIntInRange(opts.blur, 'blur', 1, 10, 1);
    url.searchParams.set('blur', String(blur));
  }
  if (opts.format === 'webp') url.searchParams.set('format', 'webp');
  return url.toString();
}

function normaliserEntree(e) {
  if (!e || typeof e !== 'object') return null;
  return {
    id: e.id || null,
    titre: '',
    url: e.download_url || null,
    urlMiniature: e.download_url || null,
    urlPage: e.url || null,
    auteur: e.author || 'Photographe Unsplash (via Picsum)',
    licence: 'Photo Unsplash via Lorem Picsum — créditez l’auteur quand c’est possible',
    attribution: e.author ? `Photo par ${e.author} (via Lorem Picsum)` : 'Photo via Lorem Picsum',
    largeur: e.width || null,
    hauteur: e.height || null,
    source: 'picsum',
    type: 'image',
  };
}

function createPicsumClient(options = {}) {
  const fetchImpl = resolveFetch(options.fetchImpl);

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Construit l'URL d'une image — aucun appel réseau, aucune clé. */
    imageUrl,

    /** Catalogue JSON des photos. limit : 1 à 100. */
    async listImages(opts = {}) {
      const page = requireIntInRange(opts.page, 'page', 1, 10000, 1);
      const limit = requireIntInRange(opts.limit, 'limit', 1, 100, 30);
      const url = new URL(`${BASE_URL}/v2/list`);
      url.searchParams.set('page', String(page));
      url.searchParams.set('limit', String(limit));
      const res = await fetchImpl(url.toString());
      await verifierReponse(NOM, res, LIMITE_MSG);
      const data = await res.json();
      const resultats = Array.isArray(data) ? data.map(normaliserEntree).filter(Boolean) : [];
      return { source: 'picsum', total: resultats.length, page, perPage: limit, resultats };
    },

    /** Métadonnées d'une photo par id ou par seed. */
    async getInfo(opts = {}) {
      let chemin;
      if (opts.id !== undefined && opts.id !== null && opts.id !== '') {
        chemin = `/id/${encodeURIComponent(requireNonEmptyString(String(opts.id), 'id'))}/info`;
      } else if (opts.seed) {
        chemin = `/seed/${encodeURIComponent(requireNonEmptyString(String(opts.seed), 'seed'))}/info`;
      } else {
        throw new Error('Paramètre manquant : fournissez « id » ou « seed » pour getInfo.');
      }
      const res = await fetchImpl(BASE_URL + chemin);
      await verifierReponse(NOM, res, LIMITE_MSG);
      return normaliserEntree(await res.json());
    },
  };
}

module.exports = { createPicsumClient, imageUrl, BASE_URL, normaliserEntree };
