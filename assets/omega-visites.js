"use strict";
/* OMEGA AI — Visites des 16 sites (compteur Web Analytics, staging).
 * Données RÉELLES SEULEMENT, lues sur GET /api/analytics/visits (serveur
 * fame-server, v1.3.39 à venir). Tant que l'endpoint n'existe pas ou ne
 * renvoie rien, la section affiche « Données indisponibles » — JAMAIS de
 * chiffres inventés. Chargé paresseusement par omegaWatchDeferred quand
 * #sec-visites entre dans le champ (comme omega-gestion.js / omega-chat.js).
 * Rafraîchissement toutes les 60 s via Fame.every. Aucun fetch() direct :
 * tout passe par Fame.fetchTimedFailover ; tout texte serveur passe par
 * Fame.esc() avant innerHTML.
 * Endpoint absent (404/503) : re-sondage lent, 1 fois / 30 min seulement
 * (2026-12-05 : /api/analytics/visits n'existe pas encore, chaque
 * visiteur gaspillait 1 req/min en 404). */
(function () {
  var SITES = [
    { path: "/relay", name: "Relay" },
    { path: "/marketpulse", name: "MarketPulse" },
    { path: "/business-ultimum", name: "Business Ultimum" },
    { path: "/omega-ai", name: "OMEGA AI" },
    { path: "/bunkers-os-zeta", name: "Bunkers OS Zeta" },
    { path: "/wb1", name: "WB1" },
    { path: "/famesoftware", name: "Fame Software" },
    { path: "/thefamecorporation", name: "The Fame Corporation" },
    { path: "/r3rproduction", name: "R3R Production" },
    { path: "/stevefame", name: "Steve Fame" },
    { path: "/chikas", name: "Chikas" },
    { path: "/elpadredelacornus", name: "El-Padré de la Cornus" },
    { path: "/kingcognacbear", name: "King Cognac Bear" },
    { path: "/famestyle", name: "Fame Style" },
    { path: "/ftn", name: "F.T.N." }
  ];
  var grid = document.getElementById("visitesGrid");
  var msg = document.getElementById("visitesMsg");
  var totalVisitesEl = document.getElementById("visitesTotalVisites");
  var totalPagesEl = document.getElementById("visitesTotalPages");
  var majEl = document.getElementById("visitesMaj");
  if (!grid || !msg) return; // section absente : rien à faire

  /* Re-sondage lent tant que l'endpoint est absent : timestamp avant
   * lequel load() ne fait aucun fetch (voir load()). */
  var absentUntil = 0;

  function esc(v) {
    return (window.Fame && Fame.esc) ? Fame.esc(v) : String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtNum(n) {
    if (typeof n !== "number" || !isFinite(n)) return "—";
    try { return n.toLocaleString("fr-CA"); } catch (e) { return String(n); }
  }
  function fmtDate(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    try {
      return d.toLocaleString("fr-CA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch (e) { return d.toISOString().slice(0, 16).replace("T", " "); }
  }
  function setMsg(text, kind) {
    msg.textContent = text;
    msg.className = "msg show " + (kind || "info");
  }
  function setTotals(visits, pageviews, checkedAt) {
    if (totalVisitesEl) totalVisitesEl.textContent = fmtNum(visits);
    if (totalPagesEl) totalPagesEl.textContent = fmtNum(pageviews);
    if (majEl) majEl.textContent = fmtDate(checkedAt);
  }

  /* Cartes des 16 sites. Les noms et chemins viennent de la liste locale
   * (configuration, pas des données) ; seuls visites/pages vues viennent
   * du serveur. Sans données : « — » et badge « Indisponible », aucun
   * chiffre inventé. */
  function renderCards(byPath) {
    var html = "";
    SITES.forEach(function (site) {
      var d = (byPath && byPath[site.path]) || null;
      var has = d && typeof d.visits === "number" && typeof d.pageviews === "number";
      var badge = has
        ? (d.visits > 0 ? '<span class="badge live">Données reçues</span>' : '<span class="badge unknown">Aucune visite</span>')
        : '<span class="badge unavailable">Indisponible</span>';
      html += '<article class="card visites-card"><div class="top"><div>'
        + '<div class="visites-name">' + esc(site.name) + '</div>'
        + '<div class="visites-path">' + esc(site.path) + '</div></div>'
        + badge + '</div>'
        + '<div class="visites-num">' + (has ? esc(fmtNum(d.visits)) : "—") + '</div>'
        + '<div class="mini-data">'
        + '<div class="row"><span>Visites</span><b>' + (has ? esc(fmtNum(d.visits)) : "—") + '</b></div>'
        + '<div class="row"><span>Pages vues</span><b>' + (has ? esc(fmtNum(d.pageviews)) : "—") + '</b></div>'
        + '</div></article>';
    });
    grid.innerHTML = html;
  }

  function renderUnavailable(text) {
    setTotals(null, null, null);
    renderCards(null);
    setMsg(text, "info");
  }

  function load() {
    if (Date.now() < absentUntil) return Promise.resolve(); // endpoint absent : attente lente
    if (!window.Fame || !Fame.fetchTimedFailover) {
      renderUnavailable("Données indisponibles — le module Fame n’est pas chargé, impossible de lire le compteur serveur.");
      return Promise.resolve();
    }
    return Fame.fetchTimedFailover("/api/analytics/visits", 8000).then(function (r) {
      if (!r || !r.ok || !r.data) {
        if (r && r.timeout) {
          renderUnavailable("Données indisponibles — le serveur ne répond pas pour le moment (délai dépassé). Réessai automatique dans 60 secondes.");
        } else if (r && (r.status === 404 || r.status === 503)) {
          absentUntil = Date.now() + 1800000; // 30 min : ne pas marteler un endpoint absent
          renderUnavailable("Données indisponibles — le compteur serveur n’est pas encore en ligne (endpoint /api/analytics/visits absent). Aucun chiffre affiché.");
        } else {
          renderUnavailable("Données indisponibles — le compteur serveur a renvoyé une erreur (HTTP " + (r ? r.status : "?") + "). Aucun chiffre affiché.");
        }
        return;
      }
      var data = r.data;
      absentUntil = 0; // endpoint en ligne : cadence normale
      if (!Array.isArray(data.sites) || data.sites.length === 0) {
        setTotals(data.total_visits, data.total_pageviews, data.checked_at);
        renderCards(null);
        setMsg("Pas de données collectées pour l’instant — le compteur est en ligne mais Cloudflare Web Analytics n’a encore remonté aucune visite.", "info");
        return;
      }
      var byPath = {};
      var sumV = 0, sumP = 0;
      data.sites.forEach(function (s) {
        if (!s || typeof s.path !== "string") return;
        byPath[s.path] = s;
        if (typeof s.visits === "number") sumV += s.visits;
        if (typeof s.pageviews === "number") sumP += s.pageviews;
      });
      var totalV = typeof data.total_visits === "number" ? data.total_visits : sumV;
      var totalP = typeof data.total_pageviews === "number" ? data.total_pageviews : sumP;
      setTotals(totalV, totalP, data.checked_at);
      renderCards(byPath);
      setMsg("Données réelles Cloudflare Web Analytics (30 derniers jours)" + (data.cached ? " — servies depuis le cache serveur (60 s)." : "."), "ok");
    }).catch(function () {
      renderUnavailable("Données indisponibles — impossible de joindre le serveur pour le moment. Réessai automatique dans 60 secondes.");
    });
  }

  if (window.Fame && Fame.every) Fame.every(load, 60000);
  else { load(); setInterval(load, 60000); }
})();
