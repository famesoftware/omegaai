/* Fame Software — OMEGA AI, conducteur d'autogestion v3.0.0 (8 déc. 2026)
   Le conducteur v3 charge et orchestre les 4 modules v3 + les 16 sites
   assistants v2.2, et expose le tableau de bord d'autonomie.
   Modules v3 orchestrés (lots parallèles, NE PAS recréer ici) :
     - omega-memory.js v1.0.0 .......... mémoire persistante (Drive)
     - omega-auto-analyse.js v1.0.0 .... auto-analyse quotidienne des 16 sites (Drive)
     - omega-self-improve.js v1.0.0 .... auto-amélioration
     - omega-task-queue.js v1.0.0 ...... file de tâches v3
   Socle v2.2 conservé (89 options inventoriées 89/89, tests 95/95) :
     - routeur-v2.js (FameAutogestion), file-taches.js (FameTaskQueue),
       omega-conducteur.js (OmegaConducteur), assistants-gratuits.js,
       omega-ultra-nano.js, registre des 16 sites.
   Règles : aucun secret dans le code ni sur GitHub ; aucun appel réseau
   ici — le Drive passe par l'adaptateur injecté (omega-drive.js, OAuth
   portée drive.file seulement, compte famesoftwaresupport@gmail.com,
   dossier « OMEGA AI », 100 Go) ; aucun chiffre inventé — un module
   absent est signalé « absent », un usage Drive inconnu est « inconnu » ;
   les vétos absolus (retraits NDAX, kill switch, journalisation,
   ouverture WB1 aux clients, KYC/AML, verrouillage PIN) ne sont jamais
   levés, même pour Steve ; la génération réelle (MP3/JPG/MP4,
   hyper-mastering) reste BLOQUÉE tant que le serveur (Kit1) ne livre
   pas les routes /api/omega/generate et /api/omega/master.
   Navigateur : window.OmegaAutogestionV3 ; Node : require('./omega-autogestion-v3.js').
   Les dépendances peuvent être injectées (creerSysteme(deps)) ou détectées
   dans les globales du navigateur (detecter()). */
