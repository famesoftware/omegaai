'use strict';
/**
 * cloudflare-workers-ai.js — Connecteur Cloudflare Workers AI (FLUX) pour OMEGA AI.
 * Génération d'images par IA (FLUX.1-schnell) — pochettes, visuels.
 *
 * Vérifié le 8 déc. 2026 :
 * - Endpoint : POST https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/@cf/black-forest-labs/flux-1-schnell
 *   En-tête : Authorization: Bearer <API Token> (permission « Workers AI »).
 *   Corps : { "prompt": "...", "steps": 4, "seed": 42 } — prompt max 2 048
 *   caractères, steps max 8. Réponse JSON : { success, result: { image: "<base64>" } }.
 * - Auth : compte Cloudflare GRATUIT (sans carte bancaire) + Account ID +
 *   API Token créé dans le tableau de bord (Workers AI → Create a Workers AI API Token).
 * - Plan gratuit : 10 000 Neurons/jour, reset à 00:00 UTC. Un FLUX 1024×1024
 *   à 4 steps ≈ 57,6 Neurons → environ 173 images/jour (104 à 8 steps).
 *   Sur le plan gratuit, les appels échouent une fois le quota épuisé
 *   (aucun débit possible). Le format de sortie observé est le PNG ;
 *   vérifiez-le au premier appel réel (le client retourne le Base64 brut).
 * - ⚠️ BLOQUÉ sans compte Cloudflare : Account ID + token indispensables,
 *   côté serveur uniquement (jamais dans le navigateur).
 * Sources : https://developers.cloudflare.com/workers-ai/ ,
 * https://blog.laozhang.ai/en/posts/free-ai-image-generation-api (10 oct. 2026),
 * https://developers.sitecore.com/learn/getting-started/marketplace/hackerspace-workshop/usecase-image-generator-ai
 *
 * Aucune clé en dur : passez `accountId` + `apiToken` (variables d'environnement côté serveur).
 */
const {
  resolveFetch,
  requireNonEmptyString,
  requireIntInRange,
  verifierReponse,
} = require('./_common');

const NOM = 'Cloudflare Workers AI';
const MODELE_DEFAUT = '@cf/black-forest-labs/flux-1-schnell';
const LIMITE_MSG = 'limite gratuite : 10 000 Neurons/jour (reset 00:00 UTC), soit environ 173 images FLUX 1024×1024 à 4 steps par jour.';

function createCloudflareWorkersAiClient(options = {}) {
  const accountId = requireNonEmptyString(options.accountId, 'accountId Cloudflare');
  const apiToken = requireNonEmptyString(options.apiToken, 'apiToken Cloudflare');
  const fetchImpl = resolveFetch(options.fetchImpl);
  const modele = options.model || MODELE_DEFAUT;

  return {
    nom: NOM,
    modele,

    /** Génère une image FLUX. steps : 1 à 8 (défaut 4). */
    async generateImage(prompt, opts = {}) {
      const texte = requireNonEmptyString(prompt, 'prompt');
      if (texte.length > 2048) throw new Error('Paramètre invalide : « prompt » ne doit pas dépasser 2 048 caractères (limite Cloudflare).');
      const steps = requireIntInRange(opts.steps, 'steps', 1, 8, 4);
      const seed = opts.seed !== undefined ? requireIntInRange(opts.seed, 'seed', 0, 1000000, undefined) : undefined;
      const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${encodeURIComponent(modele)}`;
      const corps = { prompt: texte, steps };
      if (seed !== undefined) corps.seed = seed;
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(corps),
      });
      await verifierReponse(NOM, res, LIMITE_MSG);
      const data = await res.json();
      if (!data.success) {
        const message = Array.isArray(data.errors) && data.errors[0] ? data.errors[0].message : 'échec de la génération';
        throw new Error(`${NOM} : ${message}`);
      }
      const imageBase64 = data.result && data.result.image ? data.result.image : null;
      if (!imageBase64) throw new Error(`${NOM} : réponse inattendue — aucune image Base64 dans result.image.`);
      return { source: 'cloudflare-workers-ai', modele, prompt: texte, steps, imageBase64 };
    },
  };
}

module.exports = { createCloudflareWorkersAiClient, MODELE_DEFAUT };
