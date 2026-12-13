/* ==========================================================================
   OMEGA AI — Auto-analyse quotidienne des 16 sites v1.0.0 (8 déc. 2026)
   Lot 2/4 — Travail autonome OMEGA AI : auto-analyse quotidienne,
   stockée sur Drive 100 Go.
   --------------------------------------------------------------------------
   Chaque jour, OMEGA AI analyse seul les 16 sites de l'écosystème :
   statut HTTP, taille, nouveautés (empreinte + taille vs jour précédent),
   doublons de liens, liens cassés suspects, écoutes / visiteurs LOCAUX
   (ce navigateur seulement). Le rapport du jour est stocké sur le Drive
   famesoftwaresupport@gmail.com (100 Go), dossier « OMEGA AI » :
   chemin logique analyses/AAAA-MM-JJ.md + analyses/AAAA-MM-JJ.json,
   regroupés en un seul ZIP compressé (FameZip) quand il est chargé.
   Comparaison au jour précédent : deltas par site + alertes.

   Déclenchement : automatique au démarrage (si pas déjà fait aujourd'hui)
   + toutes les 24 h si la page reste ouverte, et bouton
   « Analyser maintenant » (attribut data-omega-auto-analyse, ou
   window.OmegaAutoAnalyse.analyserMaintenant()).

   Modules réutilisés (chargés avant celui-ci dans index.html) :
   - omega-drive.js v1.4.0 (window.OmegaDrive) : OAuth GIS, portée
     drive.file seulement, jeton en mémoire seulement, dossier « OMEGA AI ».
   - fame-zip.js v1.0.0 (window.FameZip) : ZIP côté client.
   - omega-compression.js / fame-cache.js : compression / cache si présents.
   - omega-analyse-minuit.js v1.0.0 : même calcul de minuit à Toronto
     (America/Toronto) et mêmes clés de compteurs locaux.

   Aucun secret dans ce fichier : ni clientId Google, ni jeton, ni mot de
   passe. La connexion Drive doit être faite par Steve, dans le navigateur,
   avec le compte famesoftwaresupport@gmail.com (login_hint, omega-drive.js).

   LIMITES HONNÊTES (lire aussi README.md) :
   - L'analyse tourne dans le NAVIGATEUR, page OMEGA AI ouverte : la vraie
     analyse à minuit, navigateur fermé, exige un cron serveur côté Kit1
     (route GET /api/omega/auto-analyse + Worker cron 00:00 Toronto) —
     toujours absent le 8 déc. 2026. Sans lui, aucun rapport n'est produit
     les jours où personne n'ouvre OMEGA AI.
   - Statut / taille / liens mesurés depuis CE navigateur : un site en 200
     ici peut être en 403 ailleurs (ex. r3rproduction, 403 GitHub App).
   - « Liens cassés » = liens SUSPECTS (vide, #, javascript:) détectés dans
     le HTML : la confirmation (HEAD/GET sur chaque lien) n'est pas faite
     en v1.0.0 — 16 sites x dizaines de liens = trop de requêtes CORS
     bloquées depuis GitHub Pages. Un lien suspect n'est donc pas prouvé
     cassé ; il est signalé pour vérification.
   - Écoutes / visiteurs = compteurs LOCAUX (localStorage de ce navigateur
     et de cette origine) : fame-ecoutes-local-<slug>-v1 et
     fame-visitors-v1. Les totaux multi-navigateurs exigent le serveur.
     Une mesure absente vaut « Non mesuré », jamais 0, jamais inventée.
   - Sous-dossier Drive « analyses/ » : omega-drive.js v1.4.0 n'expose que
     le dossier racine « OMEGA AI » (saveText / uploadZip). En v1.0.0 les
     fichiers partent donc dans « OMEGA AI » avec le nom
     analyses-AAAA-MM-JJ.md / .json / .zip (préfixe, pas vrai sous-dossier).
     Le vrai sous-dossier exige la route Drive v2 côté Kit1.
   - Drive non connecté (route /api/omega/drive/config en 404, Kit1) :
     le rapport est gardé en localStorage seulement, raison
     « drive-non-connecte », rien n'est simulé.
   - Dates « jour seul » (AAAA-MM-JJ, fuseau America/Toronto) : jamais
     passées dans l'encodeur Ultra-Nano (bug codec v1.0.0) — clé de
     rapport seulement, instants en Date / epoch.

   Chargement navigateur :
     <script src="assets/js/fame-zip.js"></script>
     <script src="assets/js/omega-drive.js"></script>
     <script src="assets/js/omega-auto-analyse.js"></script>
   ========================================================================== */
