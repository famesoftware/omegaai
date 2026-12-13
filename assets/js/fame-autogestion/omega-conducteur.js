/* Fame Software — OMEGA AI, conducteur de l'écosystème (v2.0, 8 déc. 2026)
   Le conducteur reçoit une demande en langage naturel, la classe, la route
   vers le site spécialiste, crée la tâche dans la file, lance le background
   et rend le résultat — ou dit honnêtement BLOQUÉ / escaladé vers Steve.
   Il ne génère aucun fichier lui-même : la génération (MP3/JPG/MP4,
   hyper-mastering) passe par le serveur (Kit1) et reste BLOQUÉE tant que
   les routes n'existent pas. Il ne contourne jamais un veto (retraits NDAX,
   kill switch, journalisation, ouverture WB1, KYC/AML, verrouillage PIN).
   Utilisation : OmegaConducteur.demander(file, routeur, "Crée une image de ...")
   Dépendances : routeur-v2.js (FameAutogestion) + file-taches.js (FameTaskQueue).
   Aucun appel réseau ici : l'appel à /api/omega/ask reste dans la console
   OMEGA AI existante ; ce module orchestre, il ne dialogue pas à sa place. */
(function (global) {
  "use strict";

  /* Vétos absolus : une demande qui les touche est refusée, jamais routée
     vers un site pour être exécutée. */
  var VETOS = [
    { motif: /retrait.*ndax|retirer.*ndax/i, raison: "Retraits NDAX : veto absolu, jamais levé." },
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

  /* Demander quelque chose au conducteur.
     Retour : { statut, ... } — statut = "fait" | "bloque" | "escalade" |
     "a-qualifier" | "veto" | "en-cours". "fait" ne veut dire que ceci :
     la tâche locale est terminée et vérifiable ; pour une génération,
     le statut est "bloque" avec sa route manquante. */
  function demander(file, routeur, texte, options) {
    options = options || {};
    if (!texte || !texte.trim()) {
      return { statut: "a-qualifier", reponse: "Que veux-tu que je fasse ? Décris la tâche en une phrase." };
    }
    var veto = verifierVeto(texte);
    if (veto) {
      return { statut: "veto", reponse: "Je ne peux pas faire ça : " + veto };
    }
    var type = routeur.classerDemande(texte);
    if (!type) {
      return { statut: "a-qualifier",
        reponse: "Je n'ai pas reconnu le type de tâche. Précise : recherche, image, audio, vidéo, mastering, publication, vérification, booking, facture, cours…",
        suggestionTypes: routeur.typesDeTache().map(function (t) { return t.type; }) };
    }
    var site = options.site || null;
    var routage = routeur.routeTask(type, site);
    if (!routage.route) {
      return { statut: "a-qualifier", reponse: routage.raison };
    }
    /* Création combinée : 3 sous-tâches, une par format. */
    if (type === "creation-combinee") {
      var sous = [];
      routage.sousTaches.forEach(function (st) {
        var r2 = routeur.routeTask(st, site);
        sous.push(file.creer({ type: st, site: r2.site, mode: r2.mode,
          titre: "Création combinée — " + st, objet: texte, priorite: options.priorite || "P2" }));
      });
      return { statut: "bloque", type: type, site: routage.site, mode: "serveur",
        sousTaches: sous.map(function (s) { return { id: s.tache.id, type: s.tache.type, etat: s.tache.etat }; }),
        reponse: "Création MP3 + JPG + MP4 demandée : 3 sous-tâches créées, toutes BLOQUÉES — les routes de génération n'existent pas encore côté serveur (Kit1). Aucun fichier n'a été généré." };
    }
    var creation = file.creer({ type: type, site: routage.site, mode: routage.mode,
      titre: texte.slice(0, 120), objet: texte, priorite: options.priorite || "P2" });
    if (creation.doublon) {
      return { statut: "en-cours", tache: creation.tache,
        reponse: "Cette tâche existe déjà (" + creation.tache.id + ", état : " + creation.tache.etat + ") : je l'ai rattachée au lieu d'en créer une deuxième." };
    }
    var tache = creation.tache;
    /* Passage de background immédiat pour ce site : si la tâche est locale,
       elle s'exécute tout de suite ; si elle est serveur, elle est BLOQUÉE. */
    var resume = file.tick([routage.site], routeur);
    var apres = file.trouver(tache.id);
    if (apres.etat === "fait") {
      return { statut: "fait", tache: apres,
        reponse: "Fait par " + routage.nom + " : " + (apres.sorties || "") + " À vérifier en direct avant de l'utiliser." };
    }
    if (apres.etat === "bloque") {
      return { statut: "bloque", tache: apres,
        reponse: "BLOQUÉ — " + (apres.raisonBlocage || "route serveur manquante") + ". La tâche reste en file, elle sera exécutée dès que le backend (Kit1) livrera la route." };
    }
    return { statut: apres.etat, tache: apres,
      reponse: "Tâche " + apres.id + " créée pour " + routage.nom + " (état : " + apres.etat + ")." };
  }

  /* Balayage quotidien (09 h) : sécurité et argent d'abord, cohérence
     ensuite, contenu ensuite. OMEGA AI lance le balayage, chaque site
     exécute ses propres vérifications. Analyse Ultra-Nano (8 déc. 2026,
     Steve) : chaque jour, OMEGA AI analyse les données des 16 sites et
     les allège en Ultra-Nano Data size. La tâche est créée dans la file ;
     l'analyse tourne quand les données sont fournies (options.donnees16),
     sinon ultraNano est null et la tâche reste en attente. */
  function balayageQuotidien(file, routeur, options) {
    options = options || {};
    var ordre = ["bunkers-os-zeta", "marketpulse", "wb1", "famesoftware",
      "thefamecorporation", "r3rproduction", "relay", "omega-ai",
      "business-ultimum", "stevefame", "famestyle", "chikas",
      "elpadredelacornus", "kingcognacbear", "ftn", "xchange"];
    var creees = [];
    ordre.forEach(function (site) {
      var c = file.creer({ type: "surveillance-sites", site: site, mode: "local",
        titre: "Balayage quotidien — " + site, objet: site, priorite: "P1" });
      if (!c.doublon) creees.push(c.tache.id);
    });
    var cUltra = file.creer({ type: "analyse-quotidienne-ultra-nano", site: "omega-ai",
      mode: "local", titre: "Analyse quotidienne Ultra-Nano — 16 sites",
      objet: "ultra-nano", priorite: "P1" });
    if (!cUltra.doublon) creees.push(cUltra.tache.id);
    var ultraNano = null;
    var UltraNano = (typeof window !== "undefined" && window.OmegaUltraNano) ||
      (typeof globalThis !== "undefined" && globalThis.OmegaUltraNano) || null;
    if (UltraNano && Array.isArray(options.donnees16)) {
      ultraNano = UltraNano.analyserQuotidien(options.donnees16,
        { date: options.date, now: options.now });
    }
    var resume = file.tick(ordre, routeur);
    return { tachesCreees: creees, resume: resume, statistiques: file.statistiques(), ultraNano: ultraNano };
  }

  var api = { demander: demander, balayageQuotidien: balayageQuotidien, VETOS: VETOS };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.OmegaConducteur = api;
})(typeof window !== "undefined" ? window : globalThis);
