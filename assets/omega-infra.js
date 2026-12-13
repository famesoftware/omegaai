"use strict";
/* OMEGA AI — Analyse infra temps réel des 16 sites (v1.3.64, en ligne).
 * Données RÉELLES SEULEMENT, lues sur GET /api/omega/infra/status (serveur
 * fame-server, v1.3.62). Tant que l'endpoint n'existe pas ou ne renvoie
 * rien, la section affiche « Données indisponibles » — JAMAIS de chiffres
 * inventés. Le % affiché est la baseline manuelle (recomptage 2026-12-09 :
 * 1 154/1 600 = 72,1 %) + deltas live prouvés par 64 sondes (cycle serveur
 * 15 min) ; chaque point est justifié par une vérification live ou par le
 * recomptage manuel. Rafraîchissement toutes les 60 s via Fame.every.
 * Aucun fetch() direct : tout passe par Fame.fetchTimedFailover ; tout
 * texte serveur passe par Fame.esc() avant innerHTML. Endpoint absent
 * (404/503) : re-sondage lent, 1 fois / 30 min seulement (comme
 * omega-visites.js). FR/EN : data-fr/data-en dans le HTML statique,
 * t() ici pour les textes générés, réaffichage sur omegaSetLang et sur
 * changement de l'attribut lang. */
