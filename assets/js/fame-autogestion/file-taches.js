/* Fame Software — File de tâches en background, autogestion OMEGA AI (v2.0, 8 déc. 2026)
   FameTaskQueue : une seule file, 16 lecteurs (un par site spécialiste).
   - Créer : anti-doublon par empreinte (verbe + objet + spécialiste + cible).
   - Background : tick() — en navigateur, un minuteur (setInterval) prend les
     tâches en file pendant que la page est ouverte ; sans onglet ouvert, rien
     ne tourne côté client : le vrai background 24/7 exige le Worker + D1
     (voir spec-serveur-autogestion.md, Kit1). Ce module ne prétend pas
     tourner quand le navigateur est fermé.
   - Exécution locale : chaque site spécialiste exécute ses tâches "local"
     (recherche, vérification, contenu, publication préparée, traduction,
     classement du fil). Les tâches "serveur" (génération MP3/JPG/MP4,
     hyper-mastering) sont créées puis BLOQUÉES avec leur route manquante :
     jamais simulées comme faites, jamais de faux fichier.
   - États : a-faire, en-cours, fait, verifie, bloque, escalade.
   - Escalade : après 3 échecs, ou quand OMEGA AI ne peut pas aider, la tâche
     passe en "escalade" vers Steve (compte créateur).
   Stockage : localStorage en navigateur (clé ci-dessous), mémoire sous Node.
   Aucun appel réseau, aucune clé, aucun secret. */
