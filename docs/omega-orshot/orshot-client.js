/* Orshot — client REST pour OMEGA AI (plan gratuit).
   Sources vérifiées le 8 déc. 2026 (https://orshot.com/pricing, /docs, /llms.txt) :
   - Base REST : https://api.orshot.com/v1 — Auth : Bearer <clé API du workspace>
     (Workspace Settings > API Keys). Jamais de clé en dur ici : la clé vient des
     options, de process.env.ORSHOT_API_KEY, ou des secrets du Worker côté serveur.
   - MCP : https://mcp.orshot.com/full (104 outils, OAuth, sans clé) — pour les
     agents (Claude, ChatGPT, Muse…), pas pour le Worker.
   - Rendu de modèle : POST /v1/studio/render { templateId, modifications, response }
   - Suivi : GET /v1/studio/render-jobs/<JOB_ID>
   - Vidéo IA : POST /v1/ai/video (+ /v1/ai/video/estimate, gratuit) ; presets : GET /v1/ai/presets
   - Compte : GET /v1/me (plan.render_credits et plan.ai_credits : used/limit/remaining)
   - Vérifié en direct le 8 déc. 2026 : GET /v1/me sans clé -> 403 {"error":"Access Forbidden"}
     (endpoint réel, authentification exigée) ; MCP -> 401 (OAuth exigé) ; pricing -> 200.

   PLAN GRATUIT — limites exactes (page Pricing, 8 déc. 2026) :
   - 0 $ pour toujours, sans carte bancaire.
   - 100 crédits de rendu / mois, qui se rechargent chaque mois à la date
     anniversaire d'inscription. 1 crédit = 1 image = 1 page PDF = 1 seconde de vidéo.
   - 50 crédits IA, UNE SEULE FOIS (pas de recharge mensuelle) : image IA = 2 crédits,
     voix off = 1 crédit / 10 s commencées (2 voix premium), suppression de fond = 1.
   - Vidéos de modèle : max 30 s par vidéo sur le plan gratuit.
   - 1 workspace, 1 membre d'équipe. Modèles illimités, API complète, Studio inclus.
   - Limite de débit : 100 requêtes / minute.
   - Publication sociale : brouillons et aperçus OK sur le plan gratuit, publication
     sur un compte connecté = plan payant (Launch 39 $/mois, 1 compte inclus).

   CE QUE LE PLAN GRATUIT NE FAIT PAS (docs, 8 déc. 2026) :
   - Vidéo IA (texte -> vidéo, image -> vidéo, photo parlante) : plan payant uniquement.
     POST /v1/ai/video renvoie `ai-video-not-on-plan`. Le module bloque AVANT l'appel.
   - Voix parlée (talking presenter) : plan payant uniquement (`ai-speech-not-on-plan`).
   - Orshot ne génère PAS de musique / chanson MP3 et ne fait PAS de hyper-mastering
     audio : ces deux types restent BLOQUÉS (voir omega-orshot-bridge.js).

   Coût en crédits (docs) :
   - Rendu image : 1 crédit ; page PDF : 1 crédit ; seconde de vidéo (modèle) : 1 crédit.
   - Image IA : 2 crédits IA ; vidéo IA HD : 3 crédits IA / s (6 en Full HD, 12 en 2K).
*/
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.OrshotClient = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var BASE = "https://api.orshot.com/v1";
  var MCP_URL = "https://mcp.orshot.com/full";

  /* Limites du plan gratuit, recopiées de https://orshot.com/pricing (8 déc. 2026). */
  var FREE_PLAN = {
    name: "free",
    priceCad: 0,
    renderCreditsPerMonth: 100,
    aiCreditsOneTime: 50,
    aiCreditsRefillMonthly: false,
    maxVideoSeconds: 30,
    workspaces: 1,
    teamMembers: 1,
    rateLimitPerMin: 100,
    aiVideoAllowed: false,
    aiSpeechAllowed: false,
    socialPublishAllowed: false
  };

  var AI_COST = {
    image: 2,               /* crédits IA par image IA */
    videoHdPerSecond: 3,    /* HD jusqu'à 768p */
    videoFullHdPerSecond: 6,
    video2kPerSecond: 12,
    voiceoverPer10s: 1,     /* 2 pour voix premium */
    voiceoverPremiumPer10s: 2,
    backgroundRemoval: 1
  };

  /* --- Coûts de rendu (crédits de rendu, pas IA) --- */
  function estimateRenderCost(job) {
    job = job || {};
    var format = (job.format || "png").toLowerCase();
    if (format === "pdf") return Math.max(1, job.pages || 1); /* 1 crédit / page */
    if (format === "mp4" || format === "webm" || format === "gif" || format === "mov" || format === "mkv")
      return Math.max(1, Math.ceil(job.seconds || 1)); /* 1 crédit / seconde */
    return 1; /* png, jpg, webp : 1 crédit par image */
  }

  function estimateAiVideoCost(opts) {
    opts = opts || {};
    var seconds = Math.max(3, Math.min(15, opts.seconds || 5)); /* plafond modèle : 15 s */
    var perSecond = opts.fullHd ? AI_COST.videoFullHdPerSecond
      : opts.twoK ? AI_COST.video2kPerSecond : AI_COST.videoHdPerSecond;
    return { seconds: seconds, aiCredits: seconds * perSecond, perSecond: perSecond };
  }

  /* --- Garde du budget plan gratuit (compteur local, en attendant le serveur) --- */
  function FreeBudget(state) {
    state = state || {};
    this.renderUsed = state.renderUsed || 0;
    this.aiUsed = state.aiUsed || 0;
  }
  FreeBudget.prototype.renderRemaining = function () {
    return Math.max(0, FREE_PLAN.renderCreditsPerMonth - this.renderUsed);
  };
  FreeBudget.prototype.aiRemaining = function () {
    return Math.max(0, FREE_PLAN.aiCreditsOneTime - this.aiUsed);
  };
  FreeBudget.prototype.canSpendRender = function (credits) {
    return credits <= this.renderRemaining();
  };
  FreeBudget.prototype.canSpendAi = function (credits) {
    return credits <= this.aiRemaining();
  };
  FreeBudget.prototype.spendRender = function (credits) { this.renderUsed += credits; return this; };
  FreeBudget.prototype.spendAi = function (credits) { this.aiUsed += credits; return this; };
  FreeBudget.prototype.toJSON = function () {
    return { renderUsed: this.renderUsed, aiUsed: this.aiUsed,
      renderRemaining: this.renderRemaining(), aiRemaining: this.aiRemaining() };
  };

  /* --- Erreurs Orshot -> message clair FR/EN (docs /docs/error-reference) --- */
  var ERROR_MESSAGES = {
    "ai-video-not-on-plan": { fr: "Vidéo IA non incluse dans le plan gratuit — passez au plan Launch (39 $/mois).", en: "AI video is not included in the free plan — upgrade to Launch ($39/mo)." },
    "ai-speech-not-on-plan": { fr: "Voix parlée non incluse dans le plan gratuit.", en: "Speech is not included in the free plan." },
    "ai-credits-insufficient": { fr: "Crédits IA insuffisants (50 crédits, une seule fois, sur le plan gratuit).", en: "Not enough AI credits (50 credits, one-time, on the free plan)." },
    "ai-daily-cap": { fr: "Plafond quotidien de génération IA atteint — réessayez après minuit UTC.", en: "Daily AI generation cap reached — retry after midnight UTC." },
    "ai-speech-consent-required": { fr: "La voix parlée exige consent: true.", en: "Speech requires consent: true." },
    "credits-exhausted": { fr: "Crédits de rendu épuisés (100/mois sur le plan gratuit) — attendez la recharge mensuelle.", en: "Render credits exhausted (100/month on the free plan) — wait for the monthly refill." }
  };
  function mapError(code, lang) {
    var m = ERROR_MESSAGES[code];
    if (!m) return { fr: "Erreur Orshot : " + code, en: "Orshot error: " + code };
    return { fr: m.fr, en: m.en, message: lang === "en" ? m.en : m.fr };
  }

  /* --- Appels REST (fetch injectable pour les tests ; clé jamais en dur) --- */
  function createClient(opts) {
    opts = opts || {};
    var apiKey = opts.apiKey || (typeof process !== "undefined" && process.env ? process.env.ORSHOT_API_KEY : null);
    var fetchFn = opts.fetch || (typeof fetch !== "undefined" ? fetch : null);
    if (!fetchFn) throw new Error("OrshotClient: aucun fetch disponible (navigateur ou Node 18+ requis).");
    function headers() {
      if (!apiKey) throw new Error("OrshotClient: clé API manquante — créez un compte Orshot (gratuit) et mettez la clé dans ORSHOT_API_KEY / les secrets du Worker. Aucune clé n'est stockée dans le code.");
      return { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" };
    }
    async function call(path, method, body) {
      var res = await fetchFn(BASE + path, {
        method: method || "GET",
        headers: headers(),
        body: body ? JSON.stringify(body) : undefined
      });
      var data = null;
      try { data = await res.json(); } catch (e) { /* réponse vide */ }
      if (!res.ok) {
        var code = (data && (data.code || (data.error && data.error.code))) || ("http-" + res.status);
        var err = new Error("Orshot " + res.status + " " + code);
        err.code = code; err.status = res.status; err.data = data;
        throw err;
      }
      return data;
    }
    return {
      /* GET /v1/me — plan, crédits utilisés/restants (render + IA). */
      getAccount: function () { return call("/me", "GET"); },
      /* GET /v1/ai/presets — rôles et looks vidéo IA. */
      getAiPresets: function () { return call("/ai/presets", "GET"); },
      /* POST /v1/ai/video/estimate — coût avant de dépenser, ne génère rien. */
      estimateAiVideo: function (body) { return call("/ai/video/estimate", "POST", body); },
      /* POST /v1/ai/video — BLOQUÉ sur le plan gratuit (ai-video-not-on-plan).
         Le garde-fou est ici : on ne dépense jamais un appel voué à échouer. */
      aiVideo: async function (body, plan) {
        if ((plan || "free") === "free") {
          var err = new Error("ai-video-not-on-plan");
          err.code = "ai-video-not-on-plan"; err.blockedByPlan = true;
          throw err;
        }
        return call("/ai/video", "POST", body);
      },
      /* POST /v1/studio/render — rendu d'un modèle (image, PDF, vidéo de modèle).
         body : { templateId, modifications, response: { format, type, mode } } */
      renderTemplate: function (body) { return call("/studio/render", "POST", body); },
      /* GET /v1/studio/render-jobs/<id> — suivi d'un rendu / d'un clip IA. */
      getRenderJob: function (jobId) { return call("/studio/render-jobs/" + encodeURIComponent(jobId), "GET"); },
      /* Polling simple d'un job jusqu'à finished=true (délai max ~120 s). */
      pollJob: async function (jobId, opts) {
        opts = opts || {};
        var tries = opts.tries || 24, delayMs = opts.delayMs || 5000;
        for (var i = 0; i < tries; i++) {
          var job = await this.getRenderJob(jobId);
          if (job && job.finished) return job;
          if (job && job.status === "failed") throw new Error("Orshot job failed: " + jobId);
          await new Promise(function (r) { setTimeout(r, delayMs); });
        }
        throw new Error("Orshot job timeout: " + jobId);
      }
    };
  }

  return {
    BASE: BASE, MCP_URL: MCP_URL, FREE_PLAN: FREE_PLAN, AI_COST: AI_COST,
    estimateRenderCost: estimateRenderCost, estimateAiVideoCost: estimateAiVideoCost,
    FreeBudget: FreeBudget, mapError: mapError, createClient: createClient
  };
});
