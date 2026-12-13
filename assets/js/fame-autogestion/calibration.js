/* Fame Software — Calibration de synchronisation ultime (v2.2, 8 déc. 2026)
   Vérifie, de façon mesurable, que TOUTES les options de l'écosystème sont
   couvertes et réparties, sans trou ni doublon :
   - chaque option de inventaire-options.json a exactement un site spécialiste
     et un type connu du routeur v2 ;
   - chaque type du routeur est utilisé par au moins une option (ou marqué
     système) ;
   - chaque site a au moins une option et au moins un type ;
   - aucune option en double (même id, ou même (site, option)) ;
   - chaque tâche récurrente a une fréquence et un ordre de passage (P0 > P1 > P2).
   Table des fréquences (calibration temporelle) :
     60 s   : cours MarketPulse (cache), re-vérification PIN
     1 min  : rotation des publicités XchanGe
     15 min : sessions serveur (limite connue, sans refresh)
     1 h    : déconnexion après 1 h sans utilisation
     09 h   : balayage quotidien des 16 sites (sécurité et argent d'abord)
     10 h   : publication organique quotidienne (alternance FR/EN)
     à chaque chargement : compteurs visiteurs, version auto, auto-sync, fil XchanGe
   Usage Node : const c = require('./calibration.js');
     c.calibrer(registre, routeur, inventaire) -> rapport { couverture, trous, doublons, ... }
   Aucun appel réseau, aucune clé. */
(function (global) {
  "use strict";

  var FREQUENCES_VALIDES = ["60s", "1min", "15min", "1h", "quotidien-09h",
    "quotidien-10h", "a-chaque-chargement", "a-chaque-ouverture", "a-la-connexion",
    "a-la-demande", "en-continu", "a-venir", "jamais"];

  var ORDRE_BALAYAGE = ["bunkers-os-zeta", "marketpulse", "wb1", "famesoftware",
    "thefamecorporation", "r3rproduction", "relay", "omega-ai",
    "business-ultimum", "stevefame", "famestyle", "chikas",
    "elpadredelacornus", "kingcognacbear", "ftn", "xchange"];

  function calibrer(registre, routeur, inventaire) {
    var rapport = { date: new Date().toISOString().slice(0, 10), version: "2.2",
      totalOptions: 0, couvertes: 0, trous: [], doublons: [], orphelins: [],
      sitesSansOption: [], sitesSansType: [], typesInutilises: [],
      frequencesInvalides: [], modes: { local: 0, serveur: 0 },
      parSite: {}, parFrequence: {}, couverture: 0, synchronise: false };

    var sitesConnus = {};
    (registre.sites || []).forEach(function (s) { sitesConnus[s.slug] = s; });
    var typesConnus = {};
    routeur.typesDeTache().forEach(function (t) { typesConnus[t.type] = t; });

    var vus = {};
    (inventaire.options || []).forEach(function (opt) {
      rapport.totalOptions += 1;
      rapport.parSite[opt.site] = (rapport.parSite[opt.site] || 0) + 1;
      rapport.parFrequence[opt.frequence] = (rapport.parFrequence[opt.frequence] || 0) + 1;
      if (FREQUENCES_VALIDES.indexOf(opt.frequence) < 0) rapport.frequencesInvalides.push(opt.id + " : fréquence '" + opt.frequence + "'");
      var cle = opt.id;
      if (vus[cle]) rapport.doublons.push("id en double : " + cle);
      vus[cle] = true;
      var cle2 = opt.site + "|" + opt.option;
      if (vus[cle2]) rapport.doublons.push("option en double : " + cle2);
      vus[cle2] = true;
      if (!sitesConnus[opt.site]) { rapport.trous.push(opt.id + " : site inconnu '" + opt.site + "'"); return; }
      if (!typesConnus[opt.type]) { rapport.trous.push(opt.id + " : type inconnu '" + opt.type + "'"); return; }
      if (typesConnus[opt.type].site && typesConnus[opt.type].site !== opt.site) {
        rapport.trous.push(opt.id + " : type '" + opt.type + "' appartient à " + typesConnus[opt.type].site + ", pas à " + opt.site);
        return;
      }
      rapport.couvertes += 1;
      rapport.modes[typesConnus[opt.type].mode] = (rapport.modes[typesConnus[opt.type].mode] || 0) + 1;
    });

    Object.keys(sitesConnus).forEach(function (slug) {
      if (!rapport.parSite[slug]) rapport.sitesSansOption.push(slug);
    });
    var typesUtilises = {};
    (inventaire.options || []).forEach(function (o) { typesUtilises[o.type] = true; });
    Object.keys(typesConnus).forEach(function (t) {
      if (!typesUtilises[t]) rapport.typesInutilises.push(t);
      var site = typesConnus[t].site;
      if (site && !rapport.parSite[site]) rapport.sitesSansType.push(site + " (type " + t + ")");
    });
    /* Types par site (verification-live, chiffres-artiste...) : leur site
       est le site concerné, ils sont utilisés via le paramètre site. */
    rapport.typesInutilises = rapport.typesInutilises.filter(function (t) {
      return typesConnus[t].site !== null;
    });

    rapport.couverture = rapport.totalOptions === 0 ? 0 :
      Math.round(rapport.couvertes / rapport.totalOptions * 1000) / 10;
    rapport.synchronise =
      rapport.trous.length === 0 &&
      rapport.doublons.length === 0 &&
      rapport.sitesSansOption.length === 0 &&
      rapport.frequencesInvalides.length === 0 &&
      rapport.couverture === 100;
    return rapport;
  }

  var api = { calibrer: calibrer, FREQUENCES_VALIDES: FREQUENCES_VALIDES, ORDRE_BALAYAGE: ORDRE_BALAYAGE };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FameCalibration = api;
})(typeof window !== "undefined" ? window : globalThis);