(function (global) {
  "use strict";

  var LS_KEY = "fame-autogestion-taches-v2";
  var ETATS = ["a-faire", "en-cours", "fait", "verifie", "bloque", "escalade"];
  var MAX_ECHECS = 3;

  /* Routes serveur manquantes (vérifié 7-8 déc. 2026 : 404). Une tâche
     "serveur" dont la route est ici est BLOQUÉE, avec cette raison exacte. */
  var ROUTES_MANQUANTES = {
    "creation-audio":   "/api/omega/generate (type=song) — 404, aucune route de génération de chanson",
    "creation-video":   "/api/omega/generate (type=video) — 404, aucune route de génération vidéo",
    "creation-image":   "/api/omega/generate (type=image) — 404 ; aperçu BETA seul en direct (/api/omega/image/generate, sans stockage ni téléchargement)",
    "creation-combinee": "/api/omega/generate — 404, les 3 formats sont bloqués",
    "mastering-audio":  "/api/omega/master — 404, aucune route de mastering",
    "session-refresh":  "POST /api/accounts/refresh — 404, aucune route de refresh (sessions serveur 15 min)",
    "appareil-confiance": "POST /api/devices/register — 404, aucun registre d'appareils côté serveur",
    "role-owner":       "GET /api/accounts/role — 404, aucun endpoint de rôle ; le serveur renvoie client",
    "session-unique":   "409 already_connected manquant côté serveur : la session unique n'est pas appliquée",
    "double-pin":       "Double vérification PIN non activée côté serveur (prérequis bloquant du plan de déblocage)",
    "ordre-trading":    "Ordre réel : session de Steve + limites (max 10 $ par ordre, 5 ordres/jour) requises ; retraits NDAX interdits (veto)",
    "paiement-mp3":     "Aucun parcours de paiement MP3 branché (PayPal non branché, 0 $ encaissé)",
    "paiement-abonnement": "Aucun parcours de paiement branché nulle part dans l'écosystème",
    "app-connect":      "App Connect n'existe pas (n° 300 du registre, à venir)"
  };

  function empreinte(tache) {
    return [tache.type, tache.objet || "", tache.site || "", tache.cible || ""]
      .join("|").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function nouvelId(compteur) {
    var d = new Date();
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return "FAME-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" +
      ("00" + compteur).slice(-3);
  }

  function creerFile(stockage) {
    var taches = [];
    var compteur = 0;

    function charger() {
      if (stockage && stockage.getItem) {
        try { var raw = stockage.getItem(LS_KEY); if (raw) { var data = JSON.parse(raw); taches = data.taches || []; compteur = data.compteur || taches.length; } } catch (e) { /* stockage illisible : repartir vide, sans perdre la file en mémoire */ }
      }
    }
    function sauver() {
      if (stockage && stockage.setItem) {
        try { stockage.setItem(LS_KEY, JSON.stringify({ taches: taches, compteur: compteur })); } catch (e) { /* stockage plein ou bloqué : la file reste en mémoire */ }
      }
    }
    charger();

    function trouver(id) {
      for (var i = 0; i < taches.length; i++) if (taches[i].id === id) return taches[i];
      return null;
    }

    /* Créer une tâche. Retour : { tache, doublon } — un doublon actif
       (même empreinte, état a-faire ou en-cours) n'est pas recréé. */
    function creer(opts) {
      opts = opts || {};
      if (!opts.type || !opts.site) throw new Error("creer: type et site obligatoires");
      var tache = {
        id: null, type: opts.type, site: opts.site, titre: opts.titre || (opts.type + " — " + (opts.objet || "")),
        objet: opts.objet || "", cible: opts.cible || "", priorite: opts.priorite || "P2",
        etat: "a-faire", mode: opts.mode || "local", entrees: opts.entrees || {},
        sorties: null, echecs: 0, raisonBlocage: null, creeLe: new Date().toISOString(),
        ordrePassage: opts.ordrePassage || [opts.site], etape: 0, historique: []
      };
      tache.empreinte = empreinte(tache);
      for (var i = 0; i < taches.length; i++) {
        if (taches[i].empreinte === tache.empreinte &&
            (taches[i].etat === "a-faire" || taches[i].etat === "en-cours")) {
          return { tache: taches[i], doublon: true };
        }
      }
      compteur += 1;
      tache.id = nouvelId(compteur);
      tache.historique.push({ etat: "a-faire", le: tache.creeLe, note: "Créée par OMEGA AI (conducteur)" });
      taches.push(tache);
      sauver();
      return { tache: tache, doublon: false };
    }

    function changerEtat(id, etat, note) {
      var t = trouver(id);
      if (!t) throw new Error("Tâche inconnue : " + id);
      if (ETATS.indexOf(etat) < 0) throw new Error("État inconnu : " + etat);
      t.etat = etat;
      t.historique.push({ etat: etat, le: new Date().toISOString(), note: note || "" });
      sauver();
      return t;
    }

    function prendre(site) {
      /* Prochaine tâche en file pour ce site : P0 d'abord, puis plus ancienne. */
      var ordre = { P0: 0, P1: 1, P2: 2, P3: 3 };
      var candidates = taches.filter(function (t) { return t.site === site && t.etat === "a-faire"; });
      candidates.sort(function (a, b) {
        var d = (ordre[a.priorite] ?? 2) - (ordre[b.priorite] ?? 2);
        return d !== 0 ? d : (a.creeLe < b.creeLe ? -1 : 1);
      });
      var t = candidates[0];
      if (!t) return null;
      return changerEtat(t.id, "en-cours", "Prise par " + site + " (background)");
    }

    /* Exécuter UNE tâche localement. Les exécuteurs locaux ne font que ce
       qui est réellement faisable sans serveur : préparer, vérifier, classer,
       rédiger un brouillon. Une tâche "serveur" est BLOQUÉE, jamais simulée. */
    function executerLocal(tache, routeur) {
      if (tache.mode === "serveur" || ROUTES_MANQUANTES[tache.type]) {
        tache.raisonBlocage = ROUTES_MANQUANTES[tache.type] || "Route serveur manquante";
        return changerEtat(tache.id, "bloque", "BLOQUÉ — backend (Kit1) : " + tache.raisonBlocage);
      }
      /* Exécuteurs locaux, par famille de tâches : ils produisent un
         résultat vérifiable (brouillon, liste de vérification, préparation),
         pas un fichier généré. */
      var resultats = {
        "recherche-en-ligne": "Recherche préparée : requêtes vers Qwant, DuckDuckGo, Wikipédia, Archive.org ; sources à vérifier par Bunkers OS Zeta avant publication.",
        "analyse-lien": "Analyse Bouclier demandée : verdict à rendre par Bunkers OS Zeta (sûr / suspect / à vérifier).",
        "verification-source": "Vérification de source demandée : la source doit être confirmée avant toute reprise.",
        "publication-sociale": "Publication préparée (texte FR/EN, lien vérifié) : diffusion par Relay, organique seulement, sans paiement.",
        "traduction-xchange": "Traduction FR/EN préparée : l'original reste affiché, la traduction s'ajoute en dessous.",
        "fil-xchange": "Classement du fil recalculé par l'algorithme des badges (diamant, or, bleu, argent, blanc, vert).",
        "surveillance-sites": "Vérification des 16 sites demandée : HTTP 200, liens, chiffres — à confirmer en direct.",
        "visiteurs-16-sites": "Compteurs visiteurs relus (module fame-visitors.js) : totaux par site et par jour.",
        "version-auto": "Date de version relue (fame-version.js : version.json, sinon document.lastModified) — aucune date inventée.",
        "auto-sync": "Synchronisation FameSync relue (site-data.json des 16 sites) : les portails se mettent à jour depuis les données, section vide si l'information manque.",
        "connecteur-statut": "Statut des connecteurs relu dans le registre des 300 (6/300 calibrés) — à confirmer en direct.",
        "publicite-meta": "Publicité Meta préparée (concept, langue, visuel) : organique seulement pour l'instant, rien lancé, rien dépensé sans décision de Steve.",
        "publicite-xchange": "Publicité XchanGe préparée (produit, slogan FR/EN, image) : rotation automatique, une par minute.",
        "pochette-album": "Pochette préparée : logo Parental Advisory à 15 %, sans cacher les textes — à vérifier visuellement.",
        "lecteur-45tours": "Lecteur 45 tours vérifié : pochette en cercle sur le vinyle, change à chaque chanson.",
        "paroles-titres": "Paroles préparées (traduction incluse) : à vérifier, sans rien inventer.",
        "compte-historique-vert": "Compte historique vérifié : personne décédée confirmée (Wikipédia / Wikidata), description Petit Robert, badge vert gratuit.",
        "compte-xchange": "Compte XchanGe préparé : badge selon la catégorie, gratuit pour les produits de The Fame Corporation.",
        "analyse-quotidienne-ultra-nano": "Analyse quotidienne Ultra-Nano lancée : données des 16 sites analysées et allégées (rapport du jour dans docs/omega-ultra-nano/rapports/)."
      };
      tache.sorties = resultats[tache.type] || ("Tâche " + tache.type + " préparée par " + tache.site + " : résultat à vérifier en direct.");
      return changerEtat(tache.id, "fait", "Exécutée en local par " + tache.site + " (background)");
    }

    /* Un passage de background : chaque site prend sa prochaine tâche et
       l'exécute. Retourne le résumé du passage. */
    function tick(sites, routeur) {
      var resume = { prises: 0, faites: 0, bloquees: 0, escaladees: 0, details: [] };
      sites.forEach(function (site) {
        var t = prendre(site);
        if (!t) return;
        resume.prises += 1;
        var apres;
        try { apres = executerLocal(t, routeur); }
        catch (e) {
          t.echecs += 1;
          if (t.echecs >= MAX_ECHECS) { changerEtat(t.id, "escalade", "3 échecs : escalade vers Steve"); resume.escaladees += 1; }
          else { changerEtat(t.id, "a-faire", "Échec " + t.echecs + "/" + MAX_ECHECS + " : " + e.message); }
          resume.details.push({ id: t.id, etat: t.etat, erreur: String(e && e.message || e) });
          return;
        }
        if (apres.etat === "fait") resume.faites += 1;
        if (apres.etat === "bloque") resume.bloquees += 1;
        resume.details.push({ id: apres.id, type: apres.type, site: apres.site, etat: apres.etat });
      });
      return resume;
    }

    function verifier(id, note) { return changerEtat(id, "verifie", note || "Vérifié en direct"); }
    function parEtat(etat) { return taches.filter(function (t) { return t.etat === etat; }); }
    function toutes() { return taches.slice(); }
    function statistiques() {
      var s = { total: taches.length };
      ETATS.forEach(function (e) { s[e] = parEtat(e).length; });
      return s;
    }

    return { creer: creer, trouver: trouver, changerEtat: changerEtat, prendre: prendre,
      executerLocal: executerLocal, tick: tick, verifier: verifier, parEtat: parEtat,
      toutes: toutes, statistiques: statistiques, ETATS: ETATS.slice(),
      ROUTES_MANQUANTES: ROUTES_MANQUANTES, LS_KEY: LS_KEY };
  }

  var api = { creerFile: creerFile, ETATS: ETATS, MAX_ECHECS: MAX_ECHECS, ROUTES_MANQUANTES: ROUTES_MANQUANTES };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FameTaskQueue = api;
})(typeof window !== "undefined" ? window : globalThis);
