'use strict';
/**
 * wikipedia.js — Wikipedia / Wikimedia REST API (gratuit, sans clé).
 * Vérifié le 8 déc. 2026 — api.wikimedia.org / en.wikipedia.org/api/rest_v1/ :
 *   Aucune clé, aucun compte pour la lecture. User-Agent descriptif
 *   OBLIGATOIRE (avec contact) — sans lui : 403 ou limite à 10 req/min.
 *   Avec User-Agent conforme : ~200 req/min (depuis mars 2026).
 *   CORS Access-Control-Allow-Origin: * (navigateur OK).
 *   GET /api/rest_v1/page/summary/{titre} — résumé, extrait, vignette.
 *   Recherche : Action API /w/api.php?action=query&list=search&format=json.
 *   Langue = sous-domaine (fr.wikipedia.org, en.wikipedia.org...).
 *   Contenu CC BY-SA ; citer la source.
 * Site spécialiste (autogestion v2.2) : bunkers-os-zeta — recherche en
 * ligne et vérification des sources (moteur déjà listé dans v2.2 §assistantsGratuits).
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

function createWikipediaClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const langue = (opts.langue || 'fr').toLowerCase();
  if (!/^[a-z]{2,3}(-[a-z]+)?$/.test(langue)) {
    throw erreur(`Langue Wikipedia invalide : « ${langue} » (code ex. fr, en).`);
  }
  const base = `https://${langue}.wikipedia.org`;
  const userAgent = opts.userAgent || 'OMEGA-AI-Fame-Software/1.0 (https://thefamecorporation.github.io/omega-ai)';

  function entetes() {
    return { 'User-Agent': userAgent, Accept: 'application/json' };
  }

  return {
    id: 'wikipedia',
    langue,
    /** GET /api/rest_v1/page/summary/{titre} — sans clé. */
    async getSummary(titre) {
      const t = exigerChaine(titre, 'titre de la page Wikipedia').replace(/ /g, '_');
      return appelerJson(fetchImpl, `${base}/api/rest_v1/page/summary/${encodeURIComponent(t)}`, { headers: entetes() }, 'Wikipedia');
    },
    /** GET /api/rest_v1/page/random/summary — sans clé. */
    async getRandomSummary() {
      return appelerJson(fetchImpl, `${base}/api/rest_v1/page/random/summary`, { headers: entetes() }, 'Wikipedia');
    },
    /** GET /w/api.php?action=query&list=search — recherche plein texte, sans clé. */
    async search(requete, params) {
      const q = exigerChaine(requete, 'requête de recherche Wikipedia');
      const p = params || {};
      const limit = p.limit === undefined ? 10 : exigerEntier(p.limit, 'limit', 1, 50);
      return appelerJson(fetchImpl, construireUrl(base, '/w/api.php', {
        action: 'query', list: 'search', srsearch: q, srlimit: limit, format: 'json', origin: '*',
      }), { headers: entetes() }, 'Wikipedia');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createWikipediaClient };
}