(function () {
  "use strict";

  var VERSION = "1.0.0";
  var FUSEAU = "America/Toronto";
  var DRIVE_ACCOUNT = "famesoftwaresupport@gmail.com";
  var DRIVE_FOLDER = "OMEGA AI";
  var DRIVE_SUBFOLDER = "analyses";
  var INTERVALLE_MS = 24 * 3600 * 1000; /* 24 h */
  var DELAI_FETCH_MS = 15000; /* 15 s max par site */
  var LS_RAPPORT_PREFIXE = "omega-auto-analyse-";
  var LS_DERNIERE = "omega-auto-analyse-derniere-v1";

  /* Les 16 sites — registre autogestion-omega-16/registre-16.json
     (8 déc. 2026). Ordre : 3 portails groupe + Steve Fame, 5 portails
     artistes, 7 applications (OMEGA AI inclus). URLs copiées du registre,
     sans modification (Relay sans / final, comme au registre). */
  var SITES_16 = [
    { slug: "famesoftware", nom: "Fame Software", categorie: "portail",
      url: "https://thefamecorporation.github.io/famesoftware/" },
    { slug: "thefamecorporation", nom: "The Fame Corporation", categorie: "portail",
      url: "https://thefamecorporation.github.io/thefamecorporation/" },
    { slug: "r3rproduction", nom: "R3R Production", categorie: "portail",
      url: "https://thefamecorporation.github.io/r3rproduction/" },
    { slug: "stevefame", nom: "Steve Fame", categorie: "portail",
      url: "https://r3rproduction.github.io/stevefame/" },
    { slug: "famestyle", nom: "Fame Style", categorie: "artiste",
      url: "https://r3rproduction.github.io/famestyle/" },
    { slug: "chikas", nom: "Chikas", categorie: "artiste",
      url: "https://r3rproduction.github.io/chikas/" },
    { slug: "elpadredelacornus", nom: "El-Padré de la Cornus", categorie: "artiste",
      url: "https://r3rproduction.github.io/elpadredelacornus/" },
    { slug: "kingcognacbear", nom: "King Cognac Bear", categorie: "artiste",
      url: "https://r3rproduction.github.io/kingcognacbear/" },
    { slug: "ftn", nom: "F.T.N.", categorie: "artiste",
      url: "https://r3rproduction.github.io/ftn/" },
    { slug: "relay", nom: "Relay", categorie: "application",
      url: "https://thefamecorporation.github.io/relay" },
    { slug: "omega-ai", nom: "OMEGA AI", categorie: "application",
      url: "https://thefamecorporation.github.io/omega-ai" },
    { slug: "marketpulse", nom: "MarketPulse", categorie: "application",
      url: "https://thefamecorporation.github.io/marketpulse/" },
    { slug: "business-ultimum", nom: "Business Ultimum", categorie: "application",
      url: "https://thefamecorporation.github.io/business-ultimum/" },
    { slug: "bunkers-os-zeta", nom: "Bunkers OS Zeta", categorie: "application",
      url: "https://thefamecorporation.github.io/bunkers-os-zeta/" },
    { slug: "wb1", nom: "WB1", categorie: "application",
      url: "https://thefamecorporation.github.io/wb1/" },
    { slug: "xchange", nom: "XchanGe", categorie: "application",
      url: "https://thefamecorporation.github.io/xchange/" }
  ];

  var LIMITES = [
    "Analyse navigateur seulement, page OMEGA AI ouverte : la vraie analyse à minuit, navigateur fermé, exige un cron serveur côté Kit1 (route GET /api/omega/auto-analyse + Worker cron 00:00 Toronto), toujours absent le 8 déc. 2026.",
    "Statut / taille / liens mesurés depuis ce navigateur : un site en 200 ici peut être en 403 ailleurs.",
    "Liens cassés = liens suspects (vide, #, javascript:) détectés dans le HTML, non confirmés par HEAD/GET (CORS depuis GitHub Pages).",
    "Écoutes / visiteurs = compteurs locaux de ce navigateur (fame-ecoutes-local-<slug>-v1, fame-visitors-v1) ; totaux multi-navigateurs exigent le serveur. Mesure absente = « Non mesuré », jamais 0.",
    "Sous-dossier Drive « analyses/ » : en v1.0.0 les fichiers partent dans le dossier « OMEGA AI » avec le préfixe analyses-AAAA-MM-JJ (omega-drive.js v1.4.0 n'expose que la racine) ; le vrai sous-dossier exige la route Drive v2 côté Kit1.",
    "Drive non connecté (route /api/omega/drive/config en 404) : rapport gardé en localStorage seulement, rien n'est simulé."
  ];

  /* --- Dates : minuit à Toronto (même calcul que omega-analyse-minuit.js) --- */
  function partiesToronto(d) {
    var fmt = new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU,
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit",
      minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    var p = {};
    fmt.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return { annee: +p.year, mois: +p.month, jour: +p.day,
      heure: +p.hour, minute: +p.minute, seconde: +p.second };
  }
  function decalageTorontoMs(d) {
    var p = partiesToronto(d);
    var murEnUtc = Date.UTC(p.annee, p.mois - 1, p.jour, p.heure, p.minute, p.seconde);
    return murEnUtc - d.getTime();
  }
  function torontoVersEpoch(annee, mois, jour, heure, minute, seconde) {
    var cible = Date.UTC(annee, mois - 1, jour, heure, minute, seconde);
    var guess = cible;
    for (var i = 0; i < 3; i++) {
      var corr = cible - decalageTorontoMs(new Date(guess));
      if (corr === guess) return corr;
      guess = corr;
    }
    return guess;
  }
  function prochaineMinuitToronto(maintenant) {
    var m = maintenant || new Date();
    var p = partiesToronto(m);
    return new Date(torontoVersEpoch(p.annee, p.mois, p.jour + 1, 0, 0, 0));
  }
  function msJusquaMinuitToronto(maintenant) {
    return prochaineMinuitToronto(maintenant || new Date()).getTime() -
      (maintenant || new Date()).getTime();
  }
  function jourISO(d) {
    var p = partiesToronto(d || new Date());
    function z(n) { return (n < 10 ? "0" : "") + n; }
    return p.annee + "-" + z(p.mois) + "-" + z(p.jour);
  }
  function jourPrecedentISO(dateISO) {
    var parts = String(dateISO || "").split("-");
    if (parts.length !== 3) return null;
    var epoch = torontoVersEpoch(+parts[0], +parts[1], +parts[2], 12, 0, 0) -
      24 * 3600 * 1000;
    return jourISO(new Date(epoch));
  }

  /* --- Noms de fichiers du rapport du jour --- */
  function nomsFichiers(dateISO) {
    var d = dateISO || jourISO(new Date());
    return {
      date: d,
      cheminMd: DRIVE_SUBFOLDER + "/" + d + ".md",
      cheminJson: DRIVE_SUBFOLDER + "/" + d + ".json",
      cheminZip: DRIVE_SUBFOLDER + "/" + d + ".zip",
      /* Noms réels envoyés en v1.0.0 (dossier « OMEGA AI », pas de
         sous-dossier exposé par omega-drive.js) : */
      nomMd: "analyses-" + d + ".md",
      nomJson: "analyses-" + d + ".json",
      nomZip: "analyses-" + d + ".zip"
    };
  }

  /* --- Empreinte FNV-1a (32 bits, hex) : détecte les nouveautés --- */
  function hashTexte(texte) {
    var s = String(texte == null ? "" : texte);
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    var hex = h.toString(16);
    while (hex.length < 8) hex = "0" + hex;
    return hex;
  }
  function tailleOctets(texte) {
    var s = String(texte == null ? "" : texte);
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(s).length;
    return unescape(encodeURIComponent(s)).length;
  }

  /* --- Liens : extraction + classification --- */
  function extraireLiens(html) {
    var liens = [];
    var re = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
    var m;
    while ((m = re.exec(String(html || ""))) !== null) {
      liens.push(m[1] != null ? m[1] : (m[2] != null ? m[2] : m[3]));
    }
    return liens;
  }
  function estSuspect(href) {
    var h = String(href == null ? "" : href).trim();
    if (h === "" || h === "#") return true;
    return /^javascript:/i.test(h);
  }
  function estExterne(href, urlSite) {
    var h = String(href || "").trim();
    if (!/^https?:\/\//i.test(h)) return false;
    try {
      var hote = new URL(h).hostname;
      var site = new URL(urlSite).hostname;
      if (hote === site) return false;
      /* github.io : deux dépôts différents = externe au site. */
      return true;
    } catch (e) { return true; }
  }
  function analyserLiens(liens, urlSite) {
    var vus = {};
    var doublons = [];
    var suspects = [];
    var externes = 0;
    liens.forEach(function (href) {
      var h = String(href == null ? "" : href);
      if (vus[h]) { vus[h]++; } else { vus[h] = 1; }
      if (estSuspect(h)) suspects.push(h);
      if (estExterne(h, urlSite)) externes++;
    });
    Object.keys(vus).forEach(function (h) {
      if (vus[h] > 1) doublons.push({ href: h, occurrences: vus[h] });
    });
    doublons.sort(function (a, b) { return b.occurrences - a.occurrences; });
    return { total: liens.length, uniques: Object.keys(vus).length,
      doublons: doublons, nbDoublons: doublons.length,
      suspects: suspects, nbSuspects: suspects.length,
      externes: externes, internes: liens.length - externes };
  }

  /* --- Analyse d'un site à partir d'une mesure fetch --- */
  function analyserSite(site, mesure) {
    mesure = mesure || {};
    var html = mesure.html || "";
    var statut = (typeof mesure.statut === "number") ? mesure.statut : null;
    var taille = (typeof mesure.tailleOctets === "number")
      ? mesure.tailleOctets : tailleOctets(html);
    var liens = analyserLiens(extraireLiens(html), site.url);
    return { slug: site.slug, nom: site.nom, categorie: site.categorie,
      url: site.url, statut: statut, enLigne: statut === 200,
      tailleOctets: taille, empreinte: hashTexte(html),
      dureeMs: (typeof mesure.dureeMs === "number") ? mesure.dureeMs : null,
      erreur: mesure.erreur || null,
      liensTotal: liens.total, liensUniques: liens.uniques,
      liensExternes: liens.externes, liensInternes: liens.internes,
      doublons: liens.doublons, nbDoublons: liens.nbDoublons,
      liensSuspects: liens.suspects, nbLiensSuspects: liens.nbSuspects,
      ecoutesLocales: null, visiteursLocaux: null };
  }

  /* --- Compteurs locaux (ce navigateur, cette origine) --- */
  function lireCompteursLocaux(store, dateISO) {
    var date = dateISO || jourISO(new Date());
    var get = function (cle) {
      try { return store ? store.getItem(cle) : null; } catch (e) { return null; }
    };
    var ecoutes = {};
    var visiteurs = {};
    SITES_16.forEach(function (site) {
      var cles = ["fame-ecoutes-local-" + site.slug + "-v1"];
      if (site.slug === "elpadredelacornus")
        cles.push("fame-ecoutes-local-el-padre-v1");
      for (var i = 0; i < cles.length; i++) {
        try {
          var brut = get(cles[i]);
          if (!brut) continue;
          var e = JSON.parse(brut);
          if (e && typeof e.total === "number") {
            ecoutes[site.slug] = { total: Math.floor(e.total),
              aujourdhui: (typeof e.aujourdhui === "number") ? e.aujourdhui : null };
            break;
          }
        } catch (err) { /* clé illisible : ignorée */ }
      }
    });
    try {
      var vbrut = get("fame-visitors-v1");
      var v = vbrut ? JSON.parse(vbrut) : null;
      if (v && typeof v === "object") {
        Object.keys(v).forEach(function (slug) {
          var parJour = v[slug] || {};
          var vuesTotales = 0;
          Object.keys(parJour).forEach(function (j) {
            var e = parJour[j] || {};
            if (typeof e.views === "number") vuesTotales += e.views;
          });
          var auj = parJour[date] || null;
          visiteurs[slug] = { vuesTotales: vuesTotales,
            vuesAujourdhui: auj && typeof auj.views === "number" ? auj.views : null,
            visiteurUniqueAujourdhui: !!(auj && auj.unique) };
        });
      }
    } catch (e) { /* clé illisible : ignorée */ }
    return { date: date, ecoutes: ecoutes, visiteurs: visiteurs };
  }
  function grefferCompteursLocaux(resultats, compteurs) {
    resultats.forEach(function (r) {
      if (compteurs.ecoutes[r.slug]) r.ecoutesLocales = compteurs.ecoutes[r.slug];
      if (compteurs.visiteurs[r.slug]) r.visiteursLocaux = compteurs.visiteurs[r.slug];
    });
    return resultats;
  }

  /* --- Comparaison au jour précédent : deltas + alertes --- */
  function comparerRapports(ancien, nouveau) {
    var parSite = [];
    var alertes = [];
    var anciens = {};
    (ancien && ancien.sites || []).forEach(function (s) { anciens[s.slug] = s; });
    (nouveau && nouveau.sites || []).forEach(function (s) {
      var a = anciens[s.slug] || null;
      var d = { slug: s.slug, nom: s.nom, statutAvant: a ? a.statut : null,
        statutApres: s.statut, deltaTailleOctets: a ? s.tailleOctets - a.tailleOctets : null,
        empreinteChangee: a ? (a.empreinte !== s.empreinte) : null,
        deltaLiensSuspects: a ? s.nbLiensSuspects - a.nbLiensSuspects : null,
        deltaDoublons: a ? s.nbDoublons - a.nbDoublons : null,
        deltaEcoutes: null, deltaVisiteurs: null, nouveaute: !a };
      if (a && a.ecoutesLocales && s.ecoutesLocales &&
          typeof a.ecoutesLocales.total === "number" &&
          typeof s.ecoutesLocales.total === "number")
        d.deltaEcoutes = s.ecoutesLocales.total - a.ecoutesLocales.total;
      if (a && a.visiteursLocaux && s.visiteursLocaux &&
          typeof a.visiteursLocaux.vuesTotales === "number" &&
          typeof s.visiteursLocaux.vuesTotales === "number")
        d.deltaVisiteurs = s.visiteursLocaux.vuesTotales - a.visiteursLocaux.vuesTotales;
      parSite.push(d);
      if (a && a.statut === 200 && s.statut !== 200)
        alertes.push({ niveau: "critique", slug: s.slug,
          message: s.nom + " : en ligne hier (200), statut " +
            (s.statut == null ? "injoignable" : s.statut) + " aujourd'hui." });
      if (!a && s.statut !== 200)
        alertes.push({ niveau: "critique", slug: s.slug,
          message: s.nom + " : statut " + (s.statut == null ? "injoignable" : s.statut) +
            " (pas de rapport hier pour comparer)." });
      if (a && s.statut === 200 && a.statut !== 200)
        alertes.push({ niveau: "info", slug: s.slug,
          message: s.nom + " : de nouveau en ligne (200), hier statut " + a.statut + "." });
      if (d.deltaLiensSuspects != null && d.deltaLiensSuspects > 0)
        alertes.push({ niveau: "avertissement", slug: s.slug,
          message: s.nom + " : +" + d.deltaLiensSuspects +
            " lien(s) suspect(s) depuis hier (" + a.nbLiensSuspects + " -> " +
            s.nbLiensSuspects + ")." });
      if (a && s.tailleOctets > 0 && a.tailleOctets > 0 &&
          Math.abs(d.deltaTailleOctets) > a.tailleOctets * 0.5)
        alertes.push({ niveau: "avertissement", slug: s.slug,
          message: s.nom + " : taille " + (d.deltaTailleOctets > 0 ? "+" : "") +
            d.deltaTailleOctets + " o depuis hier (" + a.tailleOctets + " -> " +
            s.tailleOctets + ", variation > 50 %)." });
    });
    return { date: nouveau ? nouveau.date : null,
      dateComparee: ancien ? ancien.date : null, parSite: parSite, alertes: alertes };
  }

  /* --- Rapport du jour --- */
  function agregerRapport(resultats, options) {
    options = options || {};
    var date = options.date || jourISO(options.now || new Date());
    var totaux = { sites: resultats.length, enLigne: 0, horsLigne: 0,
      tailleTotaleOctets: 0, liensTotal: 0, liensSuspects: 0, doublons: 0,
      ecoutesLocalesMesurees: 0, ecoutesLocalesTotal: 0,
      visiteursLocauxMesures: 0, vuesLocalesTotales: 0 };
    resultats.forEach(function (r) {
      if (r.enLigne) totaux.enLigne++; else totaux.horsLigne++;
      totaux.tailleTotaleOctets += r.tailleOctets || 0;
      totaux.liensTotal += r.liensTotal || 0;
      totaux.liensSuspects += r.nbLiensSuspects || 0;
      totaux.doublons += r.nbDoublons || 0;
      if (r.ecoutesLocales && typeof r.ecoutesLocales.total === "number") {
        totaux.ecoutesLocalesMesurees++;
        totaux.ecoutesLocalesTotal += r.ecoutesLocales.total;
      }
      if (r.visiteursLocaux && typeof r.visiteursLocaux.vuesTotales === "number") {
        totaux.visiteursLocauxMesures++;
        totaux.vuesLocalesTotales += r.visiteursLocaux.vuesTotales;
      }
    });
    var comparaison = options.rapportHier
      ? comparerRapports(options.rapportHier, { date: date, sites: resultats })
      : { date: date, dateComparee: null, parSite: [], alertes: [] };
    return { version: VERSION, generateur: "OMEGA AI — auto-analyse quotidienne",
      date: date, genereLe: (options.now || new Date()).toISOString(),
      fuseau: FUSEAU, driveCompte: DRIVE_ACCOUNT, driveDossier: DRIVE_FOLDER,
      driveChemin: nomsFichiers(date),
      sites: resultats, totaux: totaux,
      comparaison: comparaison, alertes: comparaison.alertes,
      limites: LIMITES.slice() };
  }
  function rapportJson(rapport) {
    return JSON.stringify(rapport, null, 2);
  }
  function formaterNombre(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }
  function rapportMarkdown(rapport) {
    var L = [];
    L.push("# Auto-analyse OMEGA AI — " + rapport.date);
    L.push("");
    L.push("Généré le " + rapport.genereLe + " (" + rapport.fuseau + ") par " +
      rapport.generateur + " v" + rapport.version + ".");
    L.push("Drive : " + rapport.driveCompte + " (100 Go), dossier « " +
      rapport.driveDossier + " », chemin logique " +
      rapport.driveChemin.cheminMd + " + " + rapport.driveChemin.cheminJson + ".");
    L.push("");
    L.push("## Totaux");
    L.push("");
    L.push("- Sites en ligne : " + rapport.totaux.enLigne + " / " + rapport.totaux.sites);
    L.push("- Sites hors ligne : " + rapport.totaux.horsLigne);
    L.push("- Taille totale (HTML) : " + formaterNombre(rapport.totaux.tailleTotaleOctets) + " o");
    L.push("- Liens : " + formaterNombre(rapport.totaux.liensTotal) +
      " dont " + rapport.totaux.liensSuspects + " suspect(s), " +
      rapport.totaux.doublons + " doublon(s)");
    L.push("- Écoutes locales mesurées : " + rapport.totaux.ecoutesLocalesTotal +
      " (" + rapport.totaux.ecoutesLocalesMesurees + " site(s) mesuré(s), ce navigateur)");
    L.push("- Vues locales totales : " + formaterNombre(rapport.totaux.vuesLocalesTotales) +
      " (" + rapport.totaux.visiteursLocauxMesures + " site(s) mesuré(s), ce navigateur)");
    L.push("");
    L.push("## Alertes (" + rapport.alertes.length + ")");
    L.push("");
    if (!rapport.alertes.length) L.push("Aucune alerte.");
    rapport.alertes.forEach(function (a) {
      L.push("- [" + a.niveau + "] " + a.message);
    });
    L.push("");
    L.push("## Sites");
    L.push("");
    L.push("| Site | Statut | Taille (o) | Liens | Suspects | Doublons | Écoutes locales | Vues locales |");
    L.push("|---|---|---|---|---|---|---|---|");
    rapport.sites.forEach(function (s) {
      L.push("| " + s.nom + " | " + (s.statut == null ? "injoignable" : s.statut) +
        " | " + formaterNombre(s.tailleOctets) + " | " + s.liensTotal + " | " +
        s.nbLiensSuspects + " | " + s.nbDoublons + " | " +
        (s.ecoutesLocales ? s.ecoutesLocales.total : "Non mesuré") + " | " +
        (s.visiteursLocaux ? s.visiteursLocaux.vuesTotales : "Non mesuré") + " |");
    });
    L.push("");
    if (rapport.comparaison && rapport.comparaison.dateComparee) {
      L.push("## Comparaison avec " + rapport.comparaison.dateComparee);
      L.push("");
      rapport.comparaison.parSite.forEach(function (d) {
        L.push("- " + d.nom + " : statut " + d.statutAvant + " -> " + d.statutApres +
          ", taille " + (d.deltaTailleOctets == null ? "?" : (d.deltaTailleOctets > 0 ? "+" : "") + d.deltaTailleOctets + " o") +
          ", empreinte " + (d.empreinteChangee ? "modifiée (nouveauté)" : "inchangée") + ".");
      });
      L.push("");
    }
    L.push("## Limites");
    L.push("");
    rapport.limites.forEach(function (l) { L.push("- " + l); });
    L.push("");
    L.push("_Rapport généré par OMEGA AI, auto-analyse quotidienne des 16 sites._");
    return L.join("\n");
  }

  /* --- Paquet à envoyer : .md + .json, puis ZIP compressé --- */
  function preparerPaquet(rapport) {
    var noms = nomsFichiers(rapport.date);
    var md = rapportMarkdown(rapport);
    var json = rapportJson(rapport);
    return { noms: noms, md: md, json: json,
      fichiers: [
        { nom: noms.nomMd, contenu: md, type: "text/markdown;charset=utf-8" },
        { nom: noms.nomJson, contenu: json, type: "application/json;charset=utf-8" }
      ],
      tailleTotaleOctets: tailleOctets(md) + tailleOctets(json) };
  }
  /* Compression gzip du texte (CompressionStream navigateur / Node 18+).
     Sans CompressionStream : retourne le texte tel quel, compresse=false —
     l'envoi n'est jamais bloqué par la compression. */
  function compresserTexte(texte) {
    var octets = (typeof TextEncoder !== "undefined")
      ? new TextEncoder().encode(String(texte)) : null;
    if (typeof CompressionStream === "undefined" || !octets)
      return Promise.resolve({ compresse: false, octets: octets,
        tailleOriginale: tailleOctets(texte), tailleCompressee: tailleOctets(texte) });
    try {
      var flux = new Blob([octets]).stream().pipeThrough(new CompressionStream("gzip"));
      return new Response(flux).arrayBuffer().then(function (buf) {
        return { compresse: true, octets: new Uint8Array(buf),
          tailleOriginale: octets.length, tailleCompressee: buf.byteLength,
          gainPct: Math.round((1 - buf.byteLength / octets.length) * 100) };
      });
    } catch (e) {
      return Promise.resolve({ compresse: false, octets: octets,
        tailleOriginale: tailleOctets(texte), tailleCompressee: tailleOctets(texte) });
    }
  }

  /* --- Stockage local du rapport (cache + comparaison du lendemain) --- */
  function storeNavigateur() {
    try {
      if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    } catch (e) {}
    return null;
  }
  function sauvegarderRapportLocal(rapport, store) {
    store = store || storeNavigateur();
    if (!store) return false;
    try {
      store.setItem(LS_RAPPORT_PREFIXE + rapport.date, rapportJson(rapport));
      store.setItem(LS_DERNIERE, rapport.date);
      return true;
    } catch (e) { return false; }
  }
  function chargerRapportLocal(dateISO, store) {
    store = store || storeNavigateur();
    if (!store || !dateISO) return null;
    try {
      var brut = store.getItem(LS_RAPPORT_PREFIXE + dateISO);
      return brut ? JSON.parse(brut) : null;
    } catch (e) { return null; }
  }
  function chargerRapportHier(dateISO, store) {
    var hier = jourPrecedentISO(dateISO || jourISO(new Date()));
    return hier ? chargerRapportLocal(hier, store) : null;
  }

  /* --- Envoi sur Drive (omega-drive.js) : ZIP d'abord, .md/.json sinon --- */
  function driveApi(deps) {
    if (deps && deps.drive) return deps.drive;
    if (typeof window !== "undefined" && window.OmegaDrive) return window.OmegaDrive;
    if (typeof globalThis !== "undefined" && globalThis.OmegaDrive) return globalThis.OmegaDrive;
    return null;
  }
  function enregistrerSurDrive(rapport, deps) {
    var drive = driveApi(deps);
    if (!drive || typeof drive.isConnected !== "function" || !drive.isConnected())
      return Promise.resolve({ ok: false, raison: "drive-non-connecte",
        fichiers: [], driveCompte: DRIVE_ACCOUNT });
    var paquet = preparerPaquet(rapport);
    var fichiersBlob = null;
    try {
      if (typeof Blob !== "undefined") {
        fichiersBlob = paquet.fichiers.map(function (f) {
          var b = new Blob([f.contenu], { type: f.type });
          b.name = f.nom;
          return b;
        });
      }
    } catch (e) { fichiersBlob = null; }
    if (fichiersBlob && typeof drive.uploadZip === "function") {
      return drive.uploadZip(fichiersBlob, { kind: "auto-analyse",
        zipOptions: { zipName: paquet.noms.nomZip, zipPrefix: "auto-analyse" } })
        .then(function (res) {
          if (res && res.ok)
            return { ok: true, raison: "zip", fichiers: [paquet.noms.nomZip],
              id: res.id || null, lien: res.link || null,
              rapportZip: res.report || null, driveCompte: DRIVE_ACCOUNT };
          return enregistrerTextesSurDrive(drive, paquet);
        })
        .catch(function () { return enregistrerTextesSurDrive(drive, paquet); });
    }
    return enregistrerTextesSurDrive(drive, paquet);
  }
  function enregistrerTextesSurDrive(drive, paquet) {
    if (typeof drive.saveText !== "function")
      return Promise.resolve({ ok: false, raison: "drive-save-indisponible",
        fichiers: [], driveCompte: DRIVE_ACCOUNT });
    return drive.saveText(paquet.noms.nomMd, paquet.md,
        "text/markdown;charset=utf-8", { kind: "auto-analyse" })
      .then(function (r1) {
        return drive.saveText(paquet.noms.nomJson, paquet.json,
          "application/json;charset=utf-8", { kind: "auto-analyse" })
          .then(function (r2) {
            var ok = !!(r1 && r1.ok) || !!(r2 && r2.ok);
            return { ok: ok, raison: ok ? "textes" : "drive-erreur",
              fichiers: [paquet.noms.nomMd, paquet.noms.nomJson],
              id: (r1 && r1.id) || null, lien: (r1 && r1.link) || null,
              driveCompte: DRIVE_ACCOUNT };
          });
      })
      .catch(function () {
        return { ok: false, raison: "drive-erreur", fichiers: [],
          driveCompte: DRIVE_ACCOUNT };
      });
  }

  /* --- Mesure d'un site (fetch GET, 15 s max) --- */
  function mesurerSite(site, fetchFn) {
    var f = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
    if (!f) return Promise.resolve({ statut: null, html: "", tailleOctets: 0,
      dureeMs: null, erreur: "fetch-indisponible" });
    var debut = Date.now();
    var course = null;
    try {
      course = f(site.url, { method: "GET", redirect: "follow" });
    } catch (e) {
      return Promise.resolve({ statut: null, html: "", tailleOctets: 0,
        dureeMs: Date.now() - debut, erreur: String(e && e.message || e) });
    }
    var delai = new Promise(function (resolve) {
      setTimeout(function () {
        resolve({ statut: null, html: "", tailleOctets: 0,
          dureeMs: DELAI_FETCH_MS, erreur: "delai-15s" });
      }, DELAI_FETCH_MS);
    });
    var mesure = Promise.resolve(course).then(function (res) {
      return res.text().then(function (html) {
        return { statut: res.status, html: html,
          tailleOctets: tailleOctets(html), dureeMs: Date.now() - debut,
          erreur: null };
      });
    }).catch(function (e) {
      return { statut: null, html: "", tailleOctets: 0,
        dureeMs: Date.now() - debut, erreur: String(e && e.message || e) };
    });
    return Promise.race([mesure, delai]);
  }

  /* --- Analyse complète des 16 sites --- */
  function analyserTous(fetchFn, options) {
    options = options || {};
    var maintenant = options.now || new Date();
    var date = options.date || jourISO(maintenant);
    var store = options.store || storeNavigateur();
    var rapportHier = options.rapportHier || chargerRapportHier(date, store);
    var compteurs = lireCompteursLocaux(store, date);
    var resultats = [];
    var chaine = Promise.resolve();
    SITES_16.forEach(function (site) {
      chaine = chaine.then(function () {
        return mesurerSite(site, fetchFn).then(function (mesure) {
          resultats.push(analyserSite(site, mesure));
        });
      });
    });
    return chaine.then(function () {
      grefferCompteursLocaux(resultats, compteurs);
      var rapport = agregerRapport(resultats,
        { date: date, now: maintenant, rapportHier: rapportHier });
      sauvegarderRapportLocal(rapport, store);
      return rapport;
    });
  }

  /* --- Exécution : analyse + envoi Drive, avec événement --- */
  var _enCours = null;
  function analyserMaintenant(fetchFn, options) {
    options = options || {};
    if (_enCours) return _enCours;
    _enCours = analyserTous(fetchFn, options).then(function (rapport) {
      return enregistrerSurDrive(rapport, options).then(function (envoi) {
        rapport.envoiDrive = envoi;
        try {
          if (typeof document !== "undefined")
            document.dispatchEvent(new CustomEvent("omega-auto-analyse",
              { detail: { rapport: rapport, envoi: envoi } }));
        } catch (e) {}
        _enCours = null;
        return rapport;
      });
    }).catch(function (e) { _enCours = null; throw e; });
    return _enCours;
  }
  function dejaAnalyseAujourdhui(store, dateISO) {
    store = store || storeNavigateur();
    if (!store) return false;
    try {
      return store.getItem(LS_DERNIERE) === (dateISO || jourISO(new Date())) &&
        !!chargerRapportLocal(dateISO || jourISO(new Date()), store);
    } catch (e) { return false; }
  }
  function demarrer(options) {
    options = options || {};
    if (typeof document === "undefined") return { ok: false, raison: "pas-de-document" };
    var lancer = function () {
      if (!dejaAnalyseAujourdhui(null, null)) analyserMaintenant(null, options);
      setInterval(function () { analyserMaintenant(null, options); }, INTERVALLE_MS);
    };
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", lancer);
    else lancer();
    document.querySelectorAll("[data-omega-auto-analyse]").forEach(function (btn) {
      btn.addEventListener("click", function () { analyserMaintenant(null, options); });
    });
    return { ok: true, raison: "demarre", intervalleMs: INTERVALLE_MS };
  }

  var api = { VERSION: VERSION, FUSEAU: FUSEAU, SITES_16: SITES_16,
    DRIVE_ACCOUNT: DRIVE_ACCOUNT, DRIVE_FOLDER: DRIVE_FOLDER,
    DRIVE_SUBFOLDER: DRIVE_SUBFOLDER, INTERVALLE_MS: INTERVALLE_MS,
    LIMITES: LIMITES, jourISO: jourISO, jourPrecedentISO: jourPrecedentISO,
    prochaineMinuitToronto: prochaineMinuitToronto,
    msJusquaMinuitToronto: msJusquaMinuitToronto,
    nomsFichiers: nomsFichiers, hashTexte: hashTexte,
    tailleOctets: tailleOctets, extraireLiens: extraireLiens,
    estSuspect: estSuspect, estExterne: estExterne,
    analyserLiens: analyserLiens, analyserSite: analyserSite,
    lireCompteursLocaux: lireCompteursLocaux,
    grefferCompteursLocaux: grefferCompteursLocaux,
    comparerRapports: comparerRapports, agregerRapport: agregerRapport,
    rapportJson: rapportJson, rapportMarkdown: rapportMarkdown,
    preparerPaquet: preparerPaquet, compresserTexte: compresserTexte,
    sauvegarderRapportLocal: sauvegarderRapportLocal,
    chargerRapportLocal: chargerRapportLocal,
    chargerRapportHier: chargerRapportHier,
    enregistrerSurDrive: enregistrerSurDrive,
    mesurerSite: mesurerSite, analyserTous: analyserTous,
    analyserMaintenant: analyserMaintenant,
    dejaAnalyseAujourdhui: dejaAnalyseAujourdhui, demarrer: demarrer };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.OmegaAutoAnalyse = api;
  if (typeof globalThis !== "undefined") globalThis.OmegaAutoAnalyse = api;

  /* Démarrage automatique dans le navigateur (page OMEGA AI ouverte). */
  if (typeof document !== "undefined" && typeof window !== "undefined") {
    try { demarrer(); } catch (e) { /* jamais bloquer la console */ }
  }
})();
