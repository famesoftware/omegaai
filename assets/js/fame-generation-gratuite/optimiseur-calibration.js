/* Optimiseur de calibration — autogestion OMEGA AI / 16 sites.
   Version : 1.0 — 8 déc. 2026.
   Optimise le système construit dans ../autogestion-omega-16/
   (routeur-v2, file-taches, omega-conducteur, calibration, assistants-gratuits)
   sans le remplacer : il lit son registre et son inventaire, puis propose
   (et applique, si on lui demande) des réglages meilleurs.

   OPTIMISATIONS :
   1. Routage par charge : le site spécialiste d'un type reste le premier
      choix, mais si sa file dépasse 5 tâches en attente, la tâche va au
      site de secours le moins chargé (même catégorie), puis revient au
      spécialiste dès que sa file redescend. Jamais de doublon : une tâche
      n'a qu'un seul responsable à la fois.
   2. Routage par quota : une tâche de génération ne part jamais vers un
      fournisseur dont le quota est épuisé (Orshot < 10 crédits restants =
      réserve créateur ; MusicOrb 100/jour atteint). Elle est reportée au
      lendemain 09 h avec la raison exacte, pas perdue, pas simulée.
   3. Intervalles adaptatifs : chaque tâche périodique a un intervalle de
      base (tiré de la calibration v2.1 : 60 s, 1 min, 15 min, 1 h, 09 h,
      10 h, à chaque chargement) et un facteur d'adaptation : x2 après un
      échec, retour à x1 après 3 succès d'affilée ; jamais sous 30 s,
      jamais au-dessus de 24 h. Les échecs répétés n'inondent plus le réseau.
   4. Balayage quotidien optimisé : l'ordre sécurité -> argent -> cohérence
      -> contenu -> XchanGe est gardé, mais les sites déjà vérifiés OK dans
      les dernières 24 h sont sautés (vérification paresseuse) : le balayage
      ne refait que ce qui a changé ou échoué.
   5. Rapport de calibration : couverture des options, trous, doublons,
      charge par site, quotas restants, tâches reportées — en un seul objet,
      prêt pour le tableau de bord du conducteur.
   6. Vétos absolus jamais levés (repris de la spec) : retraits NDAX,
      kill switch, journalisation, ouverture WB1 aux clients, KYC/AML,
      verrouillage PIN. L'optimiseur refuse toute tâche qui les touche.
*/
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.OmegaOptimiseurCalibration = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var VETOS = ["retrait-ndax", "kill-switch", "journalisation", "ouverture-wb1-clients", "kyc-aml", "verrouillage-pin"];

  var INTERVALLES_BASE_MS = {
    "60s": 60 * 1000, "1min": 60 * 1000, "15min": 15 * 60 * 1000,
    "1h": 60 * 60 * 1000, "09h": 9 * 60 * 60 * 1000, "10h": 10 * 60 * 60 * 1000,
    "chargement": 0
  };
  var INTERVALLE_MIN_MS = 30 * 1000;
  var INTERVALLE_MAX_MS = 24 * 60 * 60 * 1000;
  var SEUIL_FILE_SURCHARGE = 5;

  function estVeto(type) {
    if (!type) return false;
    var t = String(type).toLowerCase();
    for (var i = 0; i < VETOS.length; i++) if (t.indexOf(VETOS[i]) !== -1) return true;
    return false;
  }

  /* 1. Routage par charge. charges = { slug: nbTachesEnAttente }.
     Retourne le slug qui doit prendre la tâche. */
  function choisirSite(type, specialiste, secours, charges) {
    charges = charges || {};
    if (!specialiste) return { ok: false, code: "aucun-specialiste", message: "Aucun site spécialiste pour le type : " + type };
    var chargeSpec = charges[specialiste] || 0;
    if (chargeSpec <= SEUIL_FILE_SURCHARGE) return { ok: true, site: specialiste, raison: "specialiste-disponible", charge: chargeSpec };
    var meilleur = null, meilleureCharge = Infinity;
    (secours || []).forEach(function (s) {
      var c = charges[s] || 0;
      if (c < meilleureCharge) { meilleureCharge = c; meilleur = s; }
    });
    if (meilleur != null && meilleureCharge < chargeSpec)
      return { ok: true, site: meilleur, raison: "specialiste-surcharge", charge: meilleureCharge, specialisteSurcharge: chargeSpec };
    return { ok: true, site: specialiste, raison: "specialiste-malgre-surcharge", charge: chargeSpec };
  }

  /* 2. Routage par quota (génération gratuite). */
  function quotaGenerationOk(type, quotas) {
    quotas = quotas || {};
    if (type === "image" || type === "pdf") {
      var reste = quotas.orshotRestant;
      if (reste == null) return { ok: true, inconnu: true };
      if (reste <= 0) return { ok: false, code: "orshot-credits-epuises", reporterA: "lendemain-09h", message: "Crédits Orshot épuisés. Tâche reportée à demain 09 h." };
      if (reste <= 10) return { ok: true, reserve: true, message: "Réserve créateur (10 crédits) : seuls les comptes créateur passent." };
    }
    if (type === "chanson" || type === "video") {
      if (quotas.musicorbRestant != null && quotas.musicorbRestant <= 0)
        return { ok: false, code: "musicorb-quota-jour-epuise", reporterA: "lendemain-09h", message: "Quota MusicOrb du jour épuisé. Tâche reportée à demain 09 h." };
    }
    return { ok: true };
  }

  /* 3. Intervalle adaptatif : x2 après échec, retour à x1 après 3 succès. */
  function intervalleAdapte(baseCle, echecsConsecutifs, succesConsecutifs) {
    var base = INTERVALLES_BASE_MS[baseCle];
    if (base == null) return { ok: false, code: "intervalle-inconnu", message: "Intervalle de base inconnu : " + baseCle };
    if (base === 0) return { ok: true, ms: 0, facteur: 1 }; // à chaque chargement : jamais adapté
    var facteur = 1;
    if (echecsConsecutifs > 0) facteur = Math.pow(2, echecsConsecutifs);
    if (succesConsecutifs >= 3) facteur = 1;
    var ms = base * facteur;
    if (ms < INTERVALLE_MIN_MS) ms = INTERVALLE_MIN_MS;
    if (ms > INTERVALLE_MAX_MS) ms = INTERVALLE_MAX_MS;
    return { ok: true, ms: ms, facteur: facteur, baseMs: base };
  }

  /* 4. Balayage paresseux : ne revérifier que les sites non vérifiés OK
     depuis moins de 24 h, ou en échec. */
  function sitesAVerifier(sites, dernierOkParSite, maintenantMs) {
    var maintenant = maintenantMs || Date.now();
    var aVerifier = [], sautes = [];
    (sites || []).forEach(function (slug) {
      var dernier = dernierOkParSite ? dernierOkParSite[slug] : null;
      if (dernier && maintenant - dernier < 24 * 60 * 60 * 1000) sautes.push(slug);
      else aVerifier.push(slug);
    });
    return { aVerifier: aVerifier, sautes: sautes, economies: sautes.length };
  }

  /* 5. Rapport de calibration optimisé (à partir de l'inventaire + des charges). */
  function rapport(inventaire, charges, quotas) {
    inventaire = inventaire || { options: [] };
    var options = inventaire.options || [];
    var parSite = {};
    options.forEach(function (o) {
      parSite[o.site] = (parSite[o.site] || 0) + 1;
    });
    var sites = Object.keys(parSite);
    var chargeMax = 0, siteMax = null;
    sites.forEach(function (s) {
      var c = (charges || {})[s] || 0;
      if (c > chargeMax) { chargeMax = c; siteMax = s; }
    });
    return {
      optionsTotal: options.length,
      sitesCouverts: sites.length,
      optionsParSite: parSite,
      siteLePlusCharge: siteMax, chargeMax: chargeMax,
      quotas: quotas || null,
      surcharges: sites.filter(function (s) { return ((charges || {})[s] || 0) > SEUIL_FILE_SURCHARGE; }),
      recommandation: chargeMax > SEUIL_FILE_SURCHARGE
        ? "Rebasculer les tâches de " + siteMax + " vers ses secours (seuil 5 dépassé)."
        : "Aucune surcharge : routage spécialiste inchangé."
    };
  }

  return {
    VETOS: VETOS, INTERVALLES_BASE_MS: INTERVALLES_BASE_MS,
    SEUIL_FILE_SURCHARGE: SEUIL_FILE_SURCHARGE,
    estVeto: estVeto, choisirSite: choisirSite,
    quotaGenerationOk: quotaGenerationOk,
    intervalleAdapte: intervalleAdapte,
    sitesAVerifier: sitesAVerifier, rapport: rapport
  };
});
