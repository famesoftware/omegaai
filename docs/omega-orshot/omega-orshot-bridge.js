/* Pont OMEGA AI -> Orshot (plan gratuit).
   Fait le lien entre les types de génération d'OMEGA AI
   (specs/omega-ai-generation-mp3-jpg-mp4.md : génération 0/4, routes /api/omega/generate
   en 404) et ce qu'Orshot sait vraiment faire sur son plan gratuit.

   COUVERT par Orshot (plan gratuit, 0 $) :
   - image  : JPG/PNG/WebP rendu depuis un modèle (1 crédit de rendu) ; image IA
              via `.prompt` sur une couche image (2 crédits IA + 1 crédit de rendu).
              50 crédits IA au total, une seule fois : ~25 images IA maximum, à vie.
   - pdf    : PDF rendu depuis un modèle multi-pages (1 crédit / page).
   - video-template : vidéo assemblée depuis un modèle (1 crédit / seconde, max 30 s).
              Ce n'est PAS de la vidéo IA générative : ce sont des animations /
              transitions du modèle, avec images et textes fournis.

   BLOQUÉ — Orshot ne le fait pas, quel que soit le plan :
   - song (MP3 chanson) : Orshot ne génère pas de musique. Reste Suno / ElevenLabs.
   - master (hyper-mastering) : Orshot ne masterise pas l'audio. Reste RoEx Tonn.

   BLOQUÉ sur le plan gratuit, débloqué au plan Launch (39 $/mois, 300 crédits IA/mois) :
   - video-ai (texte -> vidéo, image -> vidéo, photo parlante) : `ai-video-not-on-plan`.
   - voiceover / photo parlante (speech) : `ai-speech-not-on-plan`.

   Statuts renvoyés (mêmes conventions que autogestion-omega-16/file-taches.js) :
   { statut: "fait" | "bloque", ... } — jamais de simulation, jamais de faux fichier.
   La clé API ne passe JAMAIS par le navigateur : ce pont est appelé par le Worker
   (Kit1), qui détient ORSHOT_API_KEY en secret. Côté navigateur, seules les
   estimations de coût et les gardes de budget tournent (sans clé).
*/
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./orshot-client.js"));
  else root.OmegaOrshotBridge = factory(root.OrshotClient);
})(typeof self !== "undefined" ? self : this, function (OrshotClient) {
  "use strict";

  var BLOCKED = {
    song: { code: "orshot-no-music", fr: "BLOQUÉ — Orshot ne génère pas de musique / chanson MP3. Fournisseur à brancher : Suno via agrégateur ou ElevenLabs Music.", en: "BLOCKED — Orshot does not generate music / MP3 songs. Provider needed: Suno via aggregator or ElevenLabs Music." },
    master: { code: "orshot-no-mastering", fr: "BLOQUÉ — Orshot ne fait pas de hyper-mastering audio. Fournisseur à brancher : RoEx Tonn (ou chaîne FFmpeg maison).", en: "BLOCKED — Orshot does not do audio hyper-mastering. Provider needed: RoEx Tonn (or a home FFmpeg chain)." },
    "video-ai": { code: "ai-video-not-on-plan", fr: "BLOQUÉ — Vidéo IA non incluse dans le plan gratuit Orshot (texte -> vidéo, image -> vidéo, photo parlante). Déblocage : plan Launch 39 $/mois (300 crédits IA/mois, ~100 s de vidéo IA HD).", en: "BLOCKED — AI video is not included in the Orshot free plan. Unlock: Launch plan $39/mo (300 AI credits/mo, ~100s of HD AI video)." },
    voiceover: { code: "ai-speech-not-on-plan", fr: "BLOQUÉ — Voix parlée non incluse dans le plan gratuit Orshot. Déblocage : plan Launch 39 $/mois.", en: "BLOCKED — Speech is not included in the Orshot free plan. Unlock: Launch plan $39/mo." }
  };

  /* Estimation du coût d'une demande OMEGA, sans clé ni appel réseau. */
  function estimer(demande) {
    demande = demande || {};
    var type = demande.type;
    if (type === "image") {
      var ai = !!demande.aiImage;
      return { type: type, renderCredits: 1, aiCredits: ai ? 2 : 0,
        couvertGratuit: true, note: ai ? "Image IA : 2 crédits IA (sur 50, une seule fois) + 1 crédit de rendu." : "Image de modèle : 1 crédit de rendu." };
    }
    if (type === "pdf") {
      var pages = Math.max(1, demande.pages || 1);
      return { type: type, renderCredits: pages, aiCredits: 0, couvertGratuit: true,
        note: pages + " page(s) PDF : " + pages + " crédit(s) de rendu." };
    }
    if (type === "video-template") {
      var seconds = Math.max(1, Math.min(30, demande.seconds || 10)); /* max 30 s gratuit */
      return { type: type, renderCredits: seconds, aiCredits: 0, couvertGratuit: true,
        note: "Vidéo de modèle : " + seconds + " s = " + seconds + " crédits de rendu (max 30 s sur le plan gratuit)." };
    }
    var b = BLOCKED[type] || BLOCKED["video-ai"];
    return { type: type, renderCredits: 0, aiCredits: 0, couvertGratuit: false,
      bloque: true, code: b.code, messageFr: b.fr, messageEn: b.en };
  }

  /* Vérifie le budget gratuit avant tout appel (100 rendus/mois + 50 IA une fois). */
  function verifierBudget(estimation, budget) {
    if (estimation.bloque) return { ok: false, raison: estimation.code };
    if (budget) {
      if (!budget.canSpendRender(estimation.renderCredits))
        return { ok: false, raison: "credits-exhausted", detail: "Crédits de rendu épuisés : " + budget.renderRemaining() + " restant(s) sur 100/mois." };
      if (estimation.aiCredits && !budget.canSpendAi(estimation.aiCredits))
        return { ok: false, raison: "ai-credits-insufficient", detail: "Crédits IA insuffisants : " + budget.aiRemaining() + " restant(s) sur 50 (une seule fois)." };
    }
    return { ok: true };
  }

  /* Construit le corps POST /v1/studio/render pour une demande couverte.
     templateId : créé dans Orshot Studio par Steve (voir templates-a-creer.md).
     Aucun templateId n'est inventé ici : sans templateId, la demande est bloquée. */
  function construireRender(demande) {
    if (!demande.templateId) {
      return { bloque: true, code: "orshot-no-template",
        fr: "BLOQUÉ — Aucun modèle Orshot (templateId) pour ce type. Steve doit créer le modèle dans Orshot Studio (voir templates-a-creer.md).",
        en: "BLOCKED — No Orshot template (templateId) for this type. Steve must create the template in Orshot Studio (see templates-a-creer.md)." };
    }
    var format = demande.type === "pdf" ? "pdf"
      : demande.type === "video-template" ? "mp4" : (demande.format || "jpg");
    var modifications = Object.assign({}, demande.modifications || {});
    if (demande.type === "image" && demande.aiImage && demande.prompt) {
      /* Image IA : .prompt sur la couche image (docs Orshot, image generation API). */
      modifications[(demande.imageLayerId || "hero_image") + ".prompt"] = demande.prompt;
      if (demande.promptFallback) modifications[demande.imageLayerId || "hero_image"] = demande.promptFallback;
    }
    if (demande.type === "image" && demande.prompt && !demande.aiImage) {
      modifications[(demande.textLayerId || "titre") + ".prompt"] = demande.prompt;
    }
    return { templateId: demande.templateId, modifications: modifications,
      response: { format: format, type: "url", mode: demande.async === false ? "sync" : "async" } };
  }

  /* Point d'entrée côté serveur (Worker) : rend ou bloque, avec journal du coût. */
  async function executer(client, demande, budget) {
    var estimation = estimer(demande);
    if (estimation.bloque) return { statut: "bloque", type: demande.type, code: estimation.code, messageFr: estimation.messageFr, messageEn: estimation.messageEn };
    var check = verifierBudget(estimation, budget);
    if (!check.ok) return { statut: "bloque", type: demande.type, code: check.raison, messageFr: check.detail || check.raison, messageEn: check.raison };
    var render = construireRender(demande);
    if (render.bloque) return { statut: "bloque", type: demande.type, code: render.code, messageFr: render.fr, messageEn: render.en };
    var result = await client.renderTemplate(render);
    if (budget) { budget.spendRender(estimation.renderCredits); if (estimation.aiCredits) budget.spendAi(estimation.aiCredits); }
    return { statut: "fait", type: demande.type, coutRendu: estimation.renderCredits,
      coutIa: estimation.aiCredits, resultat: result, budgetRestant: budget ? budget.toJSON() : null };
  }

  return { estimer: estimer, verifierBudget: verifierBudget, construireRender: construireRender,
    executer: executer, BLOCKED: BLOCKED };
});
