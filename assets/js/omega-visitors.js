/**
 * OmegaVisitors v1.0.0 — OMEGA AI : visiteurs des 16 sites Fame Software
 * ------------------------------------------------------------------------
 * Tableau de bord + calculateur de questions visiteurs pour OMEGA AI.
 *
 * Sources de données (par ordre de priorité) :
 *  1. Serveur : GET https://fame-server.thastevefame.workers.dev/api/visitors/summary
 *     (route à créer par Kit1 — voir SPEC-SERVEUR-VISITEURS.md).
 *     Tant qu'elle répond 404 : on l'affiche honnêtement et on passe au local.
 *  2. Local : window.FameVisitors (fame-visitors.js) — données de CE
 *     navigateur sur CE site. Partiel par construction : localStorage est
 *     par origine, OMEGA AI (thefamecorporation.github.io) ne peut PAS
 *     lire les compteurs des sites r3rproduction.github.io.
 *
 * Aucune clé, aucun secret, aucun compte. Ne bloque jamais le chat :
 * si aucune donnée n'existe, la réponse le dit.
 *
 * Usage :
 *   <script src="assets/js/fame-visitors.js"></script>
 *   <script src="assets/js/omega-visitors.js"></script>
 *   OmegaVisitors.answer("Combien de visiteurs sur Relay aujourd'hui ?")
 *   OmegaVisitors.answer("Which site is the most visited?", "en")
 *   OmegaVisitors.renderDashboard(document.getElementById("visitors-board"))
 *   OmegaVisitors.isVisitorQuestion("total des 16 sites cette semaine ?") // true
 *
 * Branchement dans le chat OMEGA AI : voir BRANCHEMENT-CHAT.md
 * (si la question parle de visiteurs, répondre avec les chiffres
 * calculés au lieu d'appeler POST /api/omega/ask).
 */
