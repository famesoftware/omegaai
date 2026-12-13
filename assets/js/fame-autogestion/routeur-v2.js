/* Fame Software — Routeur d'autogestion OMEGA AI, 16 sites (v2.2, 8 déc. 2026)
   Ajout v2.2 (build écosystème complet) : type "connecteur-gratuit" (par site) —
   91 services gratuits rattachés à leur site spécialiste (connecteurs-gratuits.json).
   Décision de Steve (8 déc. 2026) : l'écosystème complet s'autogère via OMEGA AI.
   OMEGA AI est le CONDUCTEUR : il reçoit la demande, la classe, la route vers le
   site spécialiste, suit la file en background et rend le résultat. Les 16 sites
   sont les 16 assistants d'OMEGA AI, chacun avec sa spécialité et ses tâches propres.
   Remplace le principe des 15 cœurs égaux sans chef (v1.0, 7 déc. 2026) pour
   l'orchestration uniquement : chaque site garde sa spécialité unique et continue
   d'afficher son propre contenu même si OMEGA AI est indisponible.
   Aucun appel réseau, aucune clé. Navigateur : window.FameAutogestion ;
   Node : require('./routeur-v2.js').
   Mode d'exécution par type : "local" = exécutable dans le navigateur / en local ;
   "serveur" = exige une route backend (Kit1) — la tâche est créée puis BLOQUÉE
   avec sa raison, jamais simulée comme faite. */
