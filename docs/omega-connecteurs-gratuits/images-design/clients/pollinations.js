'use strict';
/**
 * pollinations.js — Connecteur Pollinations (Classic API) pour OMEGA AI.
 * Génération d'images par IA, gratuite et sans clé (pochettes, visuels).
 *
 * Vérifié le 8 déc. 2026 (doc officielle Classic API) :
 * - Endpoint : GET https://image.pollinations.ai/prompt/{prompt}?width=&height=&seed=&safe=
 *   Le prompt est dans le CHEMIN de l'URL (encodé), pas en paramètre.
 * - Auth : AUCUNE clé, AUCUN compte en anonyme (Classic API).
 * - Limites gratuites anonymes (par adresse IP) : UNE image à la fois,
 *   au moins 45 secondes entre deux appels ; au-delà : HTTP 402 avec
 *   en-tête Retry-After. La nouvelle API gen.pollinations.ai exige une clé.
 * - Image : JPEG, un seul modèle en Classic, petit logo Pollinations en coin,
 *   taille max 768 x 768 (défaut 768), seed 42 par défaut (même prompt +
 *   même seed = même image). Résultats mis en cache publiquement (même URL
 *   = même image pour tout le monde). Service « best effort », sans garantie.
 * - Pour lever la limite / retirer le logo : clé gratuite sur
 *   enter.pollinations.ai (crédits gratuits par quêtes, puis payant).
 * Sources : https://raw.githubusercontent.com/pollinations/pollinations/master/APIDOCS.md ,
 * https://miniaitools.com/news/pollinations-free-image-api-first-call-2026/ (test 22 nov. 2026)
 *
 * Aucune clé en dur. Fonctionne directement dans le navigateur (simple GET image).
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const BASE_URL = 'https://image.pollinations.ai/prompt';
const NOM = 'Pollinations';
const LIMITE_MSG = 'limite gratuite anonyme : 1 image à la fois, au moins 45 secondes entre deux appels (par IP). Attendez le délai Retry-After ou utilisez une clé gratuite enter.pollinations.ai.';

function buildImageUrl(prompt, opts = {}) {
  const texte = requireNonEmptyString(prompt, 'prompt');
  if (texte.length > 2000) throw new Error('Paramètre invalide : « prompt » ne doit pas dépasser 2 000 caractères.');
  const width = requireIntInRange(opts.width, 'width', 1, 768, 768);
  const height = requireIntInRange(opts.height, 'height', 1, 768, 768);
  const seed = requireIntInRange(opts.seed, 'seed', 0, 1000000, 42);
  const safe = opts.safe === true;
  const url = new URL(`${BASE_URL}/${encodeURIComponent(texte)}`);
  url.searchParams.set('width', String(width));
  url.searchParams.set('height', String(height));
  url.searchParams.set('seed', String(seed));
  if (safe) url.searchParams.set('safe', 'true');
  return url.toString();
}

function createPollinationsClient(options = {}) {
  const fetchImpl = options.fetchImpl ? resolveFetch(options.fetchImpl) : null;

  return {
    nom: NOM,
    baseUrl: BASE_URL,

    /** Construit l'URL de l'image — aucun appel réseau, aucune clé. */
    buildImageUrl,

    /**
     * Génère l'image et retourne ses octets. Nécessite fetchImpl (ou fetch global).
     * Respectez le rythme : 45 s minimum entre deux appels anonymes.
     */
    async generate(prompt, opts = {}) {
      const fetchFn = fetchImpl || resolveFetch(null);
      const url = buildImageUrl(prompt, opts);
      const res = await fetchFn(url);
      if (!res.ok) {
        if (res.status === 402) {
          const retryAfter = res.headers && typeof res.headers.get === 'function' ? res.headers.get('Retry-After') : null;
          throw new Error(
            `${NOM} : limite gratuite atteinte (HTTP 402) — ${LIMITE_MSG}` +
            (retryAfter ? ` Réessayez dans ${retryAfter} seconde(s).` : '')
          );
        }
        await verifierReponse(NOM, res, LIMITE_MSG);
      }
      const contentType = res.headers && typeof res.headers.get === 'function' ? res.headers.get('content-type') : null;
      if (contentType && contentType.indexOf('image/') !== 0) {
        throw new Error(`${NOM} : réponse inattendue (contenu non-image reçu : ${contentType}).`);
      }
      const arrayBuffer = typeof res.arrayBuffer === 'function' ? await res.arrayBuffer() : null;
      return { source: 'pollinations', url, contentType: contentType || 'image/jpeg', octets: arrayBuffer ? arrayBuffer.byteLength : 0, arrayBuffer };
    },
  };
}

module.exports = { createPollinationsClient, buildImageUrl, BASE_URL };