(function (global) {
  "use strict";

  var VERSION = "1.0.0";
  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var SUMMARY_URL = SERVER + "/api/visitors/summary";

  var SITES = [
    { slug: "famesoftware", name: "Fame Software" },
    { slug: "thefamecorporation", name: "The Fame Corporation" },
    { slug: "r3rproduction", name: "R3R Production" },
    { slug: "stevefame", name: "Steve Fame" },
    { slug: "famestyle", name: "Fame Style" },
    { slug: "chikas", name: "Chikas" },
    { slug: "elpadredelacornus", name: "El-Padré de la Cornus" },
    { slug: "kingcognacbear", name: "King Cognac Bear" },
    { slug: "ftn", name: "F.T.N." },
    { slug: "relay", name: "Relay" },
    { slug: "omega-ai", name: "OMEGA AI" },
    { slug: "marketpulse", name: "MarketPulse" },
    { slug: "business-ultimum", name: "Business Ultimum" },
    { slug: "bunkers-os-zeta", name: "Bunkers OS Zeta" },
    { slug: "wb1", name: "WB1" },
    { slug: "xchange", name: "XchanGe" }
  ];
  var BY_SLUG = {};
  SITES.forEach(function (s) { BY_SLUG[s.slug] = s; });

  /* ---------- détection de la langue ---------- */
  function detectLang(question, forced) {
    if (forced === "en" || forced === "fr") return forced;
    var q = (question || "").toLowerCase();
    if (/\b(how many|which site|most visited|total|visitors|unique|page views|this week|this month|today|yesterday)\b/.test(q)) return "en";
    return "fr";
  }

  /* ---------- textes FR / EN ---------- */
  var T = {
    fr: {
      noData: "Je n'ai encore aucune donnée de visiteurs : le module de comptage vient d'être installé et l'historique commence aujourd'hui. Aucun historique rétroactif n'existe.",
      serverDown: "Données serveur non disponibles (la route /api/visitors/summary n'existe pas encore côté serveur). Chiffres ci-dessous : données locales de ce navigateur uniquement.",
      localNote: "Données locales (ce navigateur, ce site) — pas un total exact des 16 sites : seul le serveur centralisé donnera le vrai total.",
      serverNote: "Données serveur centralisées — total exact des 16 sites.",
      todaySite: function (name, u, v) { return name + " aujourd'hui : " + u + " visiteur(s) unique(s), " + v + " page(s) vue(s)."; },
      yesterdaySite: function (name, u, v) { return name + " hier : " + u + " visiteur(s) unique(s), " + v + " page(s) vue(s)."; },
      weekSite: function (name, u, v) { return name + " cette semaine (7 jours) : " + u + " visiteur(s) unique(s), " + v + " page(s) vue(s)."; },
      monthSite: function (name, u, v) { return name + " ce mois-ci (30 jours) : " + u + " visiteur(s) unique(s), " + v + " page(s) vue(s)."; },
      totalToday: function (u, v) { return "Total des 16 sites aujourd'hui : " + u + " visiteur(s) unique(s), " + v + " page(s) vue(s)."; },
      totalWeek: function (u, v) { return "Total des 16 sites cette semaine (7 jours) : " + u + " visiteur(s) unique(s), " + v + " page(s) vue(s)."; },
      totalMonth: function (u, v) { return "Total des 16 sites ce mois-ci (30 jours) : " + u + " visiteur(s) unique(s), " + v + " page(s) vue(s)."; },
      topSite: function (name, v, u) { return "Le site le plus visité cette semaine est " + name + " : " + v + " page(s) vue(s), " + u + " visiteur(s) unique(s)."; },
      noTopSite: "Aucun site n'a encore enregistré de visite cette semaine.",
      explain: "Différence : « visiteurs uniques » = nombre de jours distincts avec au moins une visite (par navigateur, en local) — ou nombre de navigateurs distincts (côté serveur). « Pages vues » = nombre total de chargements de page, y compris les visites répétées. Les pages vues sont donc toujours supérieures ou égales aux visiteurs uniques.",
      unknownSite: "Je ne connais pas ce site. Les 16 sites sont : ",
      dashboardTitle: "Visiteurs des 16 sites",
      colSite: "Site", colToday: "Aujourd'hui", colWeek: "7 jours", colMonth: "30 jours",
      colUniques: "Visiteurs uniques", colViews: "Pages vues",
      totalRow: "TOTAL (16 sites)"
    },
    en: {
      noData: "I have no visitor data yet: the counting module was just installed and history starts today. No retroactive history exists.",
      serverDown: "Server data unavailable (the /api/visitors/summary route does not exist on the server yet). Figures below are from this browser's local data only.",
      localNote: "Local data (this browser, this site) — not an exact 16-site total: only the centralised server will give the true total.",
      serverNote: "Centralised server data — exact 16-site total.",
      todaySite: function (name, u, v) { return name + " today: " + u + " unique visitor(s), " + v + " page view(s)."; },
      yesterdaySite: function (name, u, v) { return name + " yesterday: " + u + " unique visitor(s), " + v + " page view(s)."; },
      weekSite: function (name, u, v) { return name + " this week (7 days): " + u + " unique visitor(s), " + v + " page view(s)."; },
      monthSite: function (name, u, v) { return name + " this month (30 days): " + u + " unique visitor(s), " + v + " page view(s)."; },
      totalToday: function (u, v) { return "Total across the 16 sites today: " + u + " unique visitor(s), " + v + " page view(s)."; },
      totalWeek: function (u, v) { return "Total across the 16 sites this week (7 days): " + u + " unique visitor(s), " + v + " page view(s)."; },
      totalMonth: function (u, v) { return "Total across the 16 sites this month (30 days): " + u + " unique visitor(s), " + v + " page view(s)."; },
      topSite: function (name, v, u) { return "The most visited site this week is " + name + ": " + v + " page view(s), " + u + " unique visitor(s)."; },
      noTopSite: "No site has recorded a visit this week yet.",
      explain: "Difference: 'unique visitors' = number of distinct days with at least one visit (per browser, locally) — or number of distinct browsers (server-side). 'Page views' = total number of page loads, including repeat visits. Page views are therefore always greater than or equal to unique visitors.",
      unknownSite: "I don't know that site. The 16 sites are: ",
      dashboardTitle: "Visitors across the 16 sites",
      colSite: "Site", colToday: "Today", colWeek: "7 days", colMonth: "30 days",
      colUniques: "Unique visitors", colViews: "Page views",
      totalRow: "TOTAL (16 sites)"
    }
  };

  /* ---------- source de données ---------- */
  var serverCache = null;   /* { ok: bool, data: {...} | null } */
  var serverTried = false;

  function localData() {
    if (global.FameVisitors && typeof global.FameVisitors.getAll === "function") {
      try { return { ok: true, data: global.FameVisitors.getAll(), source: "local" }; } catch (e) { /* tombe plus bas */ }
    }
    return { ok: false, data: null, source: "none" };
  }

  /* GET /api/visitors/summary — 404 pour l'instant (7 déc. 2026).
     Renvoie null tant que la route n'existe pas ; ne lève jamais. */
  function fetchServerSummary() {
    if (typeof global.fetch !== "function") return Promise.resolve(null);
    /* Cache client v1.0.0 (fame-cache.js) : le résumé visiteurs est mis en
       cache 10 min et partagé entre les rendus du tableau de bord ; sans
       fame-cache.js, comportement d'avant (1 tentative par page). */
    var fetchSummary = function () {
      return global.fetch(SUMMARY_URL, { headers: { "Accept": "application/json" } })
        .then(function (r) {
          if (!r.ok) return null;
          return r.json();
        });
    };
    var summaryPromise = (global.FameCache && FameCache.getVisitorsSummary)
      ? FameCache.getVisitorsSummary(fetchSummary)
      : fetchSummary();
    return summaryPromise
      .then(function (json) {
        if (!json) return null;
        serverCache = { ok: true, data: json, source: "server" };
        serverTried = true;
        return serverCache;
      })
      .catch(function () { serverTried = true; return null; });
  }

  /* Données à utiliser : serveur si dispo, sinon local. Synchrone. */
  function currentData() {
    if (serverCache && serverCache.ok) return serverCache;
    return localData();
  }

  /* ---------- détection des questions visiteurs ---------- */
  var VISITOR_WORDS_FR = ["visiteur", "visite", "pages vues", "page vue", "trafic", "audience", "fréquentation", "plus visité", "le plus visité", "16 sites"];
  var VISITOR_WORDS_EN = ["visitor", "visits", "page view", "pageview", "traffic", "audience", "most visited", "16 sites"];
  function isVisitorQuestion(question) {
    var q = (question || "").toLowerCase();
    return VISITOR_WORDS_FR.concat(VISITOR_WORDS_EN).some(function (w) { return q.indexOf(w) !== -1; });
  }

  function findSite(question) {
    var q = (question || "").toLowerCase();
    var best = null;
    SITES.forEach(function (s) {
      var names = [s.slug, s.name.toLowerCase(), s.name.toLowerCase().replace(/[éèê]/g, "e")];
      names.forEach(function (n) {
        if (n && q.indexOf(n) !== -1 && (!best || n.length > best.len)) best = { site: s, len: n.length };
      });
    });
    return best ? best.site : null;
  }

  function pickPeriod(question) {
    var q = (question || "").toLowerCase();
    if (/\b(hier|yesterday)\b/.test(q)) return "yesterday";
    if (/\b(mois|month|30 jours|30 days)\b/.test(q)) return "month";
    if (/\b(semaine|week|7 jours|7 days)\b/.test(q)) return "week";
    if (/\b(aujourd|today)\b/.test(q)) return "today";
    return "today"; /* défaut : aujourd'hui */
  }

  /* ---------- réponses ---------- */
  function sourceNote(lang, src) {
    var t = T[lang];
    return src === "server" ? t.serverNote : (src === "local" ? t.localNote : "");
  }

  function answer(question, lang) {
    lang = detectLang(question, lang);
    var t = T[lang];
    var q = (question || "").toLowerCase();
    var data = currentData();

    /* Explication visiteurs uniques vs pages vues — sans chiffres. */
    if (/uniques?\s+(vs|contre|ou|or)\s+pages?\s+vues?|pages?\s+vues?\s+(vs|contre|ou|or)\s+uniques?|différence entre|difference between|unique.*page view|page view.*unique/.test(q)) {
      return t.explain;
    }

    if (!data.ok || !data.data) return t.noData;

    /* Zéro visite enregistrée partout : pas de chiffres à donner,
       l'historique commence à l'installation du module. */
    if (data.source === "local" && data.data.total && data.data.total.views === 0) return t.noData;

    var all = data.data;
    var note = sourceNote(lang, data.source);

    /* Site le plus visité / classement. */
    if (/plus visit|most visited|classement|ranking|top/.test(q)) {
      var top = all.topSite;
      if (!top || !top.weekViews) return t.noTopSite + " " + note;
      return t.topSite(top.name, top.weekViews, top.weekUniques) + " " + note;
    }

    var site = findSite(question);
    var period = pickPeriod(question);

    /* Total des 16 sites (question de total, ou aucun site nommé). */
    if (/total|16 sites|tous les sites|all (the )?sites|ensemble|overall/.test(q) || !site) {
      var tot = all[period] || all.today;
      var fn = period === "week" ? t.totalWeek : period === "month" ? t.totalMonth : t.totalToday;
      return fn(tot.uniques, tot.views) + " " + note;
    }

    /* Un site précis. */
    if (site) {
      var stats = null;
      (all.perSite || []).forEach(function (s) { if (s.site === site.slug) stats = s; });
      if (!stats) return t.unknownSite + SITES.map(function (s) { return s.name; }).join(", ") + ".";
      var p = stats[period] || stats.today;
      var f = period === "week" ? t.weekSite : period === "month" ? t.monthSite
        : period === "yesterday" ? t.yesterdaySite : t.todaySite;
      return f(stats.name, p.uniques, p.views) + " " + note;
    }

    /* Question visiteurs sans site ni total reconnu : résumé général. */
    var totToday = all.today;
    return t.totalToday(totToday.uniques, totToday.views) + " " + note;
  }

  /* ---------- tableau de bord ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function dashboardHTML(lang, data) {
    lang = lang === "en" ? "en" : "fr";
    var t = T[lang];
    var all = data && data.data ? data.data : (localData().data || null);
    var src = data ? data.source : "local";
    if (!all) {
      return "<div class='omega-visitors-board'><h3>" + esc(t.dashboardTitle) + "</h3><p>" + esc(t.noData) + "</p></div>";
    }
    var rows = (all.perSite || []).map(function (s, i) {
      var rank = (all.ranking || []).findIndex(function (r) { return r.site === s.site; }) + 1;
      return "<tr><td>" + (rank || i + 1) + "</td><td>" + esc(s.name) + "</td>" +
        "<td>" + s.today.uniques + " / " + s.today.views + "</td>" +
        "<td>" + s.week.uniques + " / " + s.week.views + "</td>" +
        "<td>" + s.month.uniques + " / " + s.month.views + "</td></tr>";
    }).join("");
    var note = src === "server" ? t.serverNote : t.localNote;
    var serverMsg = src === "server" ? "" : "<p><em>" + esc(t.serverDown) + "</em></p>";
    return "<div class='omega-visitors-board'><h3>" + esc(t.dashboardTitle) + "</h3>" +
      serverMsg + "<p><em>" + esc(note) + "</em></p>" +
      "<table><thead><tr><th>#</th><th>" + esc(t.colSite) + "</th>" +
      "<th>" + esc(t.colToday) + " (" + esc(t.colUniques) + " / " + esc(t.colViews) + ")</th>" +
      "<th>" + esc(t.colWeek) + "</th><th>" + esc(t.colMonth) + "</th></tr></thead>" +
      "<tbody>" + rows + "</tbody>" +
      "<tfoot><tr><td></td><td><b>" + esc(t.totalRow) + "</b></td>" +
      "<td><b>" + all.today.uniques + " / " + all.today.views + "</b></td>" +
      "<td><b>" + all.week.uniques + " / " + all.week.views + "</b></td>" +
      "<td><b>" + all.month.uniques + " / " + all.month.views + "</b></td></tr></tfoot></table>" +
      "<p>" + esc(all.topSite && all.topSite.weekViews ? t.topSite(all.topSite.name, all.topSite.weekViews, all.topSite.weekUniques) : t.noTopSite) + "</p></div>";
  }

  function renderDashboard(container, lang) {
    if (!container) return null;
    var data = currentData();
    container.innerHTML = dashboardHTML(lang, data);
    /* Tente le serveur en arrière-plan ; rafraîchit si la route apparaît. */
    if (!serverTried) {
      fetchServerSummary().then(function (srv) {
        if (srv) container.innerHTML = dashboardHTML(lang, srv);
      });
    }
    return container;
  }

  /* ---------- questions types (suggestions pour le chat) ---------- */
  var SAMPLE_QUESTIONS = {
    fr: [
      "Combien de visiteurs sur Relay aujourd'hui ?",
      "Quel site est le plus visité ?",
      "Total des 16 sites cette semaine ?",
      "Combien de visiteurs uniques sur OMEGA AI ce mois-ci ?",
      "Visiteurs uniques vs pages vues, c'est quoi la différence ?"
    ],
    en: [
      "How many visitors on Relay today?",
      "Which site is the most visited?",
      "Total across the 16 sites this week?",
      "How many unique visitors on OMEGA AI this month?",
      "Unique visitors vs page views — what's the difference?"
    ]
  };

  var api = {
    version: VERSION,
    sites: SITES,
    isVisitorQuestion: isVisitorQuestion,
    answer: answer,
    renderDashboard: renderDashboard,
    dashboardHTML: dashboardHTML,
    sampleQuestions: SAMPLE_QUESTIONS,
    /* Données brutes (serveur si dispo, sinon local). */
    getData: currentData,
    /* Rafraîchit le cache serveur (promesse ; null si route absente). */
    refreshServer: fetchServerSummary,
    serverAvailable: function () { return !!(serverCache && serverCache.ok); }
  };

  global.OmegaVisitors = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