(function () {
  var section = document.getElementById("omega-infra-dashboard-section");
  if (!section) return; // section absente : rien à faire
  var grid = document.getElementById("omegaInfraGrid");
  var msg = document.getElementById("omegaInfraMsg");
  var totalEl = document.getElementById("omegaInfraTotal");
  var pctEl = document.getElementById("omegaInfraPct");
  var barEl = document.getElementById("omegaInfraBarFill");
  var majEl = document.getElementById("omegaInfraMaj");
  var serverEl = document.getElementById("omegaInfraServer");
  var eventsEl = document.getElementById("omegaInfraEvents");
  if (!grid || !msg) return;

  /* Re-sondage lent tant que l'endpoint est absent : timestamp avant
   * lequel load() ne fait aucun fetch (voir load()). */
  var absentUntil = 0;
  var lastData = null;

  function lang() {
    var l = (document.documentElement && document.documentElement.getAttribute("lang")) || "fr";
    return (l || "fr").slice(0, 2).toLowerCase() === "en" ? "en" : "fr";
  }
  function t(fr, en) { return lang() === "en" ? en : fr; }
  function esc(v) {
    return (window.Fame && Fame.esc) ? Fame.esc(v) : String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtNum(n) {
    if (typeof n !== "number" || !isFinite(n)) return "—";
    try { return n.toLocaleString("fr-CA"); } catch (e) { return String(n); }
  }
  function fmtPct(n) {
    if (typeof n !== "number" || !isFinite(n)) return "—";
    return String(n).replace(".", ",") + " %";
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
  function setSummary(total, pct, checkedAt) {
    if (totalEl) totalEl.textContent = (typeof total === "number" ? fmtNum(total) : "—") + " / 1 600";
    if (pctEl) pctEl.textContent = fmtPct(pct);
    if (barEl) barEl.style.width = (typeof pct === "number" && isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0) + "%";
    if (majEl) majEl.textContent = fmtDate(checkedAt);
  }
  function setServer(server, load) {
    if (!serverEl) return;
    if (!server || !Array.isArray(server.nodes) || server.nodes.length === 0) {
      serverEl.textContent = t("Serveur : données indisponibles", "Server: data unavailable");
      return;
    }
    var parts = server.nodes.map(function (n) {
      return (n && n.id ? String(n.id) : "?") + " " + (n && n.version ? String(n.version) : "—") + (n && n.online === false ? " (" + t("hors ligne", "offline") + ")" : "");
    });
    var loadTxt = "";
    if (load && typeof load === "object") {
      var q = (load.tasks && typeof load.tasks.queued === "number") ? load.tasks.queued : null;
      var r = (load.tasks && typeof load.tasks.running === "number") ? load.tasks.running : null;
      loadTxt = " · " + t("File OMEGA", "OMEGA queue") + " : " + (load.level || "—")
        + ((q !== null || r !== null) ? " (" + (q !== null ? q : "—") + " " + t("en attente", "queued") + ", " + (r !== null ? r : "—") + " " + t("en cours", "running") + ")" : "");
    }
    serverEl.textContent = t("Serveur", "Server") + " : " + parts.join(" · ") + loadTxt;
  }
  function renderEvents(events) {
    if (!eventsEl) return;
    if (!Array.isArray(events) || events.length === 0) {
      eventsEl.textContent = "";
      return;
    }
    var html = "<div>" + esc(t("Derniers changements détectés", "Latest detected changes")) + " :</div><ul>";
    events.slice(0, 5).forEach(function (e) {
      var delta = (typeof e.points_delta === "number" && e.points_delta > 0 ? "+" : "") + (typeof e.points_delta === "number" ? e.points_delta : "—");
      html += "<li>" + esc(e.site || "?") + " · " + esc(e.check_id || "?") + " : " + esc(delta) + " (" + esc(fmtDate(e.created_at)) + ")</li>";
    });
    html += "</ul>";
    eventsEl.innerHTML = html;
  }

  /* Cartes des 16 sites. Les noms viennent du serveur (configuration
   * servie) ; seuls total/piliers viennent des sondes live. Sans données :
   * « — » et badge « Indisponible », aucun chiffre inventé. */
  function renderCards(sites) {
    var html = "";
    (sites || []).forEach(function (s) {
      var has = s && typeof s.total === "number" && s.pillars && typeof s.pillars === "object";
      var p = has ? s.pillars : {};
      var badge = has
        ? '<span class="badge live">' + esc(t("Vérifié", "Verified")) + "</span>"
        : '<span class="badge unavailable">' + esc(t("Indisponible", "Unavailable")) + "</span>";
      html += '<article class="card visites-card"><div class="top"><div>'
        + '<div class="visites-name">' + esc(s && s.name ? s.name : (s && s.id ? s.id : "?")) + "</div>"
        + '<div class="visites-path">' + esc(s && s.id ? s.id : "") + "</div></div>"
        + badge + "</div>"
        + '<div class="visites-num">' + (has ? esc(fmtNum(s.total)) : "—") + ' <span style="font-size:.85rem">/ 100</span></div>'
        + '<div class="mini-data">'
        + '<div class="row"><span>A</span><b>' + (typeof p.A === "number" ? p.A : "—") + "</b></div>"
        + '<div class="row"><span>B</span><b>' + (typeof p.B === "number" ? p.B : "—") + "</b></div>"
        + '<div class="row"><span>C</span><b>' + (typeof p.C === "number" ? p.C : "—") + "</b></div>"
        + '<div class="row"><span>D</span><b>' + (typeof p.D === "number" ? p.D : "—") + "</b></div>"
        + '<div class="row"><span>E</span><b>' + (typeof p.E === "number" ? p.E : "—") + "</b></div>"
        + "</div></article>";
    });
    grid.innerHTML = html;
  }

  function render(data) {
    lastData = data;
    if (!data || typeof data.total !== "number" || !Array.isArray(data.sites)) {
      renderUnavailable(t("Données indisponibles — le serveur n’a pas renvoyé d’analyse (réponse incomplète). Aucun chiffre affiché.", "Data unavailable — the server did not return an analysis (incomplete response). No figures shown."));
      return;
    }
    setSummary(data.total, data.pct, data.last_run_at || data.checked_at);
    setServer(data.server, data.server && data.server.load);
    renderCards(data.sites);
    renderEvents(data.events);
    if (data.live === false) {
      setMsg((data.message ? String(data.message) : t("Analyse en attente de son premier cycle serveur (toutes les 15 min).", "Analysis waiting for its first server cycle (every 15 min).")) + " " + t("Chiffres affichés : baseline manuelle du recomptage 2026-12-09.", "Figures shown: manual baseline from the 2026-12-09 recount."), "info");
    } else {
      setMsg(t("Analyse en direct — cycle serveur toutes les 15 min, affichage rafraîchi toutes les 60 s. Chaque point est justifié par une vérification live ou par le recomptage manuel du 2026-12-09.", "Live analysis — server cycle every 15 min, display refreshed every 60 s. Every point is backed by a live check or by the manual 2026-12-09 recount."), "ok");
    }
  }

  function renderUnavailable(text) {
    setSummary(null, null, null);
    setServer(null, null);
    renderCards(null);
    renderEvents(null);
    setMsg(text, "info");
  }

  function load() {
    if (Date.now() < absentUntil) return Promise.resolve(); // endpoint absent : attente lente
    if (!window.Fame || !Fame.fetchTimedFailover) {
      renderUnavailable(t("Données indisponibles — le module Fame n’est pas chargé, impossible de lire l’analyse serveur.", "Data unavailable — the Fame module is not loaded, cannot read the server analysis."));
      return Promise.resolve();
    }
    return Fame.fetchTimedFailover("/api/omega/infra/status", 8000).then(function (r) {
      if (!r || !r.ok || !r.data) {
        if (r && r.timeout) {
          renderUnavailable(t("Données indisponibles — le serveur ne répond pas pour le moment (délai dépassé). Réessai automatique dans 60 secondes.", "Data unavailable — the server is not responding right now (timeout). Automatic retry in 60 seconds."));
        } else if (r && (r.status === 404 || r.status === 503)) {
          absentUntil = Date.now() + 1800000; // 30 min : ne pas marteler un endpoint absent
          renderUnavailable(t("Données indisponibles — l’analyse serveur n’est pas encore en ligne (endpoint /api/omega/infra/status absent). Aucun chiffre affiché.", "Data unavailable — the server analysis is not online yet (endpoint /api/omega/infra/status missing). No figures shown."));
        } else {
          renderUnavailable(t("Données indisponibles — le serveur a renvoyé une erreur (HTTP ", "Data unavailable — the server returned an error (HTTP ") + (r ? r.status : "?") + "). " + t("Aucun chiffre affiché.", "No figures shown."));
        }
        return;
      }
      absentUntil = 0; // endpoint en ligne : cadence normale
      render(r.data);
    }).catch(function () {
      renderUnavailable(t("Données indisponibles — impossible de joindre le serveur pour le moment. Réessai automatique dans 60 secondes.", "Data unavailable — cannot reach the server right now. Automatic retry in 60 seconds."));
    });
  }

  /* Changement de langue FR/EN : réafficher les textes générés. */
  function applyLang() { if (lastData) render(lastData); }
  if (window.omegaSetLang && !window.__omegaInfraLangHooked) {
    window.__omegaInfraLangHooked = true;
    var prevSetLang = window.omegaSetLang;
    window.omegaSetLang = function (l) { prevSetLang(l); applyLang(); };
  }
  ["omegaLangFR", "omegaLangEN"].forEach(function (id) {
    var b = document.getElementById(id);
    if (b) b.addEventListener("click", function () { setTimeout(applyLang, 0); });
  });
  if (typeof MutationObserver === "function" && document.documentElement) {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        if (muts[i].attributeName === "lang") { applyLang(); break; }
      }
    }).observe(document.documentElement, { attributes: true });
  }

  if (window.Fame && Fame.every) Fame.every(load, 60000);
  else { load(); setInterval(load, 60000); }
})();
