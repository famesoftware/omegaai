/* OMEGA AI -> Canva : pont entre la console OMEGA AI et le compte Canva
   personnel de Steve (via le client canva-client.js).
   - Aucune simulation : sans compte connecté, chaque action renvoie
     { bloque: true, code: "canva-not-connected" }.
   - OMEGA AI guide, prépare et suit les designs ; la création / modification
     / export passe par l'API REST Canva côté serveur (Worker), jamais par le
     navigateur (les jetons ne quittent jamais le serveur).
   - Règle de Steve (7 déc. 2026) : le panneau de création OMEGA AI a été
     retiré à sa demande. Ce pont ne réintroduit AUCUNE interface : il prépare
     les appels serveur et les boutons à brancher uniquement sur nouvelle
     consigne de Steve.
*/
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.OmegaCanvaBridge = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function blocked(code, messageFr, messageEn) {
    return { bloque: true, code: code, messageFr: messageFr, messageEn: messageEn };
  }

  /* Statut de la connexion Canva dans OMEGA AI.
     connected=false -> tout le reste est bloqué, avec le message exact. */
  function status(connected, profile) {
    if (!connected) return {
      bloque: false, connected: false,
      messageFr: "Compte Canva non connecté à OMEGA AI.",
      messageEn: "Canva account not connected to OMEGA AI.",
      actionFr: "Autoriser le compte Canva personnel de Steve.",
      actionEn: "Authorize Steve's personal Canva account."
    };
    return {
      bloque: false, connected: true, profile: profile || null,
      messageFr: "Compte Canva connecté à OMEGA AI.",
      messageEn: "Canva account connected to OMEGA AI."
    };
  }

  /* Prépare une création de design depuis une demande OMEGA AI.
     Types acceptés : post, poster, flyer, presentation, document, infographic.
     Le titre et le texte viennent de la demande de l'utilisateur ; rien
     n'est inventé si la demande ne le fournit pas (titre vide = "Sans titre",
     jamais de faux contenu). */
  function preparerCreation(connected, opts) {
    if (!connected) return blocked("canva-not-connected",
      "Compte Canva non connecté à OMEGA AI — autoriser le compte d'abord.",
      "Canva account not connected to OMEGA AI — authorize the account first.");
    opts = opts || {};
    var types = { post: "post", poster: "poster", flyer: "flyer", presentation: "presentation", document: "document", infographic: "infographic" };
    var type = types[opts.type] || null;
    if (!type) return blocked("canva-bad-type",
      "Type de design inconnu : " + (opts.type || "(vide)") + " (post, poster, flyer, presentation, document, infographic).",
      "Unknown design type: " + (opts.type || "(empty)") + " (post, poster, flyer, presentation, document, infographic).");
    return {
      bloque: false,
      action: "create-design",
      designType: "preset", designTypeName: type,
      title: opts.title || "Sans titre",
      brief: opts.brief || "",
      messageFr: "Design " + type + " prêt à créer dans Canva.",
      messageEn: "Design " + type + " ready to create in Canva."
    };
  }

  /* Prépare un export. Formats vérifiés : pdf, jpg, png, gif, pptx, mp4. */
  function preparerExport(connected, designId, format) {
    if (!connected) return blocked("canva-not-connected",
      "Compte Canva non connecté à OMEGA AI — autoriser le compte d'abord.",
      "Canva account not connected to OMEGA AI — authorize the account first.");
    if (!designId) return blocked("canva-no-design-id",
      "Aucun identifiant de design Canva fourni.",
      "No Canva design ID provided.");
    var formats = ["pdf", "jpg", "png", "gif", "pptx", "mp4"];
    if (formats.indexOf(format) === -1) return blocked("canva-bad-export-format",
      "Format d'export inconnu : " + format + " (pdf, jpg, png, gif, pptx, mp4).",
      "Unknown export format: " + format + " (pdf, jpg, png, gif, pptx, mp4).");
    return { bloque: false, action: "export-design", designId: designId, format: format };
  }

  /* Autofill d'un modèle de marque : réservé aux comptes qui disposent de
     modèles de marque. La disponibilité dépend du plan Canva de Steve
     (à confirmer au moment de la connexion : l'API renvoie 403 si le plan
     ne le permet pas). Le pont ne prétend jamais que c'est disponible. */
  function preparerAutofill(connected, brandTemplateId, data) {
    if (!connected) return blocked("canva-not-connected",
      "Compte Canva non connecté à OMEGA AI — autoriser le compte d'abord.",
      "Canva account not connected to OMEGA AI — authorize the account first.");
    if (!brandTemplateId) return blocked("canva-no-brand-template",
      "Aucun modèle de marque (brand template) Canva fourni.",
      "No Canva brand template provided.");
    if (!data) return blocked("canva-no-autofill-data",
      "Aucune donnée à injecter dans le modèle de marque.",
      "No data to inject into the brand template.");
    return {
      bloque: false, action: "autofill", brandTemplateId: brandTemplateId, data: data,
      noteFr: "Disponibilité selon le plan Canva du compte (403 si non inclus).",
      noteEn: "Availability depends on the account's Canva plan (403 if not included)."
    };
  }

  /* Ce que Canva NE fait pas pour OMEGA AI (limites honnêtes, dites tel quel) :
     - Canva ne génère pas de chanson MP3, ne fait pas de hyper-mastering audio.
     - La génération d'image IA Canva (Generations API) consomme des crédits
       IA Canva du compte de Steve, selon son plan — OMEGA AI ne la déclenche
       jamais sans le dire et sans vérifier le statut du compte d'abord. */
  function limites() {
    return [
      { type: "song", bloque: true, code: "canva-no-music", messageFr: "Canva ne génère pas de chanson MP3 — reste MusicOrb / Suno.", messageEn: "Canva does not generate MP3 songs — MusicOrb / Suno remain." },
      { type: "master", bloque: true, code: "canva-no-mastering", messageFr: "Canva ne fait pas de hyper-mastering audio — reste Jam Jam.", messageEn: "Canva does not do audio hyper-mastering — Jam Jam remains." }
    ];
  }

  return {
    status: status,
    preparerCreation: preparerCreation,
    preparerExport: preparerExport,
    preparerAutofill: preparerAutofill,
    limites: limites
  };
});
