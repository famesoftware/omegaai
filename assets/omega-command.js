/* Commande créateur ultra-simplifiée OMEGA AI (v1.3.64, Steve 21:37).
   Fonctions pures, sans DOM ni fetch : routage côté client seulement.
   Le serveur décide (classifieur de référence dans src/index.js) ; ce
   fichier ne fait que dire si le message ressemble à une commande
   créateur (« cherche X », « connecte-toi à Y ») pour l'envoyer à
   POST /api/omega/command au lieu de /api/omega/ask. Sur 401/403, le
   chat repli vers askServer. Jamais de mot de passe ni de PIN ici.
   Règle de non-détournement : les routes existantes (navigateurs Bunkers
   « ouvre Relay », image, voix, marchés, état) ne sont pas interceptées —
   « ouvre <site> » reste un onglet Bunkers, « cherche une image » reste
   la route image. Seuls partent vers /api/omega/command : une connexion
   (« connecte-toi »), une recherche hors média/marchés/voix, une URL. */
(function () {
  "use strict";
  function stripAccents(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  function isCommandText(text) {
    var flat = stripAccents(String(text || "").toLowerCase()).trim();
    if (!flat) return false;
    var hasUrl = /https?:\/\/\S+/.test(flat);
    // Connexion : toujours une commande (aucune route existante).
    var hasConnectVerb = flat.indexOf("connecte") !== -1 ||
      /\b(connect|connexion|ouvre (ma )?session|identifie|log ?in|log ?ue)\b/.test(flat);
    if (hasConnectVerb) return true;
    // Recherche : hors média / marchés / voix (routes existantes gardées).
    var hasResearchVerb = /\b(cherch|recherch|trouv|renseign|google)\w*\b/.test(flat);
    if (hasResearchVerb) {
      if (/\b(image|photo|dessine|video|voix|mp3|chante|ecoute|marche|cours|bitcoin|bourse|ndax|crypto|action|prix du|taux)\b/.test(flat)) return false;
      return true;
    }
    // URL nue ou « ouvre <URL> » : lecture de la page par les navigateurs.
    if (hasUrl) return true;
    return false;
  }
  function isYes(text) {
    var flat = stripAccents(String(text || "").toLowerCase()).trim();
    return flat === "oui" || flat === "oui c'est bon" || flat === "oui cest bon" ||
      flat === "oui vas-y" || flat === "oui vasy" || flat === "oui je continue" ||
      flat === "oui continue" || flat === "d'accord" || flat === "daccord" || flat === "ok";
  }
  function isNo(text) {
    var flat = stripAccents(String(text || "").toLowerCase()).trim();
    return flat === "non" || flat === "non merci" || flat === "pas maintenant" ||
      flat === "laisse tomber" || flat === "annule" || flat === "annuler" || flat === "stop";
  }
  window.OmegaCommand = {
    isCommandText: isCommandText,
    isYes: isYes,
    isNo: isNo,
    version: "1.3.64"
  };
})();
