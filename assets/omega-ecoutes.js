"use strict";
/* OMEGA AI — Écoutes en direct, Steve Fame (compteur temps réel, staging).
 * Données RÉELLES SEULEMENT, lues sur GET /api/listens/total?site=stevefame
 * (serveur fame-server, v1.3.40 à venir — endpoint pas encore en ligne).
 * Base vérifiée : 194 250 écoutes (relevé 5 déc. 2026 ; 794 000+ tous temps).
 * Le compteur n'affiche JAMAIS 0 ni de lectures simulées : sans données
 * comptées, il affiche la base vérifiée 194 250.
 * Mesure différente des visites Web Analytics : une écoute = un titre lancé
 * dans le lecteur du portail Steve Fame. Les deux mesures ne sont jamais
 * additionnées ni confondues. Chargé paresseusement par omegaWatchDeferred
 * quand #sec-visites entre dans le champ (même mécanisme que
 * omega-visites.js). Rafraîchissement toutes les 30 s via Fame.every
 * (quasi temps réel ; 5 s -> 30 s le 2026-12-05 : à 5 s, 1 000 clients
 * = 12 000 req/min, soit 12x la rafale gratuite Workers de 1 000 req/min).
 * Endpoint absent (404/503) : re-sondage lent, 1 fois / 10 min seulement,
 * pour ne pas gaspiller le quota tant que /api/listens/total n'est pas
 * en ligne (v1.3.40). Aucun fetch() direct : tout passe par
 * Fame.fetchTimedFailover ; tout texte serveur passe par Fame.esc()
 * avant innerHTML. Français en dur, comme le reste d'OMEGA. */
(function () {
  /* Base vérifiée 194 250 (5 déc. 2026). Plancher absolu d'affichage :
   * le total affiché ne descend jamais sous cette valeur. */
  var BASE_VERIFIEE = 194250;
  var BASE_VERIFIEE_LABEL = "5 déc. 2026";

  var totalEl = document.getElementById("ecoutesTotal");
  var todayEl = document.getElementById("ecoutesAujourdhui");
  var majEl = document.getElementById("ecoutesMaj");
  var msg = document.getElementById("ecoutesMsg");
  if (!totalEl || !todayEl || !majEl || !msg) return; // bloc absent : rien à faire

  /* Dernière valeur connue : initialisée sur la base vérifiée, jamais 0,
   * jamais vide. Une erreur de fetch garde cette valeur. */
  var lastKnown = { total: BASE_VERIFIEE, today: null, checkedAt: null };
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
      return d.toLocaleString("fr-CA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch (e) { return d.toISOString().slice(0, 19).replace("T", " "); }
  }
  function setMsg(text, kind) {
    msg.textContent = text;
    msg.className = "msg show " + (kind || "info");
  }
  /* Affiche un total : le serveur renvoie le cumul (base 194 250 + lectures
   * du portail comptées) ; par sécurité, on ne descend jamais sous la base
   * vérifiée et on n'affiche jamais 0. « Aujourd'hui » reste « — » tant que
   * le serveur ne le fournit pas (jamais inventé). */
  function render(total, today, checkedAt) {
    var t = (typeof total === "number" && isFinite(total)) ? Math.max(total, BASE_VERIFIEE) : BASE_VERIFIEE;
    totalEl.textContent = fmtNum(t);
    todayEl.textContent = fmtNum(today);
    majEl.textContent = fmtDate(checkedAt);
  }
  /* Endpoint absent (404/503) : base vérifiée affichée, message clair. */
  function renderBaseSansServeur() {
    render(BASE_VERIFIEE, null, null);
    setMsg("Compteur serveur pas encore en ligne — base vérifiée affichée (194 250 écoutes, " + BASE_VERIFIEE_LABEL + ").", "info");
  }
  /* Erreur de fetch : on garde la dernière valeur connue, on ne réinitialise
   * rien, on ne met pas 0. */
  function renderPause() {
    render(lastKnown.total, lastKnown.today, lastKnown.checkedAt);
    setMsg("Mise à jour en pause — dernière valeur affichée.", "info");
  }

  function load() {
    if (Date.now() < absentUntil) return Promise.resolve(); // endpoint absent : attente lente
    if (!window.Fame || !Fame.fetchTimedFailover) {
      renderPause();
      return Promise.resolve();
    }
    return Fame.fetchTimedFailover("/api/listens/total?site=stevefame", 8000).then(function (r) {
      if (!r || !r.ok || !r.data) {
        if (r && (r.status === 404 || r.status === 503)) {
          absentUntil = Date.now() + 600000; // 10 min : ne pas marteler un endpoint absent
          renderBaseSansServeur();
        } else {
          renderPause();
        }
        return;
      }
      absentUntil = 0; // endpoint en ligne : cadence normale
      var data = r.data;
      if (typeof data.total !== "number" || !isFinite(data.total)) {
        renderBaseSansServeur();
        return;
      }
      lastKnown = {
        total: Math.max(data.total, BASE_VERIFIEE),
        today: (typeof data.today === "number" && isFinite(data.today)) ? data.today : null,
        checkedAt: data.checked_at || data.updated_at || null
      };
      render(lastKnown.total, lastKnown.today, lastKnown.checkedAt);
      setMsg("Écoutes réelles du portail Steve Fame — base vérifiée 194 250 (" + BASE_VERIFIEE_LABEL + ") + lectures du portail en temps réel." + (data.cached ? " Servies depuis le cache serveur." : ""), "ok");
    }).catch(function () {
      renderPause();
    });
  }

  /* Affichage immédiat de la base vérifiée avant même la première réponse
   * serveur : le compteur ne montre jamais « — » ni 0. */
  render(BASE_VERIFIEE, null, null);
  if (window.Fame && Fame.every) Fame.every(load, 30000);
  else { load(); setInterval(load, 30000); }
})();
