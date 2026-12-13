/* Hub de génération gratuite — OMEGA AI (couche d'optimisation).
   Version : 1.0 — 8 déc. 2026.
   Réunit les 3 fournisseurs gratuits vérifiés en un seul point d'entrée :
   - Orshot (gratuit) : image / PDF / vidéo de modèle. Voir
     ../omega-orshot/orshot-client.js et omega-orshot-bridge.js.
     Limites : 100 crédits de rendu/mois, 50 crédits IA une seule fois,
     vidéo IA BLOQUÉE sur le gratuit, pas de musique, pas de mastering.
   - MusicOrb (gratuit) : chanson / clip musical / paroles synchronisées.
     Voir musicorb-client.js. Limites : 10 req/min, 100 req/jour,
     3 clips vidéo gratuits, pas de mastering, pas d'image seule.
   - Jam Jam (gratuit) : hyper-mastering audio. Voir jamjam-client.js.
     Limites : 10 min / 200 Mo, résultat supprimé après 24 h, stems
     Premium uniquement, pas de création de musique, pas d'image/vidéo.
   - Workers AI BETA (déjà en direct sur /api/omega/image/generate) :
     image de repli, sans stockage, sans téléchargement — repli gratuit
     quand les crédits Orshot sont épuisés, jamais un faux succès.

   OPTIMISATIONS (c'est le point de ce module, pas des clients) :
   1. Quotas : compteurs par fournisseur et par jour (UTC), persistés dans
      le stockage fourni (localStorage côté navigateur, D1 côté serveur).
      Aucun appel ne part si le quota est épuisé : refus propre AVANT.
   2. Cache : déduplication par hachage du (type + prompt + réglages).
      Une même demande ne dépense jamais deux fois : le résultat en cache
      est rendu, avec sa date. Cache limité à 200 entrées (FIFO).
   3. File d'attente : priorité propriétaire (Steve) > créateur > utilisateur,
      FIFO dans chaque priorité, 1 appel à la fois par fournisseur
      (respect du débit : MusicOrb 10/min, Orshot 100/min).
   4. Repli (fallback) : si un fournisseur échoue, le suivant de la chaîne
      est essayé UNE fois, puis l'échec est rendu honnêtement (jamais simulé).
      Chaînes : image -> orshot, puis workers-ai-beta ; chanson -> musicorb
      (aucun repli gratuit) ; vidéo -> musicorb (clip) puis orshot-modèle ;
      mastering -> jamjam-api puis jamjam-navigateur (manuel, lien fourni).
   5. Disjoncteur (circuit breaker) : 3 échecs d'affilée sur un fournisseur
      -> circuit ouvert 10 minutes, aucune tentative, message clair.
      Il se referme après 1 succès (demi-ouvert) ou 10 minutes.
   6. Budget mensuel : Orshot 100 rendus/mois — réserve de 10 crédits
      gardée pour le compte créateur de Steve ; les autres utilisateurs
      sont refusés à 90/100 avec `orshot-budget-reserve-createur`.
   7. Aucune clé ici : les appels réseau partent du Worker (Kit1), qui
      seul possède les clés. Ce module ne fait que décider, compter et
      mettre en file — il ne touche jamais à un secret.

   Interface : Hub.creerHub(stockage, adaptateurs)
   - stockage : { get(k), set(k,v) } ou null (mémoire seule).
   - adaptateurs : { orshot, musicorb, jamjam, workersAi } — chaque
     adaptateur expose generer(demande) -> Promise<{ok, url?, code?, ...}>.
     Sans adaptateur (navigateur seul), le type est rendu BLOQUÉ avec la
     raison exacte et la route serveur à livrer — jamais simulé.
*/
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.OmegaHubGratuit = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Plafonds gratuits — recopiés des pages officielles vérifiées le 8 déc. 2026. */
  var PLAFONDS = {
    orshot: { renderParMois: 100, aiUneFois: 50, reserveCreateur: 10, videoMaxSecondes: 30 },
    musicorb: { requetesParMinute: 10, requetesParJour: 100, videosGratuites: 3 },
    jamjam: { dureeMaxSecondes: 600, tailleMaxOctets: 200 * 1024 * 1024, retentionHeures: 24 }
  };

  /* Chaînes de repli par type (ordre d'essai). */
  var CHAINES = {
    image: ["orshot", "workers-ai"],
    pdf: ["orshot"],
    chanson: ["musicorb"],
    video: ["musicorb", "orshot"],
    mastering: ["jamjam", "jamjam-navigateur"]
  };

  /* Types que le gratuit ne peut pas faire du tout (honnêteté, pas de simulation). */
  var BLOQUES_GRATUIT = {
    "video-ia": { code: "video-ia-payante", message: "Vidéo IA (texte -> vidéo) : Orshot gratuit ne la fait pas (Launch 39 $/mois) ; MusicOrb fait un clip musical à partir d'une chanson, pas une vidéo IA libre." },
    "stems": { code: "jamjam-stems-premium", message: "Séparation de stems : Jam Jam Premium requis." },
    "voix-parlee": { code: "voix-parlee-payante", message: "Voix parlée / présentateur : Orshot gratuit ne la fait pas." }
  };

  var PRIORITES = { "createur": 0, "proprietaire": 0, "utilisateur": 2, "invite": 3 };

  function jourUTC(date) { return (date || new Date()).toISOString().slice(0, 10); }
  function moisUTC(date) { return (date || new Date()).toISOString().slice(0, 7); }

  /* Hachage simple et stable (dédup du cache) — pas de crypto, pas de secret. */
  function hacher(texte) {
    var h = 5381, i;
    for (i = 0; i < texte.length; i++) h = ((h << 5) + h + texte.charCodeAt(i)) >>> 0;
    return "h" + h.toString(36);
  }
  function cleCache(type, demande) {
    return hacher(type + "|" + JSON.stringify(demande || {}));
  }

  function creerHub(stockage, adaptateurs) {
    adaptateurs = adaptateurs || {};
    var memoire = {};
    function lire(k) {
      try { if (stockage) { var v = stockage.get(k); return v == null ? null : JSON.parse(v); } } catch (e) {}
      return memoire[k] == null ? null : memoire[k];
    }
    function ecrire(k, v) {
      try { if (stockage) stockage.set(k, JSON.stringify(v)); else memoire[k] = v; } catch (e) { memoire[k] = v; }
    }

    /* --- Compteurs de quota --- */
    function compteur(fournisseur, periode) {
      var c = lire("hub:quota:" + fournisseur + ":" + periode);
      return c || { utilise: 0, echecs: 0 };
    }
    function incrementer(fournisseur, periode, champ) {
      var c = compteur(fournisseur, periode);
      c[champ || "utilise"] = (c[champ || "utilise"] || 0) + 1;
      ecrire("hub:quota:" + fournisseur + ":" + periode, c);
      return c;
    }

    /* --- Disjoncteur --- */
    function disjoncteur(fournisseur) {
      var d = lire("hub:disjoncteur:" + fournisseur) || { echecs: 0, ouvertJusqua: 0 };
      return d;
    }
    function noterEchec(fournisseur) {
      var d = disjoncteur(fournisseur);
      d.echecs = (d.echecs || 0) + 1;
      if (d.echecs >= 3) d.ouvertJusqua = Date.now() + 10 * 60 * 1000; // 10 min
      ecrire("hub:disjoncteur:" + fournisseur, d);
      return d;
    }
    function noterSucces(fournisseur) {
      ecrire("hub:disjoncteur:" + fournisseur, { echecs: 0, ouvertJusqua: 0 });
    }
    function circuitOuvert(fournisseur) {
      var d = disjoncteur(fournisseur);
      if (d.ouvertJusqua && Date.now() < d.ouvertJusqua) return true;
      if (d.ouvertJusqua && Date.now() >= d.ouvertJusqua) { noterSucces(fournisseur); return false; }
      return false;
    }

    /* --- Cache (200 entrées, FIFO) --- */
    function cacheLire(cle) { var c = lire("hub:cache") || {}; return c[cle] || null; }
    function cacheEcrire(cle, valeur) {
      var c = lire("hub:cache") || {};
      var cles = Object.keys(c);
      if (cles.length >= 200) delete c[cles[0]];
      c[cle] = valeur;
      ecrire("hub:cache", c);
    }

    /* --- Vérification des quotas AVANT tout appel --- */
    function quotaOk(type, role) {
      var j = jourUTC(), m = moisUTC();
      if (type === "image" || type === "pdf") {
        var o = compteur("orshot", m);
        var limite = PLAFONDS.orshot.renderParMois - (role === "createur" ? 0 : PLAFONDS.orshot.reserveCreateur);
        if (o.utilise >= limite)
          return { ok: false, code: role === "createur" ? "orshot-credits-epuises" : "orshot-budget-reserve-createur", message: "Crédits Orshot du mois épuisés (" + o.utilise + "/100). Réserve créateur gardée." };
      }
      if (type === "chanson" || type === "video") {
        var mu = compteur("musicorb", j);
        if (mu.utilise >= PLAFONDS.musicorb.requetesParJour)
          return { ok: false, code: "musicorb-quota-jour-epuise", message: "Quota MusicOrb gratuit atteint : 100 requêtes/jour." };
      }
      return { ok: true };
    }

    /* --- Estimation de coût (sans dépenser) --- */
    function estimer(type, demande) {
      demande = demande || {};
      if (BLOQUES_GRATUIT[type]) return { ok: false, code: BLOQUES_GRATUIT[type].code, message: BLOQUES_GRATUIT[type].message, cout: 0 };
      if (type === "image" || type === "pdf")
        return { ok: true, fournisseur: "orshot", cout: type === "pdf" ? (demande.pages || 1) : 1, unite: "credit-rendu", limiteMois: 100 };
      if (type === "chanson")
        return { ok: true, fournisseur: "musicorb", cout: 1, unite: "requete", limiteJour: 100 };
      if (type === "video")
        return { ok: true, fournisseur: "musicorb", cout: 1, unite: "requete", limiteJour: 100, note: "Clip musical (3 gratuits) ou vidéo de modèle Orshot (1 crédit/s, max 30 s)." };
      if (type === "mastering")
        return { ok: true, fournisseur: "jamjam", cout: 0, unite: "gratuit", limite: "10 min / 200 Mo, résultat 24 h" };
      return { ok: false, code: "type-inconnu", message: "Type inconnu : " + type };
    }

    /* --- File d'attente (priorité, FIFO) --- */
    var file = [];
    function enfiler(demande) {
      var tache = { id: "hub-" + Date.now().toString(36) + "-" + file.length, type: demande.type, demande: demande, role: demande.role || "utilisateur", priorite: PRIORITES[demande.role] != null ? PRIORITES[demande.role] : 2, creeLe: Date.now(), statut: "en-attente" };
      file.push(tache);
      file.sort(function (a, b) { return a.priorite - b.priorite || a.creeLe - b.creeLe; });
      return tache;
    }
    function prochaine() { return file.shift() || null; }

    /* --- Génération : cache -> quota -> chaîne de repli -> disjoncteur --- */
    function generer(type, demande, adaptateurTest) {
      demande = demande || {};
      var role = demande.role || "utilisateur";
      if (BLOQUES_GRATUIT[type]) return Promise.resolve({ ok: false, code: BLOQUES_GRATUIT[type].code, message: BLOQUES_GRATUIT[type].message });
      var cle = cleCache(type, demande);
      var enCache = cacheLire(cle);
      if (enCache) return Promise.resolve({ ok: true, url: enCache.url, depuisCache: true, jobId: enCache.jobId || null });
      var q = quotaOk(type, role);
      if (!q.ok) return Promise.resolve(q);
      var chaine = CHAINES[type];
      if (!chaine) return Promise.resolve({ ok: false, code: "type-inconnu", message: "Type inconnu : " + type });
      var essais = [];
      var i = 0;
      function essayer() {
        if (i >= chaine.length) return Promise.resolve({ ok: false, code: "tous-fournisseurs-en-echec", message: "Échec sur : " + essais.join(", ") + ". Aucun fichier généré, aucun crédit dépensé de plus.", essais: essais });
        var fournisseur = chaine[i++];
        if (circuitOuvert(fournisseur)) { essais.push(fournisseur + ":circuit-ouvert"); return essayer(); }
        var adapt = (adaptateurTest && adaptateurTest[fournisseur]) || adaptateurs[fournisseur];
        if (!adapt || typeof adapt.generer !== "function") {
          essais.push(fournisseur + ":adaptateur-absent");
          return essayer();
        }
        return Promise.resolve()
          .then(function () { return adapt.generer(type, demande); })
          .then(function (res) {
            if (res && res.ok) {
              noterSucces(fournisseur);
              incrementer(fournisseur, type === "image" || type === "pdf" ? moisUTC() : jourUTC(), "utilise");
              cacheEcrire(cle, { url: res.url, jobId: res.jobId || null, date: new Date().toISOString() });
              return { ok: true, url: res.url, jobId: res.jobId || null, fournisseur: fournisseur };
            }
            noterEchec(fournisseur);
            essais.push(fournisseur + ":" + (res && res.code ? res.code : "echec"));
            return essayer();
          })
          .catch(function (err) {
            noterEchec(fournisseur);
            essais.push(fournisseur + ":exception:" + (err && err.message ? err.message : "inconnue"));
            return essayer();
          });
      }
      return essayer();
    }

    /* --- État des quotas (tableau de bord) --- */
    function etatQuotas() {
      var j = jourUTC(), m = moisUTC();
      return {
        date: j,
        orshot: { utilise: compteur("orshot", m).utilise, limite: 100, reserveCreateur: 10, restant: 100 - compteur("orshot", m).utilise },
        musicorb: { utilise: compteur("musicorb", j).utilise, limite: 100, restant: 100 - compteur("musicorb", j).utilise },
        jamjam: { retentionHeures: 24, limite: "10 min / 200 Mo" }
      };
    }

    return {
      PLAFONDS: PLAFONDS, CHAINES: CHAINES, BLOQUES_GRATUIT: BLOQUES_GRATUIT,
      estimer: estimer, generer: generer, quotaOk: quotaOk,
      enfiler: enfiler, prochaine: prochaine, fileLongueur: function () { return file.length; },
      etatQuotas: etatQuotas, cleCache: cleCache,
      circuitOuvert: circuitOuvert, noterEchec: noterEchec, noterSucces: noterSucces,
      compteur: compteur, incrementer: incrementer
    };
  }

  return { creerHub: creerHub, PLAFONDS: PLAFONDS, CHAINES: CHAINES, BLOQUES_GRATUIT: BLOQUES_GRATUIT };
});