(function (global) {
  "use strict";

  var CONDUCTEUR = "omega-ai";

  var SITES = {
    "famesoftware":        { nom: "Fame Software",        responsable: "Kit1" },
    "thefamecorporation":  { nom: "The Fame Corporation", responsable: "Kit1" },
    "r3rproduction":       { nom: "R3R Production",       responsable: "Kit1" },
    "stevefame":           { nom: "Steve Fame",           responsable: "Kit1" },
    "relay":               { nom: "Relay",                responsable: "Kit1" },
    "omega-ai":            { nom: "OMEGA AI",             responsable: "Kit1", conducteur: true },
    "marketpulse":         { nom: "MarketPulse",          responsable: "Kit1" },
    "business-ultimum":    { nom: "Business Ultimum",     responsable: "Kit1" },
    "bunkers-os-zeta":     { nom: "Bunkers OS Zeta",      responsable: "Kit1" },
    "wb1":                 { nom: "WB1",                  responsable: "Kit1" },
    "famestyle":           { nom: "Fame Style",           responsable: "Kit"  },
    "chikas":              { nom: "Chikas",               responsable: "Kit"  },
    "elpadredelacornus":   { nom: "El-Padré de la Cornus", responsable: "Kit"  },
    "kingcognacbear":      { nom: "King Cognac Bear",     responsable: "Kit"  },
    "ftn":                 { nom: "F.T.N.",               responsable: "Kit"  },
    "xchange":             { nom: "XchanGe",              responsable: "Kit"  }
  };

  /* Un seul spécialiste par type. "mode" :
     - local : le site spécialiste peut l'exécuter en background dans le navigateur.
     - serveur : la génération / l'action serveur est requise ; sans la route
       backend, la tâche est BLOQUÉE (voir file-taches.js, executeLocal). */
  var TYPES = {
    /* --- Dialogue et orchestration (conducteur) --- */
    "question-generale":   { site: "omega-ai", mode: "local",  description: "Conversation : répondre, résumer, reformuler, comparer, évaluer" },
    "synthese-rapport":    { site: "omega-ai", mode: "local",  description: "Résumer un texte ou un rapport" },
    "idee-plan":           { site: "omega-ai", mode: "local",  description: "Idée, plan ou brouillon de texte" },
    /* --- Recherche en ligne --- */
    "recherche-en-ligne":  { site: "bunkers-os-zeta", mode: "local", description: "Recherche en ligne sécurisée, sources vérifiées avant publication" },
    "analyse-lien":        { site: "bunkers-os-zeta", mode: "local", description: "Analyser un lien suspect avec le Bouclier" },
    "verification-source": { site: "bunkers-os-zeta", mode: "local", description: "Vérifier une source avant publication ou reprise" },
    /* --- Création (génération) : conducteur OMEGA AI, exécution serveur --- */
    "creation-image":      { site: "omega-ai", mode: "serveur", route: "/api/omega/generate (type=image)", description: "Créer une image JPG (aperçu BETA en direct via /api/omega/image/generate, sans stockage ni téléchargement)" },
    "creation-audio":      { site: "omega-ai", mode: "serveur", route: "/api/omega/generate (type=song)", description: "Créer une chanson / un fichier MP3" },
    "creation-video":      { site: "omega-ai", mode: "serveur", route: "/api/omega/generate (type=video)", description: "Créer une vidéo MP4" },
    "creation-combinee":   { site: "omega-ai", mode: "serveur", route: "/api/omega/generate (image+song+video)", description: "Créer MP3 + JPG + MP4 en même temps : 3 sous-tâches, une par format" },
    "mastering-audio":     { site: "omega-ai", mode: "serveur", route: "/api/omega/master", description: "Hyper-mastering d'un fichier audio existant" },
    /* --- Contenu, publications, vérifications --- */
    "publication-sociale": { site: "relay",    mode: "local",  description: "Diffuser une publication organique (Facebook, Instagram, Threads)" },
    "contenu-label":       { site: "r3rproduction", mode: "local", description: "Contenu du label : sortie, catalogue MP3 collectif" },
    "catalogue-logiciels": { site: "famesoftware", mode: "local", description: "Présenter les 6 applications, leurs prix et leurs versions" },
    "vitrine-groupe":      { site: "thefamecorporation", mode: "local", description: "Vision, feuille de route et présentation du groupe" },
    "coherence-prix":      { site: "thefamecorporation", mode: "local", description: "Arbitrer une incohérence de prix ou de chiffre entre sites" },
    "message-client":      { site: "relay",    mode: "local",  description: "Répondre à un message client, quel que soit le canal" },
    "cours-marche":        { site: "marketpulse", mode: "local", description: "Cours en direct et marché" },
    "simulation-trading":  { site: "marketpulse", mode: "local", description: "Simulation de trading (1 000 $ fictifs)" },
    "devis-facture":       { site: "business-ultimum", mode: "local", description: "Devis, factures et paiements mensuels" },
    "gestion-clients":     { site: "business-ultimum", mode: "local", description: "Suivi des clients et des projets" },
    "suivi-fonds":         { site: "wb1",      mode: "local",  description: "Suivre un dépôt ou un compte WB1" },
    "booking-artiste":     { site: "stevefame", mode: "local", description: "Demande de booking de Steve Fame" },
    "discographie-stevefame": { site: "stevefame", mode: "local", description: "Discographie et albums de Steve Fame" },
    "remix-cover":         { site: "famestyle", mode: "local", description: "Remix ou cover rock de Fame Style" },
    "artiste-ia":          { site: "chikas",   mode: "local",  description: "Chikas, artiste IA, et son EP FUSION PURE" },
    "rap-sans-explicite":  { site: "elpadredelacornus", mode: "local", description: "Rap sans contenu explicite, album Zone du Gourou" },
    "single-intimiste":    { site: "kingcognacbear", mode: "local", description: "Singles intimistes de King Cognac Bear" },
    "rock-metal-groupe":   { site: "ftn",      mode: "local",  description: "Rock/métal de groupe de F.T.N." },
    /* --- XchanGe --- */
    "compte-xchange":      { site: "xchange",  mode: "local",  description: "Compte, badge ou identifiant XchanGe (vérification par le compte créateur)" },
    "badge-verification":  { site: "xchange",  mode: "local",  description: "Vérifier un identifiant bloqué et attribuer son badge (or, bleu, vert)" },
    "fil-xchange":         { site: "xchange",  mode: "local",  description: "Classer le fil XchanGe par badge (algorithme du fil)" },
    "traduction-xchange":  { site: "xchange",  mode: "local",  description: "Auto-traduction FR/EN, posts originaux toujours affichés" },
    "compte-historique-vert": { site: "xchange", mode: "local", description: "Compte historique en badge vert (personne décédée, description Petit Robert / Wikidata)" },
    "publicite-xchange":   { site: "xchange",  mode: "local",  description: "Publicités XchanGe : 16 produits x 5 images, rotation" },
    /* --- Comptes, sessions, appareils (7 applications) --- */
    "connexion-compte":    { site: "omega-ai", mode: "local",  description: "Boîte de connexion obligatoire, création de compte, connexion par empreinte" },
    "double-pin":          { site: "omega-ai", mode: "serveur", route: "GET /api/pin/status (re-vérification 60 s)", description: "Double PIN, re-vérification serveur toutes les 60 s" },
    "session-refresh":     { site: "omega-ai", mode: "serveur", route: "POST /api/accounts/refresh — 404", description: "Refresh de session (15 min serveur, 1 h sans utilisation)" },
    "session-unique":      { site: "omega-ai", mode: "serveur", route: "serveur (409 already_connected manquant)", description: "Une seule connexion simultanée par compte et par application" },
    "appareil-confiance":  { site: "omega-ai", mode: "serveur", route: "POST /api/devices/register — 404", description: "Appareil de confiance : enregistrer le cellulaire de Steve" },
    "role-owner":          { site: "omega-ai", mode: "serveur", route: "GET /api/accounts/role — 404", description: "Rôle créateur owner (le serveur renvoie client)" },
    /* --- Argent : ordres et paiements (tous BLOQUÉS sans backend / décision) --- */
    "ordre-trading":       { site: "marketpulse", mode: "serveur", route: "serveur NDAX (session Steve + limites)", description: "Ordre de trading réel (max 10 $ par ordre, 5 ordres/jour, retraits interdits)" },
    "paiement-mp3":        { site: "r3rproduction", mode: "serveur", route: "PayPal MP3 — aucun parcours branché", description: "Paiement d'un MP3 (grille 0,50 $ / 1,79 $ / 4,20 $ CA)" },
    "paiement-abonnement": { site: "business-ultimum", mode: "serveur", route: "aucun parcours de paiement branché", description: "Paiement d'un abonnement (Business Ultimum, WB1, badges XchanGe)" },
    "publicite-meta":      { site: "relay",    mode: "local",  description: "Publicités Meta (3 concepts ; organique seulement pour l'instant, rien lancé, rien dépensé)" },
    /* --- Système : connecteurs, versions, auto-sync --- */
    "connecteur-statut":   { site: "famesoftware", mode: "local", description: "Registre des 300 connecteurs : statut, latence, lien" },
    "app-connect":         { site: "famesoftware", mode: "serveur", route: "App Connect — à venir, n'existe pas", description: "App Connect : couche de liaison / tableau de bord central des 300 connecteurs" },
    "version-auto":        { site: "famesoftware", mode: "local", description: "Date de version en ligne auto-mise à jour (fame-version.js)" },
    "auto-sync":           { site: "famesoftware", mode: "local", description: "Auto-sync des portails (FameSync, site-data.json) et hyper-liaison 16 sites" },
    /* --- Contenu artistes : pochettes, lecteurs, paroles --- */
    "pochette-album":      { site: "stevefame", mode: "local", description: "Pochette d'album (Parental Advisory 15 %, sans cacher les textes)" },
    "lecteur-45tours":     { site: "chikas",   mode: "local",  description: "Lecteur 45 tours avec pochette en cercle sur le vinyle (module partagé fame-45tours-cover.js)" },
    "paroles-titres":      { site: "chikas",   mode: "local",  description: "Paroles des titres (traduction incluse, sans inventer)" },
    /* --- Système --- */
    "visiteurs-16-sites":  { site: "omega-ai", mode: "local",  description: "Compter les visiteurs des 16 sites (module fame-visitors.js)" },
    "surveillance-sites":  { site: "bunkers-os-zeta", mode: "local", description: "Vérification quotidienne des 16 sites (200, liens, chiffres)" }
  };

  /* Types qui dépendent du site concerné : c'est ce site qui est spécialiste. */
  var TYPES_PAR_SITE = {
    "connecteur-gratuit": "Utiliser un connecteur gratuit (API publique, sans clé ou clé gratuite côté serveur) pour la tâche du site spécialiste",
    "verification-live":   "Vérifier qu'un site répond en direct (HTTP 200)",
    "correction-lien":     "Corriger un lien cassé sur un site",
    "contenu-site":        "Mettre à jour le contenu d'un site",
    "chiffres-artiste":    "Mettre à jour les chiffres d'un artiste (auditeurs, écoutes, titres)"
  };

  /* Sous-tâches d'une création combinée MP3 + JPG + MP4 (ordre : image d'abord,
     pour illustrer la chanson et la vidéo ; chaque sous-tâche est une tâche
     à part entière, avec son propre état). */
  var SOUS_TACHES_COMBINEES = ["creation-image", "creation-audio", "creation-video"];

  function getSite(slug) {
    if (!slug || !SITES[slug]) return null;
    var s = SITES[slug];
    return { slug: slug, nom: s.nom, responsable: s.responsable, conducteur: !!s.conducteur };
  }

  function listSites() { return Object.keys(SITES).map(getSite); }
  function conducteur() { return getSite(CONDUCTEUR); }

  function typesDeTache() {
    var out = Object.keys(TYPES).map(function (t) {
      return { type: t, site: TYPES[t].site, mode: TYPES[t].mode, description: TYPES[t].description };
    });
    Object.keys(TYPES_PAR_SITE).forEach(function (t) {
      out.push({ type: t, site: null, mode: "local", description: TYPES_PAR_SITE[t] + " (site à préciser)" });
    });
    return out;
  }

  /* routeTask(type, siteSlug) -> { route, site, nom, responsable, mode, ... }
     Une tâche inconnue revient non routée : OMEGA AI la qualifie en conversation
     (il demande une précision), il ne l'exécute pas et ne la détourne pas. */
  function routeTask(type, siteSlug) {
    if (TYPES_PAR_SITE[type]) {
      var coeur = getSite(siteSlug);
      if (!coeur) {
        return { route: false, site: null, type: type, mode: "local",
          action: "a-qualifier",
          raison: "Le type '" + type + "' dépend du site concerné : préciser le site (slug parmi les 16 sites)." };
      }
      return { route: true, site: coeur.slug, nom: coeur.nom, responsable: coeur.responsable,
        type: type, mode: "local",
        raison: TYPES_PAR_SITE[type] + " — le site concerné est son propre spécialiste." };
    }
    if (TYPES[type]) {
      var spec = TYPES[type];
      var c = getSite(spec.site);
      var r = { route: true, site: c.slug, nom: c.nom, responsable: c.responsable,
        type: type, mode: spec.mode, conducteur: CONDUCTEUR,
        raison: spec.description + " — spécialiste unique : " + c.nom + "." };
      if (spec.route) r.routeServeur = spec.route;
      if (type === "creation-combinee") r.sousTaches = SOUS_TACHES_COMBINEES.slice();
      return r;
    }
    return { route: false, site: null, type: type || null, mode: "local",
      action: "a-qualifier",
      raison: "Type de tâche inconnu : aucun site spécialiste. OMEGA AI (conducteur) le qualifie en conversation, sans l'exécuter." };
  }

  /* Classer une demande en langage naturel (mots-clés, sans IA) : le conducteur
     OMEGA AI s'en sert pour proposer un type, que l'utilisateur confirme. */
  var MOTS_CLES = [
    [/badge vert|personne historique|d[eé]c[eé]d[eé]/i, "compte-historique-vert"],
    [/recherch|trouve|google|wikip[eé]dia|source/i, "recherche-en-ligne"],
    [/image|jpg|photo|pochette|affiche/i, "creation-image"],
    [/vid[eé]o|mp4|clip/i, "creation-video"],
    [/mastering|masteris|hyper-master/i, "mastering-audio"],
    [/chanson|mp3|musique|audio|morceau/i, "creation-audio"],
    [/cours|bitcoin|btc|eth|trading|bourse/i, "cours-marche"],
    [/facture|devis|client/i, "devis-facture"],
    [/lien|est-ce s[uû]r|s[ée]curit/i, "analyse-lien"],
    [/publie|publication|facebook|instagram/i, "publication-sociale"],
    [/badge|v[eé]rifi|identifiant|@\w/i, "badge-verification"],
    [/booking|concert|show|spectacle/i, "booking-artiste"],
    [/pin|session|connexion|connecte|appareil de confiance/i, "connexion-compte"],
    [/paiement|payer|abonnement/i, "paiement-abonnement"],
    [/publicit|ads\b/i, "publicite-meta"],
    [/connecteur/i, "connecteur-statut"],
    [/paroles/i, "paroles-titres"],
    [/pochette/i, "pochette-album"],
    [/45 tours|vinyle/i, "lecteur-45tours"]
  ];

  function classerDemande(texte) {
    if (!texte) return null;
    /* Création combinée d'abord : les 3 formats (ou « en même temps » avec
       au moins 2 formats) ne doivent pas être classés comme un seul format. */
    var formats = 0;
    if (/mp3|chanson|audio|musique/i.test(texte)) formats++;
    if (/jpg|image|photo|pochette/i.test(texte)) formats++;
    if (/mp4|vid[eé]o|clip/i.test(texte)) formats++;
    if (formats >= 2) return "creation-combinee";
    for (var i = 0; i < MOTS_CLES.length; i++) {
      if (MOTS_CLES[i][0].test(texte)) return MOTS_CLES[i][1];
    }
    return null;
  }

  var api = {
    version: "2.0",
    conducteur: CONDUCTEUR,
    routeTask: routeTask,
    getSite: getSite,
    listSites: listSites,
    conducteurSite: conducteur,
    typesDeTache: typesDeTache,
    classerDemande: classerDemande,
    sousTachesCombinees: SOUS_TACHES_COMBINEES
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FameAutogestion = api;
})(typeof window !== "undefined" ? window : globalThis);