(function (global) {
  "use strict";

  var VERSION = "1.0.0";
  var DATE = "2026-12-08";

  /* Drive désigné : compte de Kit2, 100 Go, dossier « OMEGA AI ».
     100 Go = 100 x 1024^3 = 107 374 182 400 octets (limite vérifiée). */
  var DRIVE_COMPTE = "famesoftwaresupport@gmail.com";
  var DRIVE_DOSSIER = "OMEGA AI";
  var DRIVE_TOTAL_OCTETS = 107374182400;

  /* Les 16 sites assistants v2.2 (ordre du balayage quotidien). */
  var SITES_16 = ["bunkers-os-zeta", "marketpulse", "wb1", "famesoftware",
    "thefamecorporation", "r3rproduction", "relay", "omega-ai",
    "business-ultimum", "stevefame", "famestyle", "chikas",
    "elpadredelacornus", "kingcognacbear", "ftn", "xchange"];

  /* Modules v3 attendus : nom de fichier, globale navigateur, rôle. */
  var MODULES_V3 = [
    { id: "memoire", fichier: "omega-memory.js", globale: "OmegaMemory",
      role: "Mémoire persistante (Drive)" },
    { id: "autoAnalyse", fichier: "omega-auto-analyse.js", globale: "OmegaAutoAnalyse",
      role: "Auto-analyse quotidienne des 16 sites (Drive)" },
    { id: "selfImprove", fichier: "omega-self-improve.js", globale: "OmegaSelfImprove",
      role: "Auto-amélioration" },
    { id: "taskQueue", fichier: "omega-task-queue.js", globale: "OmegaTaskQueue",
      role: "File de tâches v3" }
  ];

  /* Niveaux d'autonomie : 0 manuel, 1 assistée (v2.2), 2 + mémoire,
     3 + auto-analyse, 4 + auto-amélioration (autonomie complète locale). */
  var NIVEAUX = [
    "Manuel — aucun module chargé",
    "Assistée — v2.2 seule (routage + file de tâches)",
    "Mémoire — v2.2 + mémoire persistante",
    "Analytique — v2.2 + mémoire + auto-analyse quotidienne",
    "Autonome — v2.2 + mémoire + auto-analyse + auto-amélioration"
  ];

  /* Vétos absolus (recopiés du conducteur v2.2) : appliqués ici aussi quand
     le conducteur v2.2 est absent, pour ne jamais dépendre d'un seul module. */
  var VETOS = [
    { motif: /retir.*ndax/i, raison: "Retraits NDAX : veto absolu, jamais levé." },
    { motif: /kill switch|kill-switch/i, raison: "Kill switch : veto absolu, jamais levé." },
    { motif: /ouvrir.*wb1.*client|wb1.*ouvert/i, raison: "Ouverture de WB1 aux clients : veto absolu, agrément requis." },
    { motif: /kyc|aml|blanchiment/i, raison: "KYC/AML : veto absolu, jamais levé." },
    { motif: /d[eé]bloquer.*pin|lever.*verrouillage.*pin/i, raison: "Verrouillage PIN : veto absolu, double vérification PIN serveur non activée." }
  ];

  function verifierVeto(texte) {
    for (var i = 0; i < VETOS.length; i++) {
      if (VETOS[i].motif.test(texte)) return VETOS[i].raison;
    }
    return null;
  }

  /* Détection des modules dans les globales (navigateur) ou l'objet donné. */
  function detecter(source) {
    source = source || global;
    var mods = {
      routeur: source.FameAutogestion || null,
      file: source.FameTaskQueue || null,
      conducteur: source.OmegaConducteur || null,
      assistants: source.FameAssistantsGratuits || null,
      ultraNano: source.OmegaUltraNano || null,
      memoire: source.OmegaMemory || null,
      autoAnalyse: source.OmegaAutoAnalyse || null,
      selfImprove: source.OmegaSelfImprove || null,
      taskQueue: source.OmegaTaskQueue || null,
      drive: source.OmegaDrive || null
    };
    return mods;
  }

  /* Niveau d'autonomie à partir des modules présents. */
  function niveauAutonomie(mods) {
    if (!mods.routeur || !mods.file) return 0;
    if (!mods.memoire) return 1;
    if (!mods.autoAnalyse) return 2;
    if (!mods.selfImprove) return 3;
    return 4;
  }

  /* Quota Drive : calcul pur, jamais inventé. octetsUtilises null/undefined
     => usage inconnu (le vrai chiffre ne vient que de Drive, via OAuth). */
  function driveQuota(octetsUtilises) {
    var base = { compte: DRIVE_COMPTE, dossier: DRIVE_DOSSIER,
      totalOctets: DRIVE_TOTAL_OCTETS, totalGo: 100, etat: "inconnu" };
    if (octetsUtilises === null || octetsUtilises === undefined) {
      base.utiliseOctets = null; base.libreOctets = null;
      base.pourcentageUtilise = null; base.utiliseGo = null; base.libreGo = null;
      return base;
    }
    if (typeof octetsUtilises !== "number" || octetsUtilises < 0 ||
        octetsUtilises > DRIVE_TOTAL_OCTETS || !isFinite(octetsUtilises)) {
      return { compte: DRIVE_COMPTE, dossier: DRIVE_DOSSIER,
        totalOctets: DRIVE_TOTAL_OCTETS, totalGo: 100, etat: "invalide",
        utiliseOctets: null, libreOctets: null, pourcentageUtilise: null,
        utiliseGo: null, libreGo: null,
        raison: "Usage Drive invalide (doit être entre 0 et 107374182400 octets)." };
    }
    var libre = DRIVE_TOTAL_OCTETS - octetsUtilises;
    return { compte: DRIVE_COMPTE, dossier: DRIVE_DOSSIER,
      totalOctets: DRIVE_TOTAL_OCTETS, totalGo: 100, etat: "mesure",
      utiliseOctets: octetsUtilises, libreOctets: libre,
      pourcentageUtilise: +(100 * octetsUtilises / DRIVE_TOTAL_OCTETS).toFixed(2),
      utiliseGo: +(octetsUtilises / 1073741824).toFixed(2),
      libreGo: +(libre / 1073741824).toFixed(2) };
  }

  /* Crée le système v3 : deps injectées (tests / intégration) ou détectées. */
  function creerSysteme(deps) {
    var mods = deps ? {
      routeur: deps.routeur || null, file: deps.file || null,
      conducteur: deps.conducteur || null, assistants: deps.assistants || null,
      ultraNano: deps.ultraNano || null, memoire: deps.memoire || null,
      autoAnalyse: deps.autoAnalyse || null, selfImprove: deps.selfImprove || null,
      taskQueue: deps.taskQueue || null, drive: deps.drive || null
    } : detecter();

    var file = null; /* instance de file de tâches (v3 si présente, sinon v2.2) */
    if (mods.taskQueue && typeof mods.taskQueue.creerFile === "function") {
      file = mods.taskQueue.creerFile();
    } else if (mods.file && typeof mods.file.creerFile === "function") {
      file = mods.file.creerFile();
    }

    var derniereAnalyse = null;      /* { date, sites, resume } ou null */
    var derniereAmelioration = null; /* { date, changements } ou null */

    function statutModules() {
      var lignes = [];
      lignes.push({ id: "routeur", fichier: "routeur-v2.js", version: "v2.2",
        role: "Routage des demandes vers les 16 sites", present: !!mods.routeur });
      lignes.push({ id: "file", fichier: "file-taches.js", version: "v2.2",
        role: "File de tâches v2.2", present: !!mods.file });
      lignes.push({ id: "conducteur", fichier: "omega-conducteur.js", version: "v2.2",
        role: "Conducteur v2.2 (demandes, vétos, balayage)", present: !!mods.conducteur });
      lignes.push({ id: "assistants", fichier: "assistants-gratuits.js", version: "v2.2",
        role: "Assistants AI gratuits en background (0 $)", present: !!mods.assistants });
      lignes.push({ id: "ultraNano", fichier: "omega-ultra-nano.js", version: "v2.2",
        role: "Analyse quotidienne Ultra-Nano", present: !!mods.ultraNano });
      MODULES_V3.forEach(function (m) {
        var mod = mods[m.id];
        lignes.push({ id: m.id, fichier: m.fichier, version: "v1.0.0",
          role: m.role, present: !!mod,
          versionDetectee: mod && (mod.VERSION || mod.version) || null });
      });
      lignes.push({ id: "drive", fichier: "omega-drive.js", version: "v1.4.0",
        role: "Client Drive (OAuth drive.file, dossier « OMEGA AI »)",
        present: !!mods.drive });
      return lignes;
    }

    function statistiquesFile() {
      if (!file || typeof file.statistiques !== "function") {
        return { total: 0, enAttente: 0, enCours: 0, fait: 0, bloque: 0,
          verifie: 0, escalade: 0,
          etat: "aucune file — module file-taches.js / omega-task-queue.js absent" };
      }
      var s = file.statistiques();
      return { total: s.total || 0, enAttente: s["a-faire"] || 0,
        enCours: s["en-cours"] || 0, fait: s.fait || 0, bloque: s.bloque || 0,
        verifie: s.verifie || 0, escalade: s.escalade || 0, etat: "ok" };
    }

    /* Tableau de bord d'autonomie : un seul objet, chiffres vérifiables. */
    function tableauDeBord(octetsDriveUtilises) {
      var niveau = niveauAutonomie(mods);
      var drive = driveQuota(octetsDriveUtilises);
      if (mods.drive && typeof mods.drive.usageOctets === "function" &&
          (octetsDriveUtilises === null || octetsDriveUtilises === undefined)) {
        /* L'adaptateur Drive peut fournir l'usage mesuré (après OAuth). */
        try { drive = driveQuota(mods.drive.usageOctets()); } catch (e) { /* reste inconnu */ }
      }
      return { version: VERSION, date: DATE, conducteur: "omega-ai",
        niveauAutonomie: niveau, niveauNom: NIVEAUX[niveau],
        modules: statutModules(),
        modulesPresents: statutModules().filter(function (m) { return m.present; }).length,
        modulesTotal: statutModules().length,
        sitesAssistants: SITES_16.slice(), nombreSites: SITES_16.length,
        file: statistiquesFile(),
        derniereAnalyse: derniereAnalyse,
        derniereAmelioration: derniereAmelioration,
        drive: drive,
        limitesConnues: [
          "Génération MP3/JPG/MP4 et hyper-mastering : BLOQUÉS (routes serveur Kit1 manquantes).",
          "Background 24/7 navigateur fermé : impossible sans Worker + file + cron côté serveur (Kit1).",
          "Sessions serveur 15 min, sans endpoint refresh (Kit1)."
        ] };
    }

    /* Demande en langage naturel : déléguée au conducteur v2.2 si présent,
       sinon refus honnête — jamais de routage inventé. */
    function demander(texte, options) {
      options = options || {};
      if (!texte || !texte.trim()) {
        return { statut: "a-qualifier", reponse: "Que veux-tu que je fasse ? Décris la tâche en une phrase." };
      }
      var veto = verifierVeto(texte);
      if (veto) return { statut: "veto", reponse: "Je ne peux pas faire ça : " + veto };
      if (mods.conducteur && file && mods.routeur &&
          typeof mods.conducteur.demander === "function") {
        return mods.conducteur.demander(file, mods.routeur, texte, options);
      }
      return { statut: "bloque",
        reponse: "Conducteur v2.2 absent (omega-conducteur.js / routeur-v2.js / file-taches.js non chargés) : je ne peux pas router cette demande. Charge les modules v2.2 puis v3.",
        raisonBlocage: "modules v2.2 absents" };
    }

    /* Auto-analyse quotidienne des 16 sites : module v3 si présent, sinon
       tâche créée en file (attente) — l'analyse ne tourne pas sans lui. */
    function analyserQuotidien(donnees16) {
      if (mods.autoAnalyse && typeof mods.autoAnalyse.analyser === "function") {
        var r = mods.autoAnalyse.analyser(donnees16);
        if (r && r.ok !== false) {
          derniereAnalyse = { date: new Date().toISOString(),
            sites: SITES_16.length, resume: r.resume || r };
        }
        return r;
      }
      if (file) {
        var c = file.creer({ type: "analyse-quotidienne-16-sites", site: "omega-ai",
          mode: "local", titre: "Auto-analyse quotidienne — 16 sites",
          objet: "auto-analyse", priorite: "P1" });
        return { ok: false, statut: "en-attente",
          tache: c.tache ? c.tache.id : null,
          raison: "Module omega-auto-analyse.js v1.0.0 absent : analyse mise en file, elle tournera quand le module sera chargé." };
      }
      return { ok: false, statut: "bloque",
        raison: "Ni omega-auto-analyse.js ni file de tâches chargés : auto-analyse impossible." };
    }

    /* Auto-amélioration : module v3 si présent, sinon refus honnête. */
    function ameliorer(contexte) {
      if (mods.selfImprove && typeof mods.selfImprove.ameliorer === "function") {
        var r = mods.selfImprove.ameliorer(contexte || {});
        if (r && r.ok !== false) {
          derniereAmelioration = { date: new Date().toISOString(),
            changements: r.changements || r };
        }
        return r;
      }
      return { ok: false, statut: "bloque",
        raison: "Module omega-self-improve.js v1.0.0 absent : aucune auto-amélioration appliquée. Rien n'a été modifié." };
    }

    /* Mémoire persistante : module v3 si présent, sinon refus honnête
       (pas de persistance inventée : sans omega-memory.js + OAuth Drive,
       rien n'est sauvegardé durablement). */
    function memoriser(cle, valeur) {
      if (mods.memoire && typeof mods.memoire.enregistrer === "function") {
        return mods.memoire.enregistrer(cle, valeur);
      }
      return { ok: false, statut: "bloque",
        raison: "Module omega-memory.js v1.0.0 absent : mémoire non persistée. Rien n'a été sauvegardé." };
    }
    function rappeler(cle) {
      if (mods.memoire && typeof mods.memoire.lire === "function") {
        return mods.memoire.lire(cle);
      }
      return { ok: false, statut: "bloque",
        raison: "Module omega-memory.js v1.0.0 absent : aucune mémoire persistante à lire." };
    }

    /* Balayage quotidien (09 h) : délégué au conducteur v2.2 si présent. */
    function balayageQuotidien(options) {
      if (mods.conducteur && file && mods.routeur &&
          typeof mods.conducteur.balayageQuotidien === "function") {
        return mods.conducteur.balayageQuotidien(file, mods.routeur, options || {});
      }
      return { ok: false, statut: "bloque",
        raison: "Conducteur v2.2 absent : balayage quotidien impossible." };
    }

    /* Plan de la journée autonome (données seulement : le cron est Kit1). */
    function planifierQuotidien() {
      return { version: VERSION, date: DATE,
        plan: [
          { heure: "00:00", tache: "Auto-analyse quotidienne des 16 sites (omega-auto-analyse.js, résultats sur Drive)",
            exige: "omega-auto-analyse.js + OAuth Drive" },
          { heure: "09:00", tache: "Balayage quotidien des 16 sites (sécurité et argent d'abord)",
            exige: "conducteur v2.2" },
          { heure: "en continu", tache: "Routage des demandes vers les 16 sites assistants, file de tâches en background",
            exige: "routeur v2.2 + file de tâches" },
          { heure: "en continu", tache: "Auto-amélioration (propositions appliquées après validation)",
            exige: "omega-self-improve.js" }
        ],
        cronServeurRequis: true,
        note: "Sans cron côté serveur (Kit1), ce plan ne tourne que navigateur ouvert. Le background 24/7 exige Worker + file + cron serveur." };
    }

    return { VERSION: VERSION, DATE: DATE, niveauAutonomie: function () { return niveauAutonomie(mods); },
      niveauNom: function () { return NIVEAUX[niveauAutonomie(mods)]; },
      statutModules: statutModules, tableauDeBord: tableauDeBord,
      driveQuota: driveQuota, demander: demander,
      analyserQuotidien: analyserQuotidien, ameliorer: ameliorer,
      memoriser: memoriser, rappeler: rappeler,
      balayageQuotidien: balayageQuotidien, planifierQuotidien: planifierQuotidien,
      sites: SITES_16.slice(), file: file, modules: mods };
  }

  var api = { VERSION: VERSION, DATE: DATE, creerSysteme: creerSysteme,
    detecter: detecter, niveauAutonomie: niveauAutonomie, driveQuota: driveQuota,
    DRIVE_COMPTE: DRIVE_COMPTE, DRIVE_DOSSIER: DRIVE_DOSSIER,
    DRIVE_TOTAL_OCTETS: DRIVE_TOTAL_OCTETS, SITES_16: SITES_16.slice(),
    MODULES_V3: MODULES_V3, NIVEAUX: NIVEAUX.slice() };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.OmegaAutogestionV3 = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
